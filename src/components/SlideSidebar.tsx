import React, { useState } from 'react';
import {
  BarChart3,
  Boxes,
  ClipboardCheck,
  HeartHandshake,
  Lock,
  PanelLeftClose,
  PanelLeftOpen,
  ShoppingBag,
  Sliders,
  Snowflake,
  Sparkles,
  X,
} from 'lucide-react';
import { SlideDefinition } from '../types/presentation';
import { ThreeGerberasThankYou } from './FestiveStickers';

interface SlideSidebarProps {
  slides: SlideDefinition[];
  currentSlide: number;
  onSelectSlide: (slideId: number) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onLockScreen?: () => void;
}

const SLIDE_ICONS = [
  Sparkles,
  HeartHandshake,
  ShoppingBag,
  Sliders,
  BarChart3,
  Boxes,
  ClipboardCheck,
];

const KHQR_IMAGE_SRC = '/assets/aistudio/image_d8b47b1b.png';

export const SlideSidebar: React.FC<SlideSidebarProps> = ({
  slides,
  currentSlide,
  onSelectSlide,
  collapsed,
  onToggleCollapse,
  onLockScreen,
}) => {
  const [qrZoomOpen, setQrZoomOpen] = useState(false);

  if (collapsed) {
    return (
      <aside className="font-display relative z-20 flex flex-col items-center border-r-2 border-[#5CE1E6]/25 bg-[#0D1323]/92 px-2.5 py-5 backdrop-blur-xl">
        <button
          type="button"
          onClick={onToggleCollapse}
          title="ពង្រីកម៉ឺនុយ"
          aria-label="ពង្រីកម៉ឺនុយ"
          className="mb-3 flex h-10 w-10 items-center justify-center rounded-2xl border-2 border-[#5CE1E6]/35 bg-[#1B2744]/80 text-[#F8FAFC] transition-colors hover:border-[#5CE1E6] hover:bg-[#1B2744]"
        >
          <PanelLeftOpen className="h-4 w-4 text-[#5CE1E6]" />
        </button>

        {onLockScreen && (
          <button
            type="button"
            onClick={onLockScreen}
            title="ចាក់សោអេក្រង់ (Lock Screen)"
            aria-label="ចាក់សោអេក្រង់"
            className="mb-4 flex h-8 w-8 items-center justify-center rounded-xl border border-[#5CE1E6]/30 bg-[#1B2744]/60 text-[#5CE1E6] transition-colors hover:border-[#FF8FAB] hover:text-[#FF8FAB]"
          >
            <Lock className="h-3.5 w-3.5" />
          </button>
        )}

        <nav className="flex flex-1 flex-col items-center gap-2" aria-label="ម៉ឺនុយបទបង្ហាញ">
          {slides.map((slide, idx) => {
            const isActive = slide.id === currentSlide;
            const Icon = SLIDE_ICONS[idx] ?? Sparkles;
            return (
              <button
                key={slide.id}
                type="button"
                onClick={() => onSelectSlide(slide.id)}
                title={`${slide.code}. ${slide.title}`}
                aria-label={`${slide.code}. ${slide.title}`}
                aria-current={isActive ? 'step' : undefined}
                className={`flex h-10 w-10 items-center justify-center rounded-2xl border transition-all duration-150 ${
                  isActive
                    ? 'border-[#5CE1E6] bg-[#5CE1E6] text-[#0D1323] shadow-md shadow-[#5CE1E6]/30'
                    : 'border-[#5CE1E6]/20 bg-[#1B2744]/60 text-[#5CE1E6] hover:border-[#5CE1E6]/50 hover:text-[#F8FAFC]'
                }`}
              >
                <Icon className="h-4 w-4" />
              </button>
            );
          })}
        </nav>

        <div className="mt-auto pt-3 text-center">
          <span className="block text-[9px] font-bold tracking-wider text-[#FFD166]">
            THANK
          </span>
          <span className="block text-[9px] font-bold tracking-wider text-[#4ADE80]">
            YOU
          </span>
          <span className="mt-0.5 block text-[9px] font-bold tracking-wider text-[#5CE1E6]">
            FAQ
          </span>
        </div>
      </aside>
    );
  }

  return (
    <>
      <aside className="font-display soft-scroll relative z-20 flex w-64 shrink-0 flex-col overflow-y-auto border-r-2 border-[#5CE1E6]/25 bg-[#0D1323]/92 p-4 backdrop-blur-xl lg:w-72">
        {/* Header */}
        <div className="mb-3 flex items-start justify-between gap-2 px-1.5 pt-1">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#5CE1E6]">
              <Snowflake className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">ថ្នាក់ទី ១២AB · បុណ្យណូអែល</span>
            </div>
            <h2 className="font-display mt-1 truncate text-base font-bold text-[#F8FAFC]">
              ស្តង់សប្បុរសធម៌
            </h2>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {onLockScreen && (
              <button
                type="button"
                onClick={onLockScreen}
                title="ចាក់សោអេក្រង់ (Lock Screen)"
                aria-label="ចាក់សោអេក្រង់"
                className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#5CE1E6]/25 text-[#5CE1E6] transition-colors hover:border-[#FF8FAB] hover:text-[#FF8FAB]"
              >
                <Lock className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={onToggleCollapse}
              title="បង្រួមម៉ឺនុយ"
              aria-label="បង្រួមម៉ឺនុយ"
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#5CE1E6]/25 text-[#5CE1E6] transition-colors hover:bg-[#1B2744] hover:text-[#F8FAFC]"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="mb-2.5 h-px w-full bg-[#5CE1E6]/20" />

        {/* 6 Navigation Items */}
        <nav
          className="flex flex-col gap-1"
          aria-label="ស្លាយបទបង្ហាញទាំង ៦"
        >
          {slides.map((slide, idx) => {
            const isActive = slide.id === currentSlide;
            const Icon = SLIDE_ICONS[idx] ?? Sparkles;
            return (
              <button
                key={slide.id}
                type="button"
                onClick={() => onSelectSlide(slide.id)}
                aria-current={isActive ? 'step' : undefined}
                className={`group flex w-full items-center gap-2.5 rounded-2xl border px-3 py-1.5 text-left transition-all duration-150 ${
                  isActive
                    ? 'border-[#5CE1E6]/70 bg-[#1B2744] text-[#F8FAFC] shadow-md shadow-[#5CE1E6]/10'
                    : 'border-transparent text-[#F8FAFC]/80 hover:border-[#5CE1E6]/25 hover:bg-[#1B2744]/55 hover:text-[#F8FAFC]'
                }`}
              >
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-xl transition-colors ${
                    isActive
                      ? 'bg-[#5CE1E6] text-[#0D1323]'
                      : 'bg-[#1B2744] text-[#5CE1E6] group-hover:bg-[#5CE1E6]/20'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium leading-snug">
                    {slide.code}. {slide.title}
                  </span>
                </div>
              </button>
            );
          })}
        </nav>

        {/* Space in between Last Slide and THANK YOU · FAQ: KHQR Image */}
        <div className="my-auto flex flex-1 items-center justify-center py-2">
          <button
            type="button"
            onClick={() => setQrZoomOpen(true)}
            title="ចុចដើម្បីពង្រីក KHQR"
            aria-label="ពង្រីករូបភាព KHQR TEVI PEACH"
            className="group overflow-hidden rounded-2xl border-2 border-[#5CE1E6]/35 bg-white p-1.5 shadow-lg shadow-[#5CE1E6]/10 transition-transform duration-150 hover:scale-[1.03] hover:border-[#5CE1E6]"
          >
            <img
              src={KHQR_IMAGE_SRC}
              alt="KHQR TEVI PEACH"
              className="h-36 w-auto max-w-[155px] rounded-xl object-contain"
            />
          </button>
        </div>

        {/* Bottom THANK YOU · FAQ with 3 Gerberas */}
        <div className="pt-1">
          <ThreeGerberasThankYou />
        </div>
      </aside>

      {/* Enlarged KHQR Modal when clicked */}
      {qrZoomOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#070B16]/80 p-4 backdrop-blur-sm"
          onClick={() => setQrZoomOpen(false)}
        >
          <div
            className="relative flex max-w-sm flex-col items-center rounded-3xl border-2 border-[#5CE1E6]/45 bg-[#121C36] p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setQrZoomOpen(false)}
              aria-label="បិទរូបភាព KHQR"
              className="absolute top-3 right-3 flex h-8 w-8 items-center justify-center rounded-xl border border-[#5CE1E6]/30 bg-[#1B2744] text-[#F8FAFC] hover:border-[#5CE1E6]"
            >
              <X className="h-4 w-4" />
            </button>
            <img
              src={KHQR_IMAGE_SRC}
              alt="KHQR TEVI PEACH"
              className="max-h-[75vh] w-auto rounded-2xl bg-white object-contain shadow-md"
            />
          </div>
        </div>
      )}
    </>
  );
};
