import { Component, inject, signal, effect, ElementRef, ViewChild, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { BoardStateService } from '../../../core/services/board-state.service';
import { AuthService } from '../../../core/services/auth.service';
import { AuthModalService } from '../../../core/services/auth-modal.service';
import { OverpassGeoService } from '../../../core/services/overpass-geo.service';
import { R2UploadService } from '../../../core/services/r2-upload.service';
import { MemoryService } from '../../../core/services/memory.service';
import { LocationPin, MemoryItem, MemoryType } from '../../../core/models/memory.model';
import { POPULAR_LOCATIONS_SEED } from '../../../core/constants/geo-data';

@Component({
  selector: 'app-controls-filter-bar',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule],
  template: `
    <section class="space-y-2.5">
      <!-- MAIN CONTROLS ROW -->
      <div class="bh-surface flex flex-col lg:flex-row lg:items-center justify-between gap-3 rounded-2xl p-3.5 sm:p-4">
        <!-- ROW 1 (or Left on desktop): Creation Action Buttons -->
        <div class="grid grid-cols-3 gap-2 w-full lg:w-auto">
          <button 
            type="button"
            (click)="onOpenCreateModal('photo')"
            class="bh-btn-lift py-2.5 px-3.5 rounded-xl bg-[#A67C46] hover:bg-[#8C6534] text-[#FDFBF7] text-xs font-semibold shadow-[0_4px_12px_-4px_rgba(166,124,70,0.38)] flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap">
            <svg class="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" stroke-width="1.85" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" d="M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z" />
              <circle cx="12" cy="13" r="4" />
            </svg>
            <span>Add Photo</span>
          </button>

          <button 
            type="button"
            (click)="onOpenCreateModal('video')"
            class="bh-btn-lift py-2.5 px-3.5 rounded-xl bg-[#F2E6D8] hover:bg-[#E8D7C3] text-[#7C5835] border border-[#DBC4A8] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap">
            <svg class="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" stroke-width="1.85" viewBox="0 0 24 24">
              <polygon points="23 7 16 12 23 17 23 7" stroke-linecap="round" stroke-linejoin="round" />
              <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
            </svg>
            <span>Add Video</span>
          </button>

          <button 
            type="button"
            (click)="onOpenCreateModal('letter')"
            class="bh-btn-lift py-2.5 px-3.5 rounded-xl bg-[#5A4032] hover:bg-[#463024] text-[#FDFBF7] text-xs font-semibold shadow-[0_4px_12px_-4px_rgba(90,64,50,0.32)] flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap">
            <svg class="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">
              <rect x="2" y="4" width="20" height="16" rx="2" />
              <path stroke-linecap="round" stroke-linejoin="round" d="M22 6l-10 7L2 6" />
            </svg>
            <span>Add Letter</span>
          </button>
        </div>

        <!-- ROW 2 (or Right on desktop): Cascading Location Autocomplete Filters -->
        <div class="flex flex-wrap sm:flex-nowrap items-center gap-2 w-full lg:w-auto">
          <!-- Country Filter -->
          <div class="relative flex-1 sm:w-36">
            <input 
              type="text" 
              placeholder="Country"
              [ngModel]="boardState.filterCountry()"
              (ngModelChange)="onCountryInput($event)"
              (focus)="onCountryFocus()"
              (blur)="onBlurField('country')"
              (keyup.enter)="applyTextFilters()"
              class="w-full px-3 py-2 rounded-xl border border-[#D2C5B3] text-xs bg-[#F8F4ED] focus:bg-white focus:outline-none focus:border-[#A67C46] focus:ring-2 focus:ring-[#A67C46]/12 transition placeholder:text-[#968679]" />
            @if (countrySuggestions().length > 0) {
              <ul class="absolute z-30 left-0 right-0 top-full mt-1.5 bg-[#FDFBF7] border border-[#DFD5C7] rounded-xl shadow-xl max-h-48 overflow-y-auto text-xs py-1">
                @for (item of countrySuggestions(); track item.id) {
                  <li 
                    (pointerdown)="$event.preventDefault(); selectCountry(item)"
                    class="px-3 py-2 sm:py-1.5 hover:bg-[#EDE5DA] active:bg-[#F4EBDD] cursor-pointer text-[#3C2B22] truncate">
                    {{ item.country }}
                  </li>
                }
              </ul>
            }
          </div>

          <!-- City Filter -->
          <div class="relative flex-1 sm:w-36">
            <input 
              type="text" 
              placeholder="City"
              [ngModel]="boardState.filterCity()"
              (ngModelChange)="onCityInput($event)"
              (focus)="onCityFocus()"
              (blur)="onBlurField('city')"
              (keyup.enter)="applyTextFilters()"
              class="w-full px-3 py-2 rounded-xl border border-[#D2C5B3] text-xs bg-[#F8F4ED] focus:bg-white focus:outline-none focus:border-[#A67C46] focus:ring-2 focus:ring-[#A67C46]/12 transition placeholder:text-[#968679]" />
            @if (citySuggestions().length > 0) {
              <ul class="absolute z-30 left-0 right-0 top-full mt-1.5 bg-[#FDFBF7] border border-[#DFD5C7] rounded-xl shadow-xl max-h-48 overflow-y-auto text-xs py-1">
                @for (item of citySuggestions(); track item.id) {
                  <li 
                    (pointerdown)="$event.preventDefault(); selectCity(item)"
                    class="px-3 py-2 sm:py-1.5 hover:bg-[#EDE5DA] active:bg-[#F4EBDD] cursor-pointer text-[#3C2B22] truncate">
                    {{ item.city }} <span class="text-[10px] text-[#968679]">({{ item.country }})</span>
                  </li>
                }
              </ul>
            }
          </div>

          <!-- District Filter -->
          <div class="relative flex-1 sm:w-40">
            <input 
              type="text" 
              placeholder="Neighbourhood"
              [ngModel]="boardState.filterDistrict()"
              (ngModelChange)="onDistrictInput($event)"
              (focus)="onDistrictFocus()"
              (blur)="onBlurField('district')"
              (keyup.enter)="applyTextFilters()"
              class="w-full px-3 py-2 rounded-xl border border-[#D2C5B3] text-xs bg-[#F8F4ED] focus:bg-white focus:outline-none focus:border-[#A67C46] focus:ring-2 focus:ring-[#A67C46]/12 transition font-medium placeholder:font-normal placeholder:text-[#968679]" />
            @if (districtSuggestions().length > 0) {
              <ul class="absolute z-30 left-0 right-0 top-full mt-1.5 bg-[#FDFBF7] border border-[#DFD5C7] rounded-xl shadow-xl max-h-48 overflow-y-auto text-xs py-1">
                @for (item of districtSuggestions(); track item.id) {
                  <li 
                    (pointerdown)="$event.preventDefault(); selectDistrict(item)"
                    class="px-3 py-2 sm:py-1.5 hover:bg-[#EDE5DA] active:bg-[#F4EBDD] cursor-pointer text-[#3C2B22] truncate flex items-center justify-between gap-2">
                    <span class="truncate">{{ item.district }}</span>
                    <span class="text-[10px] text-[#968679] shrink-0">{{ item.city }}</span>
                  </li>
                }
              </ul>
            }
          </div>

          <!-- Date Filter -->
          <div class="relative flex-1 sm:w-36">
            <input 
              type="date" 
              [ngModel]="boardState.filterDate()"
              (ngModelChange)="onDateFilterChange($event)"
              [max]="todayDate"
              title="Filter by memory date"
              class="w-full px-3 py-2 rounded-xl border border-[#D2C5B3] text-xs bg-[#F8F4ED] focus:bg-white focus:outline-none focus:border-[#A67C46] focus:ring-2 focus:ring-[#A67C46]/12 transition text-[#3C2B22]" />
          </div>

          <!-- Reset Filter Button -->
          @if (boardState.hasActiveLocation() || boardState.filterCountry() || boardState.filterCity() || boardState.filterDistrict() || boardState.filterDate()) {
            <button 
              type="button" 
              (click)="resetFilters()"
              title="Reset all filters"
              class="px-3 py-2 rounded-xl bg-[#EDE5DA] hover:bg-[#DFD5C7] text-[#7A6A5E] hover:text-[#3C2B22] text-xs font-semibold transition cursor-pointer shrink-0">
              Reset
            </button>
          }
        </div>
      </div>

      <!-- ACTIVE FILTER BADGES -->
      <div class="space-y-1.5">
        @if (boardState.selectedLocation(); as loc) {
          <div class="flex items-center justify-between px-4 py-2 rounded-xl bg-[#EDE5DA]/85 border border-[#D2C5B3] text-xs text-[#3C2B22] animate-fadeIn">
            <div class="flex items-center gap-2">
              <svg class="w-3.5 h-3.5 text-[#A67C46] shrink-0" fill="none" stroke="currentColor" stroke-width="1.9" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M12 21s-6-5.686-6-10a6 6 0 1112 0c0 4.314-6 10-6 10z" />
                <circle cx="12" cy="11" r="2" fill="currentColor" />
              </svg>
              <span>Viewing archive for <strong class="font-semibold text-[#3C2B22]">{{ loc.district }}</strong>, {{ loc.city }}</span>
            </div>
            <button 
              type="button"
              (click)="clearLocationFilter()"
              class="text-xs font-semibold text-[#A67C46] hover:underline underline-offset-2 cursor-pointer shrink-0">
              Show all locations
            </button>
          </div>
        } @else if (boardState.filterDistrict() || boardState.filterCity() || boardState.filterCountry()) {
          <div class="flex items-center justify-between px-4 py-2 rounded-xl bg-[#EDE5DA]/85 border border-[#D2C5B3] text-xs text-[#3C2B22] animate-fadeIn">
            <div class="flex items-center gap-2">
              <svg class="w-3.5 h-3.5 text-[#A67C46] shrink-0" fill="none" stroke="currentColor" stroke-width="1.9" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M12 21s-6-5.686-6-10a6 6 0 1112 0c0 4.314-6 10-6 10z" />
                <circle cx="12" cy="11" r="2" fill="currentColor" />
              </svg>
              <span>
                Viewing archive for
                <strong class="font-semibold text-[#3C2B22]">{{ activeTextLocationLabel() }}</strong>
              </span>
            </div>
            <button
              type="button"
              (click)="clearLocationFilter()"
              class="text-xs font-semibold text-[#A67C46] hover:underline underline-offset-2 cursor-pointer shrink-0">
              Show all locations
            </button>
          </div>
        }

        @if (boardState.filterDate(); as fDate) {
          <div class="flex items-center justify-between px-4 py-2 rounded-xl bg-[#EDE5DA]/85 border border-[#D2C5B3] text-xs text-[#3C2B22] animate-fadeIn">
            <div class="flex items-center gap-2">
              <svg class="w-3.5 h-3.5 text-[#6E7F6B] shrink-0" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">
                <rect x="3" y="4" width="18" height="18" rx="2" />
                <path stroke-linecap="round" d="M16 2v4M8 2v4M3 10h18" />
              </svg>
              <span>Filtered by date: <strong class="font-semibold text-[#3C2B22]">{{ formatDisplayDate(fDate) }}</strong></span>
            </div>
            <button 
              type="button" 
              (click)="clearDateFilter()"
              class="text-xs font-semibold text-[#6E7F6B] hover:underline underline-offset-2 cursor-pointer shrink-0">
              Show all dates
            </button>
          </div>
        }
        @if (moderationToast(); as toast) {
          <div
            class="flex items-center justify-between px-4 py-2 rounded-xl border text-xs animate-fadeIn"
            [ngClass]="toast.type === 'approved'
              ? 'bg-emerald-50/90 border-emerald-200 text-emerald-900'
              : 'bg-amber-50/90 border-amber-200 text-amber-900'">
            <div class="flex items-center gap-2">
              <span class="w-1.5 h-1.5 rounded-full shrink-0" [ngClass]="toast.type === 'approved' ? 'bg-emerald-600' : 'bg-amber-600'"></span>
              <span>{{ toast.message }}</span>
            </div>
            <button
              type="button"
              (click)="moderationToast.set(null)"
              class="text-xs font-bold opacity-70 hover:opacity-100 cursor-pointer">
              ✕
            </button>
          </div>
        }
      </div>
    </section>

    <!-- CREATION MODAL DIALOG (ADD PHOTO / VIDEO / LETTER) -->
    @if (isCreateModalOpen()) {
      <div 
        class="fixed inset-0 z-50 bg-[#3C2B22]/55 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-fadeIn"
        (click)="closeCreateModal()">
        <div 
          class="bg-[#FDFBF7] rounded-3xl max-w-lg w-full p-5 sm:p-6 space-y-4 shadow-2xl border border-[#DFD5C7] relative max-h-[92vh] overflow-y-auto"
          (click)="$event.stopPropagation()">
          
          <!-- Header -->
          <div class="flex items-center justify-between border-b border-[#DFD5C7] pb-3.5">
            <div class="flex items-center gap-3">
              <div
                class="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                [ngClass]="{
                  'bg-[#F4EBDD] text-[#A67C46]': modalType() === 'photo',
                  'bg-[#F2E6D8] text-[#9A744B]': modalType() === 'video',
                  'bg-[#EFE7DF] text-[#5A4032]': modalType() === 'letter'
                }">
                @if (modalType() === 'photo') {
                  <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="1.85" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z" />
                    <circle cx="12" cy="13" r="4" />
                  </svg>
                } @else if (modalType() === 'video') {
                  <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="1.85" viewBox="0 0 24 24">
                    <polygon points="23 7 16 12 23 17 23 7" stroke-linecap="round" stroke-linejoin="round" />
                    <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
                  </svg>
                } @else {
                  <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="1.85" viewBox="0 0 24 24">
                    <rect x="2" y="4" width="20" height="16" rx="2" />
                    <path stroke-linecap="round" stroke-linejoin="round" d="M22 6l-10 7L2 6" />
                  </svg>
                }
              </div>
              <div>
                <h3 class="font-serif-display font-semibold text-lg text-[#3C2B22] leading-tight">
                  {{ modalType() === 'photo' ? 'Add Photo Memory' : modalType() === 'video' ? 'Add Video Memory' : 'Add Time-Capsule Letter' }}
                </h3>
                <p class="text-[11px] text-[#7A6A5E] mt-0.5">
                  {{ modalType() === 'letter' ? 'Seal a message for the future' : 'Snap with camera for instant GPS & date, or pick from device' }}
                </p>
              </div>
            </div>
            <button 
              type="button"
              (click)="closeCreateModal()"
              aria-label="Close modal"
              class="w-8 h-8 rounded-full bg-[#EDE5DA] hover:bg-[#DFD5C7] text-[#7A6A5E] hover:text-[#3C2B22] flex items-center justify-center transition cursor-pointer">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <!-- Form -->
          <form [formGroup]="createForm" (ngSubmit)="submitMemory()" class="space-y-3.5">

            <!-- MEDIA CAPTURE / UPLOAD SECTION AT TOP FOR QUICK 3-TAP PHOTO & VIDEO FLOW -->
            @if (modalType() === 'photo' || modalType() === 'video') {
              <div class="space-y-2">
                <div class="flex items-center justify-between">
                  <label class="block text-xs font-semibold text-[#3C2B22]">
                    {{ modalType() === 'photo' ? 'Photo *' : 'Video *' }}
                  </label>
                  <span class="text-[10px] text-[#968679]">
                    Camera auto-fills GPS &amp; date
                  </span>
                </div>

                <!-- Hidden inputs: Gallery (without capture) and Camera (with capture="environment") -->
                <input 
                  #photoGalleryInput 
                  type="file" 
                  accept="image/*" 
                  class="hidden" 
                  (change)="onFileSelected($event, 'gallery')" />

                <input 
                  #photoCameraInput 
                  type="file" 
                  accept="image/*" 
                  capture="environment" 
                  class="hidden" 
                  (change)="onFileSelected($event, 'camera')" />

                <input 
                  #videoGalleryInput 
                  type="file" 
                  accept="video/*" 
                  class="hidden" 
                  (change)="onFileSelected($event, 'gallery')" />

                <input 
                  #videoCameraInput 
                  type="file" 
                  accept="video/*" 
                  capture="environment" 
                  class="hidden" 
                  (change)="onFileSelected($event, 'camera')" />

                <!-- Selection Buttons when no file selected -->
                @if (!selectedFile()) {
                  <div class="grid grid-cols-2 gap-2.5 sm:gap-3">
                    <!-- Option 1 (Primary Quick Add): Live Camera Capture -->
                    <button
                      type="button"
                      (click)="triggerCameraInput()"
                      class="bh-btn-lift relative p-3.5 sm:p-4 rounded-2xl border-2 border-[#A67C46]/45 hover:border-[#A67C46] bg-[#F4EBDD]/55 hover:bg-[#F4EBDD]/80 text-center flex flex-col items-center justify-center gap-1.5 cursor-pointer group">
                      <span class="absolute top-2 right-2 px-1.5 py-0.5 rounded-full bg-[#A67C46] text-[#FDFBF7] text-[9px] font-semibold tracking-wide uppercase">
                        Quick
                      </span>
                      <div class="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-[#FDFBF7] border border-[#DEC9A8] text-[#A67C46] shadow-2xs flex items-center justify-center group-hover:scale-105 transition-transform">
                        @if (modalType() === 'photo') {
                          <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="1.85" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z" />
                            <circle cx="12" cy="13" r="4" />
                          </svg>
                        } @else {
                          <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="1.85" viewBox="0 0 24 24">
                            <polygon points="23 7 16 12 23 17 23 7" stroke-linecap="round" stroke-linejoin="round" />
                            <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
                          </svg>
                        }
                      </div>
                      <div class="text-center">
                        <strong class="text-xs font-semibold text-[#3C2B22] block">
                          {{ modalType() === 'photo' ? 'Take Photo' : 'Record Video' }}
                        </strong>
                        <span class="text-[10px] text-[#735126] leading-tight block mt-0.5">
                          Auto GPS &amp; today's date
                        </span>
                      </div>
                    </button>

                    <!-- Option 2: Gallery / Device Files -->
                    <button
                      type="button"
                      (click)="triggerGalleryInput()"
                      class="bh-btn-lift p-3.5 sm:p-4 rounded-2xl border-2 border-dashed border-[#D2C5B3] hover:border-[#A67C46]/60 bg-[#F8F4ED] hover:bg-[#EDE5DA]/70 text-center flex flex-col items-center justify-center gap-1.5 cursor-pointer group">
                      <div class="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-[#FDFBF7] border border-[#DFD5C7] text-[#7A6A5E] shadow-2xs flex items-center justify-center group-hover:scale-105 transition-transform">
                        <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">
                          <path stroke-linecap="round" stroke-linejoin="round" d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 001.5-1.5V6a1.5 1.5 0 00-1.5-1.5H3.75A1.5 1.5 0 002.25 6v12a1.5 1.5 0 001.5 1.5zm10.5-11.25h.008v.008h-.008V8.25zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z" />
                        </svg>
                      </div>
                      <div class="text-center">
                        <strong class="text-xs font-semibold text-[#3C2B22] block">
                          {{ modalType() === 'photo' ? 'Photo Gallery' : 'Video Library' }}
                        </strong>
                        <span class="text-[10px] text-[#7A6A5E] leading-tight block mt-0.5">
                          Pick from device
                        </span>
                      </div>
                    </button>
                  </div>
                  <p class="text-[10px] sm:text-[11px] text-center text-[#968679]">
                    {{ modalType() === 'photo' ? 'Photos: JPG, PNG, WebP (max 8 MB)' : 'Videos: MP4, MOV (max 60 seconds)' }}
                  </p>
                } @else {
                  <!-- Media Preview Card -->
                  <div class="p-3 rounded-2xl bg-[#F8F4ED] border border-[#DFD5C7] space-y-2.5">
                    <div class="flex items-center gap-3">
                      @if (previewUrl()) {
                        @if (modalType() === 'photo') {
                          <img [src]="previewUrl()" class="w-14 h-14 sm:w-16 sm:h-16 object-cover rounded-xl border border-[#FDFBF7] shadow-2xs shrink-0" alt="Preview" />
                        } @else {
                          <div class="w-14 h-14 sm:w-16 sm:h-16 rounded-xl bg-[#3C2B22] text-[#FDFBF7] flex items-center justify-center shrink-0">
                            <svg class="w-6 h-6 ml-0.5" fill="currentColor" viewBox="0 0 24 24">
                              <path d="M8 5v14l11-7z"/>
                            </svg>
                          </div>
                        }
                      }
                      <div class="flex-1 min-w-0 text-xs">
                        <div class="flex items-center gap-1.5 flex-wrap">
                          <strong class="text-[#3C2B22] font-semibold truncate text-[11px] sm:text-xs max-w-[180px]">
                            {{ selectedFile()?.name }}
                          </strong>
                          @if (captureSource() === 'camera') {
                            <span class="px-2 py-0.5 rounded-full bg-[#F4EBDD] text-[#8C6534] text-[9px] font-semibold uppercase tracking-wide">
                              Quick Capture
                            </span>
                          }
                        </div>
                        <span class="text-[#7A6A5E] text-[10px] sm:text-[11px] block mt-0.5">
                          {{ (selectedFile()!.size / (1024 * 1024)).toFixed(2) }} MB
                        </span>
                        <span class="text-[#6E7F6B] font-semibold text-[10px] flex items-center gap-1 mt-0.5">
                          <svg class="w-3 h-3" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
                          </svg>
                          <span>Ready to save to canvas</span>
                        </span>
                      </div>
                    </div>

                    <!-- Change / Retake Action Row -->
                    <div class="flex items-center gap-1.5 pt-2 border-t border-[#DFD5C7]">
                      <button
                        type="button"
                        (click)="triggerCameraInput()"
                        class="px-2.5 py-1 rounded-full bg-[#FDFBF7] hover:bg-[#F4EBDD] text-[#3C2B22] hover:text-[#A67C46] border border-[#D2C5B3] text-[10px] sm:text-[11px] font-medium flex items-center gap-1 transition cursor-pointer">
                        <svg class="w-3 h-3" fill="none" stroke="currentColor" stroke-width="1.9" viewBox="0 0 24 24">
                          <path stroke-linecap="round" stroke-linejoin="round" d="M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z" />
                          <circle cx="12" cy="13" r="4" />
                        </svg>
                        <span>Retake</span>
                      </button>
                      <button
                        type="button"
                        (click)="triggerGalleryInput()"
                        class="px-2.5 py-1 rounded-full bg-[#FDFBF7] hover:bg-[#EDE5DA] text-[#3C2B22] border border-[#D2C5B3] text-[10px] sm:text-[11px] font-medium flex items-center gap-1 transition cursor-pointer">
                        <svg class="w-3 h-3" fill="none" stroke="currentColor" stroke-width="1.9" viewBox="0 0 24 24">
                          <path stroke-linecap="round" stroke-linejoin="round" d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909" />
                        </svg>
                        <span>Gallery</span>
                      </button>
                      <button
                        type="button"
                        (click)="clearSelectedFile()"
                        class="ml-auto px-2.5 py-1 rounded-full text-rose-700 hover:bg-rose-50 text-[10px] sm:text-[11px] font-medium transition cursor-pointer">
                        Remove
                      </button>
                    </div>
                  </div>
                }

                @if (fileValidationError()) {
                  <p class="text-xs text-rose-700 bg-rose-50 p-2.5 rounded-xl border border-rose-200">
                    {{ fileValidationError() }}
                  </p>
                }

                <!-- Upload Progress Bar -->
                @if (uploadService.uploadState().isUploading) {
                  <div class="space-y-1">
                    <div class="flex justify-between text-[11px] text-[#7A6A5E]">
                      <span class="capitalize">{{ uploadService.uploadState().status }}...</span>
                      <span class="font-mono tabular-nums">{{ uploadService.uploadState().percentage }}%</span>
                    </div>
                    <div class="w-full h-2 rounded-full bg-[#DFD5C7] overflow-hidden">
                      <div 
                        class="h-full bg-[#A67C46] transition-all duration-200"
                        [style.width.%]="uploadService.uploadState().percentage">
                      </div>
                    </div>
                  </div>
                }
              </div>
            }

            <!-- Title -->
            <div>
              <div class="flex items-center justify-between mb-1">
                <label class="block text-xs font-semibold text-[#3C2B22]">
                  Title / Caption *
                </label>
                @if (isAutoGeneratedTitle()) {
                  <span class="text-[10px] text-[#6E7F6B] font-medium">
                    Auto-filled · editable
                  </span>
                }
              </div>
              <input 
                type="text" 
                formControlName="title"
                (input)="onTitleManualInput()"
                placeholder="e.g. Quiet evening at the neighborhood corner bakery"
                class="w-full px-3 py-2 rounded-xl border border-[#D2C5B3] text-xs bg-[#F8F4ED] focus:bg-[#FDFBF7] focus:outline-none focus:border-[#A67C46] focus:ring-2 focus:ring-[#A67C46]/15 transition" />
              @if (createForm.get('title')?.touched && createForm.get('title')?.invalid) {
                <span class="text-[11px] text-rose-600 mt-0.5 block">Title is required (min 3 chars).</span>
              }
            </div>

            <!-- Location Fields (Country, City, District) -->
            <div class="space-y-2.5 p-3.5 rounded-2xl bg-[#F8F4ED] border border-[#DFD5C7]">
              <div class="flex items-center justify-between gap-2 flex-wrap">
                <span class="text-[11px] font-semibold text-[#3C2B22] uppercase tracking-[0.1em] block">
                  Location *
                </span>
                <button
                  type="button"
                  (click)="autoDetectLocationForCapture(selectedFile())"
                  [disabled]="isDetectingLocation()"
                  class="px-2.5 py-1 rounded-full bg-[#FDFBF7] hover:bg-[#F4EBDD] border border-[#D2C5B3] hover:border-[#A67C46]/40 text-[10px] font-medium text-[#3C2B22] hover:text-[#A67C46] transition flex items-center gap-1 cursor-pointer disabled:opacity-60">
                  @if (isDetectingLocation()) {
                    <span class="w-2.5 h-2.5 border-2 border-[#A67C46] border-t-transparent rounded-full animate-spin"></span>
                    <span>Detecting GPS...</span>
                  } @else {
                    <svg class="w-3 h-3 text-[#A67C46]" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M12 21s-6-5.686-6-10a6 6 0 1112 0c0 4.314-6 10-6 10z" />
                      <circle cx="12" cy="11" r="2" fill="currentColor" />
                    </svg>
                    <span>Detect via GPS</span>
                  }
                </button>
              </div>

              <!-- Live GPS Status Banner -->
              @if (isDetectingLocation()) {
                <div class="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#F4EBDD]/70 border border-[#A67C46]/20 text-[#735126] text-[11px] font-medium">
                  <span class="w-3 h-3 border-2 border-[#A67C46] border-t-transparent rounded-full animate-spin shrink-0"></span>
                  <span>Detecting neighbourhood from your geolocation...</span>
                </div>
              } @else if (detectedLocationSummary()) {
                <div class="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#EAF0E8] border border-[#6E7F6B]/20 text-[#6E7F6B] text-[11px] font-medium">
                  <span class="flex items-center gap-1.5 min-w-0">
                    <svg class="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                    <span class="truncate">Location detected: <strong>{{ detectedLocationSummary() }}</strong></span>
                  </span>
                </div>
              } @else if (geoDetectionError()) {
                <div class="px-3 py-2 rounded-xl bg-amber-50/90 border border-amber-200/90 text-amber-900 text-[11px] leading-snug">
                  {{ geoDetectionError() }}
                </div>
              }

              <!-- Quick Location Chips -->
              <div class="space-y-1">
                <span class="text-[10px] text-[#7A6A5E] font-medium block">
                  Quick select area:
                </span>
                <div class="flex flex-wrap gap-1.5">
                  @for (q of quickLocations; track q.label) {
                    <button
                      type="button"
                      (click)="applyQuickLocation(q.country, q.city, q.district)"
                      class="px-2.5 py-1 rounded-full text-[11px] font-medium transition cursor-pointer border"
                      [ngClass]="isQuickLocationActive(q.country, q.city, q.district)
                        ? 'bg-[#A67C46] text-[#FDFBF7] border-[#A67C46] shadow-xs'
                        : 'bg-[#FDFBF7] text-[#3C2B22] border-[#D2C5B3] hover:border-[#A67C46]/50'">
                      {{ q.label }}
                    </button>
                  }
                </div>
              </div>

              <!-- Dropdown Selectors Grid -->
              <div class="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-2.5 pt-1">
                <!-- Country -->
                <div>
                  <label class="block text-[10px] text-[#7A6A5E] font-medium mb-0.5">Country *</label>
                  <select 
                    formControlName="country"
                    (change)="onModalCountryChange($event)"
                    class="w-full px-2.5 py-2 rounded-xl border border-[#D2C5B3] text-xs bg-[#FDFBF7] text-[#3C2B22] focus:outline-none focus:border-[#A67C46] transition font-medium cursor-pointer shadow-2xs">
                    @for (c of modalCountries(); track c) {
                      <option [value]="c">{{ c }}</option>
                    }
                  </select>
                </div>

                <!-- City -->
                <div>
                  <label class="block text-[10px] text-[#7A6A5E] font-medium mb-0.5">City *</label>
                  @if (availableModalCities().length > 0 && !isCustomCityMode()) {
                    <select 
                      [value]="createForm.get('city')?.value"
                      (change)="onModalCitySelect($event)"
                      class="w-full px-2.5 py-2 rounded-xl border border-[#D2C5B3] text-xs bg-[#FDFBF7] text-[#3C2B22] focus:outline-none focus:border-[#A67C46] transition font-medium cursor-pointer shadow-2xs">
                      @for (city of availableModalCities(); track city) {
                        <option [value]="city">{{ city }}</option>
                      }
                      <option value="__custom__">Other city...</option>
                    </select>
                  } @else {
                    <div class="relative">
                      <input 
                        type="text" 
                        formControlName="city"
                        placeholder="e.g. Brighton or Kyiv"
                        (input)="onModalCityInput($any($event.target).value)"
                        class="w-full px-2.5 py-2 rounded-xl border border-[#D2C5B3] text-xs bg-[#FDFBF7] text-[#3C2B22] focus:outline-none focus:border-[#A67C46] transition font-medium" />
                      @if (availableModalCities().length > 0) {
                        <button 
                          type="button" 
                          (click)="isCustomCityMode.set(false)"
                          title="Back to list"
                          class="absolute right-1.5 top-1/2 -translate-y-1/2 text-[10px] px-1.5 py-0.5 rounded bg-[#EDE5DA] text-[#7A6A5E] hover:bg-[#DFD5C7]">
                          List
                        </button>
                      }
                    </div>
                  }
                </div>

                <!-- District -->
                <div>
                  <label class="block text-[10px] text-[#7A6A5E] font-medium mb-0.5">Neighbourhood *</label>
                  @if (availableModalDistricts().length > 0 && !isCustomDistrictMode()) {
                    <select 
                      [value]="createForm.get('district')?.value"
                      (change)="onModalDistrictSelect($event)"
                      class="w-full px-2.5 py-2 rounded-xl border border-[#D2C5B3] text-xs bg-[#FDFBF7] text-[#3C2B22] focus:outline-none focus:border-[#A67C46] transition font-medium cursor-pointer shadow-2xs">
                      @for (dist of availableModalDistricts(); track dist) {
                        <option [value]="dist">{{ dist }}</option>
                      }
                      <option value="__custom__">Other neighbourhood...</option>
                    </select>
                  } @else {
                    <div class="relative">
                      <input 
                        type="text" 
                        formControlName="district"
                        placeholder="e.g. Preston Park or Podil"
                        (input)="onModalDistrictInput($any($event.target).value)"
                        class="w-full px-2.5 py-2 rounded-xl border border-[#D2C5B3] text-xs bg-[#FDFBF7] text-[#3C2B22] focus:outline-none focus:border-[#A67C46] transition font-medium" />
                      @if (availableModalDistricts().length > 0) {
                        <button 
                          type="button" 
                          (click)="isCustomDistrictMode.set(false)"
                          title="Back to list"
                          class="absolute right-1.5 top-1/2 -translate-y-1/2 text-[10px] px-1.5 py-0.5 rounded bg-[#EDE5DA] text-[#7A6A5E] hover:bg-[#DFD5C7]">
                          List
                        </button>
                      }
                    </div>
                  }
                </div>
              </div>
            </div>

            <!-- TIME-CAPSULE LETTER SECTION -->
            @if (modalType() === 'letter') {
              <div class="space-y-3">
                <div>
                  <div class="flex justify-between text-xs mb-1">
                    <label class="font-semibold text-[#3C2B22]">
                      Time-Capsule Letter Text *
                    </label>
                    <span class="text-[11px] text-[#968679] font-mono tabular-nums">
                      {{ letterCharCount() }} / 2500
                    </span>
                  </div>
                  <textarea 
                    formControlName="letterText"
                    maxlength="2500" 
                    rows="6" 
                    placeholder="Write a message to be cryptographically sealed until future opening date..."
                    class="w-full p-3 rounded-2xl border border-[#D2C5B3] text-xs bg-[#F8F4ED] focus:bg-[#FDFBF7] focus:outline-none focus:border-[#5A4032] focus:ring-2 focus:ring-[#5A4032]/15 resize-y leading-relaxed transition">
                  </textarea>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label class="block text-[11px] font-semibold text-[#3C2B22] mb-1">
                      Unlock Date *
                    </label>
                    <input 
                      type="datetime-local" 
                      formControlName="unlockDate"
                      class="w-full px-2.5 py-1.5 rounded-xl border border-[#D2C5B3] text-xs bg-[#F8F4ED] focus:bg-[#FDFBF7] focus:outline-none focus:border-[#A67C46]" />
                  </div>

                  <div>
                    <label class="block text-[11px] font-semibold text-[#3C2B22] mb-1">
                      Visibility *
                    </label>
                    <select 
                      formControlName="visibility"
                      class="w-full px-2.5 py-1.5 rounded-xl border border-[#D2C5B3] text-xs bg-[#F8F4ED] focus:bg-[#FDFBF7] focus:outline-none focus:border-[#A67C46]">
                      <option value="public">Public (Canvas once unlocked)</option>
                      <option value="private">Private ("For Myself" in Cabinet)</option>
                    </select>
                  </div>
                </div>
              </div>
            }

            <!-- CAPTURE DATE (AUTO-SET TO TODAY ON LIVE CAMERA CAPTURE; OPTIONAL FOR GALLERY/LETTERS) -->
            <div class="p-3.5 rounded-2xl bg-[#F8F4ED] border border-[#DFD5C7] space-y-1.5">
              <div class="flex items-center justify-between">
                <label class="text-xs font-semibold text-[#3C2B22] flex items-center gap-1.5">
                  <svg class="w-3.5 h-3.5 text-[#7A6A5E]" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">
                    <rect x="3" y="4" width="18" height="18" rx="2" />
                    <path stroke-linecap="round" d="M16 2v4M8 2v4M3 10h18" />
                  </svg>
                  <span>{{ captureSource() === 'camera' ? 'Capture Date' : 'Captured in the past?' }}</span>
                </label>
                @if (captureSource() === 'camera' && createForm.get('capturedAt')?.value) {
                  <span class="px-2 py-0.5 rounded-full bg-[#EAF0E8] text-[#6E7F6B] text-[10px] font-medium">
                    Auto-set · Today
                  </span>
                } @else {
                  <span class="text-[10px] text-[#968679] uppercase font-semibold">Optional</span>
                }
              </div>
              @if (captureSource() !== 'camera') {
                <p class="text-[11px] text-[#7A6A5E] leading-snug">
                  Was this photo or memory captured in the past? Add the original date to preserve its history.
                </p>
              }
              <input 
                type="date" 
                formControlName="capturedAt"
                [max]="todayDate"
                class="w-full px-2.5 py-1.5 rounded-xl border border-[#D2C5B3] text-xs bg-[#FDFBF7] focus:outline-none focus:border-[#A67C46]" />
            </div>

            <!-- OPTIONAL ANONYMOUS PUBLICATION TOGGLE (PHOTOS, VIDEOS & LETTERS) -->
            <label
              class="flex items-start gap-3 p-3.5 rounded-2xl bg-[#F8F4ED] border border-[#DFD5C7] hover:border-[#A67C46]/35 transition cursor-pointer select-none">
              <input
                type="checkbox"
                formControlName="isAnonymous"
                class="mt-0.5 w-4 h-4 rounded border-[#D2C5B3] text-[#A67C46] accent-[#A67C46] focus:ring-[#A67C46]/25 cursor-pointer shrink-0" />
              <div class="min-w-0">
                <span class="block text-xs font-semibold text-[#3C2B22]">
                  Publish anonymously
                </span>
                <span class="block text-[11px] text-[#7A6A5E] leading-snug mt-0.5">
                  Hide your &#64;nickname publicly on the board (you still manage this memory in your Cabinet).
                </span>
              </div>
            </label>

            @if (isCheckingSafety()) {
              <div class="flex items-center gap-2.5 p-3 rounded-2xl bg-[#F4EBDD]/70 border border-[#A67C46]/20 text-[#735126] text-xs font-medium">
                <span class="w-4 h-4 border-2 border-[#A67C46] border-t-transparent rounded-full animate-spin shrink-0"></span>
                <div>
                  <strong class="block">Checking content safety...</strong>
                  <span class="text-[11px] text-[#735126]">Running automated verification before publishing to the board.</span>
                </div>
              </div>
            }

            @if (rejectedMemory(); as rejected) {
              <div class="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 space-y-2">
                <div class="flex items-start gap-2">
                  <svg class="w-4 h-4 text-rose-600 shrink-0 mt-0.5" fill="none" stroke="currentColor" stroke-width="1.9" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
                  </svg>
                  <div class="space-y-0.5">
                    <strong class="text-xs font-bold text-rose-900 block">Content could not be published</strong>
                    <p class="text-xs text-rose-700 leading-relaxed">
                      {{ formGeneralError() }}
                    </p>
                  </div>
                </div>
                <div class="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    (click)="dismissRejectedMemory()"
                    [disabled]="isDismissingRejected()"
                    class="px-3 py-1.5 rounded-full bg-white border border-rose-200 text-rose-700 hover:bg-rose-100 text-[11px] font-semibold transition cursor-pointer disabled:opacity-50">
                    {{ isDismissingRejected() ? 'Removing...' : 'Dismiss & remove' }}
                  </button>
                </div>
              </div>
            } @else if (formGeneralError()) {
              <p class="text-xs text-rose-600 bg-rose-50 p-2.5 rounded-xl border border-rose-200">
                {{ formGeneralError() }}
              </p>
            }

            <!-- Submit Button -->
            <div class="pt-2 flex gap-2.5">
              <button 
                type="button"
                (click)="closeCreateModal()"
                [disabled]="isSubmitting()"
                class="flex-1 py-3 rounded-full border border-[#D2C5B3] text-xs font-medium text-[#7A6A5E] hover:bg-[#EDE5DA] hover:text-[#3C2B22] transition cursor-pointer disabled:opacity-50">
                Cancel
              </button>

              <button 
                type="submit"
                [disabled]="isSubmitting() || isDetectingLocation() || (modalType() !== 'letter' && !selectedFile()) || createForm.invalid"
                [ngClass]="modalType() === 'letter'
                  ? 'bg-[#5A4032] hover:bg-[#463024]'
                  : 'bg-[#A67C46] hover:bg-[#8C6534]'"
                class="bh-btn-lift flex-1 py-3 rounded-full text-[#FDFBF7] font-semibold text-xs shadow-sm cursor-pointer disabled:opacity-50">
                {{ isDetectingLocation() ? 'Detecting location...' : isCheckingSafety() ? 'Checking content safety...' : isSubmitting() ? 'Saving...' : 'Save to Canvas' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }
  `
})
export class ControlsFilterBarComponent {
  readonly boardState = inject(BoardStateService);
  private auth = inject(AuthService);
  private authModal = inject(AuthModalService);
  private geoService = inject(OverpassGeoService);
  readonly uploadService = inject(R2UploadService);
  private memoryService = inject(MemoryService);
  private fb = inject(FormBuilder);

