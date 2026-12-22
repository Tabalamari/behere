import { Component, inject, signal, computed, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AiAudioService } from '../../../core/services/ai-audio.service';
import { BoardStateService } from '../../../core/services/board-state.service';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-audio-story-bar',
  standalone: true,
  imports: [CommonModule],
  template: `
    <section class="bh-surface rounded-3xl p-4 sm:p-5 space-y-3 transition-all relative overflow-hidden">
      <!-- Native HTML5 Audio Element in DOM for 100% reliable Chrome/Safari playback -->
      <audio
        #audioPlayer
        [src]="audio.currentAudioUrl()"
        preload="auto"
        (timeupdate)="onAudioTimeUpdate(audioPlayer)"
        (loadedmetadata)="onAudioLoadedMetadata(audioPlayer)"
        (durationchange)="onAudioLoadedMetadata(audioPlayer)"
        (ended)="onAudioEnded()"
        (play)="onAudioPlay()"
        (playing)="onAudioPlay()"
        (error)="onAudioError(audioPlayer)"
        class="hidden">
      </audio>

      <!-- Top Row: Editorial Header + Status + Transcript Toggle -->
      <div class="flex flex-wrap items-center justify-between gap-2.5">
        <div class="flex items-center gap-2.5 min-w-0">
          <div class="w-8 h-8 rounded-xl bg-[#F5E6DF] text-[#B84E29] flex items-center justify-center shrink-0">
            <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.85">
              <path stroke-linecap="round" stroke-linejoin="round" d="M12 18.75a6 6 0 006-6v-1.5m-6 7.5a6 6 0 01-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 01-3-3V4.5a3 3 0 116 0v8.25a3 3 0 01-3 3z" />
            </svg>
          </div>
          <div class="min-w-0">
            <div class="flex items-center gap-2 flex-wrap">
              <h3 class="font-serif-display text-[15px] sm:text-base font-semibold tracking-tight text-[#1E1B18] leading-none">
                AI Local Historian
              </h3>
              <span class="text-xs text-[#6D655C] truncate">
                · {{ boardState.selectedLocation()?.district || 'Global Brighton Archive' }}
              </span>
            </div>
          </div>
        </div>

        <!-- Cache Status Badge + Transcript Toggle -->
        <div class="flex items-center gap-2 flex-wrap">
          @if (audio.isCacheValid()) {
            <span
              title="Narration matches all visible memories on the Canvas"
              class="px-2.5 py-1 rounded-full bg-[#E7F0EE] text-[#23534D] border border-[#23534D]/15 text-[11px] font-medium flex items-center gap-1.5">
              <svg class="w-3 h-3 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
              </svg>
              <span>Archival Audio Ready</span>
            </span>
          } @else {
            <span
              title="New memories were added to this district. Click Play to synthesize fresh audio narration."
              class="px-2.5 py-1 rounded-full bg-[#F5E6DF] text-[#9E3F1E] border border-[#B84E29]/20 text-[11px] font-medium flex items-center gap-1.5">
              <span class="w-1.5 h-1.5 rounded-full bg-[#B84E29]"></span>
              <span>New Memories Added</span>
            </span>
          }

          <!-- Transcript Toggle -->
          <button
            type="button"
            (click)="isTranscriptOpen.set(!isTranscriptOpen())"
            class="px-2.5 py-1 rounded-full text-[11px] font-medium text-[#6D655C] hover:text-[#1E1B18] hover:bg-[#F3ECE2] border border-transparent hover:border-[#E6DDD2] transition inline-flex items-center gap-1 cursor-pointer">
            <span>{{ isTranscriptOpen() ? 'Hide Script' : 'Read Script' }}</span>
            <svg
              class="w-3 h-3 transition-transform duration-200"
              [class.rotate-180]="isTranscriptOpen()"
              fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7" />
            </svg>
          </button>
        </div>
      </div>

      <!-- Main Controls Bar: Play/Pause/Stop + Waveform + Progress -->
      <div class="flex items-center gap-3 sm:gap-4 bg-[#FAF6F0]/90 p-3 sm:p-3.5 rounded-2xl border border-[#E6DDD2]/90">
        <!-- CONTROLS GROUP: PLAY/PAUSE + STOP -->
        <div class="flex items-center gap-2 shrink-0">
          @if (audio.isGenerating()) {
            <!-- Loading Spinner Button -->
            <button
              type="button"
              disabled
              title="Generating spoken narration..."
              class="w-11 h-11 rounded-2xl bg-[#B84E29] text-white flex items-center justify-center shadow-sm shrink-0 opacity-85 cursor-wait">
              <svg class="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
                <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="2.5"></circle>
                <path class="opacity-90" fill="currentColor" d="M4 12a8 8 0 018-8v3a5 5 0 00-5 5H4z"></path>
              </svg>
            </button>
          } @else if (audio.isPlaying()) {
            <!-- EXPLICIT PAUSE BUTTON -->
            <button
              type="button"
              (click)="onPauseClick()"
              title="Pause spoken narration"
              aria-label="Pause spoken narration"
              class="w-11 h-11 rounded-2xl bg-[#1E1B18] hover:bg-[#332E29] text-[#FFFDF9] flex items-center justify-center shadow-sm shrink-0 transition active:scale-95 cursor-pointer">
              <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                <path d="M6 4h4v16H6V4zm8 0h4v16h-4V4z"/>
              </svg>
            </button>
          } @else {
            <!-- PLAY / RESUME BUTTON -->
            <button
              type="button"
              (click)="onPlayClick()"
              [title]="audio.currentTime() > 0 ? 'Resume spoken narration' : 'Play spoken narration'"
              [attr.aria-label]="audio.currentTime() > 0 ? 'Resume spoken narration' : 'Play spoken narration'"
              class="w-11 h-11 rounded-2xl bg-[#B84E29] hover:bg-[#9E3F1E] text-white flex items-center justify-center shadow-sm shrink-0 transition active:scale-95 cursor-pointer">
              <svg class="w-4 h-4 ml-0.5" fill="currentColor" viewBox="0 0 24 24">
                <path d="M8 5v14l11-7z"/>
              </svg>
            </button>
          }

          <!-- Dedicated Stop & Reset Button -->
          @if (audio.isPlaying() || audio.currentTime() > 0) {
            <button
              type="button"
              (click)="onStopClick()"
              title="Stop playback and rewind to beginning"
              aria-label="Stop playback"
              class="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-[#FFFDF9] hover:bg-[#F3ECE2] text-[#6D655C] hover:text-[#1E1B18] border border-[#DFD5C8] flex items-center justify-center shrink-0 transition active:scale-95 cursor-pointer">
              <svg class="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
                <path d="M6 6h12v12H6z"/>
              </svg>
            </button>
          }
        </div>

        <!-- Progress & Text Section -->
        <div class="flex-1 min-w-0 flex flex-col justify-center gap-1.5">
          <div class="flex items-center justify-between gap-2 text-[11px] text-[#6D655C]">
            @if (audio.isGenerating()) {
              <span class="font-medium text-[#B84E29] animate-pulse truncate">
                Researching local archival history...
              </span>
            } @else if (audio.isPlaying()) {
              <span class="truncate font-semibold text-[#B84E29] flex items-center gap-2">
                <span class="inline-block w-2 h-2 rounded-full bg-[#23534D] animate-pulse shrink-0"></span>
                <span class="truncate">Now Playing · {{ audio.currentStory()?.audio_url ? 'Archival Spoken Narration' : 'Local Historian Narration' }}</span>
              </span>
            } @else if (audio.currentTime() > 0) {
              <span class="truncate font-medium text-[#8F3A1C] flex items-center gap-1.5">
                <span class="inline-block w-2 h-2 rounded-full bg-[#B84E29]/70 shrink-0"></span>
                Paused · Click play to resume
              </span>
            } @else if (!audio.isCacheValid() && !auth.isAuthenticated()) {
              <span class="text-[#8F3A1C] font-medium truncate">
                New memories added · Sign in to refresh narration
              </span>
            } @else if (!audio.isCacheValid()) {
              <span class="text-[#8F3A1C] font-medium truncate">
                New memories added · Click Play to refresh narration
              </span>
            } @else {
              <span class="truncate font-medium text-[#1E1B18]">
                {{ audio.currentStory()?.audio_url ? 'Archival Spoken Narration' : 'Local Historian Narration' }}
              </span>
            }

            <div class="flex items-center gap-2.5 shrink-0">
              <!-- Subtle Editorial Acoustic Waveform -->
              <div class="hidden sm:flex items-end gap-[2.5px] h-3.5" aria-hidden="true">
                <span
                  class="w-[2.5px] rounded-full transition-colors"
                  [ngClass]="audio.isPlaying() ? 'bg-[#B84E29] h-full bh-wave-bar' : 'bg-[#D7CBBF] h-1.5'"
                  style="animation-delay: 0ms"></span>
                <span
                  class="w-[2.5px] rounded-full transition-colors"
                  [ngClass]="audio.isPlaying() ? 'bg-[#B84E29] h-full bh-wave-bar' : 'bg-[#D7CBBF] h-2.5'"
                  style="animation-delay: 180ms"></span>
                <span
                  class="w-[2.5px] rounded-full transition-colors"
                  [ngClass]="audio.isPlaying() ? 'bg-[#B84E29] h-full bh-wave-bar' : 'bg-[#D7CBBF] h-3'"
                  style="animation-delay: 340ms"></span>
                <span
                  class="w-[2.5px] rounded-full transition-colors"
                  [ngClass]="audio.isPlaying() ? 'bg-[#B84E29] h-full bh-wave-bar' : 'bg-[#D7CBBF] h-2'"
                  style="animation-delay: 120ms"></span>
                <span
                  class="w-[2.5px] rounded-full transition-colors"
                  [ngClass]="audio.isPlaying() ? 'bg-[#B84E29] h-full bh-wave-bar' : 'bg-[#D7CBBF] h-1.5'"
                  style="animation-delay: 260ms"></span>
              </div>

              <span class="font-mono text-[10px] tabular-nums text-[#6D655C]">
                {{ formattedCurrentTime() }} / {{ formattedDuration() }}
              </span>
            </div>
          </div>

          <!-- Clickable Progress Bar -->
          <div
            (click)="onScrubProgress($event)"
            class="relative w-full h-2 bg-[#E6DDD2] rounded-full overflow-hidden cursor-pointer group">
            <div
              class="h-full bg-[#B84E29] rounded-full transition-all duration-100"
              [style.width.%]="progressPercentage()"></div>
          </div>
        </div>
      </div>

      <!-- EXPANDABLE TRANSCRIPT DRAWER -->
      @if (isTranscriptOpen()) {
        <div class="p-4 sm:p-5 rounded-2xl bg-[#FCF9F2] border border-[#E6DDD2] animate-fadeIn relative">
          <div class="flex items-center justify-between text-[10px] uppercase tracking-[0.14em] font-semibold text-[#8A8177] mb-2">
            <span>Archival Spoken Script</span>
            <span>Local History</span>
          </div>
          <p class="font-serif-display text-[13.5px] sm:text-sm leading-relaxed text-[#2C2723] italic">
            “{{ audio.currentStory()?.transcript }}”
          </p>
        </div>
      }

      <!-- ERROR ALERT -->
      @if (audio.errorMessage()) {
        <div class="px-3.5 py-2.5 rounded-2xl bg-rose-50/90 border border-rose-200/80 text-rose-800 text-xs flex items-center justify-between gap-2">
          <div class="flex items-center gap-2 min-w-0">
            <svg class="w-4 h-4 shrink-0 text-rose-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.9">
              <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
            </svg>
            <span class="truncate">{{ audio.errorMessage() }}</span>
          </div>
          <button
            type="button"
            (click)="audio.errorMessage.set(null)"
            aria-label="Dismiss audio error"
            class="w-6 h-6 rounded-full hover:bg-rose-100 text-rose-700 flex items-center justify-center shrink-0 cursor-pointer">
            <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      }
    </section>
  `
})
export class AudioStoryBarComponent {
  readonly audio = inject(AiAudioService);
  readonly boardState = inject(BoardStateService);
  readonly auth = inject(AuthService);

