import { LocationPin } from '../models/memory.model';

/**
 * Formats a concise, deduplicated location label:
 * - { district: 'Preston Park', city: 'Brighton', country: 'United Kingdom' } -> 'Preston Park, Brighton'
 * - { district: 'Jetětice', city: 'Jetětice', country: 'Czech Republic' } -> 'Jetětice, Czech Republic'
 * - { district: '', city: 'Kyiv', country: 'Ukraine' } -> 'Kyiv, Ukraine'
 */
export function formatLocationLabel(loc?: Partial<LocationPin> | null): string {
  if (!loc) return 'Neighbourhood Archive';

  const district = (loc.district || '').trim();
  const city = (loc.city || '').trim();
  const country = (loc.country || '').trim();

  const parts: string[] = [];
  const pushUnique = (val: string) => {
    if (!val) return;
    if (!parts.some((p) => p.toLowerCase() === val.toLowerCase())) {
      parts.push(val);
    }
  };

  pushUnique(district);
  pushUnique(city);

  // If district and city collapsed into a single name (e.g. a small village), include country for clarity
  if (parts.length < 2) {
    pushUnique(country);
  }

  return parts.join(', ') || 'Neighbourhood Archive';
}

/**
 * Formats secondary location context (City, Country) without duplicating the primary district title.
 */
export function formatLocationSubtitle(loc?: Partial<LocationPin> | null): string {
  if (!loc) return '';

  const district = (loc.district || '').trim().toLowerCase();
  const city = (loc.city || '').trim();
  const country = (loc.country || '').trim();

  const parts: string[] = [];
  if (city && city.toLowerCase() !== district) {
    parts.push(city);
  }
  if (country && !parts.some((p) => p.toLowerCase() === country.toLowerCase())) {
    parts.push(country);
  }

  return parts.join(', ');
}

/**
 * Normalizes a location into a deduplication key for matching pins across duplicate DB rows.
 */
export function normalizeLocationKey(loc?: Partial<LocationPin> | null): string {
  if (!loc) return '';
  const country = (loc.country || '').trim().toLowerCase();
  const city = (loc.city || '').trim().toLowerCase();
  const district = (loc.district || '').trim().toLowerCase();
  return `${country}_${city}_${district}`;
}

/**
 * Builds a privacy-safe external Google Maps URL using the neighbourhood/city/country name
 * (never exposing exact backyard/house GPS precision). Falls back to ~1 km rounded coordinates
 * only if no place name is available.
 */
export function buildExternalMapsUrl(loc?: Partial<LocationPin> | null): string | null {
  if (!loc) return null;

  const parts: string[] = [];
  for (const raw of [loc.district, loc.city, loc.country]) {
    const val = (raw || '').trim();
    if (val && !parts.some((p) => p.toLowerCase() === val.toLowerCase())) {
      parts.push(val);
    }
  }

  if (parts.length > 0) {
    const query = parts.join(', ');
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
  }

  if (
    typeof loc.lat === 'number' &&
    typeof loc.lng === 'number' &&
    isFinite(loc.lat) &&
    isFinite(loc.lng) &&
    (Math.abs(loc.lat) > 0.0001 || Math.abs(loc.lng) > 0.0001)
  ) {
    // Round to 2 decimals (~1.1 km radius) to protect contributor privacy
    const roundedQuery = `${loc.lat.toFixed(2)},${loc.lng.toFixed(2)}`;
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(roundedQuery)}`;
  }

  return null;
}

/**
 * Escapes user-provided strings for safe insertion into MapLibre popup HTML.
 */
export function escapeHtml(raw?: string | null): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
