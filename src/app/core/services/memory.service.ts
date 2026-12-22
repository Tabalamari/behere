import { Injectable, inject, signal } from '@angular/core';
import { SupabaseService } from './supabase.service';
import { AuthService } from './auth.service';
import { BoardStateService } from './board-state.service';
import { R2UploadService } from './r2-upload.service';
import { ModerationService } from './moderation.service';
import { MemoryItem, LocationPin, CommentItem, ModerationStatus } from '../models/memory.model';

export interface LockedLetterItem {
  id: string;
  title: string;
  location_id?: string;
  location_name?: string;
  is_private: boolean;
  unlock_date: string;
  created_at: string;
  moderation_status?: ModerationStatus;
  moderation_reason?: string | null;
}

export function isValidUUID(str?: string | null): boolean {
  return !!str && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str);
}

interface ActiveCanvasFilters {
  locationId: string | null;
  country: string;
  city: string;
  district: string;
  date: string;
}

@Injectable({
  providedIn: 'root'
})
export class MemoryService {
  private supabase = inject(SupabaseService);
  private auth = inject(AuthService);
  private boardState = inject(BoardStateService);
  private r2Upload = inject(R2UploadService);
  private moderation = inject(ModerationService);

  readonly isLoading = signal<boolean>(false);
  readonly loadError = signal<string | null>(null);
  readonly memories = signal<MemoryItem[]>([]);
  private userLocalMemories: MemoryItem[] = [];
  private videoMediaCache = new Map<string, string>();
  private loadRequestSeq = 0;

  private getActiveFilters(explicitLocationId?: string | null): ActiveCanvasFilters {
    const selectedLoc = this.boardState.selectedLocation();
    const locationId =
      explicitLocationId !== undefined ? explicitLocationId : (selectedLoc?.id ?? null);
    const country = (this.boardState.filterCountry() || selectedLoc?.country || '').trim().toLowerCase();
    const city = (this.boardState.filterCity() || selectedLoc?.city || '').trim().toLowerCase();
    const district = (this.boardState.filterDistrict() || selectedLoc?.district || '').trim().toLowerCase();
    const date = (this.boardState.filterDate() || '').trim();
    return { locationId, country, city, district, date };
  }

  private matchesActiveFilters(item: MemoryItem, filters: ActiveCanvasFilters): boolean {
    if (item.type === 'photo' && !item.media_url) {
      return false;
    }

    const itemCountry = (item.location?.country || '').trim().toLowerCase();
    const itemCity = (item.location?.city || '').trim().toLowerCase();
    const itemDistrict = (item.location?.district || '').trim().toLowerCase();

    const hasTextLocationFilter = Boolean(filters.country || filters.city || filters.district);

    if (hasTextLocationFilter) {
      const districtMatches = !filters.district || itemDistrict.includes(filters.district);
      const cityMatches = !filters.city || itemCity.includes(filters.city);
      const countryMatches = !filters.country || itemCountry.includes(filters.country);
      const directIdMatch =
        Boolean(filters.locationId && isValidUUID(filters.locationId)) &&
        item.location_id === filters.locationId;

      if (!(districtMatches && cityMatches && countryMatches) && !directIdMatch) {
        return false;
      }
    } else if (filters.locationId) {
      if (item.location_id !== filters.locationId) {
        return false;
      }
    }

    if (filters.date) {
      const itemDate = (item.captured_at || item.created_at || '').substring(0, filters.date.length);
      if (itemDate !== filters.date) {
        return false;
      }
    }

    return true;
  }

