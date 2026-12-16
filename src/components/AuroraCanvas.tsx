import React from 'react';
import { Snowflake, Sparkles, Star } from 'lucide-react';

interface AuroraCanvasProps {
  slideIndex: number; // 1 to 6
}

/**
 * Deep midnight background paired with noticeably bright polar-aurora ribbons,
 * crisp curved lines, and playful floating winter elements here and there.
 */
export const AuroraCanvas: React.FC<AuroraCanvasProps> = ({ slideIndex }) => {
  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
      aria-hidden="true"
    >
      {/* Dark Base Canvas */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(125% 95% at 15% 10%, #15213E 0%, #0D1323 58%, #070B16 100%)',
        }}
      />

      {/* Bright Aurora Polar Light Ribbons */}
      <div
        className="aurora-layer-1 absolute -top-36 -right-20 h-[560px] w-[860px] rounded-full blur-[95px] transition-transform duration-700"
        style={{
          transform: `translate(${((slideIndex % 3) - 1) * 7}%, ${
            (slideIndex - 1) * 3
          }%)`,
          background:
            'radial-gradient(ellipse at 42% 45%, rgba(92, 225, 230, 0.34) 0%, rgba(74, 222, 128, 0.18) 42%, rgba(196, 181, 253, 0.08) 74%, transparent 100%)',
        }}
      />

      <div
        className="aurora-layer-2 absolute -bottom-44 -left-20 h-[520px] w-[760px] rounded-full blur-[105px] transition-transform duration-700"
        style={{
          transform: `translate(${(6 - slideIndex) * 3.5}%, -${
            (slideIndex % 2) * 5
          }%)`,
          background:
            'radial-gradient(ellipse at 55% 50%, rgba(74, 222, 128, 0.22) 0%, rgba(255, 143, 171, 0.14) 44%, rgba(13, 19, 35, 0) 80%)',
        }}
      />

      {/* Top warm gold aurora touch */}
      <div
        className="aurora-layer-1 absolute top-1/3 left-1/2 h-[320px] w-[420px] -translate-x-1/2 rounded-full blur-[110px]"
        style={{
          background:
            'radial-gradient(circle, rgba(255, 209, 102, 0.12) 0%, rgba(92, 225, 230, 0.06) 55%, transparent 100%)',
        }}
      />

      {/* Floating playful winter elements scattered cleanly around edges */}
      <div className="float-gentle absolute top-8 left-12 hidden opacity-55 lg:block">
        <Snowflake className="h-6 w-6 text-[#5CE1E6]" />
      </div>
      <div className="float-sideways absolute top-16 right-16 hidden opacity-65 sm:block">
        <Star className="h-5 w-5 fill-[#FFD166]/45 text-[#FFD166]" />
      </div>
      <div className="twinkle-soft absolute top-1/3 left-6 hidden opacity-55 xl:block">
        <Sparkles className="h-5 w-5 text-[#4ADE80]" />
      </div>
      <div className="float-gentle absolute right-10 bottom-24 hidden opacity-60 lg:block">
        <Snowflake className="h-7 w-7 text-[#C4B5FD]" />
      </div>
      <div className="float-sideways absolute bottom-20 left-16 hidden opacity-60 sm:block">
        <Star className="h-4 w-4 fill-[#FF8FAB]/50 text-[#FF8FAB]" />
      </div>

      {/* Slide-specific Curved Vector Accents */}
      <svg
        className="absolute inset-0 h-full w-full opacity-75"
        viewBox="0 0 1200 760"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
      >
        <defs>
          <linearGradient id="brightAuroraLine" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#5CE1E6" stopOpacity="0.45" />
            <stop offset="50%" stopColor="#4ADE80" stopOpacity="0.25" />
            <stop offset="100%" stopColor="#FFD166" stopOpacity="0.15" />
          </linearGradient>
        </defs>

        {slideIndex === 1 && (
          <g>
            {/* Hanging bright Christmas baubles + soft rings */}
            <line x1="170" y1="0" x2="170" y2="92" stroke="#5CE1E6" strokeOpacity="0.4" />
            <circle cx="170" cy="116" r="22" fill="#1B2744" fillOpacity="0.7" stroke="#5CE1E6" strokeOpacity="0.65" strokeWidth="1.5" />
            <circle cx="170" cy="116" r="9" stroke="#FFD166" strokeOpacity="0.55" />

            <line x1="245" y1="0" x2="245" y2="60" stroke="#FF8FAB" strokeOpacity="0.35" />
            <circle cx="245" cy="76" r="14" fill="#FF8FAB" fillOpacity="0.2" stroke="#FF8FAB" strokeOpacity="0.6" strokeWidth="1.5" />

            <line x1="1040" y1="0" x2="1040" y2="108" stroke="#FFD166" strokeOpacity="0.4" />
            <circle cx="1040" cy="134" r="24" fill="#1B2744" fillOpacity="0.65" stroke="#FFD166" strokeOpacity="0.65" strokeWidth="1.5" />

            <circle cx="940" cy="400" r="250" stroke="url(#brightAuroraLine)" strokeWidth="1.5" />
            <circle cx="940" cy="400" r="175" stroke="#5CE1E6" strokeOpacity="0.22" strokeDasharray="6 8" />
            <path
              d="M -40 600 C 260 470, 560 660, 890 470 C 1050 380, 1150 240, 1260 270"
              stroke="url(#brightAuroraLine)"
              strokeWidth="1.8"
            />
          </g>
        )}

        {slideIndex === 2 && (
          <g>
            <path
              d="M 0 175 Q 420 85 820 205 T 1240 155"
              stroke="url(#brightAuroraLine)"
              strokeWidth="1.6"
            />
            <path
              d="M -40 670 Q 520 530 1240 660"
              stroke="#4ADE80"
              strokeOpacity="0.28"
              strokeWidth="1.6"
            />
            <circle cx="1040" cy="190" r="130" stroke="#5CE1E6" strokeOpacity="0.2" strokeDasharray="5 7" />
          </g>
        )}

        {slideIndex === 3 && (
          <g>
            <rect
              x="40"
              y="28"
              width="1120"
              height="704"
              rx="44"
              stroke="#5CE1E6"
              strokeOpacity="0.16"
              strokeWidth="1.4"
            />
            <circle cx="120" cy="640" r="180" stroke="#FF8FAB" strokeOpacity="0.14" />
            <path
              d="M 860 0 C 860 220, 1020 330, 1220 390"
              stroke="url(#brightAuroraLine)"
              strokeWidth="1.6"
            />
          </g>
        )}

        {slideIndex === 4 && (
          <g>
            <circle cx="600" cy="380" r="320" stroke="url(#brightAuroraLine)" strokeWidth="1.4" />
            <circle cx="600" cy="380" r="225" stroke="#5CE1E6" strokeOpacity="0.18" strokeDasharray="5 8" />
            <path
              d="M -20 650 Q 600 500 1220 650"
              stroke="url(#brightAuroraLine)"
              strokeWidth="1.6"
            />
          </g>
        )}

        {slideIndex === 5 && (
          <g>
            {[170, 340, 510, 660].map((y) => (
              <line
                key={y}
                x1="40"
                y1={y}
                x2="1160"
                y2={y}
                stroke="#5CE1E6"
                strokeOpacity="0.1"
                strokeDasharray="4 7"
              />
            ))}
            <path
              d="M 60 690 C 360 650, 620 420, 1140 120"
              stroke="url(#brightAuroraLine)"
              strokeWidth="1.8"
            />
            <circle cx="1040" cy="180" r="95" stroke="#4ADE80" strokeOpacity="0.24" />
          </g>
        )}

        {slideIndex === 6 && (
          <g>
            <rect
              x="760"
              y="70"
              width="340"
              height="240"
              rx="36"
              stroke="url(#brightAuroraLine)"
              strokeWidth="1.6"
            />
            <rect
              x="810"
              y="120"
              width="240"
              height="140"
              rx="24"
              stroke="#4ADE80"
              strokeOpacity="0.24"
              strokeDasharray="5 7"
            />
            <path
              d="M -20 620 Q 560 490 1220 610"
              stroke="url(#brightAuroraLine)"
              strokeWidth="1.6"
            />
          </g>
        )}

        {/* Twinkling bright winter stars across all slides */}
        <circle cx="140" cy="95" r="2.5" fill="#F8FAFC" fillOpacity="0.55" />
        <circle cx="420" cy="64" r="2.2" fill="#5CE1E6" fillOpacity="0.65" />
        <circle cx="880" cy="78" r="2.8" fill="#FFD166" fillOpacity="0.65" />
        <circle cx="1115" cy="240" r="2.4" fill="#4ADE80" fillOpacity="0.65" />
        <circle cx="75" cy="540" r="2.5" fill="#FF8FAB" fillOpacity="0.55" />
        <circle cx="610" cy="48" r="2" fill="#C4B5FD" fillOpacity="0.55" />
      </svg>
    </div>
  );
};
