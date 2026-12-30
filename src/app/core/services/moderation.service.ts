import { Injectable, inject, signal } from '@angular/core';
import { SupabaseService } from './supabase.service';
import { AuthService } from './auth.service';
import {
  ModerationStatus,
  ModerationTargetType,
  ReportReason
} from '../models/memory.model';

export interface ModerationResult {
  status: ModerationStatus;
  approved: boolean;
  category?: string;
  reason?: string | null;
  r2Purged?: boolean;
  error?: string | null;
}

export interface SubmitReportResult {
  success: boolean;
  alreadyReported?: boolean;
  error?: string | null;
}

export interface UpdateCaptionResult {
  success: boolean;
  title?: string;
  rejected?: boolean;
  unchanged?: boolean;
  error?: string | null;
}

const USER_FRIENDLY_REASON_MAP: Record<string, string> = {
  illegal: 'This submission appears to violate laws or platform safety policies and cannot be published.',
  nsfw_gore: 'This submission contains explicit or graphic content that is not permitted on Be HERE.',
  hate_harassment: 'This submission contains language or imagery flagged for hate speech or harassment.',
  self_harm: 'This submission was blocked under our community well-being and self-harm safety policy.',
  spam: 'This submission looks like automated spam or promotional content.',
  community_reports_threshold: 'This item is temporarily hidden while under review after community reports.',
  policy_violation: 'This submission could not be published because it does not meet our community safety guidelines.'
};

@Injectable({
  providedIn: 'root'
})
export class ModerationService {
  private supabase = inject(SupabaseService);
  private auth = inject(AuthService);

  readonly isModerating = signal<boolean>(false);
  private reportedDemoKeys = new Set<string>();
  private readonly uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  /**
   * Translates a backend moderation category/code into a friendly non-technical message
   */
  formatFriendlyReason(reason?: string | null): string {
    if (!reason) {
      return USER_FRIENDLY_REASON_MAP['policy_violation'];
    }
    const normalized = reason.trim().toLowerCase();
    if (USER_FRIENDLY_REASON_MAP[normalized]) {
      return USER_FRIENDLY_REASON_MAP[normalized];
    }
    return reason;
  }

  /**
   * Invokes the server-side `moderate-content` Edge Function for a pending item.
   * Automatically retries transient network/5xx/429 failures up to `maxAttempts` times.
   */
  async moderateItem(
    targetType: ModerationTargetType,
    targetId: string,
    maxAttempts = 2
  ): Promise<ModerationResult> {
    this.isModerating.set(true);
    try {
      const { data: sessionData } = await this.supabase.auth.getSession();
      const accessToken = sessionData?.session?.access_token;

      if (!accessToken) {
        this.isModerating.set(false);
        return {
          status: 'pending',
          approved: false,
          error: 'Authentication session is required to run safety check.'
        };
      }

      const attempts = Math.max(1, maxAttempts);
      let lastErrorMsg = 'Safety check could not be completed right now.';

      for (let attempt = 1; attempt <= attempts; attempt++) {
        const { data, error } = await this.supabase.client.functions.invoke('moderate-content', {
          body: { targetType, targetId },
          headers: {
            Authorization: `Bearer ${accessToken}`
          }
        });

        if (!error) {
          this.isModerating.set(false);
          const status = (data?.status as ModerationStatus) || (data?.approved ? 'approved' : 'rejected');
          const approved = status === 'approved';
          const rawReason = data?.reason || data?.category || null;

          return {
            status,
            approved,
            category: data?.category,
            reason: approved ? null : this.formatFriendlyReason(rawReason),
            r2Purged: Boolean(data?.r2Purged),
            error: null
          };
        }

        lastErrorMsg = error.message || lastErrorMsg;
        try {
          const ctx = (error as { context?: Response }).context;
          if (ctx && typeof ctx.json === 'function') {
            const parsed = await ctx.json();
            if (parsed?.error) {
              lastErrorMsg = String(parsed.error);
            }
          }
        } catch {
          // Keep default error message
        }

        if (attempt < attempts) {
          await new Promise((resolve) => setTimeout(resolve, 2000));
        }
      }

      this.isModerating.set(false);
      return {
        status: 'pending',
        approved: false,
        error: this.formatTransientError(lastErrorMsg)
      };
    } catch (err: unknown) {
      this.isModerating.set(false);
      const message = err instanceof Error ? err.message : 'Safety check failed';
      return {
        status: 'pending',
        approved: false,
        error: this.formatTransientError(message)
      };
    }
  }

