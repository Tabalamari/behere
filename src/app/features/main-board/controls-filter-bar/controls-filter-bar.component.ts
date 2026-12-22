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
            class="bh-btn-lift py-2.5 px-3.5 rounded-xl bg-[#B84E29] hover:bg-[#9E3F1E] text-[#FFFDF9] text-xs font-semibold shadow-[0_4px_12px_-4px_rgba(184,78,41,0.45)] flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap">
            <svg class="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" stroke-width="1.85" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" d="M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z" />
              <circle cx="12" cy="13" r="4" />
            </svg>
            <span>Add Photo</span>
          </button>

          <button 
            type="button"
            (click)="onOpenCreateModal('video')"
            class="bh-btn-lift py-2.5 px-3.5 rounded-xl bg-[#F5E6DF] hover:bg-[#ECD5C9] text-[#8F3A1C] border border-[#E4C5B6] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap">
            <svg class="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" stroke-width="1.85" viewBox="0 0 24 24">
              <polygon points="23 7 16 12 23 17 23 7" stroke-linecap="round" stroke-linejoin="round" />
              <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
            </svg>
            <span>Add Video</span>
          </button>

          <button 
            type="button"
            (click)="onOpenCreateModal('letter')"
            class="bh-btn-lift py-2.5 px-3.5 rounded-xl bg-[#1E1B18] hover:bg-[#35302B] text-[#FFFDF9] text-xs font-semibold shadow-xs flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap">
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
              class="w-full px-3 py-2 rounded-xl border border-[#DFD5C8] text-xs bg-[#FAF6F0] focus:bg-white focus:outline-none focus:border-[#B84E29] focus:ring-2 focus:ring-[#B84E29]/12 transition placeholder:text-[#9A9086]" />
            @if (countrySuggestions().length > 0) {
              <ul class="absolute z-30 left-0 right-0 top-full mt-1.5 bg-[#FFFDF9] border border-[#E6DDD2] rounded-xl shadow-xl max-h-48 overflow-y-auto text-xs py-1">
                @for (item of countrySuggestions(); track item.id) {
                  <li 
                    (pointerdown)="$event.preventDefault(); selectCountry(item)"
                    class="px-3 py-2 sm:py-1.5 hover:bg-[#F3EDE3] active:bg-[#F5E6DF] cursor-pointer text-[#1E1B18] truncate">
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
              class="w-full px-3 py-2 rounded-xl border border-[#DFD5C8] text-xs bg-[#FAF6F0] focus:bg-white focus:outline-none focus:border-[#B84E29] focus:ring-2 focus:ring-[#B84E29]/12 transition placeholder:text-[#9A9086]" />
            @if (citySuggestions().length > 0) {
              <ul class="absolute z-30 left-0 right-0 top-full mt-1.5 bg-[#FFFDF9] border border-[#E6DDD2] rounded-xl shadow-xl max-h-48 overflow-y-auto text-xs py-1">
                @for (item of citySuggestions(); track item.id) {
                  <li 
                    (pointerdown)="$event.preventDefault(); selectCity(item)"
                    class="px-3 py-2 sm:py-1.5 hover:bg-[#F3EDE3] active:bg-[#F5E6DF] cursor-pointer text-[#1E1B18] truncate">
                    {{ item.city }} <span class="text-[10px] text-[#8A8177]">({{ item.country }})</span>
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
              class="w-full px-3 py-2 rounded-xl border border-[#DFD5C8] text-xs bg-[#FAF6F0] focus:bg-white focus:outline-none focus:border-[#B84E29] focus:ring-2 focus:ring-[#B84E29]/12 transition font-medium placeholder:font-normal placeholder:text-[#9A9086]" />
            @if (districtSuggestions().length > 0) {
              <ul class="absolute z-30 left-0 right-0 top-full mt-1.5 bg-[#FFFDF9] border border-[#E6DDD2] rounded-xl shadow-xl max-h-48 overflow-y-auto text-xs py-1">
                @for (item of districtSuggestions(); track item.id) {
                  <li 
                    (pointerdown)="$event.preventDefault(); selectDistrict(item)"
                    class="px-3 py-2 sm:py-1.5 hover:bg-[#F3EDE3] active:bg-[#F5E6DF] cursor-pointer text-[#1E1B18] truncate flex items-center justify-between gap-2">
                    <span class="truncate">{{ item.district }}</span>
                    <span class="text-[10px] text-[#8A8177] shrink-0">{{ item.city }}</span>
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
              class="w-full px-3 py-2 rounded-xl border border-[#DFD5C8] text-xs bg-[#FAF6F0] focus:bg-white focus:outline-none focus:border-[#B84E29] focus:ring-2 focus:ring-[#B84E29]/12 transition text-[#1E1B18]" />
          </div>

          <!-- Reset Filter Button -->
          @if (boardState.hasActiveLocation() || boardState.filterCountry() || boardState.filterCity() || boardState.filterDistrict() || boardState.filterDate()) {
            <button 
              type="button" 
              (click)="resetFilters()"
              title="Reset all filters"
              class="px-3 py-2 rounded-xl bg-[#EFE8DC] hover:bg-[#E6DDD2] text-[#574F47] hover:text-[#1E1B18] text-xs font-semibold transition cursor-pointer shrink-0">
              Reset
            </button>
          }
        </div>
      </div>

      <!-- ACTIVE FILTER BADGES -->
      <div class="space-y-1.5">
        @if (boardState.selectedLocation(); as loc) {
          <div class="flex items-center justify-between px-4 py-2 rounded-xl bg-[#EFE8DC]/85 border border-[#DFD5C8] text-xs text-[#3B3531] animate-fadeIn">
            <div class="flex items-center gap-2">
              <svg class="w-3.5 h-3.5 text-[#B84E29] shrink-0" fill="none" stroke="currentColor" stroke-width="1.9" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M12 21s-6-5.686-6-10a6 6 0 1112 0c0 4.314-6 10-6 10z" />
                <circle cx="12" cy="11" r="2" fill="currentColor" />
              </svg>
              <span>Viewing archive for <strong class="font-semibold text-[#1E1B18]">{{ loc.district }}</strong>, {{ loc.city }}</span>
            </div>
            <button 
              type="button"
              (click)="clearLocationFilter()"
              class="text-xs font-semibold text-[#B84E29] hover:underline underline-offset-2 cursor-pointer shrink-0">
              Show all locations
            </button>
          </div>
        } @else if (boardState.filterDistrict() || boardState.filterCity() || boardState.filterCountry()) {
          <div class="flex items-center justify-between px-4 py-2 rounded-xl bg-[#EFE8DC]/85 border border-[#DFD5C8] text-xs text-[#3B3531] animate-fadeIn">
            <div class="flex items-center gap-2">
              <svg class="w-3.5 h-3.5 text-[#B84E29] shrink-0" fill="none" stroke="currentColor" stroke-width="1.9" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M12 21s-6-5.686-6-10a6 6 0 1112 0c0 4.314-6 10-6 10z" />
                <circle cx="12" cy="11" r="2" fill="currentColor" />
              </svg>
              <span>
                Viewing archive for
                <strong class="font-semibold text-[#1E1B18]">{{ activeTextLocationLabel() }}</strong>
              </span>
            </div>
            <button
              type="button"
              (click)="clearLocationFilter()"
              class="text-xs font-semibold text-[#B84E29] hover:underline underline-offset-2 cursor-pointer shrink-0">
              Show all locations
            </button>
          </div>
        }

        @if (boardState.filterDate(); as fDate) {
          <div class="flex items-center justify-between px-4 py-2 rounded-xl bg-[#EFE8DC]/85 border border-[#DFD5C8] text-xs text-[#3B3531] animate-fadeIn">
            <div class="flex items-center gap-2">
              <svg class="w-3.5 h-3.5 text-[#23534D] shrink-0" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">
                <rect x="3" y="4" width="18" height="18" rx="2" />
                <path stroke-linecap="round" d="M16 2v4M8 2v4M3 10h18" />
              </svg>
              <span>Filtered by date: <strong class="font-semibold text-[#1E1B18]">{{ formatDisplayDate(fDate) }}</strong></span>
            </div>
            <button 
              type="button" 
              (click)="clearDateFilter()"
              class="text-xs font-semibold text-[#23534D] hover:underline underline-offset-2 cursor-pointer shrink-0">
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
        class="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn"
        (click)="closeCreateModal()">
        <div 
          class="bg-white rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl border border-[#E5DDD3] relative max-h-[92vh] overflow-y-auto"
          (click)="$event.stopPropagation()">
          
          <!-- Header -->
          <div class="flex items-center justify-between border-b border-[#E5DDD3] pb-3">
            <div class="flex items-center gap-2">
              <span class="text-xl">
                {{ modalType() === 'photo' ? '📷' : modalType() === 'video' ? '🎥' : '✉️' }}
              </span>
              <div>
                <h3 class="font-serif-display font-bold text-lg text-[#231F20]">
                  {{ modalType() === 'photo' ? 'Add Photo Memory' : modalType() === 'video' ? 'Add Video Memory' : 'Add Time-Capsule Letter' }}
                </h3>
                <p class="text-[11px] text-[#6E665F]">
                  {{ modalType() === 'letter' ? 'Seal a message for the future' : 'Preserve a piece of your neighborhood' }}
                </p>
              </div>
            </div>
            <button 
              type="button"
              (click)="closeCreateModal()"
              class="w-8 h-8 rounded-full bg-stone-200/80 hover:bg-stone-300 text-stone-700 flex items-center justify-center font-bold text-xs cursor-pointer">
              ✕
            </button>
          </div>

          <!-- Form -->
          <form [formGroup]="createForm" (ngSubmit)="submitMemory()" class="space-y-3.5">
            <!-- Title -->
            <div>
              <label class="block text-xs font-semibold text-[#231F20] mb-1">
                Title / Caption *
              </label>
              <input 
                type="text" 
                formControlName="title"
                placeholder="e.g. Quiet evening at the neighborhood corner bakery"
                class="w-full px-3 py-2 rounded-xl border border-[#D8CEC2] text-xs bg-[#FAF7F2] focus:bg-white focus:outline-none focus:border-[#C85A32]" />
              @if (createForm.get('title')?.touched && createForm.get('title')?.invalid) {
                <span class="text-[11px] text-rose-600 mt-0.5 block">Title is required (min 3 chars).</span>
              }
            </div>

            <!-- Location Fields (Country, City, District) -->
            <div class="space-y-2.5 p-3 sm:p-3.5 rounded-2xl bg-[#FAF7F2] border border-[#E5DDD3]">
              <div class="flex items-center justify-between">
                <span class="text-[11px] font-bold text-[#231F20] uppercase tracking-wider block">
                  Location (Required) *
                </span>
                <span class="text-[10px] text-[#6E665F]">
                  Mobile-friendly picker
                </span>
              </div>

              <!-- Quick Location Chips -->
              <div class="space-y-1">
                <span class="text-[10px] text-[#6E665F] font-medium flex items-center gap-1">
                  <span>⚡</span>
                  <span>Quick select area:</span>
                </span>
                <div class="flex flex-wrap gap-1.5">
                  @for (q of quickLocations; track q.label) {
                    <button
                      type="button"
                      (click)="applyQuickLocation(q.country, q.city, q.district)"
                      class="px-2.5 py-1 rounded-lg text-[11px] font-medium transition cursor-pointer active:scale-95 border"
                      [ngClass]="isQuickLocationActive(q.country, q.city, q.district)
                        ? 'bg-[#C85A32] text-white border-[#C85A32] shadow-xs'
                        : 'bg-white text-[#231F20] border-[#D8CEC2] hover:bg-stone-50'">
                      📍 {{ q.label }}
                    </button>
                  }
                </div>
              </div>

              <!-- Dropdown Selectors Grid -->
              <div class="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-2.5 pt-1">
                <!-- Country -->
                <div>
                  <label class="block text-[10px] text-[#6E665F] font-medium mb-0.5">Country *</label>
                  <select 
                    formControlName="country"
                    (change)="onModalCountryChange($event)"
                    class="w-full px-2.5 py-2 rounded-xl border border-[#D8CEC2] text-xs bg-white text-[#231F20] focus:outline-none focus:border-[#C85A32] transition font-medium cursor-pointer shadow-2xs">
                    @for (c of allCountries; track c) {
                      <option [value]="c">{{ c }}</option>
                    }
                  </select>
                </div>

                <!-- City -->
                <div>
                  <label class="block text-[10px] text-[#6E665F] font-medium mb-0.5">City *</label>
                  @if (availableModalCities().length > 0 && !isCustomCityMode()) {
                    <select 
                      [value]="createForm.get('city')?.value"
                      (change)="onModalCitySelect($event)"
                      class="w-full px-2.5 py-2 rounded-xl border border-[#D8CEC2] text-xs bg-white text-[#231F20] focus:outline-none focus:border-[#C85A32] transition font-medium cursor-pointer shadow-2xs">
                      @for (city of availableModalCities(); track city) {
                        <option [value]="city">{{ city }}</option>
                      }
                      <option value="__custom__">✏️ Other city...</option>
                    </select>
                  } @else {
                    <div class="relative">
                      <input 
                        type="text" 
                        formControlName="city"
                        placeholder="e.g. Brighton or Kyiv"
                        (input)="onModalCityInput($any($event.target).value)"
                        class="w-full px-2.5 py-2 rounded-xl border border-[#D8CEC2] text-xs bg-white text-[#231F20] focus:outline-none focus:border-[#C85A32] transition font-medium" />
                      @if (availableModalCities().length > 0) {
                        <button 
                          type="button" 
                          (click)="isCustomCityMode.set(false)"
                          title="Back to list"
                          class="absolute right-1.5 top-1/2 -translate-y-1/2 text-[10px] px-1.5 py-0.5 rounded bg-stone-100 text-stone-600 hover:bg-stone-200">
                          List
                        </button>
                      }
                    </div>
                  }
                </div>

                <!-- District -->
                <div>
                  <label class="block text-[10px] text-[#6E665F] font-medium mb-0.5">District *</label>
                  @if (availableModalDistricts().length > 0 && !isCustomDistrictMode()) {
                    <select 
                      [value]="createForm.get('district')?.value"
                      (change)="onModalDistrictSelect($event)"
                      class="w-full px-2.5 py-2 rounded-xl border border-[#D8CEC2] text-xs bg-white text-[#231F20] focus:outline-none focus:border-[#C85A32] transition font-medium cursor-pointer shadow-2xs">
                      @for (dist of availableModalDistricts(); track dist) {
                        <option [value]="dist">📍 {{ dist }}</option>
                      }
                      <option value="__custom__">✏️ Other district...</option>
                    </select>
                  } @else {
                    <div class="relative">
                      <input 
                        type="text" 
                        formControlName="district"
                        placeholder="e.g. Preston Park or Podil"
                        (input)="onModalDistrictInput($any($event.target).value)"
                        class="w-full px-2.5 py-2 rounded-xl border border-[#D8CEC2] text-xs bg-white text-[#231F20] focus:outline-none focus:border-[#C85A32] transition font-medium" />
                      @if (availableModalDistricts().length > 0) {
                        <button 
                          type="button" 
                          (click)="isCustomDistrictMode.set(false)"
                          title="Back to list"
                          class="absolute right-1.5 top-1/2 -translate-y-1/2 text-[10px] px-1.5 py-0.5 rounded bg-stone-100 text-stone-600 hover:bg-stone-200">
                          List
                        </button>
                      }
                    </div>
                  }
                </div>
              </div>
            </div>

            <!-- MEDIA UPLOAD SECTION (FOR PHOTO & VIDEO) -->
            @if (modalType() === 'photo' || modalType() === 'video') {
              <div class="space-y-2">
                <div class="flex items-center justify-between">
                  <label class="block text-xs font-semibold text-[#231F20]">
                    Media File *
                  </label>
                  <span class="text-[10px] text-[#6E665F]">
                    Gallery or Camera
                  </span>
                </div>

                <!-- Hidden inputs: Gallery (without capture) and Camera (with capture="environment") -->
                <input 
                  #photoGalleryInput 
                  type="file" 
                  accept="image/*" 
                  class="hidden" 
                  (change)="onFileSelected($event)" />

                <input 
                  #photoCameraInput 
                  type="file" 
                  accept="image/*" 
                  capture="environment" 
                  class="hidden" 
                  (change)="onFileSelected($event)" />

                <input 
                  #videoGalleryInput 
                  type="file" 
                  accept="video/*" 
                  class="hidden" 
                  (change)="onFileSelected($event)" />

                <input 
                  #videoCameraInput 
                  type="file" 
                  accept="video/*" 
                  capture="environment" 
                  class="hidden" 
                  (change)="onFileSelected($event)" />

                <!-- Selection Buttons when no file selected -->
                @if (!selectedFile()) {
                  <div class="grid grid-cols-2 gap-2 sm:gap-3">
                    <!-- Option 1: Gallery / Device Files -->
                    <button
                      type="button"
                      (click)="triggerGalleryInput()"
                      class="p-3.5 sm:p-4 rounded-2xl border-2 border-dashed border-[#D8CEC2] hover:border-[#C85A32] bg-[#FAF7F2] hover:bg-[#F7E6DF]/30 text-center flex flex-col items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer group">
                      <div class="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-white border border-[#E5DDD3] shadow-2xs flex items-center justify-center text-xl group-hover:scale-105 transition-transform">
                        🖼️
                      </div>
                      <div class="text-center">
                        <strong class="text-xs font-bold text-[#231F20] block">
                          {{ modalType() === 'photo' ? 'Photo Gallery' : 'Video Library' }}
                        </strong>
                        <span class="text-[10px] text-[#6E665F] leading-tight block mt-0.5">
                          Pick from device
                        </span>
                      </div>
                    </button>

                    <!-- Option 2: Live Camera Capture -->
                    <button
                      type="button"
                      (click)="triggerCameraInput()"
                      class="p-3.5 sm:p-4 rounded-2xl border-2 border-dashed border-[#D8CEC2] hover:border-[#C85A32] bg-[#FAF7F2] hover:bg-[#F7E6DF]/30 text-center flex flex-col items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer group">
                      <div class="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-white border border-[#E5DDD3] shadow-2xs flex items-center justify-center text-xl group-hover:scale-105 transition-transform">
                        {{ modalType() === 'photo' ? '📸' : '🎬' }}
                      </div>
                      <div class="text-center">
                        <strong class="text-xs font-bold text-[#231F20] block">
                          {{ modalType() === 'photo' ? 'Take Photo' : 'Record Video' }}
                        </strong>
                        <span class="text-[10px] text-[#6E665F] leading-tight block mt-0.5">
                          Open live camera
                        </span>
                      </div>
                    </button>
                  </div>
                  <p class="text-[10px] sm:text-[11px] text-center text-[#6E665F]">
                    {{ modalType() === 'photo' ? 'Photos: JPG, PNG, WebP (max 8 MB)' : 'Videos: MP4, MOV (max 60 seconds)' }}
                  </p>
                } @else {
                  <!-- Media Preview Card -->
                  <div class="p-3 rounded-2xl bg-[#FAF7F2] border border-[#E5DDD3] space-y-2.5">
                    <div class="flex items-center gap-3">
                      @if (previewUrl()) {
                        @if (modalType() === 'photo') {
                          <img [src]="previewUrl()" class="w-14 h-14 sm:w-16 sm:h-16 object-cover rounded-xl border border-white shadow-2xs shrink-0" alt="Preview" />
                        } @else {
                          <div class="w-14 h-14 sm:w-16 sm:h-16 rounded-xl bg-stone-900 text-white flex items-center justify-center text-2xl shrink-0">
                            ▶️
                          </div>
                        }
                      }
                      <div class="flex-1 min-w-0 text-xs">
                        <strong class="text-[#231F20] font-semibold block truncate text-[11px] sm:text-xs">
                          {{ selectedFile()?.name }}
                        </strong>
                        <span class="text-[#6E665F] text-[10px] sm:text-[11px] block mt-0.5">
                          {{ (selectedFile()!.size / (1024 * 1024)).toFixed(2) }} MB
                        </span>
                        <span class="text-emerald-700 font-semibold text-[10px] flex items-center gap-1 mt-0.5">
                          <span>✓</span> File ready for canvas
                        </span>
                      </div>
                    </div>

                    <!-- Change / Retake Action Row -->
                    <div class="flex items-center gap-1.5 pt-1 border-t border-[#E5DDD3]">
                      <button
                        type="button"
                        (click)="triggerGalleryInput()"
                        class="px-2.5 py-1 rounded-lg bg-white hover:bg-stone-100 text-[#231F20] border border-[#D8CEC2] text-[10px] sm:text-[11px] font-semibold flex items-center gap-1 transition active:scale-95 cursor-pointer">
                        <span>🖼️</span> Gallery
                      </button>
                      <button
                        type="button"
                        (click)="triggerCameraInput()"
                        class="px-2.5 py-1 rounded-lg bg-white hover:bg-stone-100 text-[#231F20] border border-[#D8CEC2] text-[10px] sm:text-[11px] font-semibold flex items-center gap-1 transition active:scale-95 cursor-pointer">
                        <span>📸</span> Camera
                      </button>
                      <button
                        type="button"
                        (click)="clearSelectedFile()"
                        class="ml-auto px-2 py-1 rounded-lg text-rose-600 hover:bg-rose-50 text-[10px] sm:text-[11px] font-semibold transition active:scale-95 cursor-pointer">
                        ✕ Remove
                      </button>
                    </div>
                  </div>
                }

                @if (fileValidationError()) {
                  <p class="text-xs text-rose-600 bg-rose-50 p-2 rounded-xl border border-rose-200">
                    {{ fileValidationError() }}
                  </p>
                }

                <!-- Upload Progress Bar -->
                @if (uploadService.uploadState().isUploading) {
                  <div class="space-y-1">
                    <div class="flex justify-between text-[11px] text-[#6E665F]">
                      <span class="capitalize">{{ uploadService.uploadState().status }}...</span>
                      <span>{{ uploadService.uploadState().percentage }}%</span>
                    </div>
                    <div class="w-full h-2 rounded-full bg-stone-200 overflow-hidden">
                      <div 
                        class="h-full bg-[#C85A32] transition-all duration-200"
                        [style.width.%]="uploadService.uploadState().percentage">
                      </div>
                    </div>
                  </div>
                }
              </div>
            }

            <!-- TIME-CAPSULE LETTER SECTION -->
            @if (modalType() === 'letter') {
              <div class="space-y-3">
                <div>
                  <div class="flex justify-between text-xs mb-1">
                    <label class="font-semibold text-[#231F20]">
                      Time-Capsule Letter Text *
                    </label>
                    <span class="text-[11px] text-[#6E665F]">
                      {{ letterCharCount() }} / 2500
                    </span>
                  </div>
                  <textarea 
                    formControlName="letterText"
                    maxlength="2500" 
                    rows="6" 
                    placeholder="Write a message to be cryptographically sealed until future opening date..."
                    class="w-full p-3 rounded-xl border border-[#D8CEC2] text-xs bg-[#FAF7F2] focus:bg-white focus:outline-none focus:border-[#231F20] resize-y leading-relaxed">
                  </textarea>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label class="block text-[11px] font-semibold text-[#231F20] mb-1">
                      Unlock Date *
                    </label>
                    <input 
                      type="datetime-local" 
                      formControlName="unlockDate"
                      class="w-full px-2.5 py-1.5 rounded-xl border border-[#D8CEC2] text-xs bg-[#FAF7F2] focus:outline-none" />
                  </div>

                  <div>
                    <label class="block text-[11px] font-semibold text-[#231F20] mb-1">
                      Visibility *
                    </label>
                    <select 
                      formControlName="visibility"
                      class="w-full px-2.5 py-1.5 rounded-xl border border-[#D8CEC2] text-xs bg-[#FAF7F2] focus:outline-none">
                      <option value="public">Public (Canvas once unlocked)</option>
                      <option value="private">Private ("For Myself" in Cabinet)</option>
                    </select>
                  </div>
                </div>
              </div>
            }

            <!-- OPTIONAL ORIGINAL DATE FOR VINTAGE / PAST PHOTOS, VIDEOS & MEMORIES -->
            <div class="p-3 rounded-2xl bg-[#FAF7F2] border border-[#E5DDD3] space-y-1.5">
              <div class="flex items-center justify-between">
                <label class="text-xs font-semibold text-[#231F20] flex items-center gap-1.5">
                  <span>🗓️</span>
                  <span>Captured in the past?</span>
                </label>
                <span class="text-[10px] text-[#6E665F] uppercase font-semibold">Optional</span>
              </div>
              <p class="text-[11px] text-[#6E665F] leading-snug">
                Was this photo or memory captured in the past? Add the original date to preserve its history.
              </p>
              <input 
                type="date" 
                formControlName="capturedAt"
                [max]="todayDate"
                class="w-full px-2.5 py-1.5 rounded-xl border border-[#D8CEC2] text-xs bg-white focus:outline-none focus:border-[#C85A32]" />
            </div>

            @if (isCheckingSafety()) {
              <div class="flex items-center gap-2.5 p-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-medium">
                <span class="w-4 h-4 border-2 border-amber-700 border-t-transparent rounded-full animate-spin shrink-0"></span>
                <div>
                  <strong class="block">Checking content safety...</strong>
                  <span class="text-[11px] text-amber-800">Running automated verification before publishing to the board.</span>
                </div>
              </div>
            }

            @if (rejectedMemory(); as rejected) {
              <div class="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 space-y-2">
                <div class="flex items-start gap-2">
                  <span class="text-base shrink-0">🛡️</span>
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
                    class="px-3 py-1.5 rounded-lg bg-white border border-rose-200 text-rose-700 hover:bg-rose-100 text-[11px] font-semibold transition cursor-pointer disabled:opacity-50">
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
            <div class="pt-2 flex gap-2">
              <button 
                type="button"
                (click)="closeCreateModal()"
                [disabled]="isSubmitting()"
                class="flex-1 py-3 rounded-xl border border-[#D8CEC2] text-xs font-semibold text-[#6E665F] hover:bg-stone-100 active:scale-95 transition cursor-pointer disabled:opacity-50">
                Cancel
              </button>

              <button 
                type="submit"
                [disabled]="isSubmitting() || (modalType() !== 'letter' && !selectedFile()) || createForm.invalid"
                class="flex-1 py-3 rounded-xl bg-[#C85A32] hover:bg-[#B24D28] active:scale-95 text-white font-bold text-xs shadow-xs transition cursor-pointer disabled:opacity-50">
                {{ isCheckingSafety() ? 'Checking content safety...' : isSubmitting() ? 'Saving...' : 'Save to Canvas' }}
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
  readonly fileValidationError = signal<string | null>(null);
  readonly formGeneralError = signal<string | null>(null);
  readonly isSubmitting = signal<boolean>(false);
  readonly isCheckingSafety = signal<boolean>(false);
  readonly rejectedMemory = signal<MemoryItem | null>(null);
  readonly isDismissingRejected = signal<boolean>(false);
  readonly moderationToast = signal<{ type: 'approved' | 'pending'; message: string } | null>(null);
  readonly todayDate = new Date().toISOString().slice(0, 10);

  createForm = this.fb.group({
    title: ['', [Validators.required, Validators.minLength(3)]],
    country: ['United Kingdom', [Validators.required]],
    city: ['Brighton', [Validators.required]],
    district: ['Preston Park', [Validators.required]],
    letterText: [''],
    unlockDate: [this.getDefaultUnlockDate(), [Validators.required]],
    visibility: ['public', [Validators.required]],
    capturedAt: ['']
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
  applyQuickLocation(country: string, city: string, district: string): void {
    this.isCustomCityMode.set(false);
    this.isCustomDistrictMode.set(false);
    this.createForm.patchValue({ country, city, district });
  }

  isQuickLocationActive(country: string, city: string, district: string): boolean {
    const formVals = this.createForm.value;
    return formVals.country === country && formVals.city === city && formVals.district === district;
  }

  onModalCountryChange(event: Event): void {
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
    const val = (event.target as HTMLSelectElement).value;
    if (val === '__custom__') {
      this.isCustomDistrictMode.set(true);
      this.createForm.patchValue({ district: '' });
      return;
    }
    this.isCustomDistrictMode.set(false);
    this.createForm.patchValue({ district: val });
  }

  onModalCityInput(val: string): void {
    this.createForm.patchValue({ city: val });
  }

  onModalDistrictInput(val: string): void {
    this.createForm.patchValue({ district: val });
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
      capturedAt: ''
    });

    this.isCreateModalOpen.set(true);
  }

  closeCreateModal(): void {
    this.isCreateModalOpen.set(false);
    this.selectedFile.set(null);
    this.previewUrl.set(null);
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

  async onFileSelected(event: Event): Promise<void> {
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
    } catch (err: unknown) {
      this.selectedFile.set(null);
      this.previewUrl.set(null);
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

      // 2. Resolve true global coordinates for this district & city
      const targetCountry = formVals.country || 'United Kingdom';
      const targetCity = formVals.city || 'Brighton';
      const targetDistrict = formVals.district || 'Preston Park';

      const coords = await this.geoService.resolveCoordinates(
        targetCountry,
        targetCity,
        targetDistrict
      );

      const loc: LocationPin = {
        id: this.boardState.selectedLocation()?.id || `loc-${Date.now()}`,
        osm_id: this.boardState.selectedLocation()?.osm_id || Date.now(),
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
