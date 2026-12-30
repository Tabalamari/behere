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
  is_anonymous?: boolean;
  unlock_date: string;
  created_at: string;
  moderation_status?: ModerationStatus;
  moderation_reason?: string | null;
}

export function isValidUUID(str?: string | null): boolean {
  return !!str && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str);
}

const DEMO_LOCATIONS: Record<string, LocationPin> = {
  preston: {
    id: 'loc-1',
    osm_id: 1001,
    country: 'United Kingdom',
    city: 'Brighton',
    district: 'Preston Park',
    lat: 50.8409,
    lng: -0.1472
  },
  northLaine: {
    id: 'loc-2',
    osm_id: 1002,
    country: 'United Kingdom',
    city: 'Brighton',
    district: 'North Laine',
    lat: 50.8267,
    lng: -0.1388
  },
  hoveSeafront: {
    id: 'loc-3',
    osm_id: 1003,
    country: 'United Kingdom',
    city: 'Brighton',
    district: 'Hove Seafront',
    lat: 50.8286,
    lng: -0.1708
  }
};

// Curated global archive filler cards used ONLY in unfiltered global view until 25 real user memories exist
const FULL_DEMO_25_MEMORIES: MemoryItem[] = [
  {
    id: 'demo-1',
    user_id: 'u-1',
    location_id: 'loc-1',
    type: 'photo',
    title: 'Morning Mist Over Preston Elm',
    media_url: 'https://images.unsplash.com/photo-1502082553048-f009c37129b9?auto=format&fit=crop&w=600&q=80',
    letter_text: null,
    is_private: false,
    unlock_date: new Date(Date.now() - 86400000).toISOString(),
    created_at: '2026-11-12T08:15:00Z',
    author_nickname: 'olena_k',
    location: DEMO_LOCATIONS['preston']
  },
  {
    id: 'demo-2',
    user_id: 'u-2',
    location_id: 'loc-2',
    type: 'photo',
    title: 'Kensington Gardens Murals',
    media_url: 'https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=600&q=80',
    letter_text: null,
    is_private: false,
    unlock_date: new Date(Date.now() - 86400000 * 2).toISOString(),
    created_at: '2026-11-11T14:30:00Z',
    author_nickname: 'marta_waves',
    location: DEMO_LOCATIONS['northLaine']
  },
  {
    id: 'demo-3',
    user_id: 'u-3',
    location_id: 'loc-3',
    type: 'video',
    title: 'Evening Waves at Hove Lawns (0:42)',
    media_url: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=600&q=80',
    letter_text: null,
    is_private: false,
    unlock_date: new Date(Date.now() - 86400000 * 3).toISOString(),
    created_at: '2026-11-10T17:50:00Z',
    author_nickname: 'sam_laine',
    location: DEMO_LOCATIONS['hoveSeafront']
  },
  {
    id: 'demo-4',
    user_id: 'u-4',
    location_id: 'loc-1',
    type: 'letter',
    title: 'Unlocked: Autumn 2025 Bench Note',
    media_url: null,
    letter_text: 'If you are reading this in late 2026: stop rushing for two minutes. The rose garden behind the pavilion still smells incredible after rain.',
    is_private: false,
    unlock_date: new Date(Date.now() - 3600000).toISOString(),
    created_at: '2026-11-01T10:00:00Z',
    author_nickname: 'arthur_p',
    location: DEMO_LOCATIONS['preston']
  },
  {
    id: 'demo-5',
    user_id: 'u-5',
    location_id: 'loc-2',
    type: 'photo',
    title: 'Sunday Vintage Vinyl Stalls',
    media_url: 'https://images.unsplash.com/photo-1461784121038-f088ca1e7714?auto=format&fit=crop&w=600&q=80',
    letter_text: null,
    is_private: false,
    unlock_date: new Date(Date.now() - 86400000 * 4).toISOString(),
    created_at: '2026-11-09T11:20:00Z',
    author_nickname: 'dj_kieran',
    location: DEMO_LOCATIONS['northLaine']
  },
  {
    id: 'demo-6',
    user_id: 'u-6',
    location_id: 'loc-3',
    type: 'photo',
    title: 'Pastel Beach Huts Row in Sunlight',
    media_url: 'https://images.unsplash.com/photo-1519046904884-53103b34b206?auto=format&fit=crop&w=600&q=80',
    letter_text: null,
    is_private: false,
    unlock_date: new Date(Date.now() - 86400000 * 5).toISOString(),
    created_at: '2026-11-08T09:40:00Z',
    author_nickname: 'elena_v',
    location: DEMO_LOCATIONS['hoveSeafront']
  },
  {
    id: 'demo-7',
    user_id: 'u-7',
    location_id: 'loc-1',
    type: 'video',
    title: 'Velodrome Cyclists Warmup (0:55)',
    media_url: 'https://images.unsplash.com/photo-1517649763962-0c623066013b?auto=format&fit=crop&w=600&q=80',
    letter_text: null,
    is_private: false,
    unlock_date: new Date(Date.now() - 86400000 * 6).toISOString(),
    created_at: '2026-11-07T16:15:00Z',
    author_nickname: 'velo_ben',
    location: DEMO_LOCATIONS['preston']
  },
  {
    id: 'demo-8',
    user_id: 'u-8',
    location_id: 'loc-2',
    type: 'letter',
    title: 'Unlocked: Bakery Queue Friendship',
    media_url: null,
    letter_text: 'Met my closest friend while waiting for cardamom buns on Gardner Street. Saving this spot in history so we never forget.',
    is_private: false,
    unlock_date: new Date(Date.now() - 86400000 * 7).toISOString(),
    created_at: '2026-10-28T08:30:00Z',
    author_nickname: 'nina_c',
    location: DEMO_LOCATIONS['northLaine']
  },
  {
    id: 'demo-9',
    user_id: 'u-9',
    location_id: 'loc-1',
    type: 'photo',
    title: 'Clock Tower Rain Reflection',
    media_url: 'https://images.unsplash.com/photo-1515694346937-94d85e41e6f0?auto=format&fit=crop&w=600&q=80',
    letter_text: null,
    is_private: false,
    unlock_date: new Date(Date.now() - 86400000 * 8).toISOString(),
    created_at: '2026-11-06T18:00:00Z',
    author_nickname: 'olena_k',
    location: DEMO_LOCATIONS['preston']
  },
  {
    id: 'demo-10',
    user_id: 'u-10',
    location_id: 'loc-3',
    type: 'photo',
    title: 'Regency Balcony Ironwork Detail',
    media_url: 'https://images.unsplash.com/photo-1513584684374-8bab748fbf90?auto=format&fit=crop&w=600&q=80',
    letter_text: null,
    is_private: false,
    unlock_date: new Date(Date.now() - 86400000 * 9).toISOString(),
    created_at: '2026-11-05T13:45:00Z',
    author_nickname: 'arch_tom',
    location: DEMO_LOCATIONS['hoveSeafront']
  },
  {
    id: 'demo-11',
    user_id: 'u-11',
    location_id: 'loc-2',
    type: 'photo',
    title: 'Espresso & Sketchbook at Trafalgar Corner',
    media_url: 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=600&q=80',
    letter_text: null,
    is_private: false,
    unlock_date: new Date(Date.now() - 86400000 * 10).toISOString(),
    created_at: '2026-11-04T10:10:00Z',
    author_nickname: 'maya_art',
    location: DEMO_LOCATIONS['northLaine']
  },
  {
    id: 'demo-12',
    user_id: 'u-12',
    location_id: 'loc-1',
    type: 'photo',
    title: 'Rotunda Cafe Morning Tea',
    media_url: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=600&q=80',
    letter_text: null,
    is_private: false,
    unlock_date: new Date(Date.now() - 86400000 * 11).toISOString(),
    created_at: '2026-11-03T09:15:00Z',
    author_nickname: 'sara_j',
    location: DEMO_LOCATIONS['preston']
  },
  {
    id: 'demo-13',
    user_id: 'u-13',
    location_id: 'loc-2',
    type: 'video',
    title: 'Street Guitarist on Sydney St (0:38)',
    media_url: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=600&q=80',
    letter_text: null,
    is_private: false,
    unlock_date: new Date(Date.now() - 86400000 * 12).toISOString(),
    created_at: '2026-11-02T15:00:00Z',
    author_nickname: 'folk_dan',
    location: DEMO_LOCATIONS['northLaine']
  },
  {
    id: 'demo-14',
    user_id: 'u-14',
    location_id: 'loc-3',
    type: 'letter',
    title: 'Unlocked: First Winter Swim',
    media_url: null,
    letter_text: 'Water was 11°C this morning off King Esplanade. Ten minutes in the sea resets everything.',
    is_private: false,
    unlock_date: new Date(Date.now() - 86400000 * 13).toISOString(),
    created_at: '2026-11-01T07:30:00Z',
    author_nickname: 'coldwater_jo',
    location: DEMO_LOCATIONS['hoveSeafront']
  },
  {
    id: 'demo-15',
    user_id: 'u-15',
    location_id: 'loc-1',
    type: 'photo',
    title: 'Golden Leaves on Ditchling Rd',
    media_url: 'https://images.unsplash.com/photo-1507783548227-544c3b8fc065?auto=format&fit=crop&w=600&q=80',
    letter_text: null,
    is_private: false,
    unlock_date: new Date(Date.now() - 86400000 * 14).toISOString(),
    created_at: '2026-10-30T16:40:00Z',
    author_nickname: 'kate_m',
    location: DEMO_LOCATIONS['preston']
  },
  {
    id: 'demo-16',
    user_id: 'u-16',
    location_id: 'loc-2',
    type: 'photo',
    title: 'Secondhand Bookshop Corner',
    media_url: 'https://images.unsplash.com/photo-1507842217343-583bb7270b66?auto=format&fit=crop&w=600&q=80',
    letter_text: null,
    is_private: false,
    unlock_date: new Date(Date.now() - 86400000 * 15).toISOString(),
    created_at: '2026-10-29T12:00:00Z',
    author_nickname: 'reader_leo',
    location: DEMO_LOCATIONS['northLaine']
  },
  {
    id: 'demo-17',
    user_id: 'u-17',
    location_id: 'loc-3',
    type: 'photo',
    title: 'Sunset Behind West Pier Skeleton',
    media_url: 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=600&q=80',
    letter_text: null,
    is_private: false,
    unlock_date: new Date(Date.now() - 86400000 * 16).toISOString(),
    created_at: '2026-10-27T17:25:00Z',
    author_nickname: 'dusk_anna',
    location: DEMO_LOCATIONS['hoveSeafront']
  },
  {
    id: 'demo-18',
    user_id: 'u-18',
    location_id: 'loc-1',
    type: 'photo',
    title: 'Chalk Wall & Ivy on the Border',
    media_url: 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=600&q=80',
    letter_text: null,
    is_private: false,
    unlock_date: new Date(Date.now() - 86400000 * 17).toISOString(),
    created_at: '2026-10-26T14:10:00Z',
    author_nickname: 'botanic_r',
    location: DEMO_LOCATIONS['preston']
  },
  {
    id: 'demo-19',
    user_id: 'u-19',
    location_id: 'loc-2',
    type: 'photo',
    title: 'Lanterns Above Bond Street at Dusk',
    media_url: 'https://images.unsplash.com/photo-1514924013411-cbf25faa35bb?auto=format&fit=crop&w=600&q=80',
    letter_text: null,
    is_private: false,
    unlock_date: new Date(Date.now() - 86400000 * 18).toISOString(),
    created_at: '2026-10-25T19:00:00Z',
    author_nickname: 'night_owl',
    location: DEMO_LOCATIONS['northLaine']
  },
  {
    id: 'demo-20',
    user_id: 'u-20',
    location_id: 'loc-1',
    type: 'photo',
    title: 'Tennis Courts at Twilight',
    media_url: 'https://images.unsplash.com/photo-1554068865-24cecd4e34b8?auto=format&fit=crop&w=600&q=80',
    letter_text: null,
    is_private: false,
    unlock_date: new Date(Date.now() - 86400000 * 19).toISOString(),
    created_at: '2026-10-24T18:15:00Z',
    author_nickname: 'ace_mark',
    location: DEMO_LOCATIONS['preston']
  },
  {
    id: 'demo-21',
    user_id: 'u-21',
    location_id: 'loc-2',
    type: 'photo',
    title: 'Fresh Flower Cart by the Clock',
    media_url: 'https://images.unsplash.com/photo-1490750967868-88aa4486c946?auto=format&fit=crop&w=600&q=80',
    letter_text: null,
    is_private: false,
    unlock_date: new Date(Date.now() - 86400000 * 20).toISOString(),
    created_at: '2026-10-23T11:45:00Z',
    author_nickname: 'flora_b',
    location: DEMO_LOCATIONS['northLaine']
  },
  {
    id: 'demo-22',
    user_id: 'u-22',
    location_id: 'loc-3',
    type: 'photo',
    title: 'Brunswick Square Gardens in Autumn',
    media_url: 'https://images.unsplash.com/photo-1466692476868-aef1dfb1e735?auto=format&fit=crop&w=600&q=80',
    letter_text: null,
    is_private: false,
    unlock_date: new Date(Date.now() - 86400000 * 21).toISOString(),
    created_at: '2026-10-22T13:30:00Z',
    author_nickname: 'olena_k',
    location: DEMO_LOCATIONS['hoveSeafront']
  },
  {
    id: 'demo-23',
    user_id: 'u-23',
    location_id: 'loc-2',
    type: 'photo',
    title: 'Cobbled Alley After Afternoon Shower',
    media_url: 'https://images.unsplash.com/photo-1477959858617-67f85cf4f1df?auto=format&fit=crop&w=600&q=80',
    letter_text: null,
    is_private: false,
    unlock_date: new Date(Date.now() - 86400000 * 22).toISOString(),
    created_at: '2026-10-21T15:40:00Z',
    author_nickname: 'puddle_j',
    location: DEMO_LOCATIONS['northLaine']
  },
  {
    id: 'demo-24',
    user_id: 'u-24',
    location_id: 'loc-1',
    type: 'photo',
    title: 'Rockery Waterfall Stone Path',
    media_url: 'https://images.unsplash.com/photo-1432405972618-c60b0225b8f9?auto=format&fit=crop&w=600&q=80',
    letter_text: null,
    is_private: false,
    unlock_date: new Date(Date.now() - 86400000 * 23).toISOString(),
    created_at: '2026-10-20T12:00:00Z',
    author_nickname: 'fern_g',
    location: DEMO_LOCATIONS['preston']
  },
  {
    id: 'demo-25',
    user_id: 'u-25',
    location_id: 'loc-2',
    type: 'letter',
    title: 'Unlocked: Note to Future Neighbors',
    media_url: null,
    letter_text: 'Keep supporting the independent ceramic shops and tiny cafes on Trafalgar Street—they are the heartbeat of this neighborhood.',
    is_private: false,
    unlock_date: new Date(Date.now() - 86400000 * 24).toISOString(),
    created_at: '2026-10-19T09:00:00Z',
    author_nickname: 'grace_t',
    location: DEMO_LOCATIONS['northLaine']
  }
];