  @ViewChild('photoGalleryInput') photoGalleryInputRef?: ElementRef<HTMLInputElement>;
  @ViewChild('photoCameraInput') photoCameraInputRef?: ElementRef<HTMLInputElement>;
  @ViewChild('videoGalleryInput') videoGalleryInputRef?: ElementRef<HTMLInputElement>;
  @ViewChild('videoCameraInput') videoCameraInputRef?: ElementRef<HTMLInputElement>;

  readonly allCountries = this.geoService.getAllCountries();
  readonly popularLocationsSeed = POPULAR_LOCATIONS_SEED;

  readonly quickLocations = [
    { country: 'United Kingdom', city: 'Brighton', district: 'Preston Park', label: 'Preston Park' },
    { country: 'United Kingdom', city: 'Brighton', district: 'North Laine', label: 'North Laine' },
    { country: 'United Kingdom', city: 'Brighton', district: 'Hove Seafront', label: 'Hove Seafront' },
    { country: 'United Kingdom', city: 'London', district: 'Camden', label: 'Camden (London)' },
    { country: 'Ukraine', city: 'Kyiv', district: 'Podil', label: 'Podil (Kyiv)' },
    { country: 'Ukraine', city: 'Lviv', district: 'Stare Misto', label: 'Stare Misto (Lviv)' },
  ];

