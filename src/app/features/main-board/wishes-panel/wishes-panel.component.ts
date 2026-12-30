import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { WishService } from '../../../core/services/wish.service';
import { AuthService } from '../../../core/services/auth.service';
import { AuthModalService } from '../../../core/services/auth-modal.service';
import { requireAuth } from '../../../core/guards/guest-prompt.guard';
import { ReportModalComponent } from '../report-modal/report-modal.component';

@Component({
  selector: 'app-wishes-panel',
  standalone: true,
  imports: [CommonModule, FormsModule, ReportModalComponent],
  template: `
    <section class="bh-surface rounded-2xl px-4 py-3 transition-all">
      <div class="flex flex-wrap items-center justify-between gap-2.5">
        <!-- Action Buttons -->
        <div class="flex items-center gap-2">
          <!-- Wish for me -->
          <button 
            type="button"
            (click)="onWishForMe()"
            [disabled]="wishService.isLoading()"
            class="bh-btn-lift px-4 py-2 rounded-full bg-[#23534D] hover:bg-[#1B423D] text-[#FFFDF9] text-xs font-semibold flex items-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-50">
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z" />
            </svg>
            <span>{{ wishService.isLoading() ? 'Drawing...' : 'Wish for me' }}</span>
          </button>

          <!-- Add Wish -->
          <button 
            type="button"
            (click)="onAddWishClick()"
            class="bh-btn-lift px-4 py-2 rounded-full bg-[#FBF0DA]/90 hover:bg-[#F5E0BA] border border-[#DFC293] text-[#1E1B18] text-xs font-semibold flex items-center gap-1.5 cursor-pointer">
            <svg class="w-3.5 h-3.5 text-[#6D655C]" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z" />
            </svg>
            <span>Leave a Wish</span>
          </button>
        </div>

        <!-- Subtle Tagline -->
        <span class="text-[11px] text-[#7A5E3E] tracking-wide select-none">
          Global warmth pool · Anonymous notes across cities
        </span>
      </div>

      <!-- Displayed Wish Editorial Quote -->
      @if (wishService.isWishOpen() && wishService.currentWish(); as wish) {
        <div class="mt-3.5 pt-3.5 border-t border-[#E6DDD2] flex flex-col sm:flex-row sm:items-start justify-between gap-3 animate-fadeIn">
          <div class="flex items-start gap-3 min-w-0">
            <span class="font-serif-display text-2xl leading-none text-[#23534D]/70 select-none shrink-0">“</span>
            <div class="min-w-0">
              <p class="font-serif-display text-[14px] sm:text-[15px] text-[#1E1B18] leading-relaxed break-words">
                {{ wish.content }}
              </p>
              <p class="text-[11px] text-[#6D655C] mt-1.5 flex flex-wrap items-center gap-1.5">
                <span class="font-medium text-[#1E1B18]/80">— {{ wish.author_nickname || 'A fellow traveler' }}</span>
                <span class="text-[#C8BEB2]">·</span>
                <span class="text-[10px]">{{ wish.created_at | date:'mediumDate' }}</span>
              </p>
            </div>
          </div>

          <div class="flex items-center justify-end gap-3 shrink-0 pt-1 sm:pt-0">
            <button
              type="button"
              (click)="onReportWish(wish.id, wish.content)"
              title="Report this wish"
              class="text-[11px] text-[#8A8177] hover:text-rose-700 font-medium transition cursor-pointer flex items-center gap-1">
              <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="1.75" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1zM4 22v-7" />
              </svg>
              <span>Report</span>
            </button>
            <button 
              type="button"
              (click)="onWishForMe()"
              title="Draw next wish"
              class="text-[11px] text-[#23534D] font-semibold hover:underline underline-offset-2 cursor-pointer flex items-center gap-1">
              <span>Next</span>
              <span>→</span>
            </button>
            <button 
              type="button"
              (click)="wishService.closeWish()"
              title="Close wish"
              aria-label="Close wish"
              class="w-6 h-6 rounded-full text-[#8A8177] hover:text-[#1E1B18] hover:bg-[#F0E8DC] flex items-center justify-center transition cursor-pointer">
              <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
      }
    </section>

    <!-- COMMUNITY REPORT MODAL FOR WISHES -->
    <app-report-modal
      [isOpen]="!!reportWishTarget()"
      targetType="wish"
      [targetId]="reportWishTarget()?.id || ''"
      [targetLabel]="reportWishTarget()?.label || ''"
      (closed)="reportWishTarget.set(null)" />

    <!-- ADD WISH MODAL -->
    @if (isModalOpen()) {
      <div 
        class="fixed inset-0 z-50 bg-[#1E1B18]/55 backdrop-blur-sm flex items-center justify-center p-4 animate-fadeIn"
        (pointerdown)="onBackdropPointerDown($event)"
        (click)="onBackdropClick($event)">
        <div 
          class="bg-[#FFFDF9] rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-[#E6DDD2] relative"
          (click)="$event.stopPropagation()">
          
          <div class="flex items-center justify-between border-b border-[#E6DDD2] pb-3">
            <div class="flex items-center gap-2.5">
              <div class="w-8 h-8 rounded-xl bg-[#23534D]/10 text-[#23534D] flex items-center justify-center">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z" />
                </svg>
              </div>
              <h3 class="font-serif-display text-lg leading-tight text-[#1E1B18]">Send a Wish to a Stranger</h3>
            </div>
            <button 
              type="button"
              (click)="closeModal()"
              aria-label="Close"
              class="w-7 h-7 rounded-full bg-[#F3EDE3] hover:bg-[#E6DDD2] flex items-center justify-center text-[#574F47] cursor-pointer">
              <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <p class="text-xs text-[#6D655C] leading-relaxed">
            Your words will join the global warmth pool and brighten a random person's day across any city or country.
          </p>

          <div class="space-y-1">
            <textarea 
              [(ngModel)]="newWishContent" 
              maxlength="500" 
              rows="4" 
              placeholder="May you find an unexpected reason to smile today..."
              class="w-full p-3.5 rounded-2xl border border-[#DFD5C8] text-xs focus:outline-none focus:border-[#23534D] focus:ring-2 focus:ring-[#23534D]/15 bg-[#FAF6F0] focus:bg-white resize-none leading-relaxed transition">
            </textarea>
            <div class="flex justify-between items-center text-[10px] text-[#8A8177] px-1">
              <span>Warm & anonymous</span>
              <span [class.text-amber-700]="newWishContent.length > 450">{{ newWishContent.length }} / 500</span>
            </div>
          </div>

          @if (wishService.isCheckingSafety()) {
            <div class="flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-medium">
              <span class="w-3.5 h-3.5 border-2 border-amber-700 border-t-transparent rounded-full animate-spin shrink-0"></span>
              <span>Checking content safety...</span>
            </div>
          }

          @if (rejectedWishId()) {
            <div class="p-3 rounded-2xl bg-rose-50 border border-rose-200 space-y-2">
              <p class="text-xs text-rose-700 leading-relaxed">
                {{ errorMessage() }}
              </p>
              <div class="flex justify-end">
                <button
                  type="button"
                  (click)="dismissRejectedWish()"
                  class="px-3 py-1.5 rounded-lg bg-white border border-rose-200 text-rose-700 hover:bg-rose-100 text-[11px] font-semibold transition cursor-pointer">
                  Dismiss & remove
                </button>
              </div>
            </div>
          } @else if (errorMessage()) {
            <p class="text-xs text-rose-600 bg-rose-50 px-3 py-2 rounded-xl border border-rose-200">
              {{ errorMessage() }}
            </p>
          }

          <div class="pt-1 flex gap-2">
            <button 
              type="button"
              (click)="closeModal()"
              class="flex-1 py-2.5 rounded-full border border-[#DFD5C8] text-xs font-semibold text-[#6D655C] hover:bg-[#F3EDE3] transition cursor-pointer">
              Cancel
            </button>
            <button 
              type="button"
              (click)="submitWish()"
              [disabled]="wishService.isPosting() || !newWishContent.trim()"
              class="flex-1 py-2.5 rounded-full bg-[#23534D] hover:bg-[#1B423D] active:scale-[0.98] text-[#FFFDF9] font-semibold text-xs shadow-xs transition cursor-pointer disabled:opacity-50">
              {{ wishService.isCheckingSafety() ? 'Checking safety...' : wishService.isPosting() ? 'Sending...' : 'Send Wish' }}
            </button>
          </div>
        </div>
      </div>
    }
  `
})
export class WishesPanelComponent {
  readonly wishService = inject(WishService);
  private auth = inject(AuthService);
  private authModal = inject(AuthModalService);

