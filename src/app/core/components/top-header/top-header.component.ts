import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { BoardStateService } from '../../services/board-state.service';
import { AuthService } from '../../services/auth.service';
import { AuthModalService } from '../../services/auth-modal.service';

@Component({
  selector: 'app-top-header',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <header class="border-b border-[#E1D8AD]/90 bg-[#FBF8E4]/92 backdrop-blur-md sticky top-0 z-20 transition-all">
      <div class="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-3">
        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <!-- Brand Logo & Title -->
          <div 
            (click)="onLogoClick()"
            class="flex items-center gap-3 cursor-pointer group select-none"
            title="Reset to global view">
            <div class="w-10 h-10 rounded-xl bg-[#D63826] text-[#FFFDF4] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform shadow-[0_6px_16px_-6px_rgba(214,56,38,0.55)]">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9"
                  d="M12 21s-6-5.686-6-10a6 6 0 1112 0c0 4.314-6 10-6 10z" />
                <circle cx="12" cy="11" r="2.1" fill="currentColor" />
              </svg>
            </div>
            <div class="min-w-0">
              <h1 class="font-serif-display text-xl sm:text-[22px] font-semibold tracking-tight text-[#432619] leading-none group-hover:text-[#D63826] transition-colors">
                Be HERE
              </h1>
              <p class="text-[11px] sm:text-xs text-[#6E6962] mt-1 leading-snug tracking-wide">
                Neighbourhood memories: photos, videos and letters to the future
              </p>
            </div>
          </div>

          <!-- Right Section: Refined Archival Counters + About + Auth -->
          <div class="flex items-center justify-between sm:justify-end gap-2.5 flex-wrap">
            <!-- Unified Archival Stats Pill -->
            <div class="flex items-center rounded-full bg-[#FFFDF4] border border-[#E1D8AD] px-3 py-1.5 shadow-2xs text-xs text-[#432619] divide-x divide-[#E1D8AD]">
              <!-- Locked Time-Capsule Letters -->
              <div 
                [title]="'Locked Time-Capsule Letters in ' + (boardState.selectedLocation()?.district || 'all districts')"
                class="flex items-center gap-1.5 pr-2.5">
                <svg class="w-3.5 h-3.5 text-[#5F2B7C]" fill="none" stroke="currentColor" stroke-width="1.75" viewBox="0 0 24 24">
                  <rect x="5" y="11" width="14" height="10" rx="2" />
                  <path stroke-linecap="round" d="M8 11V7a4 4 0 018 0v4" />
                </svg>
                <span class="tabular-nums font-semibold">{{ boardState.lockedLettersCount() }}</span>
                <span class="hidden md:inline text-[11px] text-[#6E6962] font-normal">sealed</span>
              </div>

              <!-- Total Community Members -->
              <div 
                title="Total registered platform participants"
                class="flex items-center gap-1.5 pl-2.5">
                <svg class="w-3.5 h-3.5 text-[#5D8C37]" fill="none" stroke="currentColor" stroke-width="1.75" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2" />
                  <circle cx="9" cy="7" r="3.5" />
                  <path stroke-linecap="round" stroke-linejoin="round" d="M22 21v-2a4 4 0 00-3-3.87M16 3.13a3.5 3.5 0 010 6.75" />
                </svg>
                <span class="tabular-nums font-semibold">{{ boardState.totalUsersCount() }}</span>
                <span class="hidden md:inline text-[11px] text-[#6E6962] font-normal">members</span>
              </div>
            </div>

            <!-- Actions: About & Auth / Cabinet -->
            <div class="flex items-center gap-1.5 ml-auto sm:ml-0">
              <button 
                type="button"
                (click)="openAboutModal()"
                class="px-3 py-1.5 rounded-full text-xs font-medium text-[#6E6962] hover:text-[#432619] hover:bg-[#F0E9C5]/80 transition cursor-pointer">
                About
              </button>

              @if (auth.isAuthenticated()) {
                <div class="flex items-center gap-1">
                  <a 
                    routerLink="/cabinet"
                    class="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[#5D8C37] text-[#FFFDF4] hover:bg-[#4A722A] transition shadow-xs flex items-center gap-1.5">
                    <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" />
                      <circle cx="12" cy="7" r="4" />
                    </svg>
                    <span class="max-w-[110px] truncate">{{ auth.currentUser()?.nickname || 'Cabinet' }}</span>
                  </a>
                  <button
                    type="button"
                    (click)="signOut()"
                    title="Sign out"
                    aria-label="Sign out"
                    class="p-1.5 rounded-full text-xs text-[#6E6962] hover:text-[#D63826] hover:bg-[#F0E9C5]/80 transition cursor-pointer">
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.75" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                    </svg>
                  </button>
                </div>
              } @else {
                <button 
                  type="button"
                  (click)="openSignIn()"
                  class="px-4 py-1.5 rounded-full text-xs font-semibold bg-[#432619] text-[#FFFDF4] hover:bg-[#5B3626] transition shadow-xs whitespace-nowrap cursor-pointer">
                  Sign In
                </button>
              }
            </div>
          </div>
        </div>

        <!-- Subtle Editorial Guest Notice -->
        @if (showGuestTip()) {
          <div class="mt-2.5 px-3.5 py-2 rounded-xl bg-[#F0E9C5]/75 border border-[#E1D8AD] text-[11px] text-[#5B3626] flex items-center justify-between gap-2 animate-fadeIn">
            <div class="flex items-center gap-2 min-w-0">
              <span class="w-1.5 h-1.5 rounded-full bg-[#D63826] shrink-0"></span>
              <span class="leading-snug">
                Browsing as a <strong class="text-[#432619] font-semibold">guest</strong> — draw a wish, explore any neighbourhood pin, or <button type="button" (click)="openSignIn()" class="underline decoration-[#D63826]/60 underline-offset-2 font-semibold text-[#432619] hover:text-[#D63826] cursor-pointer">sign in</button> to preserve your own memory.
              </span>
            </div>
            <button 
              type="button"
              (click)="dismissGuestTip()"
              title="Dismiss notice"
              aria-label="Dismiss notice"
              class="text-[#6E6962] hover:text-[#432619] p-1 rounded-full hover:bg-black/5 transition shrink-0 cursor-pointer">
              <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        }
      </div>
    </header>

    <!-- ABOUT MODAL DIALOG -->
    @if (isAboutOpen()) {
      <div 
        class="fixed inset-0 z-50 bg-[#432619]/55 backdrop-blur-sm flex items-center justify-center p-4 animate-fadeIn"
        (click)="closeAboutModal()">
        <div 
          class="bg-[#FFFDF4] rounded-3xl max-w-lg w-full p-6 sm:p-7 space-y-5 shadow-2xl border border-[#E1D8AD] relative max-h-[90vh] overflow-y-auto"
          (click)="$event.stopPropagation()">
          
          <div class="flex items-center justify-between border-b border-[#E1D8AD] pb-3.5">
            <div class="flex items-center gap-2.5">
              <div class="w-8 h-8 rounded-lg bg-[#FCE9E4] text-[#D63826] flex items-center justify-center">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.9" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M12 21s-6-5.686-6-10a6 6 0 1112 0c0 4.314-6 10-6 10z" />
                  <circle cx="12" cy="11" r="2" fill="currentColor" />
                </svg>
              </div>
              <h2 class="font-serif-display text-xl font-semibold text-[#432619]">About Be HERE</h2>
            </div>
            <button 
              type="button"
              (click)="closeAboutModal()"
              aria-label="Close"
              class="w-8 h-8 rounded-full bg-[#F0E9C5] hover:bg-[#E1D8AD] text-[#5B3626] flex items-center justify-center transition cursor-pointer">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <p class="text-xs sm:text-[13px] text-[#5B3626] leading-relaxed">
            <strong class="font-serif-display text-sm text-[#432619]">Be HERE</strong> is a hyperlocal memory archive dedicated to preserving the everyday living atmosphere of neighbourhoods, historic quarters, and quiet corners. What feels ordinary today becomes an invaluable artifact decades later.
          </p>

          <div class="grid grid-cols-1 gap-2.5 text-xs">
            <div class="bg-[#FBF8E4] p-4 rounded-2xl border border-[#E1D8AD]/90 flex items-start gap-3">
              <div class="w-8 h-8 rounded-xl bg-[#F1E8F7] border border-[#5F2B7C]/15 text-[#5F2B7C] flex items-center justify-center shrink-0">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.75" viewBox="0 0 24 24">
                  <rect x="5" y="11" width="14" height="10" rx="2" />
                  <path stroke-linecap="round" d="M8 11V7a4 4 0 018 0v4" />
                </svg>
              </div>
              <div>
                <div class="font-serif-display font-semibold text-[#432619] text-sm mb-0.5">Time-Capsule Letters</div>
                <p class="text-[#6E6962] leading-relaxed">
                  Seal a message for the public district board or privately for your future self. Content stays sealed until your chosen opening date.
                </p>
              </div>
            </div>

            <div class="bg-[#FBF8E4] p-4 rounded-2xl border border-[#E1D8AD]/90 flex items-start gap-3">
              <div class="w-8 h-8 rounded-xl bg-[#FCE9E4] border border-[#D63826]/15 text-[#D63826] flex items-center justify-center shrink-0">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.75" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M9 18V5l12-2v13" />
                  <circle cx="6" cy="18" r="3" />
                  <circle cx="18" cy="16" r="3" />
                </svg>
              </div>
              <div>
                <div class="font-serif-display font-semibold text-[#432619] text-sm mb-0.5">AI Local Historian</div>
                <p class="text-[#6E6962] leading-relaxed">
                  Synthesizes verified historical facts about each district and weaves them into spoken archival narration.
                </p>
              </div>
            </div>

            <div class="bg-[#FBF8E4] p-4 rounded-2xl border border-[#E1D8AD]/90 flex items-start gap-3">
              <div class="w-8 h-8 rounded-xl bg-[#ECF4E3] border border-[#5D8C37]/20 text-[#5D8C37] flex items-center justify-center shrink-0">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.75" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z" />
                </svg>
              </div>
              <div>
                <div class="font-serif-display font-semibold text-[#432619] text-sm mb-0.5">Global Warmth Pool</div>
                <p class="text-[#6E6962] leading-relaxed">
                  Leave an anonymous encouraging wish for a stranger anywhere in the world, or draw one whenever you need quiet inspiration.
                </p>
              </div>
            </div>
          </div>

          <div class="pt-1 flex justify-end">
            <button
              type="button"
              (click)="closeAboutModal()"
              class="px-5 py-2.5 rounded-full bg-[#432619] text-[#FFFDF4] text-xs font-semibold hover:bg-[#5B3626] transition cursor-pointer">
              Explore Archive
            </button>
          </div>
        </div>
      </div>
    }
  `
})
export class TopHeaderComponent {
  readonly boardState = inject(BoardStateService);
  readonly auth = inject(AuthService);
  private authModal = inject(AuthModalService);
  private router = inject(Router);

  readonly isAboutOpen = signal<boolean>(false);
  private isTipDismissed = signal<boolean>(false);

  // Visible strictly while the user is not authenticated and has not dismissed it
  readonly showGuestTip = computed(() => !this.auth.isAuthenticated() && !this.isTipDismissed());

  onLogoClick(): void {
    this.boardState.clearLocation();
    this.router.navigate(['/']);
  }

  openAboutModal(): void {
    this.isAboutOpen.set(true);
  }

  closeAboutModal(): void {
    this.isAboutOpen.set(false);
  }

  openSignIn(): void {
    this.authModal.openModal('Sign in to create memories and time-capsule letters.');
  }

  signOut(): void {
    this.auth.signOut();
  }

  dismissGuestTip(): void {
    this.isTipDismissed.set(true);
  }
}
