import {
  Component,
  AfterViewInit,
  OnDestroy,
  ElementRef,
  ViewChild,
  inject,
  signal,
  computed,
  effect
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { BoardStateService } from '../../../core/services/board-state.service';
import { MemoryService } from '../../../core/services/memory.service';
import { AuthService } from '../../../core/services/auth.service';
import { AuthModalService } from '../../../core/services/auth-modal.service';
import { OverpassGeoService } from '../../../core/services/overpass-geo.service';
import { requireAuth } from '../../../core/guards/guest-prompt.guard';
import { LocationPin, MemoryItem, CommentItem, ModerationTargetType } from '../../../core/models/memory.model';
import { ReportModalComponent } from '../report-modal/report-modal.component';
import { buildExternalMapsUrl, formatLocationLabel } from '../../../core/utils/location-display.util';

interface JustifiedTile {
  item: MemoryItem;
  widthPx: number;
  heightPx: number;
  ratio: number;
  rotate: number;
  offsetX: number;
  offsetY: number;
  zIndex: number;
}

interface JustifiedRow {
  rowIndex: number;
  heightPx: number;
  isFullWidth: boolean;
  tiles: JustifiedTile[];
}

@Component({
  selector: 'app-collage-canvas',
  standalone: true,
  imports: [CommonModule, FormsModule, ReportModalComponent],
  template: `
    <section class="space-y-2.5">
      <!-- CANVAS HEADER BAR -->
      <div class="flex flex-wrap items-center justify-between gap-2 px-0.5">
        <div class="flex items-center gap-2.5 flex-wrap">
          <span class="w-2 h-2 rounded-full bg-[#B84E29]"></span>
          <h2 class="font-serif-display text-base sm:text-[18px] text-[#1E1B18] leading-tight flex items-baseline gap-2 flex-wrap">
            <span>{{ archiveScopeTitle() }}</span>
            <span class="font-sans text-xs sm:text-[13px] text-[#4A3B2B] font-medium">
              · {{ memoryCountLabel() }}
            </span>
          </h2>
        </div>
        <div class="flex items-center gap-2.5">
          @if (visibleMemories().length > 0) {
            <span class="text-[11px] text-[#4E3E2D] font-medium select-none hidden sm:inline">
              Hover to lift · Click to open
            </span>
          }
          <button
            type="button"
            (click)="refreshBoard()"
            [disabled]="memoryService.isLoading()"
            title="Refresh live memories"
            class="px-3 py-1 rounded-full border border-[#DFC293] bg-[#FDF0D6]/88 hover:bg-[#F7E2BC] hover:border-[#B84E29] text-[11px] font-medium text-[#4A3724] hover:text-[#1E1B18] transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shadow-2xs">
            <svg class="w-3 h-3" [class.animate-spin]="memoryService.isLoading()" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" d="M23 4v6h-6M1 20v-6h6" />
              <path stroke-linecap="round" stroke-linejoin="round" d="M3.51 9a9 9 0 0114.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0020.49 15" />
            </svg>
            <span>Refresh</span>
          </button>
        </div>
      </div>

      @if (memoryService.loadError(); as errMsg) {
        <div class="flex items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-amber-50/90 border border-amber-200 text-xs text-amber-900">
          <span>{{ errMsg }}</span>
          <button
            type="button"
            (click)="refreshBoard()"
            class="px-3 py-1 rounded-full bg-white border border-amber-300 text-amber-900 hover:bg-amber-100 text-[11px] font-semibold cursor-pointer shrink-0">
            Retry
          </button>
        </div>
      }

      <!-- JUSTIFIED ASPECT-RATIO ARCHIVAL GALLERY BOARD -->
      <div
        #collageContainer
        class="bh-canvas-board relative w-full rounded-3xl border border-[#DFC293]/90 overflow-visible select-none p-4 sm:p-5"
        [ngClass]="visibleMemories().length === 0 ? 'min-h-[300px] sm:min-h-[340px]' : ''">

        <!-- Subtle Museum Pinboard Dot Texture -->
        <div class="absolute inset-0 rounded-3xl overflow-hidden opacity-[0.11] pointer-events-none"
             style="background-image: radial-gradient(#574F47 0.9px, transparent 0.9px); background-size: 26px 26px;">
        </div>

        @if (memoryService.isLoading()) {
          <div class="absolute inset-0 rounded-3xl flex items-center justify-center bg-[#FAF6F0]/55 backdrop-blur-xs z-40">
            <div class="flex items-center gap-2.5 px-4 py-2.5 rounded-full bg-[#FFFDF9] border border-[#E6DDD2] shadow-lg text-xs font-medium text-[#1E1B18]">
              <span class="w-3.5 h-3.5 border-2 border-[#B84E29] border-t-transparent rounded-full animate-spin"></span>
              <span>Loading archive...</span>
            </div>
          </div>
        }

        @if (!memoryService.isLoading() && visibleMemories().length === 0) {
          <!-- Editorial Empty State (No real memories for this location/filter) -->
          <div class="relative min-h-[270px] sm:min-h-[300px] flex flex-col items-center justify-center p-4 text-center z-10">
            <div class="max-w-sm bg-[#FFFDF9]/90 backdrop-blur-xs border border-[#E6DDD2] rounded-3xl px-6 py-7 shadow-sm space-y-3">
              <div class="w-11 h-11 rounded-2xl bg-[#F5E6DF] text-[#B84E29] flex items-center justify-center mx-auto">
                <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z" />
                  <circle cx="12" cy="13" r="4" />
                </svg>
              </div>
              <h3 class="font-serif-display text-lg sm:text-xl leading-tight text-[#1E1B18]">
                @if (hasActiveLocationFilter()) {
                  No memories in {{ activeLocationLabel() }} yet
                } @else if (boardState.filterDate()) {
                  No memories recorded for this date
                } @else {
                  No memories in the archive yet
                }
              </h3>
              <p class="text-xs text-[#6D655C] leading-relaxed">
                Real community photos, videos and time-capsule letters will appear here as soon as someone shares a memory.
              </p>
              @if (hasActiveFilters()) {
                <button
                  type="button"
                  (click)="resetBoardFilters()"
                  class="bh-btn-lift inline-flex items-center gap-1.5 mt-1 px-4 py-2 rounded-full bg-[#1E1B18] hover:bg-[#35302B] text-[#FFFDF9] text-xs font-medium cursor-pointer">
                  <span>Show all locations</span>
                </button>
              }
            </div>
          </div>
        } @else {
          <!-- Justified Natural-Aspect-Ratio Rows (0..25 items) -->
          <div class="relative z-10 flex flex-col" [style.gap.px]="tileGapPx()">
            @for (row of justifiedRows(); track row.rowIndex) {
              <div
                class="flex items-stretch w-full overflow-visible"
                [style.gap.px]="tileGapPx()">
                @for (tile of row.tiles; track tile.item.id) {
                  <div
                    (click)="onCardClick(tile.item)"
                    [style.width.px]="tile.widthPx"
                    [style.height.px]="tile.heightPx"
                    [style.flex]="row.isFullWidth ? tile.ratio + ' 1 0%' : '0 0 ' + tile.widthPx + 'px'"
                    [style.--tile-rotate]="tile.rotate + 'deg'"
                    [style.--tile-x]="tile.offsetX + 'px'"
                    [style.--tile-y]="tile.offsetY + 'px'"
                    [style.--tile-z]="tile.zIndex"
                    [class.bh-tile-focused]="focusedCardId() === tile.item.id"
                    [class.border-[#B84E29]]="focusedCardId() === tile.item.id"
                    class="bh-justified-tile rounded-xl border border-[#E6DDD2] bg-[#FFFDF9] cursor-pointer hover:border-[#B84E29]/65 flex flex-col group overflow-hidden p-1 sm:p-1.5">

                    @if (tile.item.type === 'letter') {
                      <!-- Vintage Stationery Letter Card -->
                      <div class="w-full h-full rounded-[7px] bg-[#FCF9F2] border border-[#E8DFD1] p-2 sm:p-2.5 flex flex-col justify-between overflow-hidden relative">
                        @if (isSealed(tile.item)) {
                          <!-- SEALED TIME CAPSULE CARD -->
                          <div class="flex items-center justify-between text-[8px] sm:text-[10px] font-semibold text-[#8F3A1C] tracking-wide uppercase">
                            <span class="flex items-center gap-1">
                              <svg class="w-3 h-3" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                                <rect x="5" y="11" width="14" height="10" rx="2" />
                                <path stroke-linecap="round" d="M8 11V7a4 4 0 018 0v4" />
                              </svg>
                              <span>Sealed</span>
                            </span>
                            <span class="truncate max-w-[78px] text-[#8A8177] normal-case">{{ tile.item.location?.district || 'Capsule' }}</span>
                          </div>

                          <!-- Blurred archival letter with terracotta wax seal -->
                          <div class="relative my-auto flex items-center justify-center overflow-hidden py-1">
                            <p class="font-serif-display text-[10px] sm:text-[11px] text-[#1E1B18] leading-snug line-clamp-4 filter blur-[2px] select-none pointer-events-none opacity-35">
                              {{ tile.item.letter_text || 'Archival neighbourhood time-capsule sealed until opening date' }}
                            </p>
                            <div class="absolute inset-0 flex flex-col items-center justify-center gap-1">
                              <div class="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#B84E29] text-[#FFFDF9] flex items-center justify-center shadow-sm ring-2 ring-[#F5E6DF]">
                                <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                                  <rect x="5" y="11" width="14" height="10" rx="2" />
                                  <path stroke-linecap="round" d="M8 11V7a4 4 0 018 0v4" />
                                </svg>
                              </div>
                              <span class="text-[8px] sm:text-[9px] font-mono font-semibold text-[#8F3A1C] bg-[#FFFDF9]/95 border border-[#E8DFD1] px-2 py-0.5 rounded-full">
                                {{ formatUnlockCountdown(tile.item.unlock_date) }}
                              </span>
                            </div>
                          </div>
                        } @else {
                          <div class="flex items-center justify-between text-[8px] sm:text-[10px] font-semibold uppercase tracking-wider text-[#B84E29]">
                            <span>Letter</span>
                            <span class="truncate max-w-[85px] text-[#8A8177] normal-case font-normal">{{ tile.item.captured_at ? formatCardDate(tile.item.captured_at) : (tile.item.location?.district || 'Archive') }}</span>
                          </div>
                          <p class="font-serif-display text-[11px] sm:text-xs text-[#1E1B18] leading-relaxed line-clamp-5 my-auto">
                            “{{ tile.item.letter_text || tile.item.title }}”
                          </p>
                        }
                      </div>
                    } @else {
                      <!-- Clean Full-Frame Aspect-Matched Photo or Video Thumbnail -->
                      <div class="relative flex-1 min-h-0 w-full rounded-[7px] overflow-hidden bg-[#1E1B18]">
                        @if (tile.item.type === 'video') {
                          @if (tile.item.media_url) {
                            <video
                              [src]="tile.item.media_url"
                              preload="metadata"
                              muted
                              playsinline
                              (loadedmetadata)="onVideoMetadata(tile.item.id, $event)"
                              class="w-full h-full object-cover pointer-events-none">
                            </video>
                          } @else {
                            <div class="w-full h-full bg-gradient-to-br from-[#231F1D] via-[#352923] to-[#1D3531] flex flex-col items-center justify-center p-2 text-center">
                              <div class="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-[#FFFDF9]/15 border border-[#FFFDF9]/30 backdrop-blur-xs flex items-center justify-center text-[#FFFDF9] shadow-sm group-hover:scale-110 transition-transform">
                                <svg class="w-4 h-4 ml-0.5" fill="currentColor" viewBox="0 0 24 24">
                                  <path d="M8 5v14l11-7z"/>
                                </svg>
                              </div>
                              <span class="hidden sm:inline text-[9px] text-[#F5E6DF]/85 font-medium uppercase tracking-widest mt-1.5">
                                Film
                              </span>
                            </div>
                          }
                          <span class="absolute top-1.5 right-1.5 bg-[#1E1B18]/75 backdrop-blur-xs text-[#FFFDF9] text-[7.5px] sm:text-[8.5px] px-2 py-0.5 rounded-full font-medium tracking-wider uppercase z-10 pointer-events-none">
                            Video
                          </span>
                        } @else {
                          @if (tile.item.media_url) {
                            <img
                              [src]="tile.item.media_url"
                              [alt]="tile.item.title"
                              loading="lazy"
                              (load)="onImageLoad(tile.item.id, $event)"
                              class="w-full h-full object-cover" />
                          } @else {
                            <div class="w-full h-full bg-[#EFE8DC] flex items-center justify-center p-2 text-center text-[10px] text-[#8A8177]">
                              Photo unavailable
                            </div>
                          }
                        }

                        @if (tile.item.captured_at) {
                          <span class="absolute top-1.5 left-1.5 bg-[#1E1B18]/70 backdrop-blur-xs text-[#FAF6F0] text-[7.5px] sm:text-[8.5px] px-2 py-0.5 rounded-full font-mono z-10 pointer-events-none">
                            {{ formatCardDate(tile.item.captured_at) }}
                          </span>
                        }
                      </div>
                    }
                  </div>
                }
              </div>
            }
          </div>
        }
      </div>
    </section>

    <!-- FULL EXPANDED VIEW MODAL ON CLICK -->
    @if (activeExpandedMemory(); as item) {
      <div 
        class="fixed inset-0 z-50 bg-[#1E1B18]/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-fadeIn"
        (pointerdown)="onBackdropPointerDown($event)"
        (click)="onBackdropClick($event)">
        
        <div 
          class="bg-[#FFFDF9] rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl border border-[#E6DDD2] max-h-[92vh] flex flex-col"
          (click)="$event.stopPropagation()">
          
          <!-- Modal Header -->
          <div class="flex items-center justify-between px-5 py-3.5 border-b border-[#E6DDD2] bg-[#FAF6F0]">
            <div class="flex items-center gap-2.5 min-w-0">
              <span
                [ngClass]="{
                  'bg-[#F5E6DF] text-[#B84E29]': item.type === 'photo',
                  'bg-[#E7F0EE] text-[#23534D]': item.type === 'video',
                  'bg-[#EAE2D6] text-[#1E1B18]': item.type === 'letter'
                }"
                class="text-[10px] uppercase tracking-wider font-semibold px-2.5 py-0.5 rounded-full shrink-0">
                {{ item.type }}
              </span>
              <h3 class="font-serif-display text-[15px] sm:text-base leading-tight text-[#1E1B18] truncate">
                {{ item.title }}
              </h3>
            </div>

            <button 
              type="button"
              (click)="closeExpandedModal()"
              aria-label="Close"
              class="w-7 h-7 rounded-full bg-[#EFE8DC] hover:bg-[#E6DDD2] text-[#574F47] flex items-center justify-center transition shrink-0 cursor-pointer">
              <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <!-- Modal Scrollable Content -->
          <div class="p-5 space-y-4 overflow-y-auto flex-1">
            <!-- Media / Text Container -->
            <div class="rounded-2xl overflow-hidden bg-[#F3EDE3] border border-[#E6DDD2]">
              @if (item.type === 'letter') {
                @if (isSealed(item)) {
                  <!-- SEALED MODAL VIEW -->
                  <div class="p-6 bg-[#FAF6F0] border-l-4 border-[#B84E29] space-y-4">
                    <div class="flex items-center gap-3">
                      <div class="w-11 h-11 rounded-2xl bg-[#F5E6DF] text-[#B84E29] flex items-center justify-center shrink-0">
                        <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">
                          <rect x="5" y="11" width="14" height="10" rx="2" />
                          <path stroke-linecap="round" d="M8 11V7a4 4 0 018 0v4" />
                        </svg>
                      </div>
                      <div>
                        <h4 class="font-serif-display text-base sm:text-lg leading-tight text-[#1E1B18]">
                          Sealed Time Capsule
                        </h4>
                        <p class="text-xs text-[#6D655C]">
                          Scheduled to unlock on {{ formatReadableDate(item.unlock_date) }}
                        </p>
                      </div>
                    </div>

                    <!-- Blurred preview quote block with lock message -->
                    <div class="relative p-6 rounded-2xl bg-[#FFFDF9] border border-[#E6DDD2] overflow-hidden select-none">
                      <p class="font-serif-display text-sm text-[#1E1B18] leading-relaxed filter blur-[3px] opacity-35">
                        {{ item.letter_text || 'This archival message was sealed for future generations and cannot be read until the timer reaches zero.' }}
                      </p>
                      <div class="absolute inset-0 flex flex-col items-center justify-center bg-[#FFFDF9]/50 backdrop-blur-[2px] p-4 text-center">
                        <div class="w-9 h-9 rounded-full bg-[#B84E29] text-[#FFFDF9] flex items-center justify-center mb-2 shadow-sm">
                          <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                            <rect x="5" y="11" width="14" height="10" rx="2" />
                            <path stroke-linecap="round" d="M8 11V7a4 4 0 018 0v4" />
                          </svg>
                        </div>
                        <strong class="font-serif-display text-base leading-tight text-[#1E1B18]">Content is sealed</strong>
                        <span class="text-[11px] text-[#6D655C] mt-0.5">
                          Unlocks {{ formatUnlockCountdown(item.unlock_date) }}
                        </span>
                      </div>
                    </div>
                  </div>
                } @else {
                  <div class="p-6 sm:p-7 bg-[#FCF9F2] font-serif-display text-[14px] sm:text-[15px] text-[#1E1B18] leading-relaxed border-l-4 border-[#B84E29] whitespace-pre-wrap break-words max-h-[60vh] overflow-y-auto">
                    “{{ item.letter_text || item.title }}”
                  </div>
                }
              } @else if (item.type === 'video') {
                <div class="relative bg-[#141210] flex items-center justify-center rounded-2xl overflow-hidden min-h-[220px]">
                  @if (isLoadingExpandedVideo()) {
                    <div class="flex flex-col items-center justify-center gap-2 py-12 text-[#FAF6F0] text-xs">
                      <span class="w-6 h-6 border-2 border-[#FAF6F0] border-t-transparent rounded-full animate-spin"></span>
                      <span>Loading video...</span>
                    </div>
                  } @else if (item.media_url) {
                    <video 
                      [src]="item.media_url" 
                      controls 
                      autoplay 
                      playsinline 
                      class="w-full max-h-[60vh] object-contain rounded-2xl bg-black">
                    </video>
                  } @else {
                    <div class="py-12 text-center text-stone-300 text-xs px-4">
                      Video could not be loaded. Please try again.
                    </div>
                  }
                </div>
              } @else {
                <img 
                  [src]="item.media_url" 
                  [alt]="item.title"
                  class="w-full max-h-84 object-cover" />
              }
            </div>

            <!-- Metadata Info Bar -->
            <div class="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6D655C] bg-[#FAF6F0] px-4 py-2.5 rounded-2xl border border-[#E6DDD2]">
              <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span class="inline-flex items-center gap-1">
                  <svg class="w-3.5 h-3.5 text-[#8A8177]" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" />
                    <circle cx="12" cy="7" r="4" />
                  </svg>
                  @if (item.is_anonymous) {
                    <strong class="text-[#6D655C] font-medium italic">Anonymous</strong>
                  } @else {
                    <strong class="text-[#1E1B18] font-semibold">&#64;{{ item.author_nickname }}</strong>
                  }
                </span>
                @if (item.location) {
                  <div class="inline-flex items-center rounded-full bg-[#FFFDF9] border border-[#E6DDD2] overflow-hidden shadow-2xs">
                    <button
                      type="button"
                      (click)="jumpToMap(item.location)"
                      title="Show on Neighbourhood Map"
                      class="inline-flex items-center gap-1.5 pl-2.5 pr-2 py-1 hover:bg-[#F5E6DF] hover:text-[#B84E29] text-[#1E1B18] font-medium transition cursor-pointer">
                      <svg class="w-3.5 h-3.5 text-[#B84E29] shrink-0" fill="none" stroke="currentColor" stroke-width="1.9" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M12 21s-6-5.686-6-10a6 6 0 1112 0c0 4.314-6 10-6 10z" />
                        <circle cx="12" cy="11" r="2" fill="currentColor" />
                      </svg>
                      <span class="truncate max-w-[180px] sm:max-w-[230px]">{{ formatLocLabel(item.location) }}</span>
                    </button>
                    @if (getExternalMapsUrl(item.location); as mapsUrl) {
                      <a
                        [href]="mapsUrl"
                        target="_blank"
                        rel="noopener noreferrer"
                        (click)="$event.stopPropagation()"
                        title="Open in Google Maps"
                        aria-label="Open location in Google Maps"
                        class="px-2 py-1 border-l border-[#E6DDD2] text-[#6D655C] hover:bg-[#F5E6DF] hover:text-[#B84E29] transition inline-flex items-center justify-center">
                        <svg class="w-3 h-3" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                          <path stroke-linecap="round" stroke-linejoin="round" d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6M15 3h6v6M10 14L21 3" />
                        </svg>
                      </a>
                    }
                  </div>
                }
                @if (item.captured_at) {
                  <span class="text-[#8F3A1C] bg-[#F5E6DF] px-2 py-0.5 rounded-full font-medium text-[11px]">
                    Captured {{ formatCardDateFull(item.captured_at) }}
                  </span>
                } @else {
                  <span class="text-[11px]">{{ item.created_at | date:'mediumDate' }}</span>
                }
              </div>

              <button
                type="button"
                (click)="onReportClick('memory', item.id, item.title)"
                title="Report this memory"
                class="px-2.5 py-1 rounded-full border border-[#DFD5C8] bg-[#FFFDF9] hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 text-[11px] font-medium text-[#6D655C] transition flex items-center gap-1 shrink-0 cursor-pointer">
                <svg class="w-3 h-3" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1zM4 22v-7" />
                </svg>
                <span>Report</span>
              </button>
            </div>

            <!-- Community Comments Section -->
            <div class="space-y-2.5 pt-1">
              <h4 class="text-[11px] font-semibold uppercase tracking-wider text-[#6D655C] flex items-center gap-1.5">
                <span>Community Notes</span>
                <span class="text-[10px] font-normal text-[#9A9086]">({{ comments().length }})</span>
              </h4>

              <!-- Comments List -->
              <div class="space-y-2 max-h-44 overflow-y-auto pr-1">
                @if (comments().length === 0) {
                  <p class="text-xs text-[#8A8177] italic py-2">
                    No notes shared yet. Be the first to leave a warm memory.
                  </p>
                } @else {
                  @for (comm of comments(); track comm.id) {
                    <div class="bg-[#FAF6F0] p-3 rounded-2xl text-xs border border-[#ECE4D9] space-y-1">
                      <div class="flex justify-between items-center gap-2 text-[10px] text-[#8A8177]">
                        <strong class="text-[#1E1B18] font-semibold truncate">&#64;{{ comm.author_nickname }}</strong>
                        <div class="flex items-center gap-2.5 shrink-0">
                          <span>{{ comm.created_at | date:'shortTime' }}</span>
                          <button
                            type="button"
                            (click)="onReportClick('comment', comm.id, 'Comment by @' + (comm.author_nickname || 'Neighbor'))"
                            title="Report comment"
                            class="text-[10px] text-[#9A9086] hover:text-rose-700 font-medium transition cursor-pointer">
                            Report
                          </button>
                        </div>
                      </div>
                      <p class="text-[#3B3531] break-words leading-relaxed">{{ comm.content }}</p>
                    </div>
                  }
                }
              </div>

              <!-- Comment Safety Status / Rejection Notice -->
              @if (isPostingComment()) {
                <div class="flex items-center gap-2 px-3 py-2 rounded-2xl bg-[#F5E6DF]/70 border border-[#B84E29]/20 text-[#8F3A1C] text-[11px] font-medium">
                  <span class="w-3 h-3 border-2 border-[#B84E29] border-t-transparent rounded-full animate-spin shrink-0"></span>
                  <span>Checking content safety...</span>
                </div>
              }

              @if (commentModerationError()) {
                <div class="flex items-start justify-between gap-2 px-3 py-2 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-[11px]">
                  <span class="flex items-start gap-1.5">
                    <svg class="w-3.5 h-3.5 shrink-0 mt-0.5 text-rose-600" fill="none" stroke="currentColor" stroke-width="1.9" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
                    </svg>
                    <span>{{ commentModerationError() }}</span>
                  </span>
                  <button
                    type="button"
                    (click)="commentModerationError.set(null)"
                    aria-label="Dismiss error"
                    class="text-rose-500 hover:text-rose-800 shrink-0 cursor-pointer">
                    <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              }

              <!-- Comment Input Form (protected via requireAuth) -->
              <div class="flex gap-2 pt-1.5">
                <input
                  type="text"
                  [(ngModel)]="newCommentText"
                  (keyup.enter)="submitComment()"
                  placeholder="Leave a warm note on this memory..."
                  class="flex-1 min-w-0 px-3.5 py-2 rounded-full border border-[#DFD5C8] text-xs bg-[#FAF6F0] focus:bg-[#FFFDF9] focus:outline-none focus:border-[#B84E29] focus:ring-2 focus:ring-[#B84E29]/15 transition" />
                <button
                  type="button"
                  (click)="submitComment()"
                  [disabled]="isPostingComment() || !newCommentText.trim()"
                  class="px-4 py-2 rounded-full bg-[#1E1B18] hover:bg-[#B84E29] active:scale-95 text-[#FFFDF9] text-xs font-medium transition shrink-0 cursor-pointer disabled:opacity-50">
                  {{ isPostingComment() ? 'Checking...' : 'Post' }}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    }

    <!-- COMMUNITY REPORT MODAL -->
    <app-report-modal
      [isOpen]="!!reportTarget()"
      [targetType]="reportTarget()?.type || 'memory'"
      [targetId]="reportTarget()?.id || ''"
      [targetLabel]="reportTarget()?.label || ''"
      (closed)="closeReportModal()" />
  `
})
export class CollageCanvasComponent implements AfterViewInit, OnDestroy {
  @ViewChild('collageContainer') collageContainerRef?: ElementRef<HTMLDivElement>;

  readonly boardState = inject(BoardStateService);
  readonly memoryService = inject(MemoryService);
  private auth = inject(AuthService);
  private authModal = inject(AuthModalService);
  private geoService = inject(OverpassGeoService);

  readonly activeExpandedMemory = signal<MemoryItem | null>(null);
  readonly isLoadingExpandedVideo = signal<boolean>(false);
  readonly focusedCardId = signal<string | null>(null);
  readonly comments = signal<CommentItem[]>([]);
  readonly isPostingComment = signal<boolean>(false);
  readonly commentModerationError = signal<string | null>(null);
  readonly reportTarget = signal<{ type: ModerationTargetType; id: string; label: string } | null>(null);
  newCommentText = '';

  // Measured natural aspect ratios (width / height) per memory ID
  readonly aspectRatios = signal<Record<string, number>>({});
  readonly containerWidth = signal<number>(1020);
  private resizeObserver: ResizeObserver | null = null;

  private lastVisibilityRefreshAt = Date.now();
  private readonly handleVisibilityChange = () => {
    if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
      const now = Date.now();
      if (now - this.lastVisibilityRefreshAt > 30000 && !this.memoryService.isLoading()) {
        this.lastVisibilityRefreshAt = now;
        this.refreshBoard();
      }
    }
  };

  constructor() {
    effect(() => {
      const loc = this.boardState.selectedLocation();
      this.memoryService.loadCanvasMemories(loc ? loc.id : null);
    });

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.handleVisibilityChange);
    }
  }

  ngAfterViewInit(): void {
    const el = this.collageContainerRef?.nativeElement;
    if (!el || typeof window === 'undefined') return;

    const updateWidth = () => {
      const w = el.clientWidth;
      if (w > 0) {
        this.containerWidth.set(w);
      }
    };

    updateWidth();

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => updateWidth());
      this.resizeObserver.observe(el);
    }
  }

  ngOnDestroy(): void {
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    }
  }

  onImageLoad(id: string, event: Event): void {
    const img = event.target as HTMLImageElement | null;
    if (!img || !img.naturalWidth || !img.naturalHeight) return;
    this.recordAspectRatio(id, img.naturalWidth / img.naturalHeight);
  }

  onVideoMetadata(id: string, event: Event): void {
    const video = event.target as HTMLVideoElement | null;
    if (!video || !video.videoWidth || !video.videoHeight) return;
    this.recordAspectRatio(id, video.videoWidth / video.videoHeight);
  }

  private recordAspectRatio(id: string, rawRatio: number): void {
    if (!isFinite(rawRatio) || rawRatio <= 0) return;
    // Clamp extreme panoramas or ultra-tall screenshots while preserving true portrait/square/landscape ratios
    const clamped = Math.round(Math.min(2.15, Math.max(0.55, rawRatio)) * 100) / 100;
    const prev = this.aspectRatios()[id];
    if (prev !== undefined && Math.abs(prev - clamped) < 0.02) return;
    this.aspectRatios.update((map) => ({ ...map, [id]: clamped }));
  }

  private getRatioForItem(item: MemoryItem, ratioMap: Record<string, number>): number {
    const measured = ratioMap[item.id];
    if (measured) return measured;

    if (item.type === 'letter') {
      return this.isSealed(item) ? 0.9 : 1.15;
    }
    if (item.type === 'video') {
      return 1.4;
    }
    // Default photo ratio before image finishes loading
    return 1.33;
  }

  readonly visibleMemories = computed<MemoryItem[]>(() =>
    this.boardState.canvasCards().slice(0, 25)
  );

  readonly tileGapPx = computed<number>(() => (this.containerWidth() < 640 ? 2 : 3));

  refreshBoard(): void {
    const loc = this.boardState.selectedLocation();
    this.memoryService.loadCanvasMemories(loc ? loc.id : null);
  }

  resetBoardFilters(): void {
    this.boardState.clearLocation();
    this.memoryService.loadCanvasMemories(null);
  }

  readonly hasActiveLocationFilter = computed(() =>
    Boolean(
      this.boardState.selectedLocation() ||
        this.boardState.filterCountry().trim() ||
        this.boardState.filterCity().trim() ||
        this.boardState.filterDistrict().trim()
    )
  );

  readonly hasActiveFilters = computed(
    () => this.hasActiveLocationFilter() || Boolean(this.boardState.filterDate().trim())
  );

  readonly activeLocationLabel = computed(() => {
    const loc = this.boardState.selectedLocation();
    if (loc) {
      return formatLocationLabel(loc);
    }
    const parts: string[] = [];
    for (const raw of [
      this.boardState.filterDistrict().trim(),
      this.boardState.filterCity().trim(),
      this.boardState.filterCountry().trim()
    ]) {
      if (raw && !parts.some((p) => p.toLowerCase() === raw.toLowerCase())) {
        parts.push(raw);
      }
    }
    return parts.join(', ');
  });

  formatLocLabel(loc?: Partial<LocationPin> | null): string {
    return formatLocationLabel(loc);
  }

  getExternalMapsUrl(loc?: Partial<LocationPin> | null): string | null {
    return buildExternalMapsUrl(loc);
  }

  async jumpToMap(loc?: LocationPin | null): Promise<void> {
    if (!loc) return;
    this.closeExpandedModal();

    let resolvedLoc: LocationPin = loc;
    const hasValidCoords =
      typeof loc.lat === 'number' &&
      typeof loc.lng === 'number' &&
      isFinite(loc.lat) &&
      isFinite(loc.lng) &&
      (Math.abs(loc.lat) > 0.0001 || Math.abs(loc.lng) > 0.0001);

    if (!hasValidCoords) {
      const coords = await this.geoService.resolveCoordinates(
        loc.country,
        loc.city,
        loc.district
      );
      resolvedLoc = { ...loc, lat: coords.lat, lng: coords.lng };
    }

    this.boardState.focusLocationOnMap(resolvedLoc);
  }

  readonly archiveScopeTitle = computed(() => {
    const label = this.activeLocationLabel();
    return label ? `${label} — Archive` : 'Neighbourhood Archive';
  });

  readonly memoryCountLabel = computed(() => {
    const count = this.visibleMemories().length;
    if (count === 0) return 'No memories yet';
    if (count === 25) return 'Latest 25 Memories';
    return `${count} ${count === 1 ? 'Memory' : 'Memories'}`;
  });

  /**
   * Optimal Justified Row-Packing Collage (Knuth-Plass dynamic programming for N <= 25).
   * Each tile preserves its real natural aspect ratio (portrait, square, 4:3, 3:2, 16:9)
   * while rows align cleanly flush from left to right with balanced row heights.
   */
  readonly justifiedRows = computed<JustifiedRow[]>(() => {
    const items = this.visibleMemories();
    const n = items.length;
    if (n === 0) return [];

    const ratioMap = this.aspectRatios();
    const ratios = items.map((item) => this.getRatioForItem(item, ratioMap));

    const outerWidth = Math.max(280, this.containerWidth());
    const padX = outerWidth < 640 ? 32 : 40; // matches p-4 / sm:p-5
    const innerWidth = Math.max(240, outerWidth - padX);
    const gap = this.tileGapPx();

    const targetH = outerWidth >= 900 ? 195 : outerWidth >= 600 ? 168 : 142;
    const minH = targetH * 0.62;
    const maxH = targetH * 1.48;

    // Prefix sums of aspect ratios for O(1) range sum queries
    const prefix = new Array<number>(n + 1).fill(0);
    for (let i = 0; i < n; i++) {
      prefix[i + 1] = prefix[i] + ratios[i];
    }

    // DP: dp[i] = minimum total visual deviation cost to pack items[i..n)
    const dp = new Array<number>(n + 1).fill(Number.POSITIVE_INFINITY);
    const nextBreak = new Array<number>(n).fill(n);
    dp[n] = 0;

    for (let i = n - 1; i >= 0; i--) {
      for (let j = i + 1; j <= n; j++) {
        const count = j - i;
        const sumR = prefix[j] - prefix[i];
        const availW = Math.max(120, innerWidth - (count - 1) * gap);
        const h = availW / sumR;

        // Avoid absurdly squished rows (too many items) once h drops way below minH
        if (h < minH * 0.65 && count > 1) {
          break;
        }

        const isLastRow = j === n;
        let rowCost: number;

        if (isLastRow && h > targetH * 1.25) {
          // Sparse final row (e.g., 1-2 leftover items or filtered location with 2 photos):
          // render unpacked at targetH instead of stretching awkwardly
          rowCost = Math.pow(targetH * 0.22, 2);
        } else {
          const diff = h - targetH;
          rowCost = diff * diff;
          if (h < minH) rowCost += Math.pow((minH - h) * 3, 2);
          if (h > maxH) rowCost += Math.pow((h - maxH) * 3, 2);
        }

        const total = rowCost + dp[j];
        if (total < dp[i]) {
          dp[i] = total;
          nextBreak[i] = j;
        }
      }
    }

    // Reconstruct optimal rows
    const rows: JustifiedRow[] = [];
    let start = 0;
    let rowIndex = 0;

    while (start < n) {
      const end = Math.max(start + 1, nextBreak[start]);
      const count = end - start;
      const sumR = prefix[end] - prefix[start];
      const availW = Math.max(120, innerWidth - (count - 1) * gap);
      const rawH = availW / sumR;
      const isLastRow = end === n;

      // Keep sparse last row natural-sized; justify all complete rows edge-to-edge
      const isFullWidth = !(isLastRow && rawH > targetH * 1.25);
      const heightPx = Math.round(
        isFullWidth
          ? Math.max(minH, Math.min(maxH, rawH))
          : Math.min(targetH * 1.08, availW / Math.max(sumR, 0.85))
      );

      const tiles: JustifiedTile[] = [];
      for (let k = start; k < end; k++) {
        const item = items[k];
        const r = ratios[k];
        const hash = this.hashString(item.id);
        const tiltMag = 1.5 + ((hash * 19) % 5); // 1.5° to 5.5° (subtle, natural sticker angle)
        const rotate = (hash % 2 === 0 ? 1 : -1) * tiltMag;
        const offsetX = (((hash * 37) % 11) - 5); // -5px to +5px
        const offsetY = (((hash * 73) % 13) - 6); // -6px to +6px
        const zIndex = (hash % 14) + 1;

        tiles.push({
          item,
          widthPx: Math.round(r * heightPx),
          heightPx,
          ratio: r,
          rotate,
          offsetX,
          offsetY,
          zIndex
        });
      }

      rows.push({ rowIndex, heightPx, isFullWidth, tiles });
      start = end;
      rowIndex++;
    }

    return rows;
  });

  private hashString(str: string): number {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = (hash << 5) - hash + str.charCodeAt(i);
      hash |= 0;
    }
    return Math.abs(hash);
  }

  formatCardDate(isoDate?: string | null): string {
    if (!isoDate) return '';
    try {
      const parts = isoDate.split('-');
      if (parts.length >= 2) {
        const year = parts[0];
        const monthNum = parseInt(parts[1], 10) - 1;
        const d = new Date(parseInt(year, 10), monthNum, parts[2] ? parseInt(parts[2], 10) : 1);
        return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short' });
      }
      return isoDate;
    } catch {
      return isoDate;
    }
  }

  formatCardDateFull(isoDate?: string | null): string {
    if (!isoDate) return '';
    try {
      const parts = isoDate.split('-');
      if (parts.length === 3) {
        const d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
        return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
      }
      return isoDate;
    } catch {
      return isoDate;
    }
  }

  isSealed(item?: MemoryItem | null): boolean {
    if (!item || item.type !== 'letter' || !item.unlock_date) return false;
    return new Date(item.unlock_date).getTime() > Date.now();
  }

  formatUnlockCountdown(unlockDateStr?: string | null): string {
    if (!unlockDateStr) return '';
    const diff = new Date(unlockDateStr).getTime() - Date.now();
    if (diff <= 0) return 'Unlocked';
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    if (days > 365) {
      const years = (days / 365).toFixed(1).replace('.0', '');
      return `in ~${years}y`;
    }
    if (days > 30) {
      const months = Math.floor(days / 30);
      return `in ~${months}mo`;
    }
    if (days > 0) {
      return `in ${days}d`;
    }
    const hours = Math.floor(diff / (1000 * 60 * 60));
    return `in ${hours}h`;
  }

  formatReadableDate(iso?: string | null): string {
    if (!iso) return '';
    try {
      const d = new Date(iso);
      return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
    } catch {
      return iso;
    }
  }

  onCardClick(item: MemoryItem): void {
    this.openExpandedModal(item);
  }

  async openExpandedModal(item: MemoryItem): Promise<void> {
    this.activeExpandedMemory.set(item);
    this.newCommentText = '';
    this.commentModerationError.set(null);

    const commentsPromise = this.memoryService.fetchComments(item.id);

    if (item.type === 'video' && !item.media_url) {
      this.isLoadingExpandedVideo.set(true);
      try {
        const videoUrl = await this.memoryService.fetchMemoryMediaUrl(item.id);
        if (videoUrl && this.activeExpandedMemory()?.id === item.id) {
          this.activeExpandedMemory.set({ ...item, media_url: videoUrl });
        }
      } finally {
        this.isLoadingExpandedVideo.set(false);
      }
    } else {
      this.isLoadingExpandedVideo.set(false);
    }

    const comms = await commentsPromise;
    this.comments.set(comms);
  }

  private backdropPointerDown = false;

  onBackdropPointerDown(event: PointerEvent): void {
    this.backdropPointerDown = event.target === event.currentTarget;
  }

  onBackdropClick(event: MouseEvent): void {
    if (this.backdropPointerDown && event.target === event.currentTarget) {
      this.closeExpandedModal();
    }
    this.backdropPointerDown = false;
  }

  closeExpandedModal(): void {
    this.activeExpandedMemory.set(null);
    this.isLoadingExpandedVideo.set(false);
    this.comments.set([]);
    this.newCommentText = '';
    this.commentModerationError.set(null);
  }

  onReportClick(type: ModerationTargetType, id: string, label: string): void {
    requireAuth(this.auth, this.authModal, () => {
      this.reportTarget.set({ type, id, label });
    });
  }

  closeReportModal(): void {
    this.reportTarget.set(null);
  }

  async submitComment(): Promise<void> {
    const memory = this.activeExpandedMemory();
    if (!memory) return;

    if (!this.auth.isAuthenticated()) {
      this.authModal.openModal('Sign in to leave a comment on this memory.');
      return;
    }

    const trimmed = this.newCommentText.trim();
    if (!trimmed) return;

    this.isPostingComment.set(true);
    this.commentModerationError.set(null);
    const res = await this.memoryService.addComment(memory.id, trimmed);
    this.isPostingComment.set(false);

    if (res.success && res.comment) {
      this.comments.update((prev) => [...prev, res.comment!]);
      this.newCommentText = '';
    } else if (res.error) {
      this.commentModerationError.set(res.error);
    }
  }
}
