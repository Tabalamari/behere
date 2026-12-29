import {
  Component,
  ElementRef,
  Inject,
  NgZone,
  OnDestroy,
  OnInit,
  AfterViewInit,
  PLATFORM_ID,
  ViewChild,
  effect,
  inject,
  signal
} from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import * as maplibregl from 'maplibre-gl';
import { BoardStateService } from '../../../core/services/board-state.service';
import { SupabaseService } from '../../../core/services/supabase.service';
import { LocationPin } from '../../../core/models/memory.model';
import { KNOWN_DISTRICT_COORDINATES } from '../../../core/constants/geo-data';
import { environment } from '../../../../environments/environment';
import {
  buildExternalMapsUrl,
  escapeHtml,
  formatLocationLabel,
  formatLocationSubtitle,
  normalizeLocationKey
} from '../../../core/utils/location-display.util';

// Warm, elegant CARTO Voyager tiles matching Be HERE terracotta aesthetic (requires CARTO Basemaps API key)
function createCartoVoyagerStyle(apiKey: string): maplibregl.StyleSpecification {
  const keyParam = `?key=${encodeURIComponent(apiKey)}`;
  return {
    version: 8,
    sources: {
      'carto-voyager': {
        type: 'raster',
        tiles: [
          `https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}@2x.png${keyParam}`
        ],
        tileSize: 256,
        attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a> contributors, © <a href="https://carto.com/attributions" target="_blank">CARTO</a>'
      }
    },
    layers: [
      {
        id: 'carto-voyager-layer',
        type: 'raster',
        source: 'carto-voyager',
        minzoom: 0,
        maxzoom: 20
      }
    ]
  };
}

// OpenStreetMap standard raster style fallback
const OSM_FALLBACK_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {
    'osm-tiles': {
      type: 'raster',
      tiles: [
        'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
      ],
      tileSize: 256,
      attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a> contributors'
    }
  },
  layers: [
    {
      id: 'osm-tiles-layer',
      type: 'raster',
      source: 'osm-tiles',
      minzoom: 0,
      maxzoom: 19
    }
  ]
};

