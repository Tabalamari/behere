import { Component, EventEmitter, Input, Output, inject, signal, OnChanges, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ModerationService } from '../../../core/services/moderation.service';
import { ModerationTargetType, ReportReason } from '../../../core/models/memory.model';

interface ReportOption {
  value: ReportReason;
  label: string;
  description: string;
}

@Component({
  selector: 'app-report-modal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    @if (isOpen) {
      <div
        class="fixed inset-0 z-[60] bg-black/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-fadeIn"
        (pointerdown)="onBackdropPointerDown($event)"
        (click)="onBackdropClick($event)">
        <div
          class="bg-white rounded-3xl max-w-md w-full p-5 sm:p-6 space-y-4 shadow-2xl border border-[#E5DDD3] max-h-[90vh] overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-modal-title"
          (click)="$event.stopPropagation()">

          <!-- Header -->
          <div class="flex items-start justify-between gap-3 border-b border-[#E5DDD3] pb-3">
            <div class="flex items-center gap-2.5 min-w-0">
              <div class="w-9 h-9 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 flex items-center justify-center text-base shrink-0">
                🚩
              </div>
              <div class="min-w-0">
                <h3 id="report-modal-title" class="font-serif-display text-base sm:text-lg leading-tight text-[#231F20]">
                  Report {{ targetTypeLabel }}
                </h3>
                @if (targetLabel) {
                  <p class="text-[11px] text-[#6E665F] truncate">
                    {{ targetLabel }}
                  </p>
                }
              </div>
            </div>
            <button
              type="button"
              (click)="onClose()"
              aria-label="Close report dialog"
              class="w-7 h-7 rounded-full bg-stone-200/80 hover:bg-stone-300 text-stone-700 flex items-center justify-center text-xs font-bold shrink-0 cursor-pointer">
              ✕
            </button>
          </div>

          @if (submittedSuccess()) {
            <!-- Success Confirmation -->
            <div class="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2 text-center">
              <div class="w-10 h-10 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-lg mx-auto">
                ✓
              </div>
              <h4 class="font-serif-display text-base leading-tight text-emerald-900">
                Report Submitted
              </h4>
              <p class="text-xs text-emerald-800 leading-relaxed">
                Thank you for helping keep Be HERE safe and welcoming. Content receiving multiple community reports is automatically paused for review.
              </p>
            </div>

            <button
              type="button"
              (click)="onClose()"
              class="w-full py-2.5 rounded-xl bg-[#231F20] hover:bg-[#3A3537] text-white text-xs font-semibold transition cursor-pointer">
              Done
            </button>
          } @else {
            <!-- Reason Selection -->
            <div class="space-y-2">
              <p class="text-xs font-semibold text-[#231F20]">
                Why are you reporting this {{ targetType }}?
              </p>

              <div class="space-y-1.5">
                @for (opt of reportOptions; track opt.value) {
                  <label
                    class="flex items-start gap-2.5 p-2.5 rounded-2xl border transition cursor-pointer"
                    [ngClass]="selectedReason() === opt.value
                      ? 'bg-[#FAF7F2] border-[#C85A32] ring-1 ring-[#C85A32]/20'
                      : 'bg-white border-[#E5DDD3] hover:bg-[#FAF7F2]/60'">
                    <input
                      type="radio"
                      name="reportReason"
                      [value]="opt.value"
                      [checked]="selectedReason() === opt.value"
                      (change)="selectedReason.set(opt.value)"
                      class="mt-0.5 accent-[#C85A32] cursor-pointer" />
                    <div class="min-w-0">
                      <span class="block text-xs font-semibold text-[#231F20]">
                        {{ opt.label }}
                      </span>
                      <span class="block text-[11px] text-[#6E665F] leading-snug">
                        {{ opt.description }}
                      </span>
                    </div>
                  </label>
                }
              </div>
            </div>

            <!-- Optional Details -->
            <div class="space-y-1">
              <div class="flex items-center justify-between text-[11px]">
                <label for="report-details" class="font-semibold text-[#231F20]">
                  Additional details <span class="font-normal text-[#6E665F]">(optional)</span>
                </label>
                <span class="text-[#6E665F]" [class.text-amber-700]="details.length > 260">
                  {{ details.length }} / 300
                </span>
              </div>
              <textarea
                id="report-details"
                [(ngModel)]="details"
                maxlength="300"
                rows="3"
                placeholder="Share any context that helps explain the issue..."
                class="w-full p-3 rounded-2xl border border-[#D8CEC2] text-xs bg-[#FAF7F2] focus:bg-white focus:outline-none focus:border-[#C85A32] resize-none leading-relaxed">
              </textarea>
            </div>

            <!-- Duplicate Warning or Error Banner -->
            @if (alreadyReportedWarning()) {
              <div class="p-3 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 text-xs flex items-start gap-2">
                <span class="shrink-0">ℹ️</span>
                <span>{{ alreadyReportedWarning() }}</span>
              </div>
            } @else if (errorMessage()) {
              <div class="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
                <span class="shrink-0">⚠️</span>
                <span>{{ errorMessage() }}</span>
              </div>
            }

            <!-- Actions -->
            <div class="pt-1 flex gap-2">
              <button
                type="button"
                (click)="onClose()"
                [disabled]="isSubmitting()"
                class="flex-1 py-2.5 rounded-xl border border-[#D8CEC2] text-xs font-semibold text-[#6E665F] hover:bg-stone-100 transition cursor-pointer disabled:opacity-50">
                Cancel
              </button>
              <button
                type="button"
                (click)="onSubmit()"
                [disabled]="isSubmitting() || !selectedReason()"
                class="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 active:scale-95 text-white text-xs font-bold shadow-xs transition cursor-pointer disabled:opacity-50">
                {{ isSubmitting() ? 'Submitting...' : 'Submit Report' }}
              </button>
            </div>
          }
        </div>
      </div>
    }
  `
})
export class ReportModalComponent implements OnChanges {
  private moderationService = inject(ModerationService);

  @Input() isOpen = false;
  @Input() targetType: ModerationTargetType = 'memory';
  @Input() targetId = '';
  @Input() targetLabel = '';

  @Output() closed = new EventEmitter<void>();

  readonly reportOptions: ReportOption[] = [
    {
      value: 'illegal',
      label: 'Illegal or dangerous content',
      description: 'Illegal activity, exploitation, or dangerous instructions.'
    },
    {
      value: 'nsfw_gore',
      label: 'Explicit, NSFW or graphic violence',
      description: 'Adult sexual content, nudity, gore, or disturbing imagery.'
    },
    {
      value: 'hate_harassment',
      label: 'Hate speech, harassment or doxxing',
      description: 'Abuse, slurs, threats, or sharing private personal info.'
    },
    {
      value: 'spam',
      label: 'Spam or scam',
      description: 'Phishing links, commercial ads, or repetitive junk.'
    },
    {
      value: 'other',
      label: 'Other safety concern',
      description: 'Another violation of Be HERE community guidelines.'
    }
  ];

  readonly selectedReason = signal<ReportReason>('spam');
  readonly isSubmitting = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);
  readonly alreadyReportedWarning = signal<string | null>(null);
  readonly submittedSuccess = signal<boolean>(false);
  details = '';

  get targetTypeLabel(): string {
    if (this.targetType === 'memory') return 'Memory';
    if (this.targetType === 'comment') return 'Comment';
    return 'Wish';
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['isOpen'] && this.isOpen) {
      this.resetState();
    }
  }

  private resetState(): void {
    this.selectedReason.set('spam');
    this.details = '';
    this.isSubmitting.set(false);
    this.errorMessage.set(null);
    this.alreadyReportedWarning.set(null);
    this.submittedSuccess.set(false);
  }

  private backdropPointerDown = false;

  onBackdropPointerDown(event: PointerEvent): void {
    this.backdropPointerDown = event.target === event.currentTarget;
  }

  onBackdropClick(event: MouseEvent): void {
    if (this.backdropPointerDown && event.target === event.currentTarget) {
      this.onClose();
    }
    this.backdropPointerDown = false;
  }

  onClose(): void {
    if (this.isSubmitting()) return;
    this.closed.emit();
  }

  async onSubmit(): Promise<void> {
    if (!this.targetId || this.isSubmitting()) return;

    this.isSubmitting.set(true);
    this.errorMessage.set(null);
    this.alreadyReportedWarning.set(null);

    const res = await this.moderationService.submitReport(
      this.targetType,
      this.targetId,
      this.selectedReason(),
      this.details
    );

    this.isSubmitting.set(false);

    if (res.success) {
      this.submittedSuccess.set(true);
    } else if (res.alreadyReported) {
      this.alreadyReportedWarning.set('You have already reported this content.');
    } else {
      this.errorMessage.set(res.error || 'Could not submit report. Please try again.');
    }
  }
}