const INITIAL_DEMO_COMMENTS: Record<string, CommentItem[]> = {
  'demo-1': [
    {
      id: 'c-1',
      memory_id: 'demo-1',
      user_id: 'u-comm-1',
      author_nickname: 'liam_uk',
      content: 'The early morning light through the ancient elms here at 8 AM is completely unmatched.',
      created_at: '2026-11-12T09:30:00Z'
    }
  ],
  'demo-3': [
    {
      id: 'c-2',
      memory_id: 'demo-3',
      user_id: 'u-comm-2',
      author_nickname: 'claire_h',
      content: 'I can almost hear the pebbles rolling on the shore from this video!',
      created_at: '2026-11-10T19:00:00Z'
    }
  ]
};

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
  readonly memories = signal<MemoryItem[]>(FULL_DEMO_25_MEMORIES);
  private demoComments: Record<string, CommentItem[]> = { ...INITIAL_DEMO_COMMENTS };
  private userLocalMemories: MemoryItem[] = [];
  private videoMediaCache = new Map<string, string>();
  private loadRequestSeq = 0;

  private hasAnyActiveFilter(filters: ActiveCanvasFilters): boolean {
    return Boolean(
      filters.locationId ||
        filters.country ||
        filters.city ||
        filters.district ||
        filters.date
    );
  }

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
      is_anonymous,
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
      is_anonymous,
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

    const buildQueries = (includeModerationColumns: boolean, includeAnonymousColumn: boolean) => {
      const plSelect = includeModerationColumns
        ? includeAnonymousColumn
          ? photoLetterSelect
          : photoLetterSelect.replace('is_anonymous,', '')
        : `
            id, user_id, location_id, type, title, media_url, letter_text,
            is_private, unlock_date, created_at, profiles(nickname), locations(*)
          `;
      const vSelect = includeModerationColumns
        ? includeAnonymousColumn
          ? videoMetadataSelect
          : videoMetadataSelect.replace('is_anonymous,', '')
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

    let [plRes, vRes] = await buildQueries(true, true);

    const isMissingAnonymousError = (err: any) =>
      err && (err.message?.includes('is_anonymous') || err.code === '42703');

    if (isMissingAnonymousError(plRes.error) || isMissingAnonymousError(vRes.error)) {
      [plRes, vRes] = await buildQueries(true, false);
    }

    const isMissingColumnError = (err: any) =>
      err &&
      (err.message?.includes('captured_at') ||
        err.message?.includes('moderation_status') ||
        err.code === '42703');

    if (isMissingColumnError(plRes.error) || isMissingColumnError(vRes.error)) {
      [plRes, vRes] = await buildQueries(false, false);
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
            is_anonymous: Boolean(row.is_anonymous),
            unlock_date: row.unlock_date,
            created_at: row.created_at,
            captured_at: row.captured_at || null,
            moderation_status: row.moderation_status || 'approved',
            moderation_reason: row.moderation_reason || null,
            moderated_at: row.moderated_at || null,
            author_nickname: row.is_anonymous ? 'Anonymous' : (row.profiles?.nickname || 'Anonymous Neighbor'),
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

        // Strictly filter real memories for the active location/date
        const realFiltered = combined.filter((item) => this.matchesActiveFilters(item, filters));

        // Global view (no location or date selected): show all 25 cards, padding with curated demo
        // cards only until 25 real user memories exist.
        // Filtered view (specific location or date selected): show ONLY real memories from that
        // exact selection (0 -> empty state, 2 -> exactly 2, never padded with demo cards).
        const hasFilter = this.hasAnyActiveFilter(filters);
        const result = hasFilter
          ? realFiltered.slice(0, 25)
          : [
              ...realFiltered,
              ...FULL_DEMO_25_MEMORIES.filter((d) => !realFiltered.some((r) => r.title === d.title))
            ].slice(0, 25);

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

    const hasFilter = this.hasAnyActiveFilter(filters);
    const realLocalMatches = this.userLocalMemories.filter(
      (lm) =>
        !lm.is_private &&
        (!lm.moderation_status || lm.moderation_status === 'approved') &&
        this.matchesActiveFilters(lm, filters)
    );

    const fallbackResult = hasFilter
      ? realLocalMatches.slice(0, 25)
      : [
          ...realLocalMatches,
          ...FULL_DEMO_25_MEMORIES.filter((d) => !realLocalMatches.some((r) => r.title === d.title))
        ].slice(0, 25);

    this.memories.set(fallbackResult);
    this.boardState.canvasCards.set(fallbackResult);
    this.isLoading.set(false);
    return fallbackResult;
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
      return this.demoComments[memoryId] || [];
    } catch {
      return this.demoComments[memoryId] || [];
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

    const mockComment: CommentItem = {
      id: 'c-' + Date.now(),
      memory_id: memoryId,
      user_id: user.id,
      content: trimmed,
      created_at: new Date().toISOString(),
      moderation_status: 'approved',
      author_nickname: user.nickname
    };

    if (!this.demoComments[memoryId]) {
      this.demoComments[memoryId] = [];
    }
    this.demoComments[memoryId].push(mockComment);
    return { success: true, comment: mockComment, moderationStatus: 'approved' };
  }

  async createMemory(params: {
    location: LocationPin;
    type: 'photo' | 'video' | 'letter';
    title: string;
    mediaUrl?: string | null;
    letterText?: string | null;
    isPrivate?: boolean;
    isAnonymous?: boolean;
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
        is_anonymous: !!params.isAnonymous,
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
          is_anonymous,
          unlock_date,
          created_at,
          captured_at
        `)
        .single();

      // Gracefully retry without is_anonymous if column is not yet migrated in Supabase
      if (insertResult.error && (insertResult.error.message?.includes('is_anonymous') || insertResult.error.code === '42703')) {
        delete insertPayload['is_anonymous'];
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
            created_at,
            captured_at
          `)
          .single();
      }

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

      const isAnonymous = Boolean(data.is_anonymous ?? params.isAnonymous);
      const newItem: MemoryItem = {
        id: data.id,
        user_id: data.user_id,
        location_id: data.location_id,
        type: data.type,
        title: data.title,
        media_url: modResult.r2Purged ? null : data.media_url,
        letter_text: data.letter_text,
        is_private: data.is_private,
        is_anonymous: isAnonymous,
        unlock_date: data.unlock_date,
        created_at: data.created_at,
        captured_at: data.captured_at || params.capturedAt || null,
        moderation_status: modResult.status,
        moderation_reason: modResult.reason ?? null,
        author_nickname: isAnonymous ? 'Anonymous' : user.nickname,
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
          is_anonymous: Boolean(d.is_anonymous),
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
        .select('id, title, location_id, is_private, is_anonymous, unlock_date, created_at, moderation_status, moderation_reason, locations(district, city)')
        .eq('user_id', user.id)
        .eq('type', 'letter')
        .gt('unlock_date', new Date().toISOString())
        .order('unlock_date', { ascending: true });

      if (dbQuery.error && (dbQuery.error.message?.includes('is_anonymous') || dbQuery.error.message?.includes('moderation_status') || dbQuery.error.code === '42703')) {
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
          is_anonymous: Boolean(d.is_anonymous),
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
        is_anonymous: Boolean(m.is_anonymous),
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
          is_anonymous: Boolean(d.is_anonymous),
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
   * Re-runs server-side AI safety verification for a user's pending memory.
   */
  async retryPendingModeration(
    memoryId: string
  ): Promise<{
    success: boolean;
    status: ModerationStatus;
    reason?: string | null;
    r2Purged?: boolean;
    error?: string | null;
  }> {
    const user = this.auth.currentUser();
    if (!user) {
      return { success: false, status: 'pending', error: 'User is not authenticated.' };
    }
    if (!isValidUUID(memoryId)) {
      return { success: false, status: 'pending', error: 'Invalid memory ID.' };
    }

    const modResult = await this.moderation.moderateItem('memory', memoryId, 1);

    if (modResult.approved) {
      this.userLocalMemories = this.userLocalMemories.map((m) =>
        m.id === memoryId ? { ...m, moderation_status: 'approved', moderation_reason: null } : m
      );
      await this.loadCanvasMemories();
      await this.boardState.refreshPlatformCounters();
      await this.boardState.refreshLockedLettersCount();
      this.boardState.triggerPinsRefresh();
      return { success: true, status: 'approved', reason: null, error: null };
    }

    if (modResult.status === 'rejected') {
      this.userLocalMemories = this.userLocalMemories.map((m) =>
        m.id === memoryId
          ? {
              ...m,
              moderation_status: 'rejected',
              moderation_reason: modResult.reason ?? null,
              media_url: modResult.r2Purged ? null : m.media_url
            }
          : m
      );
      return {
        success: false,
        status: 'rejected',
        reason: modResult.reason ?? null,
        r2Purged: Boolean(modResult.r2Purged),
        error: modResult.reason || this.moderation.formatFriendlyReason('policy_violation')
      };
    }

    return {
      success: false,
      status: modResult.status,
      reason: modResult.reason ?? null,
      error: modResult.error || 'Safety check could not be completed right now.'
    };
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