  /**
   * Lazily fetches `media_url` for a single video memory on click so heavy base64 video
   * payloads never bloat or break the initial Canvas board load.
   */
  async fetchMemoryMediaUrl(memoryId: string): Promise<string | null> {
    if (!isValidUUID(memoryId)) return null;
    const cached = this.videoMediaCache.get(memoryId);
    if (cached) return cached;

    try {
      const { data, error } = await this.supabase.client
        .from('memories')
        .select('media_url')
        .eq('id', memoryId)
        .maybeSingle();

      if (!error && data?.media_url) {
        const url = String(data.media_url);
        this.videoMediaCache.set(memoryId, url);
        this.memories.update((items) =>
          items.map((m) => (m.id === memoryId ? { ...m, media_url: url } : m))
        );
        this.boardState.canvasCards.update((items) =>
          items.map((m) => (m.id === memoryId ? { ...m, media_url: url } : m))
        );
        return url;
      }
    } catch {
      // Non-fatal
    }
    return null;
  }

  private async fetchApprovedCanvasRows(
    filters: ActiveCanvasFilters
  ): Promise<{ rows: any[] | null; error: any }> {
    const photoLetterSelect = `
      id,
      user_id,
      location_id,
      type,
      title,
      media_url,
      letter_text,
      is_private,
      unlock_date,
      created_at,
      captured_at,
      moderation_status,
      moderation_reason,
      moderated_at,
      profiles(nickname),
      locations(*)
    `;

    const videoMetadataSelect = `
      id,
      user_id,
      location_id,
      type,
      title,
      letter_text,
      is_private,
      unlock_date,
      created_at,
      captured_at,
      moderation_status,
      moderation_reason,
      moderated_at,
      profiles(nickname),
      locations(*)
    `;

    const hasTextLocationFilter = Boolean(filters.country || filters.city || filters.district);
    let targetLocationIds: string[] | null = null;

    if (hasTextLocationFilter) {
      let locQuery = this.supabase.client.from('locations').select('id');
      if (filters.country) locQuery = locQuery.ilike('country', `%${filters.country}%`);
      if (filters.city) locQuery = locQuery.ilike('city', `%${filters.city}%`);
      if (filters.district) locQuery = locQuery.ilike('district', `%${filters.district}%`);

      const { data: locRows, error: locErr } = await locQuery;
      if (!locErr) {
        const matchedIds = (locRows || []).map((r: any) => String(r.id)).filter(Boolean);
        if (filters.locationId && isValidUUID(filters.locationId) && !matchedIds.includes(filters.locationId)) {
          matchedIds.push(filters.locationId);
        }
        if (matchedIds.length === 0) {
          // No location in the database matches this filter -> strictly 0 memories
          return { rows: [], error: null };
        }
        targetLocationIds = matchedIds;
      } else if (filters.locationId && isValidUUID(filters.locationId)) {
        targetLocationIds = [filters.locationId];
      }
    } else if (filters.locationId) {
      if (!isValidUUID(filters.locationId)) {
        // Non-UUID seed/search location ID that doesn't exist in DB -> strictly 0 memories
        return { rows: [], error: null };
      }
      targetLocationIds = [filters.locationId];
    }

    const buildQueries = (includeModerationColumns: boolean) => {
      const plSelect = includeModerationColumns
        ? photoLetterSelect
        : `
            id, user_id, location_id, type, title, media_url, letter_text,
            is_private, unlock_date, created_at, profiles(nickname), locations(*)
          `;
      const vSelect = includeModerationColumns
        ? videoMetadataSelect
        : `
            id, user_id, location_id, type, title, letter_text,
            is_private, unlock_date, created_at, profiles(nickname), locations(*)
          `;

      let plQuery = this.supabase.client
        .from('memories')
        .select(plSelect)
        .eq('is_private', false)
        .neq('type', 'video')
        .order('created_at', { ascending: false })
        .limit(50);

      let vQuery = this.supabase.client
        .from('memories')
        .select(vSelect)
        .eq('is_private', false)
        .eq('type', 'video')
        .order('created_at', { ascending: false })
        .limit(25);

      if (includeModerationColumns) {
        plQuery = plQuery.eq('moderation_status', 'approved');
        vQuery = vQuery.eq('moderation_status', 'approved');
      }

      if (targetLocationIds && targetLocationIds.length > 0) {
        plQuery = plQuery.in('location_id', targetLocationIds);
        vQuery = vQuery.in('location_id', targetLocationIds);
      }

      return Promise.all([plQuery, vQuery]);
    };

    let [plRes, vRes] = await buildQueries(true);

    const isMissingColumnError = (err: any) =>
      err &&
      (err.message?.includes('captured_at') ||
        err.message?.includes('moderation_status') ||
        err.code === '42703');

    if (isMissingColumnError(plRes.error) || isMissingColumnError(vRes.error)) {
      [plRes, vRes] = await buildQueries(false);
    }

    if (plRes.error && vRes.error) {
      return { rows: null, error: plRes.error };
    }

    const merged = [...(plRes.data || []), ...(vRes.data || [])].sort(
      (a: any, b: any) =>
        new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
    );

    return { rows: merged, error: null };
  }