  readonly isCustomCityMode = signal<boolean>(false);
  readonly isCustomDistrictMode = signal<boolean>(false);
  readonly extraDetectedCountry = signal<string | null>(null);

  readonly modalCountries = computed(() => {
    const extra = this.extraDetectedCountry();
    if (extra && !this.allCountries.includes(extra)) {
      return [extra, ...this.allCountries];
    }
    return this.allCountries;
  });

  readonly availableModalCities = computed(() => {
    const country = this.createForm.get('country')?.value || '';
    if (this.popularLocationsSeed[country]) {
      return Object.keys(this.popularLocationsSeed[country]);
    }
    return [];
  });

  readonly availableModalDistricts = computed(() => {
    const country = this.createForm.get('country')?.value || '';
    const city = this.createForm.get('city')?.value || '';
    if (this.popularLocationsSeed[country]?.[city]) {
      return this.popularLocationsSeed[country][city];
    }
    return [];
  });

  readonly countrySuggestions = signal<LocationPin[]>([]);
  readonly citySuggestions = signal<LocationPin[]>([]);
  readonly districtSuggestions = signal<LocationPin[]>([]);

  readonly isCreateModalOpen = signal<boolean>(false);
  readonly modalType = signal<MemoryType>('photo');
  readonly selectedFile = signal<File | null>(null);
  readonly previewUrl = signal<string | null>(null);
  readonly captureSource = signal<'camera' | 'gallery' | null>(null);
  readonly isDetectingLocation = signal<boolean>(false);
  readonly detectedLocationSummary = signal<string | null>(null);
  readonly geoDetectionError = signal<string | null>(null);
  readonly detectedCoords = signal<{ lat: number; lng: number } | null>(null);
  readonly isAutoGeneratedTitle = signal<boolean>(false);
  private geoDetectSeq = 0;
  readonly fileValidationError = signal<string | null>(null);
  readonly formGeneralError = signal<string | null>(null);
  readonly isSubmitting = signal<boolean>(false);
  readonly isCheckingSafety = signal<boolean>(false);
  readonly rejectedMemory = signal<MemoryItem | null>(null);
  readonly isDismissingRejected = signal<boolean>(false);
  readonly moderationToast = signal<{ type: 'approved' | 'pending'; message: string } | null>(null);
  readonly todayDate = this.getLocalTodayDate();

