import React from 'react';

/**
 * Single Gerbera Daisy SVG with layered radial petals and textured disk center.
 */
const GerberaBloom: React.FC<{
  cx: number;
  cy: number;
  scale?: number;
  petalMain: string;
  petalAlt: string;
  centerOuter: string;
  centerInner: string;
}> = ({
  cx,
  cy,
  scale = 1,
  petalMain,
  petalAlt,
  centerOuter,
  centerInner,
}) => {
  const outerAngles = Array.from({ length: 14 }, (_, i) => i * (360 / 14));
  const innerAngles = Array.from({ length: 14 }, (_, i) => i * (360 / 14) + 12.8);

  return (
    <g transform={`translate(${cx}, ${cy}) scale(${scale})`}>
      {outerAngles.map((deg) => (
        <ellipse
          key={`o-${deg}`}
          cx="0"
          cy="-18"
          rx="4.2"
          ry="13"
          fill={petalMain}
          transform={`rotate(${deg})`}
        />
      ))}
      {innerAngles.map((deg) => (
        <ellipse
          key={`i-${deg}`}
          cx="0"
          cy="-15"
          rx="3.3"
          ry="10.5"
          fill={petalAlt}
          fillOpacity="0.92"
          transform={`rotate(${deg})`}
        />
      ))}
      <circle cx="0" cy="0" r="8.2" fill={centerOuter} />
      <circle cx="0" cy="0" r="4.8" fill={centerInner} />
      <circle cx="-2.2" cy="-2" r="1.1" fill="#FDE68A" fillOpacity="0.85" />
      <circle cx="2.5" cy="-1.2" r="0.9" fill="#FDE68A" fillOpacity="0.8" />
      <circle cx="0" cy="2.6" r="1" fill="#FDE68A" fillOpacity="0.8" />
    </g>
  );
};

/**
 * Big THANK YOU card with 3 Gerbera flowers for the free space in the navigator sidebar.
 */
export const ThreeGerberasThankYou: React.FC = () => (
  <div className="relative overflow-hidden rounded-3xl border-2 border-[#5CE1E6]/40 bg-gradient-to-b from-[#1B2A4A]/90 via-[#15203B]/95 to-[#0D1323] p-2.5 text-center shadow-lg">
    {/* Soft bright ambient glow */}
    <div
      className="pointer-events-none absolute -top-8 left-1/2 h-24 w-36 -translate-x-1/2 rounded-full bg-[#FFD166]/22 blur-2xl"
      aria-hidden="true"
    />

    {/* 3 Gerbera Flowers Bouquet SVG */}
    <svg
      viewBox="0 0 220 118"
      className="mx-auto h-20 w-full max-w-[180px] drop-shadow-md"
      fill="none"
      aria-label="ផ្កាហ្គឺប៊ែរ៉ា ៣ ទង"
    >
      {/* Stems & Leaves */}
      <path
        d="M 110 116 Q 108 82 62 56"
        stroke="#4ADE80"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d="M 110 116 Q 110 78 110 42"
        stroke="#5EEAD4"
        strokeWidth="3.4"
        strokeLinecap="round"
      />
      <path
        d="M 110 116 Q 112 82 158 56"
        stroke="#4ADE80"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      {/* Leaves */}
      <path
        d="M 108 98 Q 84 86 76 99 Q 92 108 108 98 Z"
        fill="#4ADE80"
        fillOpacity="0.92"
      />
      <path
        d="M 112 96 Q 136 84 144 97 Q 128 106 112 96 Z"
        fill="#5EEAD4"
        fillOpacity="0.92"
      />

      {/* Twinkling decorative dots */}
      <circle cx="34" cy="24" r="2.4" fill="#FFD166" />
      <circle cx="186" cy="24" r="2.4" fill="#5CE1E6" />
      <circle cx="110" cy="8" r="2.6" fill="#4ADE80" />

      {/* Left Gerbera (Bright Coral Pink) */}
      <GerberaBloom
        cx={62}
        cy={54}
        scale={0.86}
        petalMain="#FF6B8B"
        petalAlt="#FF9EB5"
        centerOuter="#78350F"
        centerInner="#FFD166"
      />

      {/* Center Gerbera (Bright Sunshine Gold) */}
      <GerberaBloom
        cx={110}
        cy={40}
        scale={1.0}
        petalMain="#FFB703"
        petalAlt="#FFE169"
        centerOuter="#451A03"
        centerInner="#FB8500"
      />

      {/* Right Gerbera (Bright Pastel Rose) */}
      <GerberaBloom
        cx={158}
        cy={54}
        scale={0.86}
        petalMain="#F472B6"
        petalAlt="#FBCFE8"
        centerOuter="#78350F"
        centerInner="#FFD166"
      />
    </svg>

    <p className="font-display mt-0.5 text-lg font-bold tracking-wide text-[#F8FAFC]">
      THANK YOU! <span className="text-[#FFD166]">FAQ</span>
    </p>
    <p className="mt-0.5 text-[11px] font-medium text-[#4ADE80]">
      សូមអរគុណសម្រាប់ការគាំទ្រ · ១២AB
    </p>
  </div>
);