  readonly isModalOpen = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);
  readonly rejectedWishId = signal<string | null>(null);
  readonly reportWishTarget = signal<{ id: string; label: string } | null>(null);
  newWishContent = '';

  onWishForMe(): void {
    this.wishService.fetchRandomWish();
  }

  onReportWish(wishId: string, content: string): void {
    requireAuth(this.auth, this.authModal, () => {
      const preview = content.length > 60 ? `${content.slice(0, 60)}...` : content;
      this.reportWishTarget.set({ id: wishId, label: `"${preview}"` });
    });
  }

  onAddWishClick(): void {
    if (!this.auth.isAuthenticated()) {
      this.authModal.openModal('Sign in to leave a warm wish in the global pool.');
      return;
    }
    this.newWishContent = '';
    this.errorMessage.set(null);
    this.rejectedWishId.set(null);
    this.isModalOpen.set(true);
  }

  private backdropPointerDown = false;

  onBackdropPointerDown(event: PointerEvent): void {
    this.backdropPointerDown = event.target === event.currentTarget;
  }

  onBackdropClick(event: MouseEvent): void {
    if (this.backdropPointerDown && event.target === event.currentTarget) {
      this.closeModal();
    }
    this.backdropPointerDown = false;
  }

  closeModal(): void {
    this.isModalOpen.set(false);
    this.errorMessage.set(null);
    this.rejectedWishId.set(null);
  }

  async dismissRejectedWish(): Promise<void> {
    const id = this.rejectedWishId();
    if (id) {
      await this.wishService.deleteWish(id);
    }
    this.rejectedWishId.set(null);
    this.errorMessage.set(null);
    this.newWishContent = '';
  }

  async submitWish(): Promise<void> {
    if (!this.newWishContent.trim()) return;

    this.errorMessage.set(null);
    this.rejectedWishId.set(null);
    const result = await this.wishService.addWish(this.newWishContent);
    if (result.success) {
      this.closeModal();
    } else {
      if (result.rejected && result.wishId) {
        this.rejectedWishId.set(result.wishId);
      }
      this.errorMessage.set(result.error || 'Failed to submit wish.');
    }
  }
}