  createForm = this.fb.group({
    title: ['', [Validators.required, Validators.minLength(3)]],
    country: ['United Kingdom', [Validators.required]],
    city: ['Brighton', [Validators.required]],
    district: ['Preston Park', [Validators.required]],
    letterText: [''],
    unlockDate: [this.getDefaultUnlockDate(), [Validators.required]],
    visibility: ['public', [Validators.required]],
    capturedAt: [''],
    isAnonymous: [false]
  });

  constructor() {
    // Sync prefilled location from boardState when it changes
    effect(() => {
      const loc = this.boardState.selectedLocation();
      if (loc) {
        const hasCity = !!this.popularLocationsSeed[loc.country]?.[loc.city];
        const hasDistrict = !!this.popularLocationsSeed[loc.country]?.[loc.city]?.includes(loc.district);
        this.isCustomCityMode.set(!hasCity);
        this.isCustomDistrictMode.set(!hasDistrict);
        this.createForm.patchValue({
          country: loc.country,
          city: loc.city,
          district: loc.district
        });
      }
    });
  }

  getLocalTodayDate(): string {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  private buildQuickCaption(district?: string | null): string {
    const cleanDistrict = (district || '').trim();
    const isVideo = this.modalType() === 'video';
    if (cleanDistrict) {
      return isVideo ? `Video in ${cleanDistrict}` : `Moment in ${cleanDistrict}`;
    }
    return isVideo ? 'Quick video moment' : 'Quick photo moment';
  }

  onTitleManualInput(): void {
    this.isAutoGeneratedTitle.set(false);
  }

  letterCharCount(): number {
    return (this.createForm.get('letterText')?.value || '').length;
  }

  getDefaultUnlockDate(): string {
    const future = new Date();
    future.setFullYear(future.getFullYear() + 1);
    return future.toISOString().slice(0, 16);
  }

  // --- LOCATION FILTER HANDLERS ---
  activeTextLocationLabel(): string {
    return [
      this.boardState.filterDistrict().trim(),
      this.boardState.filterCity().trim(),
      this.boardState.filterCountry().trim()
    ]
      .filter(Boolean)
      .join(', ');
  }

  applyTextFilters(): void {
    this.countrySuggestions.set([]);
    this.citySuggestions.set([]);
    this.districtSuggestions.set([]);
    this.memoryService.loadCanvasMemories(this.boardState.selectedLocation()?.id ?? null);
  }

  async onCountryFocus(): Promise<void> {
    const results = await this.geoService.search('country', this.boardState.filterCountry());
    this.countrySuggestions.set(results);
  }

  async onCountryInput(val: string): Promise<void> {
    this.boardState.filterCountry.set(val);
    if (!val.trim()) {
      this.boardState.selectedLocation.set(null);
      this.boardState.filterCity.set('');
      this.boardState.filterDistrict.set('');
      this.memoryService.loadCanvasMemories(null);
    }
    const results = await this.geoService.search('country', val);
    this.countrySuggestions.set(results);
  }

  selectCountry(item: LocationPin): void {
    const prevCountry = this.boardState.filterCountry().trim().toLowerCase();
    const nextCountry = (item.country || '').trim().toLowerCase();
    this.boardState.filterCountry.set(item.country);
    if (prevCountry !== nextCountry) {
      this.boardState.selectedLocation.set(null);
      this.boardState.filterCity.set('');
      this.boardState.filterDistrict.set('');
    }
    this.countrySuggestions.set([]);
    this.memoryService.loadCanvasMemories(null);
    this.onCityFocus();
  }

  async onCityFocus(): Promise<void> {
    const results = await this.geoService.search(
      'city',
      this.boardState.filterCity(),
      this.boardState.filterCountry()
    );
    this.citySuggestions.set(results);
  }

  async onCityInput(val: string): Promise<void> {
    this.boardState.filterCity.set(val);
    if (!val.trim()) {
      this.boardState.selectedLocation.set(null);
      this.boardState.filterDistrict.set('');
      this.memoryService.loadCanvasMemories(null);
    }
    const results = await this.geoService.search(
      'city',
      val,
      this.boardState.filterCountry()
    );
    this.citySuggestions.set(results);
  }

  selectCity(item: LocationPin): void {
    const prevCity = this.boardState.filterCity().trim().toLowerCase();
    const nextCity = (item.city || '').trim().toLowerCase();
    this.boardState.filterCity.set(item.city);
    if (item.country) {
      this.boardState.filterCountry.set(item.country);
    }
    if (prevCity !== nextCity) {
      this.boardState.selectedLocation.set(null);
      this.boardState.filterDistrict.set('');
    }
    this.citySuggestions.set([]);
    this.memoryService.loadCanvasMemories(null);
    this.onDistrictFocus();
  }

  async onDistrictFocus(): Promise<void> {
    const results = await this.geoService.search(
      'district',
      this.boardState.filterDistrict(),
      this.boardState.filterCountry(),
      this.boardState.filterCity()
    );
    this.districtSuggestions.set(results);
  }

  async onDistrictInput(val: string): Promise<void> {
    this.boardState.filterDistrict.set(val);
    if (!val.trim()) {
      this.boardState.selectedLocation.set(null);
      this.memoryService.loadCanvasMemories(null);
    }
    const results = await this.geoService.search(
      'district',
      val,
      this.boardState.filterCountry(),
      this.boardState.filterCity()
    );
    this.districtSuggestions.set(results);
  }

  onBlurField(field: 'country' | 'city' | 'district'): void {
    setTimeout(() => {
      if (field === 'country') this.countrySuggestions.set([]);
      if (field === 'city') this.citySuggestions.set([]);
      if (field === 'district') this.districtSuggestions.set([]);
    }, 350);
  }

  selectDistrict(item: LocationPin): void {
    this.boardState.setSelectedLocation(item);
    this.districtSuggestions.set([]);
    this.memoryService.loadCanvasMemories(item.id);
  }

  onDateFilterChange(val: string): void {
    this.boardState.filterDate.set(val || '');
    this.memoryService.loadCanvasMemories(this.boardState.selectedLocation()?.id);
  }

  clearDateFilter(): void {
    this.boardState.filterDate.set('');
    this.memoryService.loadCanvasMemories(this.boardState.selectedLocation()?.id);
  }

  clearLocationFilter(): void {
    this.boardState.clearLocation();
    this.memoryService.loadCanvasMemories(null);
  }

  formatDisplayDate(isoDate: string): string {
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

  resetFilters(): void {
    this.boardState.clearLocation();
    this.boardState.filterDate.set('');
    this.countrySuggestions.set([]);
    this.citySuggestions.set([]);
    this.districtSuggestions.set([]);
    this.memoryService.loadCanvasMemories(null);
  }

  // --- MODAL LOCATION HELPERS ---
  private clearDetectedGeoMetadata(): void {
    this.detectedCoords.set(null);
    this.detectedLocationSummary.set(null);
    this.geoDetectionError.set(null);
  }

  applyQuickLocation(country: string, city: string, district: string): void {
    this.clearDetectedGeoMetadata();
    this.isCustomCityMode.set(false);
    this.isCustomDistrictMode.set(false);
    this.createForm.patchValue({ country, city, district });
    if (this.isAutoGeneratedTitle()) {
      this.createForm.patchValue({ title: this.buildQuickCaption(district) });
    }
  }

  isQuickLocationActive(country: string, city: string, district: string): boolean {
    const formVals = this.createForm.value;
    return formVals.country === country && formVals.city === city && formVals.district === district;
  }

  onModalCountryChange(event: Event): void {
    this.clearDetectedGeoMetadata();
    const country = (event.target as HTMLSelectElement).value;
    this.createForm.patchValue({ country });
    const cities = this.popularLocationsSeed[country] ? Object.keys(this.popularLocationsSeed[country]) : [];
    if (cities.length > 0) {
      const defaultCity = cities[0];
      const districts = this.popularLocationsSeed[country][defaultCity] || [];
      const defaultDistrict = districts[0] || '';
      this.isCustomCityMode.set(false);
      this.isCustomDistrictMode.set(false);
      this.createForm.patchValue({ city: defaultCity, district: defaultDistrict });
    } else {
      this.isCustomCityMode.set(true);
      this.isCustomDistrictMode.set(true);
      this.createForm.patchValue({ city: '', district: '' });
    }
  }

  onModalCitySelect(event: Event): void {
    this.clearDetectedGeoMetadata();
    const val = (event.target as HTMLSelectElement).value;
    if (val === '__custom__') {
      this.isCustomCityMode.set(true);
      this.isCustomDistrictMode.set(true);
      this.createForm.patchValue({ city: '', district: '' });
      return;
    }
    this.isCustomCityMode.set(false);
    this.createForm.patchValue({ city: val });
    const country = this.createForm.get('country')?.value || '';
    const districts = this.popularLocationsSeed[country]?.[val] || [];
    if (districts.length > 0) {
      this.isCustomDistrictMode.set(false);
      this.createForm.patchValue({ district: districts[0] });
    } else {
      this.isCustomDistrictMode.set(true);
      this.createForm.patchValue({ district: '' });
    }
  }

  onModalDistrictSelect(event: Event): void {
    this.clearDetectedGeoMetadata();
    const val = (event.target as HTMLSelectElement).value;
    if (val === '__custom__') {
      this.isCustomDistrictMode.set(true);
      this.createForm.patchValue({ district: '' });
      return;
    }
    this.isCustomDistrictMode.set(false);
    this.createForm.patchValue({ district: val });
    if (this.isAutoGeneratedTitle()) {
      this.createForm.patchValue({ title: this.buildQuickCaption(val) });
    }
  }

  onModalCityInput(val: string): void {
    this.clearDetectedGeoMetadata();
    this.createForm.patchValue({ city: val });
  }

  onModalDistrictInput(val: string): void {
    this.clearDetectedGeoMetadata();
    this.createForm.patchValue({ district: val });
    if (this.isAutoGeneratedTitle() && val.trim().length > 0) {
      this.createForm.patchValue({ title: this.buildQuickCaption(val) });
    }
  }

  async autoDetectLocationForCapture(file?: File | null): Promise<void> {
    const seq = ++this.geoDetectSeq;
    this.isDetectingLocation.set(true);
    this.geoDetectionError.set(null);
    this.detectedLocationSummary.set(null);

    try {
      const res = await this.geoService.detectCurrentLocation(file);
      if (seq !== this.geoDetectSeq || !this.isCreateModalOpen()) {
        return;
      }

      if (!res.location) {
        this.geoDetectionError.set(
          res.error || 'Could not detect location automatically — please confirm below.'
        );
        return;
      }

      const loc = res.location;

      // Ensure country exists in the modal country selector
      if (!this.allCountries.includes(loc.country)) {
        this.extraDetectedCountry.set(loc.country);
      }

      // Match seed city/district case-insensitively if available, otherwise switch to custom input cleanly
      const seedCities = this.popularLocationsSeed[loc.country]
        ? Object.keys(this.popularLocationsSeed[loc.country])
        : [];
      const matchedSeedCity = seedCities.find((c) => c.toLowerCase() === loc.city.toLowerCase());
      const resolvedCity = matchedSeedCity || loc.city;

      const seedDistricts = matchedSeedCity
        ? this.popularLocationsSeed[loc.country][matchedSeedCity] || []
        : [];
      const matchedSeedDistrict = seedDistricts.find(
        (d) => d.toLowerCase() === loc.district.toLowerCase()
      );
      const resolvedDistrict = matchedSeedDistrict || loc.district;

      this.isCustomCityMode.set(!matchedSeedCity);
      this.isCustomDistrictMode.set(!matchedSeedDistrict);

      this.createForm.patchValue({
        country: loc.country,
        city: resolvedCity,
        district: resolvedDistrict
      });

      this.detectedCoords.set({ lat: loc.lat, lng: loc.lng });
      this.detectedLocationSummary.set(`${resolvedDistrict}, ${resolvedCity}`);

      // Update auto-generated caption with detected neighbourhood if user hasn't typed their own title
      if (this.isAutoGeneratedTitle() || !this.createForm.get('title')?.value?.trim()) {
        this.createForm.patchValue({ title: this.buildQuickCaption(resolvedDistrict) });
        this.isAutoGeneratedTitle.set(true);
      }
    } finally {
      if (seq === this.geoDetectSeq) {
        this.isDetectingLocation.set(false);
      }
    }
  }

  // --- CREATION MODAL HANDLERS ---
  onOpenCreateModal(type: MemoryType): void {
    if (!this.auth.isAuthenticated()) {
      this.authModal.openModal(`Sign in to contribute ${type === 'letter' ? 'a time-capsule letter' : 'memories'} to your neighborhood.`);
      return;
    }

    if (this.auth.needsEmailConfirmation()) {
      this.authModal.openModal('Please verify your email address before creating memories or sealing time capsules. Check your inbox for the confirmation link.');
      return;
    }

    this.modalType.set(type);
    this.selectedFile.set(null);
    this.previewUrl.set(null);
    this.captureSource.set(null);
    this.isDetectingLocation.set(false);
    this.detectedLocationSummary.set(null);
    this.geoDetectionError.set(null);
    this.detectedCoords.set(null);
    this.isAutoGeneratedTitle.set(false);
    this.extraDetectedCountry.set(null);
    this.geoDetectSeq++;
    this.fileValidationError.set(null);
    this.formGeneralError.set(null);
    this.rejectedMemory.set(null);
    this.isCheckingSafety.set(false);

    // Set location from current board selection if available
    const curLoc = this.boardState.selectedLocation();
    const curCountry = curLoc?.country || this.boardState.filterCountry() || 'United Kingdom';
    const curCity = curLoc?.city || this.boardState.filterCity() || 'Brighton';
    const curDistrict = curLoc?.district || this.boardState.filterDistrict() || 'Preston Park';

    const hasCity = !!this.popularLocationsSeed[curCountry]?.[curCity];
    const hasDistrict = !!this.popularLocationsSeed[curCountry]?.[curCity]?.includes(curDistrict);
    this.isCustomCityMode.set(!hasCity);
    this.isCustomDistrictMode.set(!hasDistrict);

    this.createForm.patchValue({
      title: '',
      country: curCountry,
      city: curCity,
      district: curDistrict,
      letterText: '',
      unlockDate: this.getDefaultUnlockDate(),
      visibility: 'public',
      capturedAt: '',
      isAnonymous: false
    });

    this.isCreateModalOpen.set(true);
  }

  closeCreateModal(): void {
    this.isCreateModalOpen.set(false);
    this.selectedFile.set(null);
    this.previewUrl.set(null);
    this.captureSource.set(null);
    this.isDetectingLocation.set(false);
    this.detectedLocationSummary.set(null);
    this.geoDetectionError.set(null);
    this.detectedCoords.set(null);
    this.isAutoGeneratedTitle.set(false);
    this.geoDetectSeq++;
    this.fileValidationError.set(null);
    this.formGeneralError.set(null);
    this.rejectedMemory.set(null);
    this.isCheckingSafety.set(false);
    this.uploadService.resetState();
    if (this.photoGalleryInputRef) this.photoGalleryInputRef.nativeElement.value = '';
    if (this.photoCameraInputRef) this.photoCameraInputRef.nativeElement.value = '';
    if (this.videoGalleryInputRef) this.videoGalleryInputRef.nativeElement.value = '';
    if (this.videoCameraInputRef) this.videoCameraInputRef.nativeElement.value = '';
  }

  clearSelectedFile(): void {
    this.selectedFile.set(null);
    this.previewUrl.set(null);
    this.captureSource.set(null);
    this.isDetectingLocation.set(false);
    this.detectedLocationSummary.set(null);
    this.geoDetectionError.set(null);
    this.detectedCoords.set(null);
    this.geoDetectSeq++;
    if (this.isAutoGeneratedTitle()) {
      this.createForm.patchValue({ title: '' });
      this.isAutoGeneratedTitle.set(false);
    }
    this.fileValidationError.set(null);
    this.uploadService.resetState();
    if (this.photoGalleryInputRef) this.photoGalleryInputRef.nativeElement.value = '';
    if (this.photoCameraInputRef) this.photoCameraInputRef.nativeElement.value = '';
    if (this.videoGalleryInputRef) this.videoGalleryInputRef.nativeElement.value = '';
    if (this.videoCameraInputRef) this.videoCameraInputRef.nativeElement.value = '';
  }

  triggerGalleryInput(): void {
    if (this.modalType() === 'photo') {
      this.photoGalleryInputRef?.nativeElement.click();
    } else if (this.modalType() === 'video') {
      this.videoGalleryInputRef?.nativeElement.click();
    }
  }

  triggerCameraInput(): void {
    if (this.modalType() === 'photo') {
      this.photoCameraInputRef?.nativeElement.click();
    } else if (this.modalType() === 'video') {
      this.videoCameraInputRef?.nativeElement.click();
    }
  }

  async onFileSelected(event: Event, source: 'camera' | 'gallery' = 'gallery'): Promise<void> {
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) return;

    const file = input.files[0];
    this.fileValidationError.set(null);

    try {
      if (this.modalType() === 'video') {
        await this.uploadService.validateVideo(file);
      } else {
        await this.uploadService.validateAndCompressPhoto(file);
      }

      this.selectedFile.set(file);
      this.previewUrl.set(URL.createObjectURL(file));
      this.captureSource.set(source);

      if (source === 'camera') {
        // Quick Add flow: auto-fill today's date, editable caption, and auto-detect GPS location
        this.createForm.patchValue({ capturedAt: this.getLocalTodayDate() });
        const currentTitle = (this.createForm.get('title')?.value || '').trim();
        if (!currentTitle || this.isAutoGeneratedTitle()) {
          this.createForm.patchValue({
            title: this.buildQuickCaption(this.createForm.get('district')?.value)
          });
          this.isAutoGeneratedTitle.set(true);
        }
        void this.autoDetectLocationForCapture(file);
      } else {
        this.clearDetectedGeoMetadata();
        if (this.isAutoGeneratedTitle()) {
          this.createForm.patchValue({ title: '' });
          this.isAutoGeneratedTitle.set(false);
        }
      }
    } catch (err: unknown) {
      this.selectedFile.set(null);
      this.previewUrl.set(null);
      this.captureSource.set(null);
      this.fileValidationError.set((err as Error).message || 'Invalid file');
    } finally {
      input.value = '';
    }
  }

  async dismissRejectedMemory(): Promise<void> {
    const rejected = this.rejectedMemory();
    if (!rejected) return;
    this.isDismissingRejected.set(true);
    try {
      await this.memoryService.deleteUserMemory(rejected.id, rejected.media_url);
      this.rejectedMemory.set(null);
      this.formGeneralError.set(null);
      this.clearSelectedFile();
    } finally {
      this.isDismissingRejected.set(false);
    }
  }

  async submitMemory(): Promise<void> {
    if (this.createForm.invalid) return;

    if (this.auth.needsEmailConfirmation()) {
      this.formGeneralError.set('Please verify your email address before submitting memories.');
      return;
    }

    const type = this.modalType();
    const formVals = this.createForm.value;

    if (type !== 'letter' && !this.selectedFile()) {
      this.fileValidationError.set('Please select or capture a photo/video file');
      return;
    }

    if (type === 'letter' && !formVals.letterText?.trim()) {
      this.formGeneralError.set('Letter text is required');
      return;
    }

    this.isSubmitting.set(true);
    this.isCheckingSafety.set(false);
    this.formGeneralError.set(null);
    this.rejectedMemory.set(null);

    try {
      let mediaUrl: string | null = null;

      // 1. Upload media if photo or video
      if (type !== 'letter' && this.selectedFile()) {
        const uploadRes = await this.uploadService.uploadMedia(this.selectedFile()!);
        mediaUrl = uploadRes.publicUrl;
      }

      // 2. Resolve true global coordinates (preferring exact GPS coordinates from Quick Add capture)
      const targetCountry = (formVals.country || 'United Kingdom').trim();
      const targetCity = (formVals.city || 'Brighton').trim();
      const targetDistrict = (formVals.district || 'Preston Park').trim();

      const coords =
        this.detectedCoords() ??
        (await this.geoService.resolveCoordinates(targetCountry, targetCity, targetDistrict));

      const selected = this.boardState.selectedLocation();
      const matchesSelected =
        Boolean(selected) &&
        selected!.country.trim().toLowerCase() === targetCountry.toLowerCase() &&
        selected!.city.trim().toLowerCase() === targetCity.toLowerCase() &&
        selected!.district.trim().toLowerCase() === targetDistrict.toLowerCase();

      const loc: LocationPin = {
        id: matchesSelected ? selected!.id : `loc-${Date.now()}`,
        osm_id: matchesSelected ? selected!.osm_id : Date.now(),
        country: targetCountry,
        city: targetCity,
        district: targetDistrict,
        lat: coords.lat,
        lng: coords.lng
      };

      // 3. Create memory in Supabase and run single-pass AI content safety check
      this.isCheckingSafety.set(true);
      const res = await this.memoryService.createMemory({
        location: loc,
        type: type,
        title: formVals.title || '',
        mediaUrl: mediaUrl,
        letterText: formVals.letterText,
        isPrivate: formVals.visibility === 'private',
        isAnonymous: !!formVals.isAnonymous,
        unlockDate: type === 'letter' && formVals.unlockDate 
          ? new Date(formVals.unlockDate).toISOString() 
          : new Date().toISOString(),
        capturedAt: formVals.capturedAt || null
      });

      this.isCheckingSafety.set(false);
      this.isSubmitting.set(false);

      if (res.rejected) {
        this.rejectedMemory.set(res.data || null);
        this.formGeneralError.set(
          res.error || 'This submission could not be published because it does not meet our community safety guidelines.'
        );
        return;
      }

      if (res.success) {
        if (res.data && !res.data.is_private && res.moderationStatus === 'approved') {
          const item = res.data;
          this.boardState.canvasCards.update((current) => [
            item,
            ...current.filter((c) => c.id !== item.id)
          ].slice(0, 25));
        }

        // Align selected location with newly created memory's district if different
        const curLoc = this.boardState.selectedLocation();
        if (curLoc && curLoc.district.toLowerCase() !== loc.district.toLowerCase()) {
          this.boardState.setSelectedLocation(loc);
        }

        await this.boardState.refreshPlatformCounters();
        await this.boardState.refreshLockedLettersCount();
        this.boardState.triggerPinsRefresh();

        this.moderationToast.set(
          res.moderationStatus === 'approved'
            ? { type: 'approved', message: 'Safety check passed — your memory has been published!' }
            : { type: 'pending', message: 'Saved! Your submission is pending safety review and can be tracked in your Cabinet.' }
        );
        setTimeout(() => this.moderationToast.set(null), 5000);

        this.closeCreateModal();
      } else {
        this.formGeneralError.set(res.error || 'Failed to save memory');
      }
    } catch (err: unknown) {
      this.isCheckingSafety.set(false);
      this.isSubmitting.set(false);
      this.formGeneralError.set((err as Error).message || 'Failed to complete submission');
    }
  }
}