  @ViewChild('audioPlayer') audioPlayerRef?: ElementRef<HTMLAudioElement>;

  readonly isTranscriptOpen = signal<boolean>(false);

  readonly progressPercentage = computed(() => {
    const cur = this.audio.currentTime();
    const dur = this.audio.duration();
    if (!dur || dur <= 0) return 0;
    return Math.min(100, Math.max(0, (cur / dur) * 100));
  });

  readonly formattedCurrentTime = computed(() => {
    return this.formatTime(this.audio.currentTime());
  });

  readonly formattedDuration = computed(() => {
    return this.formatTime(this.audio.duration());
  });

  onPlayClick(): void {
    const el = this.audioPlayerRef?.nativeElement;
    this.audio.handlePlayOrGenerate(el);
  }

  onPauseClick(): void {
    const el = this.audioPlayerRef?.nativeElement;
    this.audio.pause(el);
  }

  onStopClick(): void {
    const el = this.audioPlayerRef?.nativeElement;
    this.audio.stop(el);
  }

  onAudioTimeUpdate(el: HTMLAudioElement): void {
    if (!this.audio.isUsingTTSActive()) {
      this.audio.currentTime.set(el.currentTime);
      if (!el.paused && !this.audio.isPlaying()) {
        this.audio.isPlaying.set(true);
      }
    }
  }