  async loadCanvasMemories(locationId?: string | null): Promise<MemoryItem[]> {
    const seq = ++this.loadRequestSeq;
    this.isLoading.set(true);
    this.loadError.set(null);

    const filters = this.getActiveFilters(locationId);

    try {
      // Automatic single retry on transient network failure
      let queryData: any[] | null = null;
      let queryError: any = null;

      for (let attempt = 0; attempt < 2; attempt++) {
        const res = await this.fetchApprovedCanvasRows(filters);
        queryData = res.rows;
        queryError = res.error;
        if (!queryError && queryData) break;
        if (attempt === 0) {
          await new Promise((resolve) => setTimeout(resolve, 600));
        }
      }

      // Discard stale response if a newer loadCanvasMemories call was triggered
      if (seq !== this.loadRequestSeq) {
        return this.memories();
      }

      if (!queryError && queryData) {
        const mapped: MemoryItem[] = queryData
          .filter((row: any) => !row.moderation_status || row.moderation_status === 'approved')
          .map((row: any) => ({
            id: row.id,
            user_id: row.user_id,
            location_id: row.location_id,
            type: row.type,
            title: row.title,
            media_url: row.type === 'video' ? (this.videoMediaCache.get(row.id) ?? row.media_url ?? null) : row.media_url,
            letter_text: row.letter_text,
            is_private: row.is_private,
            unlock_date: row.unlock_date,
            created_at: row.created_at,
            captured_at: row.captured_at || null,
            moderation_status: row.moderation_status || 'approved',
            moderation_reason: row.moderation_reason || null,
            moderated_at: row.moderated_at || null,
            author_nickname: row.profiles?.nickname || 'Anonymous Neighbor',
            location: row.locations
              ? {
                  ...row.locations,
                  country: (row.locations.country || '').trim(),
                  city: (row.locations.city || '').trim(),
                  district: (row.locations.district || '').trim()
                }
              : undefined
          }));

        // Merge DB memories with any approved public user memories added in this session
        const unmappedLocal = this.userLocalMemories.filter(
          (lm) =>
            !lm.is_private &&
            (!lm.moderation_status || lm.moderation_status === 'approved') &&
            !mapped.some((m) => m.id === lm.id)
        );
        const combined = [...unmappedLocal, ...mapped];

        // Strictly apply active location/date filters without ever padding with demo items
        const result = combined
          .filter((item) => this.matchesActiveFilters(item, filters))
          .slice(0, 25);

        this.memories.set(result);
        this.boardState.canvasCards.set(result);
        this.isLoading.set(false);
        return result;
      } else if (queryError) {
        this.loadError.set('Could not load live community memories right now.');
      }
    } catch {
      if (seq !== this.loadRequestSeq) {
        return this.memories();
      }
      this.loadError.set('Could not load live community memories right now.');
    }

    if (seq !== this.loadRequestSeq) {
      return this.memories();
    }

    // Never substitute fake/demo items on failure — show only real matching session memories (if any)
    const realLocalMatches = this.userLocalMemories
      .filter(
        (lm) =>
          !lm.is_private &&
          (!lm.moderation_status || lm.moderation_status === 'approved') &&
          this.matchesActiveFilters(lm, filters)
      )
      .slice(0, 25);

    this.memories.set(realLocalMatches);
    this.boardState.canvasCards.set(realLocalMatches);
    this.isLoading.set(false);
    return realLocalMatches;
  }