/**
 * Playful Candy Cane Sticker SVG
 */
export const StickerCandyCane: React.FC<{ className?: string }> = ({
  className = 'h-9 w-9',
}) => (
  <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
    <path
      d="M28 40 V19 C28 13.5 23.5 9 18 9 C12.5 9 8 13.5 8 19"
      stroke="#F8FAFC"
      strokeWidth="6.5"
      strokeLinecap="round"
    />
    <path
      d="M28 40 V19 C28 13.5 23.5 9 18 9 C12.5 9 8 13.5 8 19"
      stroke="#FF6B8B"
      strokeWidth="6.5"
      strokeLinecap="round"
      strokeDasharray="4 6"
    />
  </svg>
);

/**
 * Playful Holly Leaves & Berries Sticker SVG
 */
export const StickerHolly: React.FC<{ className?: string }> = ({
  className = 'h-8 w-8',
}) => (
  <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
    <path
      d="M24 24 C14 14 6 18 8 28 C16 30 20 28 24 24 Z"
      fill="#4ADE80"
    />
    <path
      d="M24 24 C34 14 42 18 40 28 C32 30 28 28 24 24 Z"
      fill="#2DD4BF"
    />
    <circle cx="24" cy="23" r="3.6" fill="#FF6B8B" />
    <circle cx="20" cy="27" r="3.2" fill="#FB7185" />
    <circle cx="28" cy="27" r="3.2" fill="#FF6B8B" />
  </svg>
);

/**
 * Playful Wrapped Gift Sticker SVG
 */
export const StickerGiftBox: React.FC<{ className?: string }> = ({
  className = 'h-8 w-8',
}) => (
  <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
    <rect x="10" y="20" width="28" height="20" rx="5" fill="#5CE1E6" />
    <rect x="8" y="15" width="32" height="7" rx="3.5" fill="#F8FAFC" />
    <rect x="21.5" y="15" width="5" height="25" fill="#FFD166" />
    <path d="M24 15 C18 8 13 11 16 15 Z" fill="#FFD166" />
    <path d="M24 15 C30 8 35 11 32 15 Z" fill="#FDE047" />
  </svg>
);

/**
 * Cozy Winter Mug Sticker SVG
 */
export const StickerWinterCup: React.FC<{ className?: string }> = ({
  className = 'h-8 w-8',
}) => (
  <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
    <path
      d="M12 18 H32 V32 C32 36.4 28.4 40 24 40 H20 C15.6 40 12 36.4 12 32 V18 Z"
      fill="#5CE1E6"
    />
    <path
      d="M32 21 H35.5 C37.4 21 39 22.6 39 24.5 C39 26.4 37.4 28 35.5 28 H32"
      stroke="#F8FAFC"
      strokeWidth="3"
      strokeLinecap="round"
    />
    <path d="M18 13 Q19 9 17 7" stroke="#FFD166" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M25 13 Q26 9 24 7" stroke="#4ADE80" strokeWidth="2.4" strokeLinecap="round" />
  </svg>
);

/**
 * Bright Cute Star Sticker SVG
 */
export const StickerStar: React.FC<{ className?: string }> = ({
  className = 'h-7 w-7',
}) => (
  <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
    <path
      d="M24 6 L29 17.5 L41.5 19 L32 27.5 L34.5 40 L24 33.8 L13.5 40 L16 27.5 L6.5 19 L19 17.5 Z"
      fill="#FFD166"
      stroke="#FEF08A"
      strokeWidth="2"
      strokeLinejoin="round"
    />
  </svg>
);

/**
 * Bright Cute Christmas Bauble Sticker SVG
 */
export const StickerOrnament: React.FC<{ className?: string }> = ({
  className = 'h-8 w-8',
}) => (
  <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
    <rect x="20" y="7" width="8" height="6" rx="2" fill="#FFD166" />
    <circle cx="24" cy="27" r="14" fill="#FF8FAB" />
    <path
      d="M12 27 C17 23 31 31 36 27"
      stroke="#F8FAFC"
      strokeWidth="2.5"
      strokeLinecap="round"
    />
    <circle cx="19" cy="21" r="2.2" fill="#F8FAFC" fillOpacity="0.85" />
  </svg>
);
