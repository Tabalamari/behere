import { Component, OnDestroy, inject, signal, computed, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { BoardStateService } from '../../../core/services/board-state.service';
import { MemoryService } from '../../../core/services/memory.service';
import { AuthService } from '../../../core/services/auth.service';
import { AuthModalService } from '../../../core/services/auth-modal.service';
import { requireAuth } from '../../../core/guards/guest-prompt.guard';
import { MemoryItem, CommentItem, ModerationTargetType } from '../../../core/models/memory.model';
import { ReportModalComponent } from '../report-modal/report-modal.component';

interface CardLayout {
  item: MemoryItem;
  left: string;
  top: string;
  rotate: number;
  zIndex: number;
}

@Component({
  selector: 'app-collage-canvas',
  standalone: true,
  imports: [CommonModule, FormsModule, ReportModalComponent],
  template: `
    <section class="space-y-2">
      <!-- CANVAS HEADER BAR -->
      <div class="flex flex-wrap items-center justify-between gap-2 px-1">
        <div class="flex items-center gap-2">
          <span class="w-2.5 h-2.5 rounded-full bg-[#C85A32] animate-pulse"></span>
          <h2 class="text-xs font-bold uppercase tracking-wider text-[#6E665F]">
            @if (boardState.selectedLocation(); as loc) {
              Memories in {{ loc.district }}, {{ loc.city }}
            } @else {
              Latest 25 Hyperlocal Memories Across All Locations
            }
          </h2>
        </div>
        <div class="flex items-center gap-2">
          <span class="text-[11px] text-[#6E665F] select-none hidden sm:inline">
            Hover or tap to inspect • Click to expand
          </span>
          <button
            type="button"
            (click)="refreshBoard()"
            [disabled]="memoryService.isLoading()"
            title="Refresh live memories"
            class="px-2.5 py-1 rounded-lg border border-[#E5DDD3] bg-white hover:bg-[#FAF7F2] hover:border-[#C85A32] text-[11px] font-semibold text-[#6E665F] hover:text-[#231F20] transition flex items-center gap-1 cursor-pointer disabled:opacity-50">
            <span [class.animate-spin]="memoryService.isLoading()">↻</span>
            <span>Refresh</span>
          </button>
        </div>
      </div>

      @if (memoryService.loadError(); as errMsg) {
        <div class="flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
          <span>⚠️ {{ errMsg }}</span>
          <button
            type="button"
            (click)="refreshBoard()"
            class="px-2.5 py-1 rounded-lg bg-white border border-amber-300 text-amber-900 hover:bg-amber-100 text-[11px] font-semibold cursor-pointer shrink-0">
            Retry
          </button>
        </div>
      }

      <!-- STRATIFIED 5x5 COLLAGE BOARD -->
      <div 
        class="relative w-full h-[560px] sm:h-[660px] rounded-3xl border border-[#E5DDD3] overflow-hidden select-none shadow-inner"
        style="background: radial-gradient(circle at 20% 25%, rgba(200, 90, 50, 0.05), transparent 45%), radial-gradient(circle at 80% 75%, rgba(42, 111, 104, 0.06), transparent 50%), #F3EDE4;">
        
        <!-- Subtle Canvas Grid Marks -->
        <div class="absolute inset-0 opacity-15 pointer-events-none"
             style="background-image: radial-gradient(#6E665F 1px, transparent 1px); background-size: 28px 28px;">
        </div>

        @if (memoryService.isLoading()) {
          <div class="absolute inset-0 flex items-center justify-center bg-white/40 backdrop-blur-xs z-30">
            <div class="flex items-center gap-2 px-4 py-2 rounded-xl bg-white shadow-md text-xs font-semibold text-[#231F20]">
              <span class="animate-spin text-sm">⏳</span> Loading local memories...
            </div>
          </div>
        }

        <!-- 25 Stratified Jittered Cards (Enlarged ~7% for enhanced visual impact) -->
        @for (card of cardLayouts(); track card.item.id; let idx = $index) {
          <div 
            (click)="onCardClick(card.item)"
            [style.left]="card.left"
            [style.top]="card.top"
            [style.transform]="'rotate(' + card.rotate + 'deg)'"
            [style.z-index]="focusedCardId() === card.item.id ? 40 : card.zIndex"
            [class.scale-125]="focusedCardId() === card.item.id"
            [class.rotate-0]="focusedCardId() === card.item.id"
            [class.shadow-2xl]="focusedCardId() === card.item.id"
            [class.border-[#C85A32]]="focusedCardId() === card.item.id"
            class="absolute w-[19.5%] h-[19.2%] sm:w-[18.8%] sm:h-[18.8%] p-1 sm:p-1.5 rounded-xl border border-black/8 bg-white shadow-sm cursor-pointer transition-all duration-300 ease-out hover:scale-130 hover:rotate-0 hover:z-40 hover:shadow-2xl hover:border-[#C85A32] flex flex-col group">
            
            @if (card.item.type === 'letter') {
              <!-- Letter Paper Card -->
              <div class="w-full h-full rounded-lg bg-[#FFFDF7] border border-[#EBE3D7] p-1.5 sm:p-2.5 flex flex-col justify-between overflow-hidden relative">
                @if (isSealed(card.item)) {
                  <!-- SEALED TIME CAPSULE CARD -->
                  <div class="flex items-center justify-between text-[8px] sm:text-[9px] font-bold text-amber-900 bg-amber-100/90 px-1.5 py-0.5 rounded">
                    <span class="flex items-center gap-0.5">🔒 Sealed</span>
                    <span class="truncate max-w-[55px]">{{ card.item.location?.district || 'Capsule' }}</span>
                  </div>

                  <!-- Blurred teaser text with padlock overlay -->
                  <div class="relative my-auto flex items-center justify-center overflow-hidden py-1">
                    <p class="font-serif-display text-[8px] sm:text-[9px] text-[#231F20] leading-snug line-clamp-3 italic filter blur-[2px] select-none pointer-events-none opacity-40">
                      {{ card.item.letter_text || 'Secret archival neighborhood time-capsule sealed until opening date' }}
                    </p>
                    <div class="absolute inset-0 flex flex-col items-center justify-center">
                      <span class="text-sm sm:text-base">🔒</span>
                      <span class="text-[7px] sm:text-[8px] font-mono font-bold text-amber-900 bg-amber-100/90 px-1 rounded shadow-2xs mt-0.5">
                        {{ formatUnlockCountdown(card.item.unlock_date) }}
                      </span>
                    </div>
                  </div>

                  <div class="flex items-center justify-between text-[7px] sm:text-[8px] text-[#6E665F] truncate pt-0.5 border-t border-[#EBE3D7]">
                    <span class="truncate">&#64;{{ card.item.author_nickname || 'Neighbor' }}</span>
                    <span class="text-amber-800 font-semibold">Capsule</span>
                  </div>
                } @else {
                  <div class="flex items-center justify-between text-[9px] sm:text-[10px] font-bold text-[#C85A32]">
                    <span>✉️ Letter</span>
                    <span class="truncate max-w-[70px]">{{ card.item.captured_at ? ('🗓️ ' + formatCardDate(card.item.captured_at)) : (card.item.location?.district || 'Sealed') }}</span>
                  </div>
                  <p class="font-serif-display text-[9px] sm:text-[10px] text-[#231F20] leading-snug line-clamp-3 sm:line-clamp-4 italic my-auto">
                    "{{ card.item.letter_text || card.item.title }}"
                  </p>
                  <div class="text-[8px] sm:text-[9px] text-[#6E665F] truncate">
                    &#64;{{ card.item.author_nickname || 'Neighbor' }}
                  </div>
                }
              </div>
            } @else {
              <!-- Photo or Video Card -->
              <div class="relative w-full h-full rounded-lg overflow-hidden bg-stone-900">
                @if (card.item.type === 'video') {
                  @if (card.item.media_url) {
                    <video 
                      [src]="card.item.media_url" 
                      preload="metadata" 
                      muted 
                      playsinline 
                      class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 pointer-events-none">
                    </video>
                  } @else {
                    <div class="w-full h-full bg-gradient-to-br from-[#231F20] via-[#3A2B26] to-[#1E3A36] flex flex-col items-center justify-center p-2 text-center">
                      <div class="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-white/15 border border-white/25 backdrop-blur-xs flex items-center justify-center text-white text-xs sm:text-sm shadow-sm group-hover:scale-110 transition-transform">
                        ▶
                      </div>
                      <span class="text-[8px] sm:text-[9px] text-amber-200/90 font-semibold uppercase tracking-wider mt-1">
                        Tap to watch
                      </span>
                    </div>
                  }
                  <span class="absolute top-1 right-1 bg-black/75 backdrop-blur-xs text-white text-[8px] sm:text-[9px] px-1 py-0.5 rounded-md font-bold flex items-center gap-0.5 z-10 pointer-events-none">
                    <span>▶</span> 1m
                  </span>
                } @else {
                  <img 
                    [src]="card.item.media_url || 'https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=400&q=80'" 
                    [alt]="card.item.title"
                    loading="lazy"
                    class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                }

                @if (card.item.captured_at) {
                  <span class="absolute top-1 left-1 bg-black/75 backdrop-blur-xs text-amber-200 text-[8px] sm:text-[9px] px-1 py-0.5 rounded font-mono font-bold z-10 pointer-events-none flex items-center gap-0.5">
                    <span>🗓️</span> {{ formatCardDate(card.item.captured_at) }}
                  </span>
                }

                <div class="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-1 sm:p-1.5 z-10 pointer-events-none">
                  <p class="text-[9px] sm:text-[10px] text-white font-semibold truncate leading-tight">
                    {{ card.item.title }}
                  </p>
                  <p class="text-[8px] sm:text-[9px] text-stone-300 truncate">
                    &#64;{{ card.item.author_nickname }}
                  </p>
                </div>
              </div>
            }
          </div>
        }
      </div>
    </section>

    <!-- FULL EXPANDED VIEW MODAL ON CLICK -->
    @if (activeExpandedMemory(); as item) {
      <div 
        class="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-fadeIn"
        (click)="closeExpandedModal()">
        
        <div 
          class="bg-white rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl border border-[#E5DDD3] max-h-[92vh] flex flex-col"
          (click)="$event.stopPropagation()">
          
          <!-- Modal Header -->
          <div class="flex items-center justify-between px-5 py-3.5 border-b border-[#E5DDD3] bg-[#FAF7F2]">
            <div class="flex items-center gap-2">
              <span 
                [class.bg-[#F7E6DF]]="item.type === 'photo'"
                [class.text-[#C85A32]]="item.type === 'photo'"
                [class.bg-teal-50]="item.type === 'video'"
                [class.text-[#2A6F68]]="item.type === 'video'"
                [class.bg-stone-200]="item.type === 'letter'"
                [class.text-stone-800]="item.type === 'letter'"
                class="text-[10px] uppercase font-bold px-2 py-0.5 rounded-md">
                {{ item.type }}
              </span>
              <h3 class="font-serif-display font-bold text-sm sm:text-base text-[#231F20] truncate max-w-[280px]">
                {{ item.title }}
              </h3>
            </div>

            <button 
              type="button"
              (click)="closeExpandedModal()"
              class="w-7 h-7 rounded-full bg-stone-200/80 hover:bg-stone-300 text-stone-700 flex items-center justify-center text-xs font-bold cursor-pointer">
              ✕
            </button>
          </div>

          <!-- Modal Scrollable Content -->
          <div class="p-5 space-y-4 overflow-y-auto flex-1">
            <!-- Media / Text Container -->
            <div class="rounded-2xl overflow-hidden bg-stone-100 border border-[#E5DDD3]">
              @if (item.type === 'letter') {
                @if (isSealed(item)) {
                  <!-- SEALED MODAL VIEW -->
                  <div class="p-6 bg-[#FAF7F2] border-l-4 border-amber-600 rounded-2xl space-y-4">
                    <div class="flex items-center gap-3">
                      <div class="w-12 h-12 rounded-2xl bg-amber-100 text-amber-900 flex items-center justify-center text-2xl shrink-0 shadow-xs">
                        🔒
                      </div>
                      <div>
                        <h4 class="font-serif-display font-bold text-base text-[#231F20]">
                          Sealed Time Capsule
                        </h4>
                        <p class="text-xs text-amber-800">
                          Scheduled to unlock on {{ formatReadableDate(item.unlock_date) }}
                        </p>
                      </div>
                    </div>

                    <!-- Blurred preview quote block with lock message -->
                    <div class="relative p-6 rounded-2xl bg-white border border-[#E5DDD3] overflow-hidden select-none">
                      <p class="font-serif-display text-sm text-[#231F20] leading-relaxed italic filter blur-[3px] opacity-40">
                        {{ item.letter_text || 'This archival message was sealed for future generations and cannot be read until the timer reaches zero.' }}
                      </p>
                      <div class="absolute inset-0 flex flex-col items-center justify-center bg-white/40 backdrop-blur-[2px] p-4 text-center">
                        <span class="text-3xl mb-1.5">⏳</span>
                        <strong class="text-xs font-bold text-[#231F20]">Content is cryptographically sealed</strong>
                        <span class="text-[11px] text-[#6E665F] mt-1">
                          Unlocks {{ formatUnlockCountdown(item.unlock_date) }}
                        </span>
                      </div>
                    </div>
                  </div>
                } @else {
                  <div class="p-6 bg-[#FFFDF7] font-serif-display text-sm sm:text-base text-[#231F20] leading-relaxed italic border-l-4 border-[#C85A32] whitespace-pre-wrap break-words max-h-[60vh] overflow-y-auto">
                    "{{ item.letter_text || item.title }}"
                  </div>
                }
              } @else if (item.type === 'video') {
                <div class="relative bg-black flex items-center justify-center rounded-2xl overflow-hidden min-h-[220px]">
                  @if (isLoadingExpandedVideo()) {
                    <div class="flex flex-col items-center justify-center gap-2 py-12 text-stone-200 text-xs">
                      <span class="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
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
            <div class="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6E665F] bg-[#FAF7F2] px-3.5 py-2.5 rounded-xl border border-[#E5DDD3]">
              <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span>👤 Author: <strong class="text-[#231F20]">&#64;{{ item.author_nickname }}</strong></span>
                <span>📍 <strong class="text-[#231F20]">{{ item.location?.district }}, {{ item.location?.city }}</strong></span>
                @if (item.captured_at) {
                  <span class="text-amber-900 bg-amber-100/90 px-2 py-0.5 rounded-md font-semibold flex items-center gap-1">
                    <span>🗓️ Captured:</span> <strong>{{ formatCardDateFull(item.captured_at) }}</strong>
                  </span>
                } @else {
                  <span>📅 Posted: {{ item.created_at | date:'mediumDate' }}</span>
                }
              </div>

              <button
                type="button"
                (click)="onReportClick('memory', item.id, item.title)"
                title="Report this memory"
                class="px-2.5 py-1 rounded-lg border border-[#E5DDD3] bg-white hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 text-[11px] font-semibold text-[#6E665F] transition flex items-center gap-1 shrink-0 cursor-pointer">
                <span>🚩</span>
                <span>Report</span>
              </button>
            </div>

            <!-- Community Comments Section -->
            <div class="space-y-2.5 pt-1">
              <h4 class="text-xs font-bold uppercase tracking-wider text-[#6E665F] flex items-center gap-1.5">
                <span>💬 Community Notes & Comments</span>
                <span class="text-[10px] font-normal text-stone-400">({{ comments().length }})</span>
              </h4>

              <!-- Comments List -->
              <div class="space-y-2 max-h-44 overflow-y-auto pr-1">
                @if (comments().length === 0) {
                  <p class="text-xs text-[#6E665F] italic py-2">
                    No memories shared in comments yet. Be the first to leave a warm note!
                  </p>
                } @else {
                  @for (comm of comments(); track comm.id) {
                    <div class="bg-[#FAF7F2] p-2.5 rounded-xl text-xs border border-[#EFE8DF] space-y-0.5">
                      <div class="flex justify-between items-center gap-2 text-[10px] text-[#6E665F]">
                        <strong class="text-[#231F20] truncate">&#64;{{ comm.author_nickname }}</strong>
                        <div class="flex items-center gap-2 shrink-0">
                          <span>{{ comm.created_at | date:'shortTime' }}</span>
                          <button
                            type="button"
                            (click)="onReportClick('comment', comm.id, 'Comment by @' + (comm.author_nickname || 'Neighbor'))"
                            title="Report comment"
                            class="text-[10px] text-stone-400 hover:text-rose-600 font-semibold transition cursor-pointer">
                            🚩 Report
                          </button>
                        </div>
                      </div>
                      <p class="text-[#3B3531] break-words">{{ comm.content }}</p>
                    </div>
                  }
                }
              </div>

              <!-- Comment Safety Status / Rejection Notice -->
              @if (isPostingComment()) {
                <div class="flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-medium">
                  <span class="w-3 h-3 border-2 border-amber-700 border-t-transparent rounded-full animate-spin shrink-0"></span>
                  <span>Checking content safety...</span>
                </div>
              }

              @if (commentModerationError()) {
                <div class="flex items-start justify-between gap-2 px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[11px]">
                  <span>⚠️ {{ commentModerationError() }}</span>
                  <button
                    type="button"
                    (click)="commentModerationError.set(null)"
                    class="text-rose-500 hover:text-rose-800 font-bold shrink-0 cursor-pointer">
                    ✕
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
                  class="flex-1 min-w-0 px-3 py-2 rounded-xl border border-[#D8CEC2] text-xs bg-[#FAF7F2] focus:bg-white focus:outline-none focus:border-[#C85A32]" />
                <button 
                  type="button"
                  (click)="submitComment()"
                  [disabled]="isPostingComment() || !newCommentText.trim()"
                  class="px-4 py-2 rounded-xl bg-[#231F20] hover:bg-[#C85A32] active:scale-95 text-white text-xs font-semibold transition shrink-0 cursor-pointer disabled:opacity-50">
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
export class CollageCanvasComponent implements OnDestroy {
  readonly boardState = inject(BoardStateService);
  readonly memoryService = inject(MemoryService);
  private auth = inject(AuthService);
  private authModal = inject(AuthModalService);

  readonly activeExpandedMemory = signal<MemoryItem | null>(null);
  readonly isLoadingExpandedVideo = signal<boolean>(false);
  readonly focusedCardId = signal<string | null>(null);
  readonly comments = signal<CommentItem[]>([]);
  readonly isPostingComment = signal<boolean>(false);
  readonly commentModerationError = signal<string | null>(null);
  readonly reportTarget = signal<{ type: ModerationTargetType; id: string; label: string } | null>(null);
  newCommentText = '';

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

  ngOnDestroy(): void {
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    }
  }

  refreshBoard(): void {
    const loc = this.boardState.selectedLocation();
    this.memoryService.loadCanvasMemories(loc ? loc.id : null);
  }

  /**
   * Deterministic 5x5 Stratified Jittered Grid computation.
   * Assigns row/col slots, offset (±12%), tilt (-4° to +4°), and bounded overlap <= 25%.
   */
  readonly cardLayouts = computed<CardLayout[]>(() => {
    const items = this.boardState.canvasCards();
    return items.slice(0, 25).map((item, idx) => {
      const row = Math.floor(idx / 5);
      const col = idx % 5;

      const hash = this.hashString(item.id);
      const seed1 = ((hash * 37) % 100) / 100 - 0.5;
      const seed2 = ((hash * 73) % 100) / 100 - 0.5;
      const rotate = (((hash * 19) % 9) - 4); // -4 deg to +4 deg

      // Base percentage position for 5x5 grid with enlarged cards
      const baseLeft = col * 19.3 + 1.2;
      const baseTop = row * 19.3 + 1.2;

      // Deterministic Jitter capped to guarantee overlap <= 25% of card area
      const jitterX = seed1 * 2.5;
      const jitterY = seed2 * 2.5;

      const left = Math.max(0.5, Math.min(79.5, baseLeft + jitterX));
      const top = Math.max(0.5, Math.min(79.5, baseTop + jitterY));
      const zIndex = (idx % 12) + 1;

      return {
        item,
        left: `${left}%`,
        top: `${top}%`,
        rotate,
        zIndex
      };
    });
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