  async fetchComments(memoryId: string): Promise<CommentItem[]> {
    try {
      let queryRes: any = await this.supabase.client
        .from('comments')
        .select(`
          id,
          memory_id,
          user_id,
          content,
          created_at,
          moderation_status,
          moderation_reason,
          profiles(nickname)
        `)
        .eq('memory_id', memoryId)
        .eq('moderation_status', 'approved')
        .order('created_at', { ascending: true });

      if (queryRes.error && (queryRes.error.message?.includes('moderation_status') || queryRes.error.code === '42703')) {
        queryRes = await this.supabase.client
          .from('comments')
          .select(`
            id,
            memory_id,
            user_id,
            content,
            created_at,
            profiles(nickname)
          `)
          .eq('memory_id', memoryId)
          .order('created_at', { ascending: true });
      }

      const { data, error } = queryRes;

      if (!error && data && data.length > 0) {
        return data
          .filter((c: any) => !c.moderation_status || c.moderation_status === 'approved')
          .map((c: any) => ({
            id: c.id,
            memory_id: c.memory_id,
            user_id: c.user_id,
            content: c.content,
            created_at: c.created_at,
            moderation_status: c.moderation_status || 'approved',
            moderation_reason: c.moderation_reason || null,
            author_nickname: c.profiles?.nickname || 'Neighbor'
          }));
      }
      return [];
    } catch {
      return [];
    }
  }

  async addComment(
    memoryId: string,
    content: string
  ): Promise<{
    success: boolean;
    comment?: CommentItem;
    moderationStatus?: ModerationStatus;
    rejected?: boolean;
    error?: string;
  }> {
    if (!this.auth.isAuthenticated()) {
      return { success: false, error: 'User must be authenticated' };
    }
    const user = this.auth.currentUser();
    if (!user) return { success: false, error: 'User session not found' };

    const trimmed = content.trim();
    if (!trimmed) return { success: false, error: 'Comment cannot be empty' };

    if (isValidUUID(memoryId)) {
      try {
        const { data, error } = await this.supabase.client
          .from('comments')
          .insert({
            memory_id: memoryId,
            user_id: user.id,
            content: trimmed
          })
          .select('id, memory_id, user_id, content, created_at')
          .single();

        if (error) {
          return { success: false, error: error.message || 'Failed to save comment' };
        }

        if (data) {
          const modResult = await this.moderation.moderateItem('comment', data.id);

          if (modResult.status === 'rejected') {
            return {
              success: false,
              rejected: true,
              moderationStatus: 'rejected',
              error: modResult.reason || this.moderation.formatFriendlyReason('policy_violation')
            };
          }

          if (!modResult.approved) {
            return {
              success: false,
              moderationStatus: modResult.status,
              error: modResult.error || 'Your comment was saved and is pending safety review.'
            };
          }

          const item: CommentItem = {
            id: data.id,
            memory_id: data.memory_id,
            user_id: data.user_id,
            content: data.content,
            created_at: data.created_at,
            moderation_status: 'approved',
            moderation_reason: null,
            author_nickname: user.nickname
          };
          return { success: true, comment: item, moderationStatus: 'approved' };
        }
      } catch (err: unknown) {
        return {
          success: false,
          error: err instanceof Error ? err.message : 'Failed to post comment'
        };
      }
    }

    return { success: false, error: 'Memory reference is invalid.' };
  }

