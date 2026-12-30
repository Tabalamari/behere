import { Component, HostListener, OnInit, OnDestroy, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { ReactiveFormsModule, FormBuilder, Validators, FormGroup } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import { MemoryService, LockedLetterItem } from '../../core/services/memory.service';
import { ModerationService } from '../../core/services/moderation.service';
import { MemoryItem, LocationPin, ModerationStatus } from '../../core/models/memory.model';
import { formatLocationLabel } from '../../core/utils/location-display.util';

interface CountdownDisplay {
  days: string;
  hours: string;
  minutes: string;
  seconds: string;
  isExpired: boolean;
}

@Component({
  selector: 'app-user-cabinet',
  standalone: true,
  imports: [CommonModule, RouterModule, ReactiveFormsModule],
  template: `
    <div class="space-y-5 sm:space-y-6 animate-fadeIn pb-8">
      <!-- HEADER CARD -->
      <section class="bh-surface rounded-3xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div class="flex items-center gap-4">
          <div class="w-16 h-16 rounded-2xl bg-[#23534D] text-[#FFFDF9] flex items-center justify-center font-serif-display text-2xl leading-none shadow-sm shrink-0">
            {{ userInitial() }}
          </div>
          <div>
            <div class="flex items-center gap-2.5 flex-wrap">
              <h1 class="font-serif-display text-2xl sm:text-[28px] leading-none text-[#1E1B18]">
                &#64;{{ auth.currentUser()?.nickname }}
              </h1>
              @if (auth.isEmailConfirmed()) {
                <span class="px-2.5 py-1 rounded-full bg-[#E7F0EE] text-[#23534D] border border-[#23534D]/15 text-[11px] font-medium flex items-center gap-1">
                  <svg class="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                  <span>Verified Member</span>
                </span>
              } @else {
                <span class="px-2.5 py-1 rounded-full bg-[#F5E6DF] text-[#9E3F1E] border border-[#B84E29]/20 text-[11px] font-medium flex items-center gap-1">
                  <svg class="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
                  </svg>
                  <span>Unverified Email</span>
                </span>
              }
            </div>
            <p class="text-xs text-[#6D655C] mt-1.5 flex items-center gap-2">
              <span>Neighbourhood Contributor</span>
              <span>·</span>
              <span>Joined {{ formattedJoinDate() }}</span>
            </p>
          </div>
        </div>

        <div class="flex items-center gap-2">
          <a
            routerLink="/"
            class="px-4 py-2.5 rounded-full border border-[#DFD5C8] bg-[#FAF6F0] hover:bg-[#F3ECE2] text-xs font-medium text-[#1E1B18] transition flex items-center gap-2 cursor-pointer">
            <svg class="w-3.5 h-3.5 text-[#6D655C]" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            <span>Back to District Board</span>
          </a>
        </div>
      </section>

      <!-- NAVIGATION TABS -->
      <nav class="flex items-center gap-1.5 sm:gap-2 border-b border-[#E6DDD2] overflow-x-auto pb-0 scrollbar-none">
        <button
          type="button"
          (click)="activeTab.set('profile')"
          [class.border-[#B84E29]]="activeTab() === 'profile'"
          [class.text-[#B84E29]]="activeTab() === 'profile'"
          [class.border-transparent]="activeTab() !== 'profile'"
          [class.text-[#6D655C]]="activeTab() !== 'profile'"
          class="px-4 py-3 text-xs sm:text-sm font-medium border-b-2 hover:text-[#1E1B18] transition whitespace-nowrap cursor-pointer flex items-center gap-2">
          <svg class="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
            <path stroke-linecap="round" stroke-linejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
          </svg>
          <span>Profile Settings</span>
        </button>

        <button
          type="button"
          (click)="activeTab.set('unlocked-letters')"
          [class.border-[#B84E29]]="activeTab() === 'unlocked-letters'"
          [class.text-[#B84E29]]="activeTab() === 'unlocked-letters'"
          [class.border-transparent]="activeTab() !== 'unlocked-letters'"
          [class.text-[#6D655C]]="activeTab() !== 'unlocked-letters'"
          class="px-4 py-3 text-xs sm:text-sm font-medium border-b-2 hover:text-[#1E1B18] transition whitespace-nowrap cursor-pointer flex items-center gap-2">
          <svg class="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
            <path stroke-linecap="round" stroke-linejoin="round" d="M21.75 9v.906a2.25 2.25 0 01-1.183 1.981l-6.478 3.488M2.25 9v.906a2.25 2.25 0 001.183 1.981l6.478 3.488m8.839 2.51l-4.66-2.51m0 0l-1.023-.55a2.25 2.25 0 00-2.134 0l-1.022.55m0 0l-4.661 2.51m16.5 1.615a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V8.844a2.25 2.25 0 011.183-1.98l7.5-4.04a2.25 2.25 0 012.134 0l7.5 4.04a2.25 2.25 0 011.183 1.98V19.5z" />
          </svg>
          <span>Unlocked Letters</span>
          <span class="px-2 py-0.5 rounded-full bg-[#F3ECE2] text-[10px] font-semibold text-[#1E1B18]">
            {{ unlockedLetters().length }}
          </span>
        </button>

        <button
          type="button"
          (click)="activeTab.set('sealed-capsules')"
          [class.border-[#B84E29]]="activeTab() === 'sealed-capsules'"
          [class.text-[#B84E29]]="activeTab() === 'sealed-capsules'"
          [class.border-transparent]="activeTab() !== 'sealed-capsules'"
          [class.text-[#6D655C]]="activeTab() !== 'sealed-capsules'"
          class="px-4 py-3 text-xs sm:text-sm font-medium border-b-2 hover:text-[#1E1B18] transition whitespace-nowrap cursor-pointer flex items-center gap-2">
          <svg class="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
            <path stroke-linecap="round" stroke-linejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
          </svg>
          <span>Sealed Time Capsules</span>
          <span class="px-2 py-0.5 rounded-full bg-[#F5E6DF] text-[10px] text-[#9E3F1E] font-semibold">
            {{ sealedLetters().length }}
          </span>
        </button>

        <button
          type="button"
          (click)="activeTab.set('media')"
          [class.border-[#B84E29]]="activeTab() === 'media'"
          [class.text-[#B84E29]]="activeTab() === 'media'"
          [class.border-transparent]="activeTab() !== 'media'"
          [class.text-[#6D655C]]="activeTab() !== 'media'"
          class="px-4 py-3 text-xs sm:text-sm font-medium border-b-2 hover:text-[#1E1B18] transition whitespace-nowrap cursor-pointer flex items-center gap-2">
          <svg class="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
            <path stroke-linecap="round" stroke-linejoin="round" d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 001.5-1.5V6a1.5 1.5 0 00-1.5-1.5H3.75A1.5 1.5 0 002.25 6v12a1.5 1.5 0 001.5 1.5zm10.5-11.25h.008v.008h-.008V8.25zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z" />
          </svg>
          <span>My Photos & Videos</span>
          <span class="px-2 py-0.5 rounded-full bg-[#F3ECE2] text-[10px] font-semibold text-[#1E1B18]">
            {{ mediaList().length }}
          </span>
        </button>
      </nav>

      <!-- TAB 1: PROFILE SETTINGS -->
      @if (activeTab() === 'profile') {
        <section class="bh-surface rounded-3xl p-6 sm:p-8 max-w-xl space-y-6 animate-fadeIn">
          <div>
            <h2 class="font-serif-display text-xl leading-none text-[#1E1B18]">Profile Settings</h2>
            <p class="text-xs text-[#6D655C] mt-1 leading-relaxed">
              Update your public display name. Nicknames are unique across the Be HERE collective memory archive.
            </p>
          </div>

          <!-- SUCCESS / ERROR ALERTS -->
          @if (profileSuccess()) {
            <div class="p-3.5 rounded-2xl bg-[#E7F0EE] border border-[#23534D]/20 text-[#23534D] text-xs flex items-center gap-2">
              <svg class="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
              </svg>
              <span>{{ profileSuccess() }}</span>
            </div>
          }

          @if (profileError()) {
            <div class="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
              <svg class="w-4 h-4 shrink-0 text-rose-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.9">
                <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
              </svg>
              <span>{{ profileError() }}</span>
            </div>
          }

          <!-- EMAIL VERIFICATION STATUS CARD -->
          <div
            class="p-4 rounded-2xl border space-y-2.5 transition"
            [ngClass]="auth.isEmailConfirmed() ? 'bg-[#E7F0EE]/45 border-[#23534D]/20' : 'bg-[#F5E6DF]/55 border-[#B84E29]/25'"
          >
            <div class="flex items-center justify-between flex-wrap gap-2">
              <div>
                <span class="text-xs font-semibold text-[#1E1B18] block">Account Email</span>
                <span class="font-mono text-xs text-[#6D655C]">{{ auth.userEmail() }}</span>
              </div>
              <div>
                @if (auth.isEmailConfirmed()) {
                  <span class="px-2.5 py-1 rounded-full bg-[#E7F0EE] text-[#23534D] text-[11px] font-medium flex items-center gap-1">
                    <svg class="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                    <span>Email Confirmed</span>
                  </span>
                } @else {
                  <span class="px-2.5 py-1 rounded-full bg-[#F5E6DF] text-[#9E3F1E] text-[11px] font-medium flex items-center gap-1">
                    <svg class="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
                    </svg>
                    <span>Confirmation Required</span>
                  </span>
                }
              </div>
            </div>

            @if (!auth.isEmailConfirmed()) {
              <div class="pt-2.5 border-t border-[#B84E29]/15 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <p class="text-[11px] text-[#7D361B] leading-relaxed">
                  We sent a confirmation email to your email address. Please click the link in your inbox to verify.
                </p>
                <button
                  type="button"
                  [disabled]="isResendingInCabinet()"
                  (click)="onResendCabinetEmail()"
                  class="px-3.5 py-1.5 rounded-full bg-[#FFFDF9] border border-[#B84E29]/30 text-[#B84E29] text-xs font-medium hover:bg-[#FAF6F0] disabled:opacity-60 transition shrink-0 cursor-pointer flex items-center gap-1.5"
                >
                  @if (isResendingInCabinet()) {
                    <span class="w-3 h-3 border-2 border-[#B84E29] border-t-transparent rounded-full animate-spin"></span>
                    <span>Sending...</span>
                  } @else if (cabinetResendSuccess()) {
                    <span class="text-[#23534D]">Resent!</span>
                  } @else {
                    <span>Resend email</span>
                  }
                </button>
              </div>
            }
          </div>

          <form [formGroup]="profileForm" (ngSubmit)="onSaveProfile()" class="space-y-4">
            <div>
              <label class="block text-xs font-semibold text-[#1E1B18] mb-1.5">
                Nickname
              </label>
              <div class="relative">
                <span class="absolute left-3.5 top-2.5 text-[#8A8177] font-mono text-sm">&#64;</span>
                <input
                  type="text"
                  formControlName="nickname"
                  class="w-full pl-8 pr-4 py-2.5 bg-[#FAF6F0] focus:bg-[#FFFDF9] border border-[#DFD5C8] rounded-xl text-sm font-mono text-[#1E1B18] focus:outline-none focus:border-[#B84E29] focus:ring-2 focus:ring-[#B84E29]/15 transition"
                  placeholder="new_nickname" />
              </div>
              @if (profileForm.get('nickname')?.touched && profileForm.get('nickname')?.invalid) {
                <p class="text-[11px] text-rose-600 mt-1">
                  Nickname must be 2 to 30 characters (letters, numbers, underscores or hyphens).
                </p>
              }
            </div>

            <div class="pt-2">
              <button
                type="submit"
                [disabled]="profileForm.invalid || isSavingProfile()"
                class="px-5 py-2.5 rounded-full bg-[#1E1B18] text-[#FFFDF9] text-xs font-medium hover:bg-[#332E29] disabled:opacity-50 transition shadow-sm flex items-center gap-2 cursor-pointer">
                @if (isSavingProfile()) {
                  <span class="w-3.5 h-3.5 border-2 border-white/80 border-t-transparent rounded-full animate-spin"></span>
                  <span>Updating nickname...</span>
                } @else {
                  <span>Save Changes</span>
                }
              </button>
            </div>
          </form>
        </section>
      }

      <!-- TAB 2: MY UNLOCKED PRIVATE LETTERS ("FOR MYSELF") -->
      @if (activeTab() === 'unlocked-letters') {
        <section class="space-y-4 animate-fadeIn">
          <div class="bg-[#FCF9F2] border border-[#E6DDD2] rounded-2xl p-4 text-xs text-[#2C2723] leading-relaxed flex items-start gap-3">
            <div class="w-8 h-8 rounded-xl bg-[#F5E6DF] text-[#B84E29] flex items-center justify-center shrink-0 mt-0.5">
              <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.85">
                <path stroke-linecap="round" stroke-linejoin="round" d="M21.75 9v.906a2.25 2.25 0 01-1.183 1.981l-6.478 3.488M2.25 9v.906a2.25 2.25 0 001.183 1.981l6.478 3.488m8.839 2.51l-4.66-2.51m0 0l-1.023-.55a2.25 2.25 0 00-2.134 0l-1.022.55m0 0l-4.661 2.51m16.5 1.615a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V8.844a2.25 2.25 0 011.183-1.98l7.5-4.04a2.25 2.25 0 012.134 0l7.5 4.04a2.25 2.25 0 011.183 1.98V19.5z" />
              </svg>
            </div>
            <div>
              <strong class="font-semibold text-[#1E1B18]">Private Archive (“For Myself”):</strong>
              <p class="mt-0.5 text-[#6D655C]">
                These letters were sealed by you in the past and configured as private. Now that their unlock date has passed, their full text is decrypted and accessible exclusively to you.
              </p>
            </div>
          </div>

          @if (isLoadingLetters()) {
            <div class="py-12 text-center text-xs text-[#6D655C] flex flex-col items-center gap-2.5">
              <span class="w-5 h-5 border-2 border-[#B84E29] border-t-transparent rounded-full animate-spin"></span>
              <p>Opening private archive...</p>
            </div>
          } @else if (unlockedLetters().length === 0) {
            <div class="bh-surface rounded-3xl p-10 text-center space-y-3">
              <div class="w-12 h-12 rounded-2xl bg-[#FAF6F0] border border-[#E6DDD2] text-[#B84E29] flex items-center justify-center mx-auto">
                <svg class="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.65">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75" />
                </svg>
              </div>
              <h3 class="font-serif-display text-lg leading-tight text-[#1E1B18]">No Unlocked Private Letters Yet</h3>
              <p class="text-xs text-[#6D655C] max-w-md mx-auto leading-relaxed">
                You haven't written any private letters that have reached their opening date. When you seal a letter “For Myself” on the main board, it will open here.
              </p>
              <a
                routerLink="/"
                class="inline-block mt-2 px-5 py-2.5 rounded-full bg-[#B84E29] text-white text-xs font-medium hover:bg-[#9E3F1E] transition shadow-sm">
                Write a Letter
              </a>
            </div>
          } @else {
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
              @for (letter of unlockedLetters(); track letter.id) {
                <article class="bg-[#FCF9F2] rounded-3xl p-6 border border-[#E6DDD2] shadow-sm hover:shadow-md transition space-y-4 relative flex flex-col justify-between">
                  <div>
                    <!-- Badge & Date Header -->
                    <div class="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6D655C] border-b border-[#E6DDD2] pb-3 mb-3.5">
                      <div class="flex flex-wrap items-center gap-1.5">
                        <span class="px-2.5 py-0.5 rounded-full bg-[#E7F0EE] text-[#23534D] border border-[#23534D]/15 font-medium flex items-center gap-1">
                          <svg class="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M13.5 10.5V6.75a4.5 4.5 0 119 0v3.75M3.75 21.75h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H3.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
                          </svg>
                          Unlocked
                        </span>
                        @let letterBadge = getModerationBadge(letter.moderation_status);
                        <span
                          class="px-2 py-0.5 rounded-full text-[10px] font-semibold border"
                          [ngClass]="letterBadge.classes">
                          {{ letterBadge.label }}
                        </span>
                      </div>
                      <span>Unlocked {{ formatReadableDate(letter.unlock_date) }}</span>
                    </div>

                    <!-- Title & District -->
                    <h3 class="font-serif-display text-lg text-[#1E1B18] leading-snug">
                      {{ letter.title }}
                    </h3>
                    <p class="text-xs text-[#6D655C] mt-1 flex items-center gap-1.5">
                      <svg class="w-3.5 h-3.5 text-[#B84E29] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.9">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path stroke-linecap="round" stroke-linejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
                      </svg>
                      <span>{{ formatLetterLocation(letter.location) }}</span>
                    </p>

                    <!-- Letter Body in vintage stationery style -->
                    <div class="mt-4 p-4 sm:p-5 rounded-2xl bg-[#FFFDF9] border border-[#E6DDD2] text-[13px] font-serif-display text-[#2C2723] leading-relaxed whitespace-pre-wrap break-words max-h-72 overflow-y-auto">
                      “{{ letter.letter_text }}”
                    </div>
                  </div>

                  <div class="pt-3 border-t border-[#E6DDD2] flex items-center justify-between text-[11px] text-[#6D655C]">
                    <span>Written {{ formatReadableDate(letter.created_at) }}</span>
                    <span class="font-mono text-[10px] bg-[#F3ECE2] px-2.5 py-0.5 rounded-full text-[#6D655C]">Private</span>
                  </div>
                </article>
              }
            </div>
          }
        </section>
      }

      <!-- TAB 3: MY SEALED TIME CAPSULES (LIVE COUNTDOWN TIMERS) -->
      @if (activeTab() === 'sealed-capsules') {
        <section class="space-y-4 animate-fadeIn">
          <div class="bg-[#FAF6F0] border border-[#E6DDD2] rounded-2xl p-4 text-xs text-[#2C2723] leading-relaxed flex items-start gap-3">
            <div class="w-8 h-8 rounded-xl bg-[#F5E6DF] text-[#B84E29] flex items-center justify-center shrink-0 mt-0.5">
              <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.85">
                <path stroke-linecap="round" stroke-linejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
              </svg>
            </div>
            <div>
              <strong class="font-semibold text-[#1E1B18]">Cryptographically Sealed Content:</strong>
              <p class="mt-0.5 text-[#6D655C]">
                The letter text inside these capsules is locked in database storage. Nobody—including site administrators—can read the content until the countdown expires.
              </p>
            </div>
          </div>

          @if (isLoadingSealed()) {
            <div class="py-12 text-center text-xs text-[#6D655C] flex flex-col items-center gap-2.5">
              <span class="w-5 h-5 border-2 border-[#B84E29] border-t-transparent rounded-full animate-spin"></span>
              <p>Checking sealed vault...</p>
            </div>
          } @else if (sealedLetters().length === 0) {
            <div class="bh-surface rounded-3xl p-10 text-center space-y-3">
              <div class="w-12 h-12 rounded-2xl bg-[#FAF6F0] border border-[#E6DDD2] text-[#B84E29] flex items-center justify-center mx-auto">
                <svg class="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.65">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
                </svg>
              </div>
              <h3 class="font-serif-display text-lg leading-tight text-[#1E1B18]">No Active Sealed Capsules</h3>
              <p class="text-xs text-[#6D655C] max-w-md mx-auto leading-relaxed">
                You do not have any sealed letters waiting for unlock. Visit the main board to seal a future letter for the district or for your future self.
              </p>
              <a
                routerLink="/"
                class="inline-block mt-2 px-5 py-2.5 rounded-full bg-[#1E1B18] text-[#FFFDF9] text-xs font-medium hover:bg-[#332E29] transition shadow-sm">
                Seal a Time Capsule
              </a>
            </div>
          } @else {
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
              @for (capsule of sealedLetters(); track capsule.id) {
                @let timer = getCountdown(capsule.unlock_date);

                <article class="bh-surface rounded-3xl p-6 border border-[#B84E29]/25 relative space-y-4 flex flex-col justify-between">
                  <div>
                    <!-- Header -->
                    <div class="flex flex-wrap items-center justify-between gap-2 text-xs border-b border-[#E6DDD2] pb-3 mb-3.5">
                      <div class="flex flex-wrap items-center gap-1.5">
                        <span class="px-2.5 py-0.5 rounded-full bg-[#F5E6DF] text-[#9E3F1E] border border-[#B84E29]/20 font-semibold text-[11px] flex items-center gap-1">
                          <svg class="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
                          </svg>
                          Sealed
                        </span>
                        @if (capsule.is_private) {
                          <span class="px-2 py-0.5 rounded-full bg-[#F3ECE2] text-[#6D655C] text-[10px] font-semibold">
                            For Myself
                          </span>
                        } @else {
                          <span class="px-2 py-0.5 rounded-full bg-[#E7F0EE] text-[#23534D] text-[10px] font-semibold">
                            Public District
                          </span>
                        }
                        @let capsuleBadge = getModerationBadge(capsule.moderation_status);
                        <span
                          class="px-2 py-0.5 rounded-full text-[10px] font-semibold border"
                          [ngClass]="capsuleBadge.classes">
                          {{ capsuleBadge.label }}
                        </span>
                        @if (capsule.is_anonymous) {
                          <span class="px-2 py-0.5 rounded-full bg-[#F3ECE2] text-[#6D655C] text-[10px] font-medium italic">
                            Anonymous
                          </span>
                        }
                      </div>

                      <span class="text-[11px] text-[#6D655C]">
                        Unlocks {{ formatReadableDate(capsule.unlock_date) }}
                      </span>
                    </div>

                    <!-- Title -->
                    <h3 class="font-serif-display text-lg leading-tight text-[#1E1B18]">
                      {{ capsule.title }}
                    </h3>
                    <p class="text-xs text-[#6D655C] mt-1 flex items-center gap-1.5">
                      <svg class="w-3.5 h-3.5 text-[#B84E29] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.9">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path stroke-linecap="round" stroke-linejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
                      </svg>
                      <span>{{ capsule.location_name || 'District Board' }}</span>
                    </p>

                    <!-- LIVE COUNTDOWN TIMER (DAYS : HOURS : MINUTES : SECONDS) -->
                    <div class="mt-5 p-4 rounded-2xl bg-[#FAF6F0] border border-[#E6DDD2] text-center">
                      <p class="text-[10px] uppercase tracking-[0.14em] text-[#8F3A1C] font-semibold mb-2.5">
                        Time Remaining Until Opening
                      </p>

                      @if (timer.isExpired) {
                        <div class="py-2 text-[#23534D] font-semibold text-sm flex items-center justify-center gap-2">
                          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M13.5 10.5V6.75a4.5 4.5 0 119 0v3.75M3.75 21.75h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H3.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
                          </svg>
                          Ready to unlock · Refresh to view
                        </div>
                      } @else {
                        <div class="grid grid-cols-4 gap-2 max-w-xs mx-auto">
                          <div class="bg-[#FFFDF9] p-2.5 rounded-xl border border-[#E6DDD2]">
                            <span class="block text-lg font-mono font-semibold text-[#1E1B18] tabular-nums">{{ timer.days }}</span>
                            <span class="text-[9px] uppercase tracking-wider text-[#8A8177]">Days</span>
                          </div>
                          <div class="bg-[#FFFDF9] p-2.5 rounded-xl border border-[#E6DDD2]">
                            <span class="block text-lg font-mono font-semibold text-[#1E1B18] tabular-nums">{{ timer.hours }}</span>
                            <span class="text-[9px] uppercase tracking-wider text-[#8A8177]">Hours</span>
                          </div>
                          <div class="bg-[#FFFDF9] p-2.5 rounded-xl border border-[#E6DDD2]">
                            <span class="block text-lg font-mono font-semibold text-[#1E1B18] tabular-nums">{{ timer.minutes }}</span>
                            <span class="text-[9px] uppercase tracking-wider text-[#8A8177]">Min</span>
                          </div>
                          <div class="bg-[#FFFDF9] p-2.5 rounded-xl border border-[#E6DDD2]">
                            <span class="block text-lg font-mono font-semibold text-[#B84E29] tabular-nums">{{ timer.seconds }}</span>
                            <span class="text-[9px] uppercase tracking-wider text-[#8A8177]">Sec</span>
                          </div>
                        </div>
                      }
                    </div>
                  </div>

                  <div class="pt-3 border-t border-[#E6DDD2] text-[11px] text-[#6D655C] flex flex-wrap items-center justify-between gap-2">
                    <span>Sealed {{ formatReadableDate(capsule.created_at) }}</span>
                    @if (capsule.moderation_status === 'pending') {
                      <button
                        type="button"
                        (click)="retryModeration(capsule.id, capsule.title)"
                        [disabled]="retryingMemoryId() === capsule.id"
                        class="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#B84E29] hover:bg-[#9E3F1E] text-[#FFFDF9] transition flex items-center gap-1.5 cursor-pointer disabled:opacity-60">
                        @if (retryingMemoryId() === capsule.id) {
                          <span class="w-3 h-3 border-2 border-white/80 border-t-transparent rounded-full animate-spin"></span>
                          <span>Checking...</span>
                        } @else {
                          <span>Retry Check</span>
                        }
                      </button>
                    } @else {
                      <span class="text-[#8F3A1C] font-medium text-[10px] uppercase tracking-wider">Content Protected</span>
                    }
                  </div>
                  @if (retryErrorById()[capsule.id]; as retryErr) {
                    <p class="text-[11px] text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-2.5 py-1.5 leading-snug">
                      {{ retryErr }}
                    </p>
                  }
                </article>
              }
            </div>
          }
        </section>
      }

      <!-- TAB 4: MY UPLOADED PHOTOS & VIDEOS (WITH EDIT & DELETE WORKFLOW) -->
      @if (activeTab() === 'media') {
        <section class="space-y-4 animate-fadeIn">
          <div class="bh-surface rounded-2xl p-4 text-xs text-[#2C2723] leading-relaxed flex items-start gap-3">
            <div class="w-8 h-8 rounded-xl bg-[#E7F0EE] text-[#23534D] flex items-center justify-center shrink-0 mt-0.5">
              <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.85">
                <path stroke-linecap="round" stroke-linejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
              </svg>
            </div>
            <div>
              <strong class="font-semibold text-[#1E1B18]">Media Ownership & Control:</strong>
              <p class="mt-0.5 text-[#6D655C]">
                You have full control over your media contributions. Edit captions anytime, or delete a photo or video to permanently remove it from the archive and Cloudflare R2 storage.
              </p>
            </div>
          </div>

          @if (retrySuccess()) {
            <div class="p-3.5 rounded-2xl bg-[#E7F0EE] border border-[#23534D]/20 text-[#23534D] text-xs flex items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <svg class="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
                </svg>
                <span>{{ retrySuccess() }}</span>
              </div>
              <button
                type="button"
                (click)="retrySuccess.set(null)"
                aria-label="Dismiss notification"
                class="w-6 h-6 rounded-full hover:bg-[#23534D]/10 text-[#23534D] flex items-center justify-center cursor-pointer">
                <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          }

          @if (deleteSuccess()) {
            <div class="p-3.5 rounded-2xl bg-[#E7F0EE] border border-[#23534D]/20 text-[#23534D] text-xs flex items-center gap-2">
              <svg class="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
              </svg>
              <span>{{ deleteSuccess() }}</span>
            </div>
          }

          @if (editSuccess()) {
            <div class="p-3.5 rounded-2xl bg-[#E7F0EE] border border-[#23534D]/20 text-[#23534D] text-xs flex items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <svg class="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
                </svg>
                <span>{{ editSuccess() }}</span>
              </div>
              <button
                type="button"
                (click)="editSuccess.set(null)"
                aria-label="Dismiss notification"
                class="w-6 h-6 rounded-full hover:bg-[#23534D]/10 text-[#23534D] flex items-center justify-center cursor-pointer">
                <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          }

          @if (isLoadingMedia()) {
            <div class="py-12 text-center text-xs text-[#6D655C] flex flex-col items-center gap-2.5">
              <span class="w-5 h-5 border-2 border-[#B84E29] border-t-transparent rounded-full animate-spin"></span>
              <p>Loading your media library...</p>
            </div>
          } @else if (mediaList().length === 0) {
            <div class="bh-surface rounded-3xl p-10 text-center space-y-3">
              <div class="w-12 h-12 rounded-2xl bg-[#FAF6F0] border border-[#E6DDD2] text-[#23534D] flex items-center justify-center mx-auto">
                <svg class="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.65">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M6.827 6.175A2.31 2.31 0 015.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 00-1.134-.175 2.31 2.31 0 01-1.64-1.055l-.822-1.316a2.192 2.192 0 00-1.736-1.039 48.774 48.774 0 00-5.232 0 2.192 2.192 0 00-1.736 1.039l-.821 1.316z" />
                  <path stroke-linecap="round" stroke-linejoin="round" d="M16.5 12.75a4.5 4.5 0 11-9 0 4.5 4.5 0 019 0z" />
                </svg>
              </div>
              <h3 class="font-serif-display text-lg leading-tight text-[#1E1B18]">No Uploaded Media</h3>
              <p class="text-xs text-[#6D655C] max-w-md mx-auto leading-relaxed">
                You haven't contributed any photos or videos yet. Capture or upload a local moment to help preserve the neighbourhood's living memory.
              </p>
              <a
                routerLink="/"
                class="inline-block mt-2 px-5 py-2.5 rounded-full bg-[#23534D] text-white text-xs font-medium hover:bg-[#1B423D] transition shadow-sm">
                Upload First Photo
              </a>
            </div>
          } @else {
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3">
              @for (item of mediaList(); track item.id) {
                <div class="bh-surface rounded-2xl overflow-hidden flex flex-col justify-between group transition-all duration-300 ease-out hover:scale-[1.025] hover:-translate-y-0.5 hover:shadow-xl hover:z-10">
                  <!-- Media Preview Box (click to enlarge photo or play video) -->
                  <div
                    (click)="item.media_url ? openMediaPreview(item) : null"
                    [class.cursor-pointer]="!!item.media_url"
                    [attr.title]="item.media_url ? (item.type === 'video' ? 'Click to watch video' : 'Click to enlarge photo') : null"
                    class="relative w-full h-48 bg-[#EFE8DC] overflow-hidden">
                    @let mediaBadge = getModerationBadge(item.moderation_status);
                    @if (!item.media_url) {
                      <div class="w-full h-full bg-[#FAF6F0] flex flex-col items-center justify-center p-4 text-center gap-2">
                        <svg class="w-6 h-6 text-[#8A8177]" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.75">
                          <path stroke-linecap="round" stroke-linejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
                        </svg>
                        <span class="text-xs font-medium text-[#6D655C]">Media removed after safety review</span>
                      </div>
                    } @else if (item.type === 'video') {
                      <div class="w-full h-full bg-[#1E1B18] flex items-center justify-center relative">
                        <video
                          [src]="item.media_url"
                          preload="metadata"
                          muted
                          playsinline
                          class="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105">
                        </video>
                        <div class="absolute inset-0 bg-[#1E1B18]/25 group-hover:bg-[#1E1B18]/15 transition-colors flex items-center justify-center pointer-events-none">
                          <div class="w-10 h-10 rounded-full bg-[#FFFDF9]/95 text-[#1E1B18] flex items-center justify-center shadow-md group-hover:scale-110 transition-transform">
                            <svg class="w-4 h-4 ml-0.5" fill="currentColor" viewBox="0 0 24 24">
                              <path d="M8 5v14l11-7z"/>
                            </svg>
                          </div>
                        </div>
                        <span class="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full bg-[#1E1B18]/75 text-[#FFFDF9] text-[10px] font-medium tracking-wider uppercase pointer-events-none">
                          Video
                        </span>
                      </div>
                    } @else {
                      <img
                        [src]="item.media_url"
                        [alt]="item.title"
                        class="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105" />
                      <span class="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full bg-[#1E1B18]/65 text-[#FFFDF9] text-[10px] font-medium tracking-wider uppercase pointer-events-none">
                        Photo
                      </span>
                    }

                    <!-- Enlarge Hint Pill -->
                    @if (item.media_url) {
                      <span class="absolute bottom-2 right-2 w-7 h-7 rounded-full bg-[#1E1B18]/65 text-[#FFFDF9] backdrop-blur-xs flex items-center justify-center opacity-80 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity pointer-events-none">
                        <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                          <path stroke-linecap="round" stroke-linejoin="round" d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
                        </svg>
                      </span>
                    }

                    <!-- Moderation Status Badge -->
                    <span
                      class="absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full text-[10px] font-semibold border shadow-xs backdrop-blur-xs pointer-events-none"
                      [ngClass]="mediaBadge.classes">
                      {{ mediaBadge.label }}
                    </span>
                  </div>

                  <!-- Details -->
                  <div class="p-3.5 sm:p-4 space-y-2 flex-1 flex flex-col justify-between">
                    <div>
                      <h4 class="font-serif-display text-[15px] leading-snug text-[#1E1B18] line-clamp-1">
                        {{ item.title }}
                      </h4>
                      <div class="flex items-center justify-between gap-2 mt-1">
                        <p class="text-[11px] text-[#6D655C] flex items-center gap-1.5 min-w-0">
                          <svg class="w-3.5 h-3.5 text-[#B84E29] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.9">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
                            <path stroke-linecap="round" stroke-linejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
                          </svg>
                          <span class="truncate">{{ item.location?.district || 'District Board' }}</span>
                        </p>
                        @if (item.is_anonymous) {
                          <span class="px-2 py-0.5 rounded-full bg-[#F3ECE2] text-[#6D655C] text-[10px] font-medium italic shrink-0">
                            Anonymous
                          </span>
                        }
                      </div>
                      @if (item.moderation_status === 'rejected' || item.moderation_status === 'flagged') {
                        <p class="mt-2.5 text-[11px] text-rose-700 bg-rose-50/90 border border-rose-200 rounded-xl px-2.5 py-1.5 leading-snug">
                          {{ getFriendlyModerationReason(item.moderation_reason) }}
                        </p>
                      } @else if (item.moderation_status === 'pending') {
                        <div class="mt-2.5 p-2.5 rounded-xl bg-[#F5E6DF]/70 border border-[#B84E29]/20 space-y-2">
                          <p class="text-[11px] text-[#7D361B] leading-snug">
                            Pending safety check — not yet visible on the main board.
                          </p>
                          <button
                            type="button"
                            (click)="retryModeration(item.id, item.title)"
                            [disabled]="retryingMemoryId() === item.id"
                            class="w-full py-1.5 px-3 rounded-full bg-[#B84E29] hover:bg-[#9E3F1E] text-[#FFFDF9] text-[11px] font-semibold transition flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60">
                            @if (retryingMemoryId() === item.id) {
                              <span class="w-3 h-3 border-2 border-white/80 border-t-transparent rounded-full animate-spin"></span>
                              <span>Checking safety...</span>
                            } @else {
                              <svg class="w-3 h-3" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                                <path stroke-linecap="round" stroke-linejoin="round" d="M23 4v6h-6M1 20v-6h6" />
                                <path stroke-linecap="round" stroke-linejoin="round" d="M3.51 9a9 9 0 0114.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0020.49 15" />
                              </svg>
                              <span>Retry Check</span>
                            }
                          </button>
                          @if (retryErrorById()[item.id]; as retryErr) {
                            <p class="text-[11px] text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2 py-1 leading-snug break-words">
                              {{ retryErr }}
                            </p>
                          }
                        </div>
                      }
                    </div>

                    <div class="pt-3 border-t border-[#E6DDD2] flex flex-wrap items-center justify-between gap-2">
                      <span class="text-[10px] text-[#8A8177]">
                        {{ item.captured_at ? ('Captured ' + formatReadableDate(item.captured_at)) : formatReadableDate(item.created_at) }}
                      </span>
                      <div class="flex items-center gap-1.5">
                        @if (item.moderation_status !== 'rejected') {
                          <button
                            type="button"
                            (click)="openEditCaption(item)"
                            class="px-2.5 py-1 rounded-full text-[11px] font-medium text-[#1E1B18] bg-[#FAF6F0] hover:bg-[#F5E6DF] hover:text-[#B84E29] hover:border-[#B84E29]/35 border border-[#DFD5C8] transition flex items-center gap-1 cursor-pointer">
                            <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2">
                              <path stroke-linecap="round" stroke-linejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                            </svg>
                            <span>Edit</span>
                          </button>
                        }
                        <button
                          type="button"
                          (click)="confirmDelete(item)"
                          class="px-2.5 py-1 rounded-full text-[11px] font-medium text-rose-700 bg-rose-50/80 hover:bg-rose-100 border border-rose-200/80 transition flex items-center gap-1 cursor-pointer">
                          <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              }
            </div>
          }
        </section>
      }

      <!-- CONFIRMATION MODAL FOR MEDIA DELETION -->
      @if (itemToDelete()) {
        <div
          class="fixed inset-0 z-50 bg-[#1E1B18]/55 backdrop-blur-sm flex items-center justify-center p-4 animate-fadeIn"
          (pointerdown)="onBackdropPointerDown($event)"
          (click)="onBackdropClick($event, 'delete')">
          <div
            class="bg-[#FFFDF9] rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-[#E6DDD2]"
            (click)="$event.stopPropagation()">

            <div class="w-11 h-11 rounded-2xl bg-rose-50 border border-rose-200/80 text-rose-700 flex items-center justify-center">
              <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.85">
                <path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            </div>

            <div>
              <h3 class="font-serif-display text-lg leading-tight text-[#1E1B18]">Delete Memory Permanently?</h3>
              <p class="text-xs text-[#6D655C] mt-1.5 leading-relaxed">
                Are you sure you want to delete <strong class="text-[#1E1B18]">“{{ itemToDelete()?.title }}”</strong>? This action will remove it from the district board and permanently purge the file from Cloudflare R2 storage.
              </p>
            </div>

            <div class="pt-2 flex items-center justify-end gap-2">
              <button
                type="button"
                (click)="cancelDelete()"
                [disabled]="isDeleting()"
                class="px-4 py-2 rounded-full border border-[#DFD5C8] text-xs font-medium text-[#1E1B18] hover:bg-[#F3ECE2] transition cursor-pointer">
                Cancel
              </button>

              <button
                type="button"
                (click)="executeDelete()"
                [disabled]="isDeleting()"
                class="px-4 py-2 rounded-full bg-rose-600 text-white text-xs font-medium hover:bg-rose-700 transition flex items-center gap-1.5 shadow-sm cursor-pointer">
                @if (isDeleting()) {
                  <span class="w-3.5 h-3.5 border-2 border-white/80 border-t-transparent rounded-full animate-spin"></span>
                  <span>Purging...</span>
                } @else {
                  <span>Delete Memory</span>
                }
              </button>
            </div>
          </div>
        </div>
      }

      <!-- EDIT CAPTION MODAL -->
      @if (itemToEdit(); as editItem) {
        <div
          class="fixed inset-0 z-50 bg-[#1E1B18]/55 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-fadeIn"
          (pointerdown)="onBackdropPointerDown($event)"
          (click)="onBackdropClick($event, 'edit')">
          <div
            class="bg-[#FFFDF9] rounded-3xl max-w-md w-full p-5 sm:p-6 space-y-4 shadow-2xl border border-[#E6DDD2] max-h-[90vh] overflow-y-auto"
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-caption-modal-title"
            (click)="$event.stopPropagation()">

            <!-- Header -->
            <div class="flex items-center justify-between border-b border-[#E6DDD2] pb-3.5">
              <div class="flex items-center gap-2.5">
                <div class="w-9 h-9 rounded-xl bg-[#F5E6DF] text-[#B84E29] flex items-center justify-center shrink-0">
                  <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.9">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                  </svg>
                </div>
                <div>
                  <h3 id="edit-caption-modal-title" class="font-serif-display text-lg leading-tight text-[#1E1B18]">
                    Edit {{ editItem.type === 'video' ? 'Video' : 'Photo' }} Caption
                  </h3>
                  <p class="text-[11px] text-[#6D655C] flex items-center gap-1">
                    <span>{{ editItem.location?.district || 'District Board' }}</span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                (click)="cancelEditCaption()"
                [disabled]="isSavingCaption()"
                aria-label="Close edit dialog"
                class="w-8 h-8 rounded-full bg-[#F3ECE2] hover:bg-[#E6DDD2] text-[#6D655C] hover:text-[#1E1B18] flex items-center justify-center transition cursor-pointer disabled:opacity-50">
                <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <!-- Media Context Preview -->
            @if (editItem.media_url) {
              <div class="flex items-center gap-3 p-2.5 rounded-2xl bg-[#FAF6F0] border border-[#E6DDD2]">
                @if (editItem.type === 'video') {
                  <div class="w-14 h-14 rounded-xl bg-[#1E1B18] text-[#FFFDF9] flex items-center justify-center shrink-0">
                    <svg class="w-5 h-5 ml-0.5" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M8 5v14l11-7z"/>
                    </svg>
                  </div>
                } @else {
                  <img
                    [src]="editItem.media_url"
                    [alt]="editItem.title"
                    class="w-14 h-14 rounded-xl object-cover border border-[#FFFDF9] shadow-xs shrink-0" />
                }
                <div class="min-w-0 flex-1">
                  <span class="text-[10px] uppercase font-semibold tracking-[0.12em] text-[#8A8177] block">
                    Current caption
                  </span>
                  <p class="text-xs font-medium text-[#1E1B18] truncate mt-0.5">
                    {{ editItem.title }}
                  </p>
                </div>
              </div>
            }

            <!-- Caption Form -->
            <form [formGroup]="editCaptionForm" (ngSubmit)="saveEditedCaption()" class="space-y-3">
              <div class="space-y-1.5">
                <div class="flex items-center justify-between text-xs">
                  <label for="edit-caption-input" class="font-semibold text-[#1E1B18]">
                    New Caption *
                  </label>
                  <span
                    class="text-[11px] text-[#8A8177] font-mono tabular-nums"
                    [class.text-[#B84E29]]="editCaptionLength() > 140">
                    {{ editCaptionLength() }} / 160
                  </span>
                </div>
                <textarea
                  id="edit-caption-input"
                  formControlName="title"
                  rows="3"
                  maxlength="160"
                  placeholder="Write a warm, descriptive caption..."
                  class="w-full p-3 rounded-2xl border border-[#DFD5C8] text-xs bg-[#FAF6F0] focus:bg-[#FFFDF9] focus:outline-none focus:border-[#B84E29] focus:ring-2 focus:ring-[#B84E29]/15 resize-none leading-relaxed transition">
                </textarea>
                @if (editCaptionForm.get('title')?.touched && editCaptionForm.get('title')?.invalid) {
                  <p class="text-[11px] text-rose-600">
                    Caption must be between 3 and 160 characters.
                  </p>
                }
              </div>

              @if (isSavingCaption()) {
                <div class="flex items-center gap-2 px-3 py-2.5 rounded-2xl bg-[#F5E6DF]/70 border border-[#B84E29]/20 text-[#8F3A1C] text-xs font-medium">
                  <span class="w-3.5 h-3.5 border-2 border-[#B84E29] border-t-transparent rounded-full animate-spin shrink-0"></span>
                  <span>Checking content safety...</span>
                </div>
              }

              @if (editCaptionError()) {
                <div class="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2 leading-relaxed">
                  <svg class="w-4 h-4 shrink-0 text-rose-600 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.9">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
                  </svg>
                  <span>{{ editCaptionError() }}</span>
                </div>
              }

              <div class="pt-1 flex items-center justify-end gap-2">
                <button
                  type="button"
                  (click)="cancelEditCaption()"
                  [disabled]="isSavingCaption()"
                  class="flex-1 sm:flex-none px-4 py-2.5 rounded-full border border-[#DFD5C8] text-xs font-medium text-[#1E1B18] hover:bg-[#F3ECE2] transition cursor-pointer disabled:opacity-50">
                  Cancel
                </button>
                <button
                  type="submit"
                  [disabled]="editCaptionForm.invalid || isSavingCaption()"
                  class="flex-1 sm:flex-none px-5 py-2.5 rounded-full bg-[#B84E29] hover:bg-[#9E3F1E] active:scale-95 text-white text-xs font-medium shadow-sm transition cursor-pointer disabled:opacity-50">
                  {{ isSavingCaption() ? 'Checking safety...' : 'Save Caption' }}
                </button>
              </div>
            </form>
          </div>
        </div>
      }

      <!-- LIGHTBOX PREVIEW MODAL FOR CABINET PHOTOS & VIDEOS -->
      @if (expandedMediaItem(); as preview) {
        <div
          class="fixed inset-0 z-50 bg-[#1E1B18]/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 animate-fadeIn"
          (pointerdown)="onBackdropPointerDown($event)"
          (click)="onBackdropClick($event, 'preview')">
          <div
            class="bg-[#FFFDF9] rounded-3xl max-w-3xl w-full overflow-hidden shadow-2xl border border-[#E6DDD2] max-h-[94vh] flex flex-col"
            role="dialog"
            aria-modal="true"
            [attr.aria-label]="preview.title"
            (click)="$event.stopPropagation()">

            <!-- Modal Header -->
            <div class="flex items-center justify-between gap-3 px-4 sm:px-5 py-3 border-b border-[#E6DDD2] bg-[#FAF6F0]">
              <div class="flex items-center gap-2 min-w-0">
                <span
                  [ngClass]="preview.type === 'video' ? 'bg-[#E7F0EE] text-[#23534D]' : 'bg-[#F5E6DF] text-[#B84E29]'"
                  class="text-[10px] uppercase tracking-wider font-semibold px-2.5 py-0.5 rounded-full shrink-0">
                  {{ preview.type }}
                </span>
                <h3 class="font-serif-display text-base sm:text-lg leading-tight text-[#1E1B18] truncate">
                  {{ preview.title }}
                </h3>
                @let previewBadge = getModerationBadge(preview.moderation_status);
                <span
                  class="hidden sm:inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold border shrink-0"
                  [ngClass]="previewBadge.classes">
                  {{ previewBadge.label }}
                </span>
              </div>

              <button
                type="button"
                (click)="closeMediaPreview()"
                aria-label="Close preview"
                class="w-8 h-8 rounded-full bg-[#EFE8DC] hover:bg-[#E6DDD2] text-[#574F47] hover:text-[#1E1B18] flex items-center justify-center transition shrink-0 cursor-pointer">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <!-- Full Media Stage -->
            <div class="relative bg-[#141210] flex items-center justify-center min-h-[260px] flex-1 overflow-hidden">
              @if (preview.type === 'video') {
                <video
                  [src]="preview.media_url"
                  controls
                  autoplay
                  playsinline
                  class="w-full max-h-[72vh] object-contain bg-black">
                </video>
              } @else {
                <img
                  [src]="preview.media_url"
                  [alt]="preview.title"
                  class="w-full max-h-[72vh] object-contain select-none" />
              }

              @if (viewableMediaList().length > 1) {
                <button
                  type="button"
                  (click)="stepMediaPreview(-1)"
                  aria-label="Previous media"
                  class="absolute left-2.5 sm:left-3.5 top-1/2 -translate-y-1/2 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#1E1B18]/65 hover:bg-[#1E1B18]/90 text-[#FFFDF9] backdrop-blur-xs flex items-center justify-center transition cursor-pointer shadow-md">
                  <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7" />
                  </svg>
                </button>
                <button
                  type="button"
                  (click)="stepMediaPreview(1)"
                  aria-label="Next media"
                  class="absolute right-2.5 sm:right-3.5 top-1/2 -translate-y-1/2 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#1E1B18]/65 hover:bg-[#1E1B18]/90 text-[#FFFDF9] backdrop-blur-xs flex items-center justify-center transition cursor-pointer shadow-md">
                  <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" />
                  </svg>
                </button>
              }
            </div>

            <!-- Footer Metadata & Quick Actions -->
            <div class="px-4 sm:px-5 py-3 bg-[#FAF6F0] border-t border-[#E6DDD2] flex flex-wrap items-center justify-between gap-2 text-xs text-[#6D655C]">
              <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span class="inline-flex items-center gap-1.5 text-[#1E1B18] font-medium">
                  <svg class="w-3.5 h-3.5 text-[#B84E29] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.9">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
                    <path stroke-linecap="round" stroke-linejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
                  </svg>
                  <span>{{ formatLetterLocation(preview.location) }}</span>
                </span>
                <span class="text-[11px] text-[#8A8177]">
                  {{ preview.captured_at ? ('Captured ' + formatReadableDate(preview.captured_at)) : formatReadableDate(preview.created_at) }}
                </span>
                @if (viewableMediaList().length > 1) {
                  <span class="text-[11px] font-mono tabular-nums text-[#8A8177]">
                    {{ expandedMediaIndex() + 1 }} / {{ viewableMediaList().length }}
                  </span>
                }
              </div>

              <div class="flex items-center gap-1.5">
                @if (preview.moderation_status !== 'rejected') {
                  <button
                    type="button"
                    (click)="closeMediaPreview(); openEditCaption(preview)"
                    class="px-3 py-1 rounded-full text-[11px] font-medium text-[#1E1B18] bg-[#FFFDF9] hover:bg-[#F5E6DF] hover:text-[#B84E29] border border-[#DFD5C8] transition flex items-center gap-1 cursor-pointer">
                    <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                    </svg>
                    <span>Edit</span>
                  </button>
                }
                <button
                  type="button"
                  (click)="closeMediaPreview(); confirmDelete(preview)"
                  class="px-3 py-1 rounded-full text-[11px] font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition flex items-center gap-1 cursor-pointer">
                  <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                  <span>Delete</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      }
    </div>
  `
})
export class UserCabinetComponent implements OnInit, OnDestroy {
  readonly auth = inject(AuthService);
  private memoryService = inject(MemoryService);
  private moderationService = inject(ModerationService);
  private fb = inject(FormBuilder);

  readonly activeTab = signal<'profile' | 'unlocked-letters' | 'sealed-capsules' | 'media'>('profile');

  // Profile
  readonly profileForm: FormGroup;
  readonly isSavingProfile = signal<boolean>(false);
  readonly profileSuccess = signal<string | null>(null);
  readonly profileError = signal<string | null>(null);
  readonly isResendingInCabinet = signal<boolean>(false);
  readonly cabinetResendSuccess = signal<boolean>(false);

  // Unlocked letters
  readonly unlockedLetters = signal<MemoryItem[]>([]);
  readonly isLoadingLetters = signal<boolean>(false);

  // Sealed letters
  readonly sealedLetters = signal<LockedLetterItem[]>([]);
  readonly isLoadingSealed = signal<boolean>(false);

  // Media
  readonly mediaList = signal<MemoryItem[]>([]);
  readonly isLoadingMedia = signal<boolean>(false);
  readonly expandedMediaItem = signal<MemoryItem | null>(null);
  readonly itemToDelete = signal<MemoryItem | null>(null);
  readonly isDeleting = signal<boolean>(false);
  readonly deleteSuccess = signal<string | null>(null);

  readonly viewableMediaList = computed(() =>
    this.mediaList().filter((item) => Boolean(item.media_url))
  );

  readonly expandedMediaIndex = computed(() => {
    const active = this.expandedMediaItem();
    if (!active) return -1;
    return this.viewableMediaList().findIndex((item) => item.id === active.id);
  });

  // Caption Editing
  readonly editCaptionForm: FormGroup;
  readonly itemToEdit = signal<MemoryItem | null>(null);
  readonly isSavingCaption = signal<boolean>(false);
  readonly editCaptionError = signal<string | null>(null);
  readonly editSuccess = signal<string | null>(null);

  // Pending Moderation Retry
  readonly retryingMemoryId = signal<string | null>(null);
  readonly retryErrorById = signal<Record<string, string>>({});
  readonly retrySuccess = signal<string | null>(null);

  // Live timer tick
  private timerIntervalId: any = null;
  readonly currentTimeTick = signal<number>(Date.now());

  readonly userInitial = computed(() => {
    const nick = this.auth.currentUser()?.nickname;
    return nick ? nick.charAt(0).toUpperCase() : 'U';
  });

  constructor() {
    this.profileForm = this.fb.group({
      nickname: [
        this.auth.currentUser()?.nickname || '',
        [
          Validators.required,
          Validators.minLength(2),
          Validators.maxLength(30),
          Validators.pattern(/^[a-zA-Z0-9_.-]+$/)
        ]
      ]
    });

    this.editCaptionForm = this.fb.group({
      title: [
        '',
        [
          Validators.required,
          Validators.minLength(3),
          Validators.maxLength(160)
        ]
      ]
    });
  }

  ngOnInit(): void {
    this.loadAllCabinetData();

    // Setup live interval for countdown timer (ticks every 1s)
    this.timerIntervalId = setInterval(() => {
      this.currentTimeTick.set(Date.now());
    }, 1000);
  }

  ngOnDestroy(): void {
    if (this.timerIntervalId) {
      clearInterval(this.timerIntervalId);
    }
  }

  async loadAllCabinetData(): Promise<void> {
    await Promise.all([
      this.loadUnlockedLetters(),
      this.loadSealedLetters(),
      this.loadMedia()
    ]);
  }

  async loadUnlockedLetters(): Promise<void> {
    this.isLoadingLetters.set(true);
    try {
      const items = await this.memoryService.fetchUserUnlockedPrivateLetters();
      this.unlockedLetters.set(items);
    } finally {
      this.isLoadingLetters.set(false);
    }
  }

  async loadSealedLetters(): Promise<void> {
    this.isLoadingSealed.set(true);
    try {
      const items = await this.memoryService.fetchUserLockedLetters();
      this.sealedLetters.set(items);
    } finally {
      this.isLoadingSealed.set(false);
    }
  }

  async loadMedia(): Promise<void> {
    this.isLoadingMedia.set(true);
    try {
      const items = await this.memoryService.fetchUserMediaMemories();
      this.mediaList.set(items);
    } finally {
      this.isLoadingMedia.set(false);
    }
  }

  async onResendCabinetEmail(): Promise<void> {
    if (this.isResendingInCabinet()) return;
    this.isResendingInCabinet.set(true);
    this.cabinetResendSuccess.set(false);

    const res = await this.auth.resendConfirmationEmail();
    this.isResendingInCabinet.set(false);

    if (res.success) {
      this.cabinetResendSuccess.set(true);
      setTimeout(() => this.cabinetResendSuccess.set(false), 5000);
    }
  }

  async onSaveProfile(): Promise<void> {
    if (this.profileForm.invalid) return;

    this.isSavingProfile.set(true);
    this.profileSuccess.set(null);
    this.profileError.set(null);

    const newNickname = this.profileForm.value.nickname.trim();

    try {
      const res = await this.auth.updateNickname(newNickname);
      if (res.success) {
        this.profileSuccess.set('Nickname successfully updated!');
      } else {
        if (res.error?.includes('unique') || res.error?.includes('profiles_nickname_key')) {
          this.profileError.set('This nickname is already taken. Please choose another.');
        } else {
          this.profileError.set(res.error || 'Failed to update nickname.');
        }
      }
    } catch (err: unknown) {
      this.profileError.set('An error occurred while updating nickname.');
    } finally {
      this.isSavingProfile.set(false);
    }
  }

  getCountdown(unlockDateStr: string): CountdownDisplay {
    // Reading currentTimeTick signal triggers reactive re-evaluation
    const now = this.currentTimeTick();
    const target = new Date(unlockDateStr).getTime();
    const diff = target - now;

    if (diff <= 0) {
      return { days: '00', hours: '00', minutes: '00', seconds: '00', isExpired: true };
    }

    const totalSec = Math.floor(diff / 1000);
    const d = Math.floor(totalSec / 86400);
    const h = Math.floor((totalSec % 86400) / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;

    return {
      days: String(d).padStart(2, '0'),
      hours: String(h).padStart(2, '0'),
      minutes: String(m).padStart(2, '0'),
      seconds: String(s).padStart(2, '0'),
      isExpired: false
    };
  }

  editCaptionLength(): number {
    return (this.editCaptionForm.get('title')?.value || '').trim().length;
  }

  openEditCaption(item: MemoryItem): void {
    this.itemToEdit.set(item);
    this.editCaptionError.set(null);
    this.editSuccess.set(null);
    this.editCaptionForm.reset({ title: item.title });
  }

  cancelEditCaption(): void {
    if (this.isSavingCaption()) return;
    this.itemToEdit.set(null);
    this.editCaptionError.set(null);
  }

  async saveEditedCaption(): Promise<void> {
    const item = this.itemToEdit();
    if (!item || this.editCaptionForm.invalid || this.isSavingCaption()) return;

    const cleanTitle = String(this.editCaptionForm.value.title || '').trim();
    if (cleanTitle.length < 3 || cleanTitle.length > 160) {
      this.editCaptionError.set('Caption must be between 3 and 160 characters.');
      return;
    }

    if (cleanTitle === item.title.trim()) {
      this.itemToEdit.set(null);
      return;
    }

    this.isSavingCaption.set(true);
    this.editCaptionError.set(null);
    this.editSuccess.set(null);

    try {
      const res = await this.memoryService.updateUserMemoryTitle(item.id, cleanTitle);
      if (res.success && res.title) {
        const updatedTitle = res.title;
        this.mediaList.update((items) =>
          items.map((m) => (m.id === item.id ? { ...m, title: updatedTitle } : m))
        );
        this.itemToEdit.set(null);
        this.editSuccess.set('Caption updated and verified!');
        setTimeout(() => this.editSuccess.set(null), 5000);
      } else {
        this.editCaptionError.set(res.error || 'Could not update caption.');
      }
    } finally {
      this.isSavingCaption.set(false);
    }
  }

  async retryModeration(memoryId: string, title: string): Promise<void> {
    if (this.retryingMemoryId()) return;

    this.retryingMemoryId.set(memoryId);
    this.retrySuccess.set(null);
    this.retryErrorById.update((map) => {
      const next = { ...map };
      delete next[memoryId];
      return next;
    });

    try {
      const res = await this.memoryService.retryPendingModeration(memoryId);

      if (res.success && res.status === 'approved') {
        this.mediaList.update((items) =>
          items.map((m) =>
            m.id === memoryId ? { ...m, moderation_status: 'approved', moderation_reason: null } : m
          )
        );
        this.sealedLetters.update((items) =>
          items.map((l) =>
            l.id === memoryId ? { ...l, moderation_status: 'approved', moderation_reason: null } : l
          )
        );
        this.retrySuccess.set(`"${title}" passed safety check and is now live on the main board!`);
        setTimeout(() => this.retrySuccess.set(null), 6000);
      } else if (res.status === 'rejected') {
        this.mediaList.update((items) =>
          items.map((m) =>
            m.id === memoryId
              ? {
                  ...m,
                  moderation_status: 'rejected',
                  moderation_reason: res.reason ?? null,
                  media_url: res.r2Purged ? null : m.media_url
                }
              : m
          )
        );
        this.sealedLetters.update((items) =>
          items.map((l) =>
            l.id === memoryId
              ? { ...l, moderation_status: 'rejected', moderation_reason: res.reason ?? null }
              : l
          )
        );
      } else {
        this.retryErrorById.update((map) => ({
          ...map,
          [memoryId]: res.error || 'Safety check could not be completed right now.'
        }));
      }
    } finally {
      this.retryingMemoryId.set(null);
    }
  }

  @HostListener('window:keydown', ['$event'])
  onWindowKeydown(event: KeyboardEvent): void {
    if (!this.expandedMediaItem()) return;
    if (event.key === 'Escape') {
      this.closeMediaPreview();
    } else if (event.key === 'ArrowLeft') {
      this.stepMediaPreview(-1);
    } else if (event.key === 'ArrowRight') {
      this.stepMediaPreview(1);
    }
  }

  // Modal backdrop drag-selection guard
  private backdropPointerDown = false;

  onBackdropPointerDown(event: PointerEvent): void {
    this.backdropPointerDown = event.target === event.currentTarget;
  }

  onBackdropClick(event: MouseEvent, modal: 'delete' | 'edit' | 'preview'): void {
    if (this.backdropPointerDown && event.target === event.currentTarget) {
      if (modal === 'delete') this.cancelDelete();
      else if (modal === 'edit') this.cancelEditCaption();
      else this.closeMediaPreview();
    }
    this.backdropPointerDown = false;
  }

  openMediaPreview(item: MemoryItem): void {
    if (!item.media_url) return;
    this.expandedMediaItem.set(item);
  }

  closeMediaPreview(): void {
    this.expandedMediaItem.set(null);
  }

  stepMediaPreview(delta: -1 | 1): void {
    const list = this.viewableMediaList();
    if (list.length <= 1) return;
    const idx = this.expandedMediaIndex();
    if (idx < 0) return;
    const nextIdx = (idx + delta + list.length) % list.length;
    this.expandedMediaItem.set(list[nextIdx]);
  }

  confirmDelete(item: MemoryItem): void {
    this.itemToDelete.set(item);
  }

  cancelDelete(): void {
    this.itemToDelete.set(null);
  }

  async executeDelete(): Promise<void> {
    const item = this.itemToDelete();
    if (!item) return;

    this.isDeleting.set(true);
    this.deleteSuccess.set(null);

    try {
      const res = await this.memoryService.deleteUserMemory(item.id, item.media_url);
      if (res.success) {
        this.mediaList.update((items) => items.filter((m) => m.id !== item.id));
        this.deleteSuccess.set(`"${item.title}" successfully deleted and purged.`);
      }
    } finally {
      this.isDeleting.set(false);
      this.itemToDelete.set(null);
    }
  }

  getModerationBadge(status?: ModerationStatus): { label: string; classes: string } {
    switch (status) {
      case 'pending':
        return {
          label: 'Pending',
          classes: 'bg-[#F5E6DF] text-[#9E3F1E] border-[#B84E29]/20'
        };
      case 'rejected':
        return {
          label: 'Rejected',
          classes: 'bg-rose-50 text-rose-700 border-rose-200'
        };
      case 'flagged':
        return {
          label: 'Under Review',
          classes: 'bg-orange-50 text-orange-800 border-orange-200'
        };
      case 'approved':
      default:
        return {
          label: 'Approved',
          classes: 'bg-[#E7F0EE] text-[#23534D] border-[#23534D]/20'
        };
    }
  }

  getFriendlyModerationReason(reason?: string | null): string {
    return this.moderationService.formatFriendlyReason(reason);
  }

  formattedJoinDate(): string {
    const raw = this.auth.currentUser()?.created_at;
    if (!raw) return 'Recently';
    return this.formatReadableDate(raw);
  }

  formatLetterLocation(loc?: Partial<LocationPin> | null): string {
    return loc ? formatLocationLabel(loc) : 'District Board';
  }

  formatReadableDate(dateStr: string): string {
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      });
    } catch {
      return dateStr;
    }
  }
}