  private formatTransientError(raw: string): string {
    const lower = (raw || '').toLowerCase();
    if (lower.includes('(503)') || lower.includes('unavailable') || lower.includes('high demand')) {
      return 'AI safety service is temporarily busy (high demand). Please tap Retry Check again in a moment.';
    }
    if (lower.includes('(429)') || lower.includes('resource_exhausted') || lower.includes('quota')) {
      return 'AI safety check reached a temporary rate limit. Please wait a minute and tap Retry Check.';
    }
    return raw;
  }

  /**
   * Submits a community report into `public.content_reports`.
   * Handles PostgreSQL unique violation (23505) gracefully.
   */
  async submitReport(
    targetType: ModerationTargetType,
    targetId: string,
    reason: ReportReason,
    details?: string
  ): Promise<SubmitReportResult> {
    const user = this.auth.currentUser();
    if (!user) {
      return { success: false, error: 'Please sign in to report content.' };
    }

    const trimmedDetails = details?.trim() ? details.trim().slice(0, 300) : null;

    // Demo fallback items use non-UUID IDs (e.g., 'demo-1', 'f-1'); enforce once-per-user in-session
    if (!this.uuidRegex.test(targetId)) {
      const demoKey = `${user.id}:${targetType}:${targetId}`;
      if (this.reportedDemoKeys.has(demoKey)) {
        return {
          success: false,
          alreadyReported: true,
          error: 'You have already reported this content.'
        };
      }
      this.reportedDemoKeys.add(demoKey);
      return { success: true, error: null };
    }

    try {
      const { error } = await this.supabase.client
        .from('content_reports')
        .insert({
          reporter_id: user.id,
          target_type: targetType,
          target_id: targetId,
          reason,
          details: trimmedDetails
        });

      if (error) {
        const isDuplicate =
          error.code === '23505' ||
          (typeof error.message === 'string' &&
            (error.message.includes('23505') ||
              error.message.toLowerCase().includes('duplicate key') ||
              error.message.toLowerCase().includes('unique')));

        if (isDuplicate) {
          return {
            success: false,
            alreadyReported: true,
            error: 'You have already reported this content.'
          };
        }

        return {
          success: false,
          error: error.message || 'Could not submit report. Please try again.'
        };
      }

      return { success: true, error: null };
    } catch (err: unknown) {
      const errObj = err as { code?: string; message?: string } | null;
      if (errObj?.code === '23505') {
        return {
          success: false,
          alreadyReported: true,
          error: 'You have already reported this content.'
        };
      }
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Could not submit report.'
      };
    }
  }

  /**
   * Validates and updates a photo/video memory caption via server-side text-only AI moderation.
   */
  async updateMemoryTitle(memoryId: string, newTitle: string): Promise<UpdateCaptionResult> {
    const cleanTitle = newTitle.trim();
    if (cleanTitle.length < 3 || cleanTitle.length > 160) {
      return {
        success: false,
        error: 'Caption must be between 3 and 160 characters.'
      };
    }

    this.isModerating.set(true);
    try {
      const { data: sessionData } = await this.supabase.auth.getSession();
      const accessToken = sessionData?.session?.access_token;

      if (!accessToken) {
        this.isModerating.set(false);
        return {
          success: false,
          error: 'Please sign in again to update your caption.'
        };
      }

      const { data, error } = await this.supabase.client.functions.invoke('moderate-content', {
        body: {
          action: 'update-title',
          targetId: memoryId,
          newTitle: cleanTitle
        },
        headers: {
          Authorization: `Bearer ${accessToken}`
        }
      });

      this.isModerating.set(false);

      if (error) {
        let errMessage = error.message || 'Could not update caption right now.';
        try {
          const ctx = (error as { context?: Response }).context;
          if (ctx && typeof ctx.json === 'function') {
            const parsed = await ctx.json();
            if (parsed?.error) {
              errMessage = parsed.error;
            }
          }
        } catch {
          // Keep default error message
        }
        return {
          success: false,
          error: errMessage
        };
      }

      if (data?.rejected || data?.approved === false) {
        const rawReason = data?.reason || data?.category || 'policy_violation';
        return {
          success: false,
          rejected: true,
          error: this.formatFriendlyReason(rawReason)
        };
      }

      if (data?.success) {
        return {
          success: true,
          title: data.title || cleanTitle,
          unchanged: Boolean(data.unchanged),
          error: null
        };
      }

      return {
        success: false,
        error: data?.error || 'Could not update caption.'
      };
    } catch (err: unknown) {
      this.isModerating.set(false);
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Failed to update caption.'
      };
    }
  }
}
