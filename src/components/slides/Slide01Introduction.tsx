import React from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';

interface Slide01Props {
  onGetStarted: () => void;
  totalCategories: number;
  totalProducts: number;
}

export const Slide01Introduction: React.FC<Slide01Props> = ({
  onGetStarted,
  totalCategories,
  totalProducts,
}) => {
  return (
    <div className="relative flex min-h-full w-full items-start justify-center px-4 py-6 sm:px-10 lg:h-full lg:items-center lg:px-14 lg:py-8">
      <div className="my-auto grid w-full max-w-5xl grid-cols-1 items-center gap-8 rounded-[2.25rem] border-2 border-[#5CE1E6]/25 bg-[#121C36]/45 p-7 backdrop-blur-md sm:p-10 lg:grid-cols-12 lg:gap-10">
        {/* Left Clean Title & Minimal Stats */}
        <div className="lg:col-span-7">
          <p className="mb-3 text-xs font-semibold text-[#5CE1E6]">
            ០១ · សេចក្ដីផ្ដើម
          </p>

          <h1
            className="font-h1 text-3xl leading-[1.3] font-bold text-[#F8FAFC] sm:text-5xl lg:text-6xl"
            style={{ textWrap: 'balance' }}
          >
            ស្តង់សប្បុរសធម៌{' '}
            <span className="italic font-semibold text-[#5CE1E6]">បុណ្យណូអែល</span>
            <span className="mt-2.5 block text-xl font-bold text-[#F8FAFC]/90 sm:text-3xl">
              Christmas Charity Pop-up Stall
            </span>
          </h1>

          {/* Minimal Summary Pills */}
          <div className="mt-6 flex flex-wrap items-center gap-3 text-xs font-semibold">
            <span className="rounded-2xl border border-[#5CE1E6]/35 bg-[#1B2744]/85 px-4 py-2 text-[#F8FAFC]">
              <strong className="font-mono-tabular text-[#5CE1E6]">{totalCategories}</strong>{' '}
              ប្រភេទ
            </span>
            <span className="rounded-2xl border border-[#FFD166]/40 bg-[#1B2744]/85 px-4 py-2 text-[#F8FAFC]">
              <strong className="font-mono-tabular text-[#FFD166]">{totalProducts}</strong>{' '}
              មុខទំនិញ
            </span>
            <span className="rounded-2xl border border-[#4ADE80]/40 bg-[#4ADE80]/12 px-4 py-2 text-[#4ADE80]">
              ថ្នាក់ទី ១២AB
            </span>
          </div>

          {/* Primary CTA */}
          <div className="mt-8">
            <button
              type="button"
              onClick={onGetStarted}
              className="group inline-flex items-center gap-3 rounded-3xl border-2 border-[#5CE1E6] bg-[#5CE1E6] px-8 py-4 text-sm font-bold text-[#0D1323] shadow-lg shadow-[#5CE1E6]/25 transition-all duration-200 hover:bg-[#7DEBF0] hover:shadow-xl whitespace-nowrap shrink-0"
            >
              <span>ចាប់ផ្ដើម</span>
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
            </button>
          </div>
        </div>

        {/* Right Minimal Christmas Tree Emblem */}
        <div className="hidden lg:col-span-5 lg:flex lg:justify-center">
          <div className="relative flex h-[320px] w-[320px] items-center justify-center">
            <div className="absolute inset-4 rounded-full border-2 border-[#5CE1E6]/30 bg-[#1B2744]/35 backdrop-blur-md" />
            <div className="relative flex h-56 w-56 flex-col items-center justify-center rounded-[2.5rem] border-2 border-[#5CE1E6]/45 bg-[#1B2744]/85 p-6 text-center shadow-2xl backdrop-blur-xl">
              <svg
                viewBox="0 0 120 120"
                className="mb-2 h-24 w-24"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M60 12 L64 22 L74 22 L66 28 L69 38 L60 32 L51 38 L54 28 L46 22 L56 22 Z"
                  fill="#FFD166"
                />
                <path
                  d="M60 30 L88 64 H32 Z"
                  fill="#4ADE80"
                  fillOpacity="0.4"
                  stroke="#4ADE80"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
                <path
                  d="M60 48 L96 88 H24 Z"
                  fill="#5CE1E6"
                  fillOpacity="0.3"
                  stroke="#5CE1E6"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
                <rect x="53" y="88" width="14" height="14" rx="4" fill="#FFD166" />
                <circle cx="52" cy="60" r="3.4" fill="#FFD166" />
                <circle cx="70" cy="74" r="3.4" fill="#FF8FAB" />
                <circle cx="46" cy="78" r="3.4" fill="#F8FAFC" />
              </svg>
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#5CE1E6]">
                <Sparkles className="h-3.5 w-3.5 text-[#FFD166]" />
                <span>ថ្នាក់ទី ១២AB</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
