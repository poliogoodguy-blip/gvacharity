import React, { useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Cloud,
  CloudUpload,
  Edit3,
  Loader2,
  Lock,
  Maximize2,
  Minimize2,
  Presentation,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { SlideDefinition } from '../types/presentation';

interface PresentationControlsProps {
  currentSlide: number;
  totalSlides: number;
  slideMeta: SlideDefinition;
  onPrev: () => void;
  onNext: () => void;
  isEditingMode: boolean;
  onToggleEditingMode: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onToggleMobileMenu?: () => void;
  onSaveOnline: () => Promise<void> | void;
  onLockScreen?: () => void;
  isSavingOnline?: boolean;
  justSaved: boolean;
  saveError?: string | null;
  lastSavedAt: string | null;
}

export const PresentationControls: React.FC<PresentationControlsProps> = ({
  currentSlide,
  totalSlides,
  slideMeta,
  onPrev,
  onNext,
  isEditingMode,
  onToggleEditingMode,
  isFullscreen,
  onToggleFullscreen,
  onToggleMobileMenu,
  onSaveOnline,
  onLockScreen,
  isSavingOnline = false,
  justSaved,
  saveError,
  lastSavedAt,
}) => {
  const [showConfirmModal, setShowConfirmModal] = useState(false);

  const formattedCurrent = String(currentSlide).padStart(2, '0');
  const formattedTotal = String(totalSlides).padStart(2, '0');
  const progressPct = (currentSlide / totalSlides) * 100;

  const handleConfirmSave = async () => {
    setShowConfirmModal(false);
    await onSaveOnline();
  };

  return (
    <>
      <footer className="relative z-20 shrink-0 border-t-2 border-[#5CE1E6]/25 bg-[#0D1323]/92 px-3 py-2 backdrop-blur-xl sm:px-6 sm:py-2.5">
        {/* Bright Progress Hairline */}
        <div className="absolute top-0 left-0 h-[3px] w-full bg-[#1B2744]">
          <div
            className="h-full bg-gradient-to-r from-[#5CE1E6] via-[#4ADE80] to-[#FFD166] transition-all duration-300 ease-out"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 sm:flex-nowrap sm:gap-3">
          {/* Left: Mobile Drawer Button + Current Slide Title */}
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:flex-initial">
            {onToggleMobileMenu && (
              <button
                type="button"
                onClick={onToggleMobileMenu}
                aria-label="បើកម៉ឺនុយស្លាយ"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border-2 border-[#5CE1E6]/35 bg-[#1B2744] text-[#F8FAFC] md:hidden sm:h-9 sm:w-9"
              >
                <SlidersHorizontal className="h-4 w-4 text-[#5CE1E6]" />
              </button>
            )}
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-[#5CE1E6]">
                {slideMeta.code}. {slideMeta.title}
              </p>
              {saveError && (
                <p className="truncate text-[11px] font-semibold text-[#FF8FAB]">
                  {saveError}
                </p>
              )}
            </div>
          </div>

          {/* Center/Right: Single Online Save + Mode Switcher + Counter + Prev/Next + Lock + Fullscreen */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {/* SINGLE ONLINE SAVE BUTTON (With Confirmation Prompt) */}
            <button
              type="button"
              onClick={() => setShowConfirmModal(true)}
              disabled={isSavingOnline}
              title="រក្សាទុកទិន្នន័យលើប្រព័ន្ធអនឡាញ"
              className={`flex h-8 items-center gap-1.5 rounded-xl border-2 px-2.5 text-xs font-bold transition-all whitespace-nowrap shrink-0 sm:h-9 sm:rounded-2xl sm:px-3 ${
                justSaved
                  ? 'scale-[1.02] border-[#4ADE80] bg-[#4ADE80] text-[#0D1323] shadow-md shadow-[#4ADE80]/30'
                  : 'border-[#4ADE80]/70 bg-[#4ADE80]/15 text-[#4ADE80] hover:bg-[#4ADE80]/25 active:scale-[0.98]'
              }`}
            >
              {isSavingOnline ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#4ADE80]" />
                  <span className="hidden sm:inline">កំពុងរក្សាទុក...</span>
                </>
              ) : justSaved ? (
                <>
                  <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                  <span>បានរក្សាទុកអនឡាញ</span>
                </>
              ) : (
                <>
                  <CloudUpload className="h-3.5 w-3.5 text-[#4ADE80]" />
                  <span className="hidden sm:inline">រក្សាទុកអនឡាញ</span>
                  <span className="sm:hidden">រក្សាទុក</span>
                </>
              )}
            </button>

            {/* Presentation Mode vs Editing Mode Switch */}
            <div
              className="flex items-center rounded-xl border-2 border-[#5CE1E6]/30 bg-[#1B2744]/75 p-0.5 sm:rounded-2xl"
              role="group"
              aria-label="ប្ដូររបៀបប្រើប្រាស់"
            >
              <button
                type="button"
                onClick={() => isEditingMode && onToggleEditingMode()}
                aria-label="របៀបបង្ហាញ"
                className={`flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium transition-all whitespace-nowrap shrink-0 sm:rounded-xl sm:px-2.5 sm:py-1.5 ${
                  !isEditingMode
                    ? 'bg-[#5CE1E6] font-bold text-[#0D1323]'
                    : 'text-[#F8FAFC]/80 hover:text-[#F8FAFC]'
                }`}
              >
                <Presentation className="h-3.5 w-3.5" />
                <span className="hidden md:inline">របៀបបង្ហាញ</span>
              </button>
              <button
                type="button"
                onClick={() => !isEditingMode && onToggleEditingMode()}
                aria-label="របៀបកែសម្រួល"
                className={`flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium transition-all whitespace-nowrap shrink-0 sm:rounded-xl sm:px-2.5 sm:py-1.5 ${
                  isEditingMode
                    ? 'bg-[#4ADE80] font-bold text-[#0D1323]'
                    : 'text-[#F8FAFC]/80 hover:text-[#F8FAFC]'
                }`}
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span className="hidden md:inline">របៀបកែសម្រួល</span>
              </button>
            </div>

            {/* Slide Counter */}
            <div
              className="rounded-xl border-2 border-[#5CE1E6]/30 bg-[#1B2744]/75 px-2 py-1 font-mono-tabular text-[11px] font-bold text-[#F8FAFC] sm:rounded-2xl sm:px-2.5 sm:py-1.5 sm:text-xs"
              aria-label={`ស្លាយទី ${currentSlide} នៃ ${totalSlides}`}
            >
              <span>{formattedCurrent}</span>
              <span className="mx-0.5 text-[#5CE1E6]/65 sm:mx-1">/</span>
              <span className="text-[#5CE1E6]">{formattedTotal}</span>
            </div>

            {/* Previous / Next */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onPrev}
                disabled={currentSlide <= 1}
                aria-label="ស្លាយមុន"
                className="flex h-8 items-center gap-1 rounded-xl border-2 border-[#5CE1E6]/35 bg-[#1B2744] px-2 text-xs font-medium text-[#F8FAFC] transition-colors hover:border-[#5CE1E6] disabled:cursor-not-allowed disabled:opacity-35 whitespace-nowrap shrink-0 sm:h-9 sm:rounded-2xl sm:px-2.5"
              >
                <ChevronLeft className="h-4 w-4" />
                <span className="hidden xl:inline">មុន</span>
              </button>

              <button
                type="button"
                onClick={onNext}
                disabled={currentSlide >= totalSlides}
                aria-label="ស្លាយបន្ទាប់"
                className="flex h-8 items-center gap-1 rounded-xl border-2 border-[#5CE1E6] bg-[#5CE1E6]/20 px-2 text-xs font-bold text-[#F8FAFC] transition-colors hover:bg-[#5CE1E6]/35 disabled:cursor-not-allowed disabled:opacity-35 whitespace-nowrap shrink-0 sm:h-9 sm:rounded-2xl sm:px-3"
              >
                <span className="hidden xl:inline">បន្ទាប់</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            {/* Lock Screen Button */}
            {onLockScreen && (
              <button
                type="button"
                onClick={onLockScreen}
                title="ចាក់សោអេក្រង់ (Lock Screen)"
                aria-label="ចាក់សោអេក្រង់"
                className="flex h-8 w-8 items-center justify-center rounded-xl border-2 border-[#5CE1E6]/35 bg-[#1B2744] text-[#5CE1E6] transition-colors hover:border-[#FF8FAB] hover:text-[#FF8FAB] sm:h-9 sm:w-9 sm:rounded-2xl"
              >
                <Lock className="h-3.5 w-3.5" />
              </button>
            )}

            {/* Fullscreen Toggle */}
            <button
              type="button"
              onClick={onToggleFullscreen}
              title={isFullscreen ? 'ចាកចេញពីពេញអេក្រង់ (Esc)' : 'បង្ហាញពេញអេក្រង់ (F)'}
              aria-label={isFullscreen ? 'ចាកចេញពីពេញអេក្រង់' : 'បង្ហាញពេញអេក្រង់'}
              className={`hidden h-9 items-center gap-1.5 rounded-2xl border-2 px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 sm:flex ${
                isFullscreen
                  ? 'border-[#5CE1E6] bg-[#5CE1E6] text-[#0D1323]'
                  : 'border-[#5CE1E6]/30 bg-[#1B2744]/80 text-[#F8FAFC] hover:border-[#5CE1E6]'
              }`}
            >
              {isFullscreen ? (
                <Minimize2 className="h-3.5 w-3.5" />
              ) : (
                <Maximize2 className="h-3.5 w-3.5 text-[#5CE1E6]" />
              )}
              <span className="hidden xl:inline">
                {isFullscreen ? 'បង្រួម' : 'ពេញអេក្រង់'}
              </span>
            </button>
          </div>
        </div>
      </footer>

      {/* CONFIRMATION MODAL: Make sure to ask sure or not */}
      {showConfirmModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#070B16]/75 p-4 backdrop-blur-sm"
          onClick={() => setShowConfirmModal(false)}
        >
          <div
            className="relative w-full max-w-md rounded-3xl border-2 border-[#5CE1E6]/45 bg-[#0D1323] p-5 shadow-2xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setShowConfirmModal(false)}
              aria-label="បិទផ្ទាំង"
              className="absolute top-4 right-4 flex h-8 w-8 items-center justify-center rounded-xl border border-[#5CE1E6]/30 text-[#F8FAFC]/75 hover:bg-[#1B2744] hover:text-[#F8FAFC]"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border-2 border-[#4ADE80]/50 bg-[#4ADE80]/15 text-[#4ADE80] shadow-md shadow-[#4ADE80]/20">
                <CloudUpload className="h-6 w-6" />
              </span>
              <div>
                <h3 className="font-h1 text-base font-bold text-[#F8FAFC] sm:text-lg">
                  តើអ្នកប្រាកដថាចង់រក្សាទុកអនឡាញទេ?
                </h3>
                <p className="text-xs text-[#5CE1E6]">
                  Confirm Online Save to Shared Server
                </p>
              </div>
            </div>

            <div className="mt-4 rounded-2xl border border-[#5CE1E6]/25 bg-[#1B2744]/75 p-3.5 text-xs text-[#F8FAFC]/90">
              <p className="leading-relaxed">
                ទិន្នន័យដែលបានកែសម្រួលទាំងអស់ (តម្លៃដើម, តម្លៃលក់, គោលដៅចំណេញ, និងស្តុកទំនិញ) នឹងត្រូវរក្សាទុកលើ Server អនឡាញ។
              </p>
              <p className="mt-2 text-[11px] text-[#4ADE80]">
                ✓ អ្នកគ្រប់គ្នាដែលបើកមើលគេហទំព័រនេះ នឹងឃើញទិន្នន័យចុងក្រោយដូចគ្នា។
              </p>
              {lastSavedAt && (
                <p className="mt-1 text-[10px] text-[#5CE1E6]">
                  កាលបរិច្ឆេទរក្សាទុកមុន៖ {lastSavedAt}
                </p>
              )}
            </div>

            {/* Action Buttons */}
            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                className="rounded-2xl border border-[#5CE1E6]/35 bg-[#1B2744]/80 px-4 py-2 text-xs font-semibold text-[#F8FAFC] hover:bg-[#1B2744]"
              >
                បោះបង់ (Cancel)
              </button>

              <button
                type="button"
                onClick={handleConfirmSave}
                className="flex items-center gap-2 rounded-2xl border-2 border-[#4ADE80] bg-gradient-to-r from-[#5CE1E6] to-[#4ADE80] px-4 py-2 text-xs font-bold text-[#0D1323] shadow-md shadow-[#4ADE80]/25 transition-all hover:brightness-110 active:scale-[0.98]"
              >
                <Cloud className="h-4 w-4" />
                <span>បាទ/ចាស រក្សាទុកអនឡាញ</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