  onAudioLoadedMetadata(el: HTMLAudioElement): void {
    if (!this.audio.isUsingTTSActive() && el.duration && !isNaN(el.duration)) {
      this.audio.duration.set(el.duration);
    }
  }

  onAudioEnded(): void {
    this.audio.isPlaying.set(false);
    this.audio.currentTime.set(0);
  }

  onAudioPlay(): void {
    if (!this.audio.isUsingTTSActive()) {
      this.audio.isPlaying.set(true);
    }
  }

  onAudioError(el: HTMLAudioElement): void {
    if (!this.audio.isUsingTTSActive() && this.audio.isPlaying()) {
      console.warn('DOM Audio playback error:', el.error);
      const transcript = this.audio.currentStory()?.transcript;
      if (transcript) {
        this.audio.playSpeechSynthesis(transcript);
      }
    }
  }

  onScrubProgress(event: MouseEvent): void {
    const target = event.currentTarget as HTMLElement;
    const rect = target.getBoundingClientRect();
    const clickX = event.clientX - rect.left;
    const ratio = Math.min(1, Math.max(0, clickX / rect.width));
    const targetSeconds = ratio * this.audio.duration();
    const el = this.audioPlayerRef?.nativeElement;
    this.audio.seek(targetSeconds, el);
  }

  private formatTime(seconds: number): string {
    if (!seconds || isNaN(seconds)) return '0:00';
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
  }
}