  async createMemory(params: {
    location: LocationPin;
    type: 'photo' | 'video' | 'letter';
    title: string;
    mediaUrl?: string | null;
    letterText?: string | null;
    isPrivate?: boolean;
    unlockDate?: string;
    capturedAt?: string | null;
  }): Promise<{
    success: boolean;
    data?: MemoryItem;
    moderationStatus?: ModerationStatus;
    rejected?: boolean;
    error?: string;
  }> {
    if (!this.auth.isAuthenticated()) {
      return { success: false, error: 'User must be authenticated' };
    }

    const user = this.auth.currentUser();
    if (!user) return { success: false, error: 'User session not found' };

    try {
      let locId = params.location.id;
      let validLocId: string | null = isValidUUID(locId) ? locId : null;

      // If locId is not a valid UUID (e.g. 'loc-...', 'seed-...', 'c-...'), resolve or upsert in locations table
      if (!validLocId) {
        const cleanCountry = (params.location.country || 'United Kingdom').trim();
        const cleanCity = (params.location.city || 'Brighton').trim();
        const cleanDistrict = (params.location.district || 'Preston Park').trim();
        try {
          const { data: existingLoc } = await this.supabase.client
            .from('locations')
            .select('id, lat, lng')
            .ilike('country', cleanCountry)
            .ilike('city', cleanCity)
            .ilike('district', cleanDistrict)
            .limit(1)
            .maybeSingle();

          if (existingLoc?.id && isValidUUID(existingLoc.id)) {
            validLocId = existingLoc.id;
            // If the existing record has default Preston Park coords, update it with the real resolved coords!
            if (params.location.lat && params.location.lng) {
              const isDefaultPreston = Math.abs(existingLoc.lat - 50.8409) < 0.001 && Math.abs(existingLoc.lng - (-0.1472)) < 0.001;
              if (isDefaultPreston && cleanDistrict.toLowerCase() !== 'preston park') {
                try {
                  await this.supabase.client
                    .from('locations')
                    .update({ lat: params.location.lat, lng: params.location.lng })
                    .eq('id', existingLoc.id);
                } catch {
                  // Non-fatal if update fails
                }
              }
            }
          } else {
            const rawOsm = params.location.osm_id;
            const osmNum = rawOsm && !isNaN(Number(rawOsm))
              ? parseInt(String(rawOsm).replace(/\D/g, '') || '0', 10)
              : null;

            const { data: newLoc } = await this.supabase.client
              .from('locations')
              .insert({
                osm_id: osmNum,
                country: cleanCountry,
                city: cleanCity,
                district: cleanDistrict,
                lat: params.location.lat || 50.8409,
                lng: params.location.lng || -0.1472
              })
              .select('id')
              .single();

            if (newLoc?.id && isValidUUID(newLoc.id)) {
              validLocId = newLoc.id;
            }
          }
        } catch {
          // If location upsert fails, validLocId remains null to avoid aborting the memory insert
        }
      }

      // Only time-capsule letters can have future unlock dates; photos and videos are always unlocked immediately
      const unlockDate = params.type === 'letter' && params.unlockDate 
        ? params.unlockDate 
        : new Date().toISOString();
      const isLocked = new Date(unlockDate).getTime() > Date.now();

      const insertPayload: Record<string, any> = {
        user_id: user.id,
        location_id: validLocId,
        type: params.type,
        title: params.title.trim(),
        media_url: params.mediaUrl ?? null,
        letter_text: params.letterText ? params.letterText.trim() : null,
        is_private: !!params.isPrivate,
        unlock_date: unlockDate,
        ...(params.capturedAt ? { captured_at: params.capturedAt } : {})
      };

      let insertResult: any = await this.supabase.client
        .from('memories')
        .insert(insertPayload)
        .select(`
          id,
          user_id,
          location_id,
          type,
          title,
          media_url,
          letter_text,
          is_private,
          unlock_date,
          created_at,
          captured_at
        `)
        .single();

      // Gracefully retry without captured_at if column is not yet migrated in Supabase
      if (insertResult.error && (insertResult.error.message?.includes('captured_at') || insertResult.error.code === '42703')) {
        delete insertPayload['captured_at'];
        insertResult = await this.supabase.client
          .from('memories')
          .insert(insertPayload)
          .select(`
            id,
            user_id,
            location_id,
            type,
            title,
            media_url,
            letter_text,
            is_private,
            unlock_date,
            created_at
          `)
          .single();
      }

      if (insertResult.error) {
        throw insertResult.error;
      }
      const data = insertResult.data;

      // Single-pass server-side AI safety moderation immediately after creation / Direct-to-R2 upload
      const modResult = await this.moderation.moderateItem('memory', data.id);

      const newItem: MemoryItem = {
        id: data.id,
        user_id: data.user_id,
        location_id: data.location_id,
        type: data.type,
        title: data.title,
        media_url: modResult.r2Purged ? null : data.media_url,
        letter_text: data.letter_text,
        is_private: data.is_private,
        unlock_date: data.unlock_date,
        created_at: data.created_at,
        captured_at: data.captured_at || params.capturedAt || null,
        moderation_status: modResult.status,
        moderation_reason: modResult.reason ?? null,
        author_nickname: user.nickname,
        location: params.location
      };

      this.userLocalMemories.unshift(newItem);

      // Only place approved public memories on the Canvas if they match the active filters
      if (!newItem.is_private && modResult.approved && this.matchesActiveFilters(newItem, this.getActiveFilters())) {
        this.memories.update((current) => [newItem, ...current.filter((m) => m.id !== newItem.id)].slice(0, 25));
        this.boardState.canvasCards.update((current) => [newItem, ...current.filter((m) => m.id !== newItem.id)].slice(0, 25));
      }

      await this.boardState.refreshPlatformCounters();
      await this.boardState.refreshLockedLettersCount();

      if (modResult.status === 'rejected') {
        return {
          success: false,
          data: newItem,
          moderationStatus: 'rejected',
          rejected: true,
          error: modResult.reason || this.moderation.formatFriendlyReason('policy_violation')
        };
      }

      if (!modResult.approved) {
        return {
          success: true,
          data: newItem,
          moderationStatus: modResult.status,
          rejected: false,
          error: modResult.error || 'Saved and pending safety review.'
        };
      }

      return { success: true, data: newItem, moderationStatus: 'approved', rejected: false };
    } catch (err: unknown) {
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Failed to create memory'
      };
    }
  }

  // ==========================================
  // USER CABINET DATA ACCESS (FR-7)
  // ==========================================

  /**
   * Fetches the user's unlocked private letters ("For Myself", is_private = true AND unlock_date <= now())
   */
  async fetchUserUnlockedPrivateLetters(): Promise<MemoryItem[]> {
    const user = this.auth.currentUser();
    if (!user) return [];

    try {
      const { data, error } = await this.supabase.client
        .from('memories')
        .select('*, locations(*)')
        .eq('user_id', user.id)
        .eq('type', 'letter')
        .eq('is_private', true)
        .lte('unlock_date', new Date().toISOString())
        .order('unlock_date', { ascending: false });

      if (!error && data && data.length > 0) {
        return data.map((d: any) => ({
          id: d.id,
          user_id: d.user_id,
          location_id: d.location_id,
          type: d.type,
          title: d.title,
          media_url: d.media_url,
          letter_text: d.letter_text,
          is_private: d.is_private,
          unlock_date: d.unlock_date,
          created_at: d.created_at,
          captured_at: d.captured_at || null,
          moderation_status: d.moderation_status || 'approved',
          moderation_reason: d.moderation_reason || null,
          moderated_at: d.moderated_at || null,
          author_nickname: user.nickname,
          location: d.locations
            ? {
                id: d.locations.id,
                osm_id: d.locations.osm_id,
                country: d.locations.country,
                city: d.locations.city,
                district: d.locations.district,
                lat: d.locations.lat,
                lng: d.locations.lng
              }
            : undefined
        }));
      }
    } catch {
      // Fallback
    }

    const now = Date.now();
    return this.userLocalMemories.filter(
      (m) =>
        m.user_id === user.id &&
        m.type === 'letter' &&
        m.is_private &&
        new Date(m.unlock_date).getTime() <= now
    );
  }

  /**
   * Fetches metadata for user's letters with unlock_date > now()
   */
  async fetchUserLockedLetters(): Promise<LockedLetterItem[]> {
    const user = this.auth.currentUser();
    if (!user) return [];

    let foundItems: LockedLetterItem[] = [];

    try {
      // 1. Direct query on memories table for all locked letters belonging to user
      let dbQuery: any = await this.supabase.client
        .from('memories')
        .select('id, title, location_id, is_private, unlock_date, created_at, moderation_status, moderation_reason, locations(district, city)')
        .eq('user_id', user.id)
        .eq('type', 'letter')
        .gt('unlock_date', new Date().toISOString())
        .order('unlock_date', { ascending: true });

      if (dbQuery.error && (dbQuery.error.message?.includes('moderation_status') || dbQuery.error.code === '42703')) {
        dbQuery = await this.supabase.client
          .from('memories')
          .select('id, title, location_id, is_private, unlock_date, created_at, locations(district, city)')
          .eq('user_id', user.id)
          .eq('type', 'letter')
          .gt('unlock_date', new Date().toISOString())
          .order('unlock_date', { ascending: true });
      }

      const dbLetters = dbQuery.data;
      const dbError = dbQuery.error;

      if (!dbError && dbLetters && dbLetters.length > 0) {
        foundItems = dbLetters.map((d: any) => ({
          id: d.id,
          title: d.title,
          location_id: d.location_id,
          location_name: d.locations?.district ? `${d.locations.district}, ${d.locations.city || ''}` : 'District Board',
          is_private: d.is_private,
          unlock_date: d.unlock_date,
          created_at: d.created_at,
          moderation_status: d.moderation_status || 'approved',
          moderation_reason: d.moderation_reason || null
        }));
      } else {
        // 2. RPC fallback
        const { data, error } = await this.supabase.client.rpc('get_my_locked_letters');
        if (!error && data && data.length > 0) {
          foundItems = data.map((d: any) => ({
            id: d.id,
            title: d.title,
            location_id: d.location_id,
            location_name: 'District Board',
            is_private: d.is_private,
            unlock_date: d.unlock_date,
            created_at: d.created_at
          }));
        }
      }
    } catch {
      // Fallback
    }

    const now = Date.now();
    const localItems = this.userLocalMemories
      .filter((m) => m.user_id === user.id && m.type === 'letter' && new Date(m.unlock_date).getTime() > now)
      .map((m) => ({
        id: m.id,
        title: m.title,
        location_id: m.location_id,
        location_name: m.location?.district || 'District Board',
        is_private: m.is_private,
        unlock_date: m.unlock_date,
        created_at: m.created_at,
        moderation_status: m.moderation_status || 'approved',
        moderation_reason: m.moderation_reason || null
      }));

    // Merge DB items with any unpersisted local session memories deduplicated by id
    const combined = [...localItems, ...foundItems.filter((f) => !localItems.some((l) => l.id === f.id))];
    return combined;
  }

  /**
   * Fetches uploaded photos & videos owned by the current user
   */
  async fetchUserMediaMemories(): Promise<MemoryItem[]> {
    const user = this.auth.currentUser();
    if (!user) return [];

    try {
      const { data, error } = await this.supabase.client
        .from('memories')
        .select('*, locations(*)')
        .eq('user_id', user.id)
        .in('type', ['photo', 'video'])
        .order('created_at', { ascending: false });

      if (!error && data) {
        const dbItems: MemoryItem[] = data.map((d: any) => ({
          id: d.id,
          user_id: d.user_id,
          location_id: d.location_id,
          type: d.type,
          title: d.title,
          media_url: d.media_url,
          letter_text: null,
          is_private: d.is_private,
          unlock_date: d.unlock_date,
          created_at: d.created_at,
          captured_at: d.captured_at || null,
          moderation_status: d.moderation_status || 'approved',
          moderation_reason: d.moderation_reason || null,
          moderated_at: d.moderated_at || null,
          author_nickname: user.nickname,
          location: d.locations
            ? {
                id: d.locations.id,
                osm_id: d.locations.osm_id,
                country: d.locations.country,
                city: d.locations.city,
                district: d.locations.district,
                lat: d.locations.lat,
                lng: d.locations.lng
              }
            : undefined
        }));

        const localItems = this.userLocalMemories.filter(
          (m) => m.user_id === user.id && (m.type === 'photo' || m.type === 'video') && !dbItems.some((dbi) => dbi.id === m.id)
        );
        return [...localItems, ...dbItems];
      }
    } catch {
      // Fallback
    }

    return this.userLocalMemories.filter(
      (m) => m.user_id === user.id && (m.type === 'photo' || m.type === 'video')
    );
  }

  /**
   * Updates the caption (title) of a user's photo or video memory after server-side text safety check.
   */
  async updateUserMemoryTitle(
    memoryId: string,
    newTitle: string
  ): Promise<{ success: boolean; title?: string; rejected?: boolean; unchanged?: boolean; error?: string }> {
    const user = this.auth.currentUser();
    if (!user) return { success: false, error: 'User is not authenticated' };

    const cleanTitle = newTitle.trim();
    if (cleanTitle.length < 3 || cleanTitle.length > 160) {
      return { success: false, error: 'Caption must be between 3 and 160 characters.' };
    }

    let finalTitle = cleanTitle;
    let unchanged = false;

    if (isValidUUID(memoryId)) {
      const modRes = await this.moderation.updateMemoryTitle(memoryId, cleanTitle);
      if (!modRes.success) {
        return {
          success: false,
          rejected: modRes.rejected,
          error: modRes.error || 'Could not update caption.'
        };
      }
      finalTitle = modRes.title || cleanTitle;
      unchanged = Boolean(modRes.unchanged);
    }

    this.userLocalMemories = this.userLocalMemories.map((m) =>
      m.id === memoryId ? { ...m, title: finalTitle } : m
    );
    this.memories.update((items) =>
      items.map((m) => (m.id === memoryId ? { ...m, title: finalTitle } : m))
    );
    this.boardState.canvasCards.update((items) =>
      items.map((m) => (m.id === memoryId ? { ...m, title: finalTitle } : m))
    );

    return { success: true, title: finalTitle, unchanged };
  }

  /**
   * Deletes a user memory and purges file from Cloudflare R2 if mediaUrl is provided
   */
  async deleteUserMemory(memoryId: string, mediaUrl?: string | null): Promise<{ success: boolean; error?: string }> {
    const user = this.auth.currentUser();
    if (!user) return { success: false, error: 'User is not authenticated' };

    try {
      if (mediaUrl) {
        const match = mediaUrl.match(/uploads\/[^?]+/);
        const key = match ? match[0] : null;
        if (key) {
          await this.r2Upload.deleteMedia(key);
        }
      }

      await this.supabase.client
        .from('memories')
        .delete()
        .eq('id', memoryId)
        .eq('user_id', user.id);
    } catch {
      // Fallback
    }

    this.userLocalMemories = this.userLocalMemories.filter((m) => m.id !== memoryId);
    this.memories.update((items) => items.filter((m) => m.id !== memoryId));
    this.boardState.canvasCards.update((items) => items.filter((m) => m.id !== memoryId));

    await this.boardState.refreshPlatformCounters();
    await this.boardState.refreshLockedLettersCount();

    return { success: true };
  }
}
