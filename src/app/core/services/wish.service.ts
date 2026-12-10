import { Injectable, inject, signal } from '@angular/core';
import { SupabaseService } from './supabase.service';
import { AuthService } from './auth.service';
import { AuthModalService } from './auth-modal.service';
import { ModerationService } from './moderation.service';
import { ModerationStatus, WishItem } from '../models/memory.model';

const FALLBACK_WISHES: WishItem[] = [
  {
    id: 'f-1',
    user_id: 'system',
    author_nickname: 'Anonymous Local',
    content: 'May you find an unexpected reason to smile today, right around the corner.',
    created_at: new Date().toISOString()
  },
  {
    id: 'f-2',
    user_id: 'system',
    author_nickname: 'Warm Neighbor',
    content: 'Take a deep breath. You are exactly where you need to be right now.',
    created_at: new Date().toISOString()
  },
  {
    id: 'f-3',
    user_id: 'system',
    author_nickname: 'Quiet Wanderer',
    content: 'May the quiet streets bring you calm and your favorite warm drink taste extra sweet today.',
    created_at: new Date().toISOString()
  },
  {
    id: 'f-4',
    user_id: 'system',
    author_nickname: 'City Stargazer',
    content: 'Remember that someone once walked these same cobblestones with hopes just like yours.',
    created_at: new Date().toISOString()
  },
  {
    id: 'f-5',
    user_id: 'system',
    author_nickname: 'Old Friend',
    content: 'Sending warm courage for whichever silent battle or new step you are taking today.',
    created_at: new Date().toISOString()
  }
];

@Injectable({
  providedIn: 'root'
})
export class WishService {
  private supabase = inject(SupabaseService);
  private auth = inject(AuthService);
  private authModal = inject(AuthModalService);
  private moderation = inject(ModerationService);

  readonly currentWish = signal<WishItem | null>(null);
  readonly isWishOpen = signal<boolean>(false);
  readonly isLoading = signal<boolean>(false);
  readonly isPosting = signal<boolean>(false);
  readonly isCheckingSafety = signal<boolean>(false);

  private lastWishIndex = -1;

  async fetchRandomWish(): Promise<WishItem> {
    this.isLoading.set(true);
    try {
      let queryRes: any = await this.supabase.client
        .from('wishes')
        .select('id, user_id, content, created_at, moderation_status, moderation_reason, profiles(nickname)')
        .eq('moderation_status', 'approved')
        .limit(40);

      if (queryRes.error && (queryRes.error.message?.includes('moderation_status') || queryRes.error.code === '42703')) {
        queryRes = await this.supabase.client
          .from('wishes')
          .select('id, user_id, content, created_at, profiles(nickname)')
          .limit(40);
      }

      const { data, error } = queryRes;

      if (!error && data && data.length > 0) {
        const approvedRows = data.filter(
          (row: any) => !row.moderation_status || row.moderation_status === 'approved'
        );
        if (approvedRows.length > 0) {
          const randomIndex = Math.floor(Math.random() * approvedRows.length);
          const item = approvedRows[randomIndex] as {
            id: string;
            user_id: string;
            content: string;
            created_at: string;
            moderation_status?: ModerationStatus;
            moderation_reason?: string | null;
            profiles?: { nickname?: string } | null;
          };

          const wish: WishItem = {
            id: item.id,
            user_id: item.user_id,
            content: item.content,
            created_at: item.created_at,
            moderation_status: item.moderation_status || 'approved',
            moderation_reason: item.moderation_reason || null,
            author_nickname: item.profiles?.nickname || 'Anonymous Neighbor'
          };
          this.currentWish.set(wish);
          this.isWishOpen.set(true);
          this.isLoading.set(false);
          return wish;
        }
      }
    } catch {
      // Offline fallback
    }

    // Pick from curated fallback list
    let nextIndex = Math.floor(Math.random() * FALLBACK_WISHES.length);
    if (nextIndex === this.lastWishIndex && FALLBACK_WISHES.length > 1) {
      nextIndex = (nextIndex + 1) % FALLBACK_WISHES.length;
    }
    this.lastWishIndex = nextIndex;

    const fallback = FALLBACK_WISHES[nextIndex];
    this.currentWish.set(fallback);
    this.isWishOpen.set(true);
    this.isLoading.set(false);
    return fallback;
  }

  closeWish(): void {
    this.isWishOpen.set(false);
  }

  async addWish(content: string): Promise<{
    success: boolean;
    wishId?: string;
    moderationStatus?: ModerationStatus;
    rejected?: boolean;
    error?: string;
  }> {
    if (!this.auth.isAuthenticated()) {
      this.authModal.openModal('Sign in to leave a warm wish in the global pool.');
      return { success: false, error: 'Auth required' };
    }

    const trimmed = content.trim();
    if (!trimmed) {
      return { success: false, error: 'Wish text cannot be empty' };
    }

    if (trimmed.length > 500) {
      return { success: false, error: 'Wish cannot exceed 500 characters' };
    }

    this.isPosting.set(true);
    this.isCheckingSafety.set(false);
    try {
      const user = this.auth.currentUser();
      if (!user) throw new Error('Not authenticated');

      const { data, error } = await this.supabase.client
        .from('wishes')
        .insert({
          user_id: user.id,
          content: trimmed
        })
        .select('id, user_id, content, created_at')
        .single();

      if (error) throw error;

      // Single-pass server-side content safety check
      this.isCheckingSafety.set(true);
      const modResult = await this.moderation.moderateItem('wish', data.id);
      this.isCheckingSafety.set(false);

      if (modResult.status === 'rejected') {
        this.isPosting.set(false);
        return {
          success: false,
          wishId: data.id,
          moderationStatus: 'rejected',
          rejected: true,
          error: modResult.reason || this.moderation.formatFriendlyReason('policy_violation')
        };
      }

      if (!modResult.approved) {
        this.isPosting.set(false);
        return {
          success: false,
          wishId: data.id,
          moderationStatus: modResult.status,
          rejected: false,
          error: modResult.error || 'Your wish was saved and is pending safety review.'
        };
      }

      // Automatically display newly approved wish
      const newWish: WishItem = {
        id: data.id,
        user_id: data.user_id,
        content: data.content,
        created_at: data.created_at,
        moderation_status: 'approved',
        moderation_reason: null,
        author_nickname: user.nickname || 'You'
      };
      this.currentWish.set(newWish);
      this.isWishOpen.set(true);
      this.isPosting.set(false);
      return { success: true, wishId: data.id, moderationStatus: 'approved' };
    } catch (err: unknown) {
      this.isPosting.set(false);
      this.isCheckingSafety.set(false);
      const rawMsg =
        err instanceof Error
          ? err.message
          : typeof err === 'object' && err !== null
            ? (err as { message?: string }).message
            : undefined;
      return { success: false, error: rawMsg || 'Failed to save wish' };
    }
  }

  async deleteWish(wishId: string): Promise<boolean> {
    const user = this.auth.currentUser();
    if (!user || !wishId) return false;
    try {
      const { error } = await this.supabase.client
        .from('wishes')
        .delete()
        .eq('id', wishId)
        .eq('user_id', user.id);
      return !error;
    } catch {
      return false;
    }
  }
}