@Component({
  selector: 'app-mapbox-view',
  standalone: true,
  imports: [CommonModule],
  template: `
    <section
      #mapSection
      id="neighbourhood-map"
      class="w-full bh-surface rounded-3xl overflow-hidden flex flex-col transition-shadow duration-500"
      [ngClass]="isMapHighlighted() ? 'ring-2 ring-[#B84E29]/45 shadow-lg' : ''">
      <!-- Section Header -->
      <div class="px-4 sm:px-5 py-3.5 bg-[#FBECCC]/75 border-b border-[#E2C698]/80 flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2.5">
          <div class="w-8 h-8 rounded-xl bg-[#F5E6DF] text-[#B84E29] flex items-center justify-center shrink-0">
            <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.85">
              <path stroke-linecap="round" stroke-linejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
              <path stroke-linecap="round" stroke-linejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
            </svg>
          </div>
          <h3 class="font-serif-display text-base sm:text-[18px] leading-none text-[#1E1B18]">
            Neighbourhood Map
          </h3>
        </div>
        <div class="flex items-center gap-2.5 text-xs text-[#6D655C] flex-wrap">
          @if (boardState.selectedLocation(); as loc) {
            <span class="bg-[#F5E6DF] text-[#9E3F1E] border border-[#B84E29]/20 px-3 py-1 rounded-full font-medium flex items-center gap-1.5">
              <span class="w-1.5 h-1.5 rounded-full bg-[#B84E29]"></span>
              {{ formatLocLabel(loc) }}
            </span>
            @if (getMapsUrl(loc); as mapsUrl) {
              <a
                [href]="mapsUrl"
                target="_blank"
                rel="noopener noreferrer"
                title="Open in Google Maps"
                class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FFFDF9] border border-[#DFD5C8] hover:border-[#B84E29]/50 text-[#1E1B18] hover:text-[#B84E29] text-[11px] font-medium transition">
                <span>Google Maps</span>
                <svg class="w-3 h-3" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6M15 3h6v6M10 14L21 3" />
                </svg>
              </a>
            }
            <button
              type="button"
              (click)="resetSelection()"
              class="text-[#6D655C] hover:text-[#B84E29] underline underline-offset-2 text-[11px] font-medium transition cursor-pointer"
            >
              Reset view
            </button>
          } @else {
            <span class="text-[#6D655C] text-xs">Select a neighbourhood pin to filter the archive</span>
          }
        </div>
      </div>

      <!-- Map Container -->
      <div class="relative w-full h-[360px] sm:h-[420px] bg-[#F3EDE3]">
        <!-- WebGL Map container -->
        <div #mapContainer class="w-full h-full min-h-[360px]"></div>

        <!-- Available Districts Quick Bar -->
        <div class="absolute bottom-3 left-3 z-10 flex flex-wrap items-center gap-1.5 max-w-[calc(100%-110px)] pointer-events-auto">
          @for (pin of activePins(); track pin.id) {
            <button
              type="button"
              (click)="onPinClick(pin)"
              class="px-3 py-1.5 rounded-full text-[11px] font-medium transition flex items-center gap-1.5 shadow-sm border backdrop-blur-md cursor-pointer"
              [ngClass]="boardState.selectedLocation()?.id === pin.id
                ? 'bg-[#B84E29] text-white border-[#B84E29] ring-2 ring-[#B84E29]/25'
                : 'bg-[#FDF0D6]/95 text-[#1E1B18] border-[#DFC293] hover:border-[#B84E29]/60 hover:bg-[#FDF0D6]'"
            >
              <span
                class="w-1.5 h-1.5 rounded-full shrink-0"
                [ngClass]="boardState.selectedLocation()?.id === pin.id ? 'bg-white' : 'bg-[#B84E29]'"></span>
              <span>{{ pin.district }}</span>
            </button>
          }
        </div>
      </div>
    </section>
  `,
  styles: [`
    :host {
      display: block;
      width: 100%;
    }
    .maplibregl-map, .mapboxgl-map {
      width: 100% !important;
      height: 100% !important;
      min-height: 360px !important;
    }
  `]
})
export class MapboxViewComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('mapSection', { static: false }) mapSection?: ElementRef<HTMLElement>;
  @ViewChild('mapContainer', { static: false }) mapContainer!: ElementRef<HTMLDivElement>;

  readonly boardState = inject(BoardStateService);
  private supabase = inject(SupabaseService);
  private ngZone = inject(NgZone);

  private map: maplibregl.Map | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private markersMap = new Map<string, maplibregl.Marker>();
  private markersByKey = new Map<string, maplibregl.Marker>();
  private highlightTimer: ReturnType<typeof setTimeout> | null = null;
  readonly activePins = signal<LocationPin[]>([]);
  readonly isMapHighlighted = signal<boolean>(false);

  formatLocLabel(loc: LocationPin): string {
    return formatLocationLabel(loc);
  }

  getMapsUrl(loc: LocationPin): string | null {
    return buildExternalMapsUrl(loc);
  }

  constructor(@Inject(PLATFORM_ID) private platformId: object) {
    // Bidirectional reactive camera flyTo synchronization
    effect(() => {
      const selected = this.boardState.selectedLocation();
      if (selected && this.map && selected.lat && selected.lng && (selected.lat !== 0 || selected.lng !== 0)) {
        this.map.flyTo({
          center: [selected.lng, selected.lat],
          zoom: 13.5,
          speed: 1.2,
          curve: 1.42,
          essential: true
        });
      }
    });

    // Explicit jump-to-map requests from memory modal: smooth scroll, flyTo, open popup, pulse ring
    effect(() => {
      const req = this.boardState.mapFocusRequest();
      if (req && isPlatformBrowser(this.platformId)) {
        this.focusLocationFromRequest(req.location);
        // Consume one-shot focus request so navigating back from /cabinet never replays scroll
        queueMicrotask(() => {
          if (this.boardState.mapFocusRequest()?.nonce === req.nonce) {
            this.boardState.mapFocusRequest.set(null);
          }
        });
      }
    });

    // Reactive pin refresh when new memories/locations are added
    effect(() => {
      this.boardState.districtPinsRefreshTrigger();
      if (isPlatformBrowser(this.platformId)) {
        this.loadDistrictPins();
      }
    });
  }

  ngOnInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      this.loadDistrictPins();
    }
  }

  ngAfterViewInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      this.initResilientMap();
    }
  }

  ngOnDestroy(): void {
    if (this.highlightTimer) {
      clearTimeout(this.highlightTimer);
      this.highlightTimer = null;
    }
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
    if (this.map) {
      this.map.remove();
      this.map = null;
    }
  }

  /**
   * Initializes MapLibre GL map with free CARTO Voyager raster layer and OSM fallback
   */
  private initResilientMap(): void {
    this.ngZone.runOutsideAngular(() => {
      try {
        const defaultCenter: [number, number] = [-0.142, 50.835]; // Brighton center
        const cartoKey = environment.cartoApiKey.trim();
        const initialStyle = cartoKey ? createCartoVoyagerStyle(cartoKey) : OSM_FALLBACK_STYLE;

        const mapInstance = new maplibregl.Map({
          container: this.mapContainer.nativeElement,
          style: initialStyle,
          center: defaultCenter,
          zoom: 12
        });

        this.map = mapInstance;

        mapInstance.addControl(new maplibregl.NavigationControl({ showCompass: true }), 'top-right');

        let fallbackTriggered = !cartoKey;
        mapInstance.on('error', () => {
          if (!fallbackTriggered) {
            fallbackTriggered = true;
            try {
              mapInstance.setStyle(OSM_FALLBACK_STYLE);
            } catch (err) {
              console.warn('Map fallback error:', err);
            }
          }
        });

        mapInstance.on('load', () => {
          mapInstance.resize();
          this.renderMapboxMarkers();
        });

        // Ensure canvas recalculates size after layout settling
        setTimeout(() => mapInstance.resize(), 300);
        setTimeout(() => mapInstance.resize(), 800);

        if (typeof ResizeObserver !== 'undefined' && this.mapContainer?.nativeElement) {
          this.resizeObserver = new ResizeObserver(() => {
            mapInstance.resize();
          });
          this.resizeObserver.observe(this.mapContainer.nativeElement);
        }
      } catch (err) {
        console.warn('MapLibre initialization error:', err);
      }
    });
  }

  /**
   * Fetches district locations that have at least one memory and resolves true global coordinates
   */
  async loadDistrictPins(): Promise<void> {
    try {
      const { data, error } = await this.supabase.client
        .from('locations')
        .select('*');

      let rawPins: LocationPin[] = [];

      if (!error && data && data.length > 0) {
        rawPins = data as LocationPin[];
      }

      // Deduplicate by district + city and ensure true global coordinates
      const seen = new Set<string>();
      const resolvedPins: LocationPin[] = [];

      for (const pin of rawPins) {
        const cleanCountry = (pin.country || '').trim().toLowerCase();
        const cleanCity = (pin.city || '').trim().toLowerCase();
        const cleanDist = (pin.district || '').trim().toLowerCase();
        const key = `${cleanCountry}_${cleanCity}_${cleanDist}`;
        if (seen.has(key)) continue;
        seen.add(key);

        let lat = pin.lat;
        let lng = pin.lng;

        // Check if known district coordinates can correct overlapping Preston Park defaults or (0,0)
        if (KNOWN_DISTRICT_COORDINATES[cleanDist]) {
          const known = KNOWN_DISTRICT_COORDINATES[cleanDist];
          const isAtDefaultPreston = Math.abs(lat - 50.8409) < 0.001 && Math.abs(lng - (-0.1472)) < 0.001;
          const isAtZero = Math.abs(lat) < 0.0001 && Math.abs(lng) < 0.0001;
          if ((isAtDefaultPreston && cleanDist !== 'preston park') || isAtZero) {
            lat = known.lat;
            lng = known.lng;
          }
        }

        resolvedPins.push({
          ...pin,
          lat,
          lng
        });
      }

      this.activePins.set(resolvedPins);

      if (this.map) {
        this.renderMapboxMarkers();
      }
    } catch {
      // Offline fallback
    }
  }

  private renderMapboxMarkers(): void {
    const currentMap = this.map;
    if (!currentMap) return;

    // Clear existing
    this.markersMap.forEach((m) => m.remove());
    this.markersMap.clear();
    this.markersByKey.clear();

    const pins = this.activePins();

    this.ngZone.runOutsideAngular(() => {
      for (const pin of pins) {
        // Custom minimalist editorial SVG pin marker
        const el = document.createElement('div');
        el.className = 'bh-custom-map-pin';
        el.style.width = '34px';
        el.style.height = '34px';
        el.style.borderRadius = '50%';
        el.style.backgroundColor = '#B84E29';
        el.style.border = '2.5px solid #FFFDF9';
        el.style.boxShadow = '0 6px 16px rgba(184, 78, 41, 0.36), 0 0 0 4px rgba(184, 78, 41, 0.14)';
        el.style.cursor = 'pointer';
        el.style.display = 'flex';
        el.style.alignItems = 'center';
        el.style.justifyContent = 'center';
        el.style.color = '#FFFDF9';
        el.style.zIndex = '15';
        el.innerHTML = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z"/><circle cx="12" cy="10" r="3"/></svg>`;

        // Marker click returns to Angular zone
        el.addEventListener('click', () => {
          this.ngZone.run(() => {
            this.onPinClick(pin);
          });
        });

        const safeTitle = escapeHtml(pin.district || pin.city || 'Neighbourhood');
        const safeSub = escapeHtml(formatLocationSubtitle(pin));
        const mapsUrl = buildExternalMapsUrl(pin);
        const mapsLinkHtml = mapsUrl
          ? `<a href="${escapeHtml(mapsUrl)}" target="_blank" rel="noopener noreferrer" style="display: inline-flex; align-items: center; gap: 4px; margin-top: 7px; font-size: 11px; font-weight: 600; color: #B84E29; text-decoration: none;">Open in Google Maps ↗</a>`
          : '';

        const popup = new maplibregl.Popup({ offset: 22 }).setHTML(`
          <div style="font-family: 'Plus Jakarta Sans', sans-serif; padding: 6px 8px;">
            <strong style="font-family: 'Monoton', 'Poiret One', Georgia, sans-serif; font-size: 16px; font-weight: 400; letter-spacing: 0.04em; color: #1E1B18; display: block; line-height: 1.2; margin-bottom: 2px;">${safeTitle}</strong>
            ${safeSub ? `<div style="font-size: 11px; color: #6D655C;">${safeSub}</div>` : ''}
            ${mapsLinkHtml}
          </div>
        `);

        const marker = new maplibregl.Marker({ element: el })
          .setLngLat([pin.lng, pin.lat])
          .setPopup(popup)
          .addTo(currentMap);

        this.markersMap.set(pin.id, marker);
        const key = normalizeLocationKey(pin);
        if (key && !this.markersByKey.has(key)) {
          this.markersByKey.set(key, marker);
        }
      }

      // Fit bounds to show all pins only when no specific location is currently focused
      if (pins.length > 0 && !this.boardState.selectedLocation()) {
        const bounds = new maplibregl.LngLatBounds();
        pins.forEach((p) => bounds.extend([p.lng, p.lat]));
        currentMap.fitBounds(bounds, { padding: 60, maxZoom: 13 });
      }
    });
  }

  private focusLocationFromRequest(target: LocationPin): void {
    // 1. Smoothly scroll to the Neighbourhood Map section once modal closes
    setTimeout(() => {
      this.mapSection?.nativeElement.scrollIntoView({
        behavior: 'smooth',
        block: 'center'
      });
    }, 60);

    // 2. Pulse highlight ring gently so user's eye tracks the map
    this.isMapHighlighted.set(true);
    if (this.highlightTimer) clearTimeout(this.highlightTimer);
    this.highlightTimer = setTimeout(() => {
      this.isMapHighlighted.set(false);
    }, 1500);

    // 3. Find matching pin & marker (by id or normalized district/city/country key)
    const targetKey = normalizeLocationKey(target);
    const matchedPin =
      this.activePins().find((p) => p.id === target.id) ||
      this.activePins().find((p) => normalizeLocationKey(p) === targetKey);
    const matchedMarker =
      this.markersMap.get(target.id) ||
      (targetKey ? this.markersByKey.get(targetKey) : undefined);

    const lat = matchedPin?.lat ?? target.lat;
    const lng = matchedPin?.lng ?? target.lng;

    if (this.map && lat && lng && (Math.abs(lat) > 0.0001 || Math.abs(lng) > 0.0001)) {
      this.ngZone.runOutsideAngular(() => {
        // Close any other open popups first
        this.markersMap.forEach((m) => {
          if (m !== matchedMarker && m.getPopup()?.isOpen()) {
            m.togglePopup();
          }
        });

        this.map!.flyTo({
          center: [lng, lat],
          zoom: 13.5,
          essential: true,
          duration: 950
        });

        if (matchedMarker && !matchedMarker.getPopup()?.isOpen()) {
          matchedMarker.togglePopup();
        }
      });
    }
  }

  onPinClick(pin: LocationPin): void {
    this.boardState.setSelectedLocation(pin);
    if (this.map && pin.lat && pin.lng && (pin.lat !== 0 || pin.lng !== 0)) {
      this.map.flyTo({
        center: [pin.lng, pin.lat],
        zoom: 13.5,
        essential: true,
        duration: 1000
      });
    }
  }

  resetSelection(): void {
    this.boardState.clearLocation();
    if (this.map && this.activePins().length > 0) {
      const bounds = new maplibregl.LngLatBounds();
      this.activePins().forEach((p) => bounds.extend([p.lng, p.lat]));
      this.map.fitBounds(bounds, { padding: 60, maxZoom: 13 });
    }
  }
}
