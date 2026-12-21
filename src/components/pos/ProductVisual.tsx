import React, { useEffect, useRef, useState } from 'react';
import { Camera, ImagePlus, X } from 'lucide-react';
import { compressProductPhoto } from '../../data/initialCatalog';
import { PosCategory, PosProduct } from '../../types/pos';
import { CameraCaptureModal } from './CameraCaptureModal';

interface ProductVisualProps {
  product: Pick<PosProduct, 'id' | 'name' | 'category' | 'imageUrl'>;
  aspectClass?: string;
  editMode?: boolean;
  onChangePhoto?: (dataUrl: string) => void;
  onGenerateArt?: () => void;
  isGeneratingArt?: boolean;
}

/** Deterministic cozy color palettes matching the candy & drinks dark-navy aesthetic */
const COLOR_THEMES = [
  { bg: '#2A1D24', top: '#6B3E26', bot: '#E8D5C4', straw: '#FB7185' }, // chocolate
  { bg: '#13302B', top: '#10B981', bot: '#A7F3D0', straw: '#34D399' }, // green tea
  { bg: '#31291A', top: '#D97706', bot: '#FCD34D', straw: '#FBBF24' }, // amber/lemon
  { bg: '#2B1F3D', top: '#8B5CF6', bot: '#DDD6FE', straw: '#C4B5FD' }, // taro/grape
  { bg: '#341D2A', top: '#E11D48', bot: '#FECDD3', straw: '#FDA4AF' }, // strawberry
  { bg: '#132B3D', top: '#0EA5E9', bot: '#BAE6FD', straw: '#38BDF8' }, // blueberry/sky
  { bg: '#34251B', top: '#EA580C', bot: '#FED7AA', straw: '#FDBA74' }, // peach/mango
];

function hashString(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h * 31 + str.charCodeAt(i)) >>> 0;
  }
  return h;
}

function getDrinkTheme(id: string, name: string) {
  const key = `${id} ${name}`.toLowerCase();
  if (key.includes('matcha')) {
    return { bg: '#163122', top: '#3F8F29', bot: '#EFECE1', straw: '#4ADE80', garnish: 'matcha' };
  }
  if (key.includes('chocolate') || key.includes('cocoa') || key.includes('milo')) {
    return { bg: '#2A1D24', top: '#6B3E26', bot: '#E8D5C4', straw: '#FB7185' };
  }
  if (key.includes('green') && key.includes('tea')) {
    return { bg: '#13302B', top: '#10B981', bot: '#A7F3D0', straw: '#34D399' };
  }
  if (key.includes('lemon') || key.includes('lime') || key.includes('honey')) {
    return { bg: '#31291A', top: '#D97706', bot: '#FCD34D', straw: '#FBBF24', garnish: 'lemon' };
  }
  if (key.includes('coffee') || key.includes('latte') || key.includes('espresso') || key.includes('americano')) {
    return { bg: '#241B19', top: '#5C3A21', bot: '#D6B89C', straw: '#E2E8F0' };
  }
  if (key.includes('milk') && !key.includes('tea')) {
    return { bg: '#182844', top: '#F8FAFC', bot: '#CBD5E1', straw: '#38BDF8' };
  }
  if (key.includes('straw') || key.includes('berry') || key.includes('pink') || key.includes('rose')) {
    return { bg: '#341D2A', top: '#F43F5E', bot: '#FFE4E6', straw: '#FDA4AF', garnish: key.includes('boba') || key.includes('bubble') ? 'boba' : undefined };
  }
  if (key.includes('taro') || key.includes('grape') || key.includes('purple') || key.includes('ube')) {
    return { bg: '#291E3C', top: '#9333EA', bot: '#EDE9FE', straw: '#C4B5FD', garnish: key.includes('boba') || key.includes('bubble') ? 'boba' : undefined };
  }
  if (key.includes('mango') || key.includes('orange') || key.includes('peach') || key.includes('thai')) {
    return { bg: '#352216', top: '#F97316', bot: '#FFEDD5', straw: '#FDBA74', garnish: key.includes('boba') || key.includes('bubble') ? 'boba' : undefined };
  }
  if (key.includes('boba') || key.includes('bubble') || key.includes('milk tea')) {
    return { bg: '#2A211B', top: '#A16207', bot: '#FDE68A', straw: '#38BDF8', garnish: 'boba' };
  }
  if (key.includes('blue') || key.includes('soda') || key.includes('water') || key.includes('mint')) {
    return { bg: '#112B3F', top: '#0EA5E9', bot: '#E0F2FE', straw: '#38BDF8' };
  }
  const picked = COLOR_THEMES[hashString(name || id) % COLOR_THEMES.length];
  return { ...picked, garnish: undefined as string | undefined };
}

const BUILTIN_ART_IDS = new Set([
  'food-noodle',
  'food-meatball',
  'food-meatball-bread',
  'snack-small-hotdog',
  'snack-brownies',
  'snack-cookies',
  'snack-candy',
  'drink-matcha',
  'drink-iced-chocolate',
  'drink-green-tea',
  'drink-lemon-tea',
  'drink-coffee',
  'drink-milk',
  'other-lego',
  'other-keychain',
  'acc-lego-keychains',
]);

function splitArtLines(rawName: string): { lines: string[]; fontSize: number } {
  const clean = rawName.trim() || 'Item';
  if (clean.length <= 7) {
    return { lines: [clean], fontSize: clean.length <= 5 ? 42 : 34 };
  }
  const words = clean.split(/\s+/);
  if (words.length >= 2) {
    let bestSplit = 1;
    let bestDiff = Infinity;
    for (let i = 1; i < words.length; i++) {
      const a = words.slice(0, i).join(' ');
      const b = words.slice(i).join(' ');
      const diff = Math.abs(a.length - b.length);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestSplit = i;
      }
    }
    const line1 = words.slice(0, bestSplit).join(' ').slice(0, 14);
    const line2 = words.slice(bestSplit).join(' ').slice(0, 14);
    const maxLen = Math.max(line1.length, line2.length);
    return {
      lines: [line1, line2],
      fontSize: maxLen <= 7 ? 30 : maxLen <= 10 ? 25 : 21,
    };
  }
  const single = clean.slice(0, 14);
  return {
    lines: [single],
    fontSize: single.length <= 9 ? 28 : 22,
  };
}

export const CozyArtSvg: React.FC<{
  id: string;
  name: string;
  category: PosCategory;
}> = React.memo(({ id, name, category }) => {
  const safeId = `art-${(id || name || 'x').replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const lower = `${id} ${name}`.toLowerCase();
  const cleanNameLower = name.trim().toLowerCase();
  const isBuiltinLegoOrKeychain =
    cleanNameLower === 'lego' ||
    cleanNameLower === 'keychain' ||
    cleanNameLower === 'keychains';

  // For any new/custom product (not one of the original illustrated items),
  // render the product's name in a cute rounded typography card matching the cozy navy vibe!
  if (!BUILTIN_ART_IDS.has(id) && !isBuiltinLegoOrKeychain) {
    const picked = COLOR_THEMES[hashString(name || id) % COLOR_THEMES.length];
    const { lines, fontSize } = splitArtLines(name);
    const startY = lines.length === 1 ? 98 : 82;

    return (
      <svg viewBox="0 0 240 180" className="h-full w-full" aria-hidden="true">
        <defs>
          <radialGradient id={`${safeId}-bg`} cx="50%" cy="45%" r="68%">
            <stop offset="0%" stopColor={picked.bg} />
            <stop offset="100%" stopColor="#0D172B" />
          </radialGradient>
        </defs>
        <rect width="240" height="180" fill={`url(#${safeId}-bg)`} />
        {/* Soft decorative rounded inner frame */}
        <rect
          x="16"
          y="16"
          width="208"
          height="148"
          rx="18"
          fill="none"
          stroke={picked.bot}
          strokeOpacity="0.22"
          strokeWidth="2"
        />
        {/* Cozy little sparkles */}
        <circle cx="42" cy="38" r="3" fill={picked.bot} opacity="0.55" />
        <circle cx="198" cy="140" r="3.5" fill={picked.straw} opacity="0.55" />
        <circle cx="194" cy="40" r="2.2" fill="#FFFFFF" opacity="0.4" />

        {/* Cute rounded product name */}
        <text
          x="120"
          y={startY}
          textAnchor="middle"
          dominantBaseline="middle"
          fill="#060C18"
          opacity="0.55"
          transform="translate(0, 3)"
          style={{
            fontFamily: "'Fredoka', 'Siemreap', 'Poppins', sans-serif",
            fontWeight: 600,
            fontSize: `${fontSize}px`,
          }}
        >
          {lines.map((line, i) => (
            <tspan key={i} x="120" dy={i === 0 ? 0 : fontSize * 1.15}>
              {line}
            </tspan>
          ))}
        </text>
        <text
          x="120"
          y={startY}
          textAnchor="middle"
          dominantBaseline="middle"
          fill="#FFFDF8"
          style={{
            fontFamily: "'Fredoka', 'Siemreap', 'Poppins', sans-serif",
            fontWeight: 600,
            fontSize: `${fontSize}px`,
          }}
        >
          {lines.map((line, i) => (
            <tspan key={i} x="120" dy={i === 0 ? 0 : fontSize * 1.15}>
              {line}
            </tspan>
          ))}
        </text>

        {/* Soft cozy smile accent underneath */}
        <path
          d="M84 134 Q120 144 156 134"
          stroke={picked.straw}
          strokeWidth="3.5"
          strokeLinecap="round"
          fill="none"
          opacity="0.7"
        />
      </svg>
    );
  }

  // 1. Noodle (cozy steaming bowl + egg + chopsticks)
  if (id === 'food-noodle' || lower.includes('noodle') || lower.includes('ramen') || lower.includes('pho') || lower.includes('មី')) {
    return (
      <svg viewBox="0 0 240 180" className="h-full w-full" aria-hidden="true">
        <defs>
          <radialGradient id={`${safeId}-bg`} cx="50%" cy="42%" r="65%">
            <stop offset="0%" stopColor="#3B291E" />
            <stop offset="100%" stopColor="#0D172B" />
          </radialGradient>
        </defs>
        <rect width="240" height="180" fill={`url(#${safeId}-bg)`} />
        <ellipse cx="120" cy="144" rx="56" ry="11" fill="#060C18" opacity="0.55" />
        {/* Soft steam curls */}
        <path d="M96 58 Q90 44 98 32" stroke="#F8FAFC" strokeWidth="3.5" strokeLinecap="round" fill="none" opacity="0.35" />
        <path d="M120 52 Q114 38 122 24" stroke="#F8FAFC" strokeWidth="3.5" strokeLinecap="round" fill="none" opacity="0.4" />
        <path d="M144 58 Q138 44 146 32" stroke="#F8FAFC" strokeWidth="3.5" strokeLinecap="round" fill="none" opacity="0.35" />
        {/* Chopsticks */}
        <line x1="86" y1="68" x2="188" y2="42" stroke="#E2B275" strokeWidth="5.5" strokeLinecap="round" />
        <line x1="94" y1="75" x2="192" y2="54" stroke="#C69153" strokeWidth="5.5" strokeLinecap="round" />
        {/* Broth & noodles */}
        <ellipse cx="120" cy="86" rx="58" ry="22" fill="#D97706" />
        <path d="M74 88 Q90 74 106 88 T138 88 T166 86" stroke="#FDE68A" strokeWidth="6" fill="none" strokeLinecap="round" />
        <path d="M84 94 Q102 80 120 94 T156 92" stroke="#FCD34D" strokeWidth="5" fill="none" strokeLinecap="round" />
        {/* Half boiled egg */}
        <ellipse cx="102" cy="80" rx="14" ry="10" fill="#F8FAFC" />
        <circle cx="102" cy="80" r="6" fill="#F59E0B" />
        {/* Green scallions */}
        <circle cx="140" cy="78" r="4" fill="#34D399" />
        <circle cx="150" cy="84" r="3.5" fill="#10B981" />
        <circle cx="132" cy="86" r="3" fill="#6EE7B7" />
        {/* Bowl */}
        <path d="M60 86 C60 132 84 146 120 146 C156 146 180 132 180 86 Z" fill="#1E3A5F" />
        <path d="M60 86 L180 86" stroke="#38BDF8" strokeWidth="4" strokeLinecap="round" opacity="0.65" />
        <path d="M68 104 Q120 116 172 104" stroke="#38BDF8" strokeWidth="3" fill="none" opacity="0.3" />
      </svg>
    );
  }

  // 2. Meatballs (ប្រហិត)
  if (id === 'food-meatball' || (lower.includes('meatball') && !lower.includes('bread')) || (lower.includes('ប្រហិត') && !lower.includes('នំប៉័ង'))) {
    return (
      <svg viewBox="0 0 240 180" className="h-full w-full" aria-hidden="true">
        <defs>
          <radialGradient id={`${safeId}-bg`} cx="50%" cy="45%" r="65%">
            <stop offset="0%" stopColor="#3B211E" />
            <stop offset="100%" stopColor="#0D172B" />
          </radialGradient>
        </defs>
        <rect width="240" height="180" fill={`url(#${safeId}-bg)`} />
        <ellipse cx="120" cy="144" rx="64" ry="12" fill="#060C18" opacity="0.55" />
        {/* Small dish */}
        <ellipse cx="120" cy="134" rx="66" ry="18" fill="#1E293B" stroke="#475569" strokeWidth="2" />
        {/* Skewer 1 */}
        <g transform="translate(96,82) rotate(-26)">
          <rect x="-3" y="-44" width="6" height="106" rx="3" fill="#E2B275" />
          <circle cx="0" cy="-22" r="15" fill="#B45309" />
          <circle cx="0" cy="6" r="15" fill="#C2410C" />
          <circle cx="0" cy="34" r="14" fill="#9A3412" />
          <circle cx="-5" cy="-27" r="4" fill="#FED7AA" opacity="0.55" />
          <circle cx="-5" cy="1" r="4" fill="#FED7AA" opacity="0.5" />
          <circle cx="-5" cy="29" r="3.5" fill="#FED7AA" opacity="0.45" />
        </g>
        {/* Skewer 2 */}
        <g transform="translate(142,84) rotate(22)">
          <rect x="-3" y="-44" width="6" height="106" rx="3" fill="#E2B275" />
          <circle cx="0" cy="-20" r="15" fill="#C2410C" />
          <circle cx="0" cy="8" r="15" fill="#B45309" />
          <circle cx="0" cy="34" r="14" fill="#9A3412" />
          <circle cx="-5" cy="-25" r="4" fill="#FED7AA" opacity="0.55" />
          <circle cx="-5" cy="3" r="4" fill="#FED7AA" opacity="0.5" />
        </g>
        {/* Sesame & chili drizzle */}
        <circle cx="110" cy="70" r="2.2" fill="#FEF3C7" />
        <circle cx="128" cy="86" r="2.2" fill="#FEF3C7" />
        <circle cx="96" cy="96" r="2" fill="#34D399" />
        <circle cx="138" cy="64" r="2.2" fill="#34D399" />
      </svg>
    );
  }

  // 3. Meatball Bread (នំប៉័ងប្រហិត)
  if (id === 'food-meatball-bread' || lower.includes('bread') || lower.includes('នំប៉័ង') || lower.includes('sandwich') || lower.includes('burger')) {
    return (
      <svg viewBox="0 0 240 180" className="h-full w-full" aria-hidden="true">
        <defs>
          <radialGradient id={`${safeId}-bg`} cx="50%" cy="45%" r="60%">
            <stop offset="0%" stopColor="#3B2B1F" />
            <stop offset="100%" stopColor="#0D172B" />
          </radialGradient>
        </defs>
        <rect width="240" height="180" fill={`url(#${safeId}-bg)`} />
        <ellipse cx="120" cy="134" rx="74" ry="15" fill="#060C18" opacity="0.55" />
        <rect x="44" y="78" width="152" height="52" rx="26" fill="#D9944A" />
        <rect x="48" y="82" width="144" height="16" rx="8" fill="#F2BE74" opacity="0.7" />
        <circle cx="88" cy="84" r="16" fill="#9A4E33" />
        <circle cx="120" cy="79" r="17" fill="#AD593B" />
        <circle cx="152" cy="84" r="16" fill="#9A4E33" />
        <path d="M72 95 Q95 72 118 92 T168 90" stroke="#34D399" strokeWidth="5" fill="none" strokeLinecap="round" />
        <path d="M78 88 Q120 68 162 88" stroke="#FB7185" strokeWidth="4" fill="none" strokeLinecap="round" opacity="0.9" />
      </svg>
    );
  }

  // 4. Small Hot Dog
  if (id === 'snack-small-hotdog' || lower.includes('hot dog') || lower.includes('hotdog') || lower.includes('sausage')) {
    return (
      <svg viewBox="0 0 240 180" className="h-full w-full" aria-hidden="true">
        <defs>
          <radialGradient id={`${safeId}-bg`} cx="50%" cy="45%" r="62%">
            <stop offset="0%" stopColor="#3B251F" />
            <stop offset="100%" stopColor="#0D172B" />
          </radialGradient>
        </defs>
        <rect width="240" height="180" fill={`url(#${safeId}-bg)`} />
        <ellipse cx="120" cy="136" rx="76" ry="14" fill="#060C18" opacity="0.55" />
        <g transform="rotate(-8 120 96)">
          {/* Bun back */}
          <rect x="46" y="70" width="148" height="44" rx="22" fill="#E3A355" />
          {/* Sausage */}
          <rect x="38" y="80" width="164" height="28" rx="14" fill="#C84B31" />
          <rect x="46" y="84" width="148" height="8" rx="4" fill="#EF7B5C" opacity="0.45" />
          {/* Wavy mustard & ketchup */}
          <path d="M52 94 Q64 80 76 94 T100 94 T124 94 T148 94 T172 94 T188 92" stroke="#FACC15" strokeWidth="4.5" fill="none" strokeLinecap="round" />
          <path d="M58 98 Q70 108 82 96 T106 96 T130 96 T154 96 T178 96" stroke="#FB7185" strokeWidth="3.5" fill="none" strokeLinecap="round" opacity="0.9" />
          {/* Bun front */}
          <rect x="48" y="98" width="144" height="26" rx="13" fill="#D58E41" />
          <rect x="60" y="102" width="120" height="6" rx="3" fill="#F6C884" opacity="0.5" />
        </g>
      </svg>
    );
  }

  // 5. Brownies / Cake
  if (id === 'snack-brownies' || lower.includes('brownie') || lower.includes('cake') || lower.includes('choco') && category === 'Snacks') {
    return (
      <svg viewBox="0 0 240 180" className="h-full w-full" aria-hidden="true">
        <defs>
          <radialGradient id={`${safeId}-bg`} cx="50%" cy="45%" r="62%">
            <stop offset="0%" stopColor="#322026" />
            <stop offset="100%" stopColor="#0D172B" />
          </radialGradient>
        </defs>
        <rect width="240" height="180" fill={`url(#${safeId}-bg)`} />
        <ellipse cx="120" cy="144" rx="68" ry="12" fill="#060C18" opacity="0.55" />
        {/* Bottom brownie */}
        <rect x="58" y="92" width="124" height="44" rx="10" fill="#4A2511" />
        <rect x="58" y="90" width="124" height="16" rx="8" fill="#6F3B1D" />
        {/* Top brownie */}
        <g transform="translate(0,-26) rotate(-5 120 82)">
          <rect x="68" y="64" width="108" height="42" rx="10" fill="#5C2E14" />
          <rect x="68" y="62" width="108" height="15" rx="7" fill="#8B4C29" />
          <rect x="82" y="66" width="12" height="10" rx="3" fill="#2E1508" />
          <rect x="116" y="64" width="13" height="10" rx="3" fill="#2E1508" />
          <rect x="148" y="68" width="11" height="9" rx="3" fill="#2E1508" />
          <circle cx="98" cy="86" r="4" fill="#2E1508" />
          <circle cx="136" cy="84" r="5" fill="#2E1508" />
        </g>
        {/* Drizzle highlight */}
        <path d="M84 114 Q110 104 134 118 T170 112" stroke="#F8FAFC" strokeWidth="2.5" fill="none" opacity="0.25" strokeLinecap="round" />
      </svg>
    );
  }

  // 6. Cookies
  if (id === 'snack-cookies' || lower.includes('cookie') || lower.includes('biscuit') || lower.includes('ខូគី')) {
    return (
      <svg viewBox="0 0 240 180" className="h-full w-full" aria-hidden="true">
        <defs>
          <radialGradient id={`${safeId}-bg`} cx="50%" cy="45%" r="60%">
            <stop offset="0%" stopColor="#392B1E" />
            <stop offset="100%" stopColor="#0D172B" />
          </radialGradient>
        </defs>
        <rect width="240" height="180" fill={`url(#${safeId}-bg)`} />
        <ellipse cx="120" cy="138" rx="72" ry="14" fill="#060C18" opacity="0.5" />
        <circle cx="145" cy="96" r="42" fill="#B87A40" />
        <circle cx="96" cy="90" r="44" fill="#D59A5A" />
        <circle cx="82" cy="76" r="6" fill="#3B2112" />
        <circle cx="110" cy="72" r="5" fill="#3B2112" />
        <circle cx="102" cy="100" r="6.5" fill="#3B2112" />
        <circle cx="76" cy="102" r="4.5" fill="#3B2112" />
        <circle cx="120" cy="94" r="4.5" fill="#3B2112" />
        <circle cx="158" cy="84" r="5" fill="#3B2112" />
        <circle cx="152" cy="112" r="5.5" fill="#3B2112" />
      </svg>
    );
  }

  // 7. Candy / Sweet
  if (id === 'snack-candy' || lower.includes('candy') || lower.includes('sweet') || lower.includes('gummy') || lower.includes('lollipop')) {
    return (
      <svg viewBox="0 0 240 180" className="h-full w-full" aria-hidden="true">
        <defs>
          <radialGradient id={`${safeId}-bg`} cx="50%" cy="45%" r="60%">
            <stop offset="0%" stopColor="#2F2142" />
            <stop offset="100%" stopColor="#0D172B" />
          </radialGradient>
        </defs>
        <rect width="240" height="180" fill={`url(#${safeId}-bg)`} />
        <g transform="translate(86,78) rotate(-20)">
          <polygon points="-44,-14 -20,0 -44,14" fill="#FB7185" />
          <polygon points="44,-14 20,0 44,14" fill="#FB7185" />
          <rect x="-24" y="-18" width="48" height="36" rx="16" fill="#FDA4AF" />
          <path d="M-10,-16 L-2,16 M6,-16 L14,16" stroke="#FFFFFF" strokeWidth="4" opacity="0.7" />
        </g>
        <g transform="translate(154,106) rotate(18)">
          <polygon points="-38,-12 -18,0 -38,12" fill="#38BDF8" />
          <polygon points="38,-12 18,0 38,12" fill="#38BDF8" />
          <rect x="-21" y="-16" width="42" height="32" rx="14" fill="#7DD3FC" />
          <path d="M-8,-14 L0,14 M8,-14 L14,14" stroke="#FFFFFF" strokeWidth="3.5" opacity="0.75" />
        </g>
        <circle cx="152" cy="54" r="14" fill="#FBBF24" />
        <circle cx="147" cy="50" r="4" fill="#FEF3C7" opacity="0.85" />
      </svg>
    );
  }

  // 8a. Lego (dedicated cozy stacked Lego bricks)
  if (id === 'other-lego' || cleanNameLower === 'lego' || (lower.includes('lego') && !lower.includes('keychain'))) {
    return (
      <svg viewBox="0 0 240 180" className="h-full w-full" aria-hidden="true">
        <defs>
          <radialGradient id={`${safeId}-bg`} cx="50%" cy="45%" r="65%">
            <stop offset="0%" stopColor="#26254A" />
            <stop offset="100%" stopColor="#0D172B" />
          </radialGradient>
        </defs>
        <rect width="240" height="180" fill={`url(#${safeId}-bg)`} />
        <ellipse cx="120" cy="144" rx="68" ry="12" fill="#060C18" opacity="0.55" />
        {/* Bottom teal/blue brick */}
        <g transform="translate(128,112) rotate(4)">
          <rect x="-46" y="-14" width="92" height="36" rx="8" fill="#0284C7" />
          <rect x="-36" y="-22" width="18" height="10" rx="4" fill="#38BDF8" />
          <rect x="-9" y="-22" width="18" height="10" rx="4" fill="#38BDF8" />
          <rect x="18" y="-22" width="18" height="10" rx="4" fill="#38BDF8" />
          <rect x="-40" y="-8" width="80" height="7" rx="3.5" fill="#7DD3FC" opacity="0.35" />
        </g>
        {/* Top coral/red brick */}
        <g transform="translate(106,74) rotate(-8)">
          <rect x="-44" y="-14" width="88" height="36" rx="8" fill="#E11D48" />
          <rect x="-34" y="-22" width="18" height="10" rx="4" fill="#FB7185" />
          <rect x="-7" y="-22" width="18" height="10" rx="4" fill="#FB7185" />
          <rect x="20" y="-22" width="18" height="10" rx="4" fill="#FB7185" />
          <rect x="-38" y="-8" width="76" height="7" rx="3.5" fill="#FDA4AF" opacity="0.4" />
        </g>
        {/* Little golden accent brick */}
        <circle cx="176" cy="54" r="10" fill="#FBBF24" />
        <circle cx="176" cy="54" r="4.5" fill="#FEF3C7" />
      </svg>
    );
  }

  // 8b. Keychain (cozy cloud & star keychain charm)
  if (
    id === 'other-keychain' ||
    cleanNameLower === 'keychain' ||
    cleanNameLower === 'keychains' ||
    id === 'acc-lego-keychains' ||
    category === 'Others' ||
    lower.includes('keychain') ||
    lower.includes('charm') ||
    lower.includes('toy') ||
    lower.includes('sticker')
  ) {
    const isAlt = id !== 'other-keychain' && hashString(name || id) % 2 === 1;
    return (
      <svg viewBox="0 0 240 180" className="h-full w-full" aria-hidden="true">
        <defs>
          <radialGradient id={`${safeId}-bg`} cx="50%" cy="45%" r="65%">
            <stop offset="0%" stopColor={isAlt ? '#2B214A' : '#1E2D52'} />
            <stop offset="100%" stopColor="#0D172B" />
          </radialGradient>
        </defs>
        <rect width="240" height="180" fill={`url(#${safeId}-bg)`} />
        <ellipse cx="120" cy="146" rx="58" ry="10" fill="#060C18" opacity="0.5" />
        {/* Keyring */}
        <circle cx="120" cy="44" r="15" fill="none" stroke="#CBD5E1" strokeWidth="4.5" />
        <circle cx="120" cy="44" r="10" fill="none" stroke="#94A3B8" strokeWidth="2" />
        <line x1="120" y1="59" x2="120" y2="74" stroke="#CBD5E1" strokeWidth="4" strokeLinecap="round" />
        {/* Cozy cloud charm */}
        <g transform="translate(120,104) rotate(-4)">
          <path
            d="M-38 22 C-54 22 -54 -6 -30 -6 C-24 -28 12 -30 20 -8 C42 -10 50 22 28 22 Z"
            fill={isAlt ? '#A78BFA' : '#38BDF8'}
          />
          <path
            d="M-28 -2 Q-10 -18 12 -10"
            stroke="#FFFFFF"
            strokeWidth="3.5"
            fill="none"
            strokeLinecap="round"
            opacity="0.4"
          />
          <circle cx="-12" cy="4" r="3.5" fill="#0B1324" />
          <circle cx="10" cy="4" r="3.5" fill="#0B1324" />
          <circle cx="-19" cy="9" r="3.5" fill="#FB7185" opacity="0.65" />
          <circle cx="17" cy="9" r="3.5" fill="#FB7185" opacity="0.65" />
          <path d="M-5 11 Q-1 16 4 11" stroke="#0B1324" strokeWidth="2.8" fill="none" strokeLinecap="round" />
        </g>
        {/* Little golden star charm */}
        <circle cx="164" cy="70" r="9" fill="#FBBF24" />
        <circle cx="164" cy="70" r="4" fill="#FEF3C7" />
      </svg>
    );
  }

  // 9. Cozy Cup Drinks (Matcha, Iced Chocolate, Green Tea, Lemon Tea, Coffee, Milk, + ANY new drink!)
  if (
    category === 'Drinks' ||
    lower.includes('tea') ||
    lower.includes('drink') ||
    lower.includes('soda') ||
    lower.includes('juice') ||
    lower.includes('boba') ||
    lower.includes('shake') ||
    lower.includes('coffee') ||
    lower.includes('milk')
  ) {
    const theme = getDrinkTheme(id, name);
    return (
      <svg viewBox="0 0 240 180" className="h-full w-full" aria-hidden="true">
        <defs>
          <radialGradient id={`${safeId}-bg`} cx="50%" cy="40%" r="65%">
            <stop offset="0%" stopColor={theme.bg} />
            <stop offset="100%" stopColor="#0D172B" />
          </radialGradient>
          <linearGradient id={`${safeId}-liq`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={theme.top} />
            <stop offset="100%" stopColor={theme.bot} />
          </linearGradient>
        </defs>
        <rect width="240" height="180" fill={`url(#${safeId}-bg)`} />
        <ellipse cx="120" cy="150" rx="44" ry="9" fill="#060C18" opacity="0.55" />
        <line x1="126" y1="20" x2="114" y2="118" stroke={theme.straw} strokeWidth="7" strokeLinecap="round" />
        <path d="M84 56 L156 56 L146 146 Q145 150 140 150 L100 150 Q95 150 94 146 Z" fill={`url(#${safeId}-liq)`} />
        {/* Matcha swirl wave */}
        {theme.garnish === 'matcha' && (
          <path d="M86 88 Q106 76 122 94 T154 88 L152 108 Q128 116 106 104 T88 106 Z" fill="#4E9F3D" opacity="0.45" />
        )}
        {/* Ice cubes */}
        <rect x="98" y="68" width="18" height="18" rx="4" fill="#FFFFFF" opacity="0.32" transform="rotate(-10 107 77)" />
        <rect x="122" y="74" width="18" height="18" rx="4" fill="#FFFFFF" opacity="0.28" transform="rotate(14 131 83)" />
        {/* Boba pearls */}
        {theme.garnish === 'boba' && (
          <g fill="#261712" opacity="0.88">
            <circle cx="104" cy="138" r="5" />
            <circle cx="117" cy="141" r="5" />
            <circle cx="130" cy="138" r="5" />
            <circle cx="110" cy="129" r="4.5" />
            <circle cx="124" cy="129" r="4.5" />
            <circle cx="137" cy="131" r="4" />
          </g>
        )}
        {/* Lemon slice garnish */}
        {theme.garnish === 'lemon' && (
          <g transform="translate(148,58)">
            <circle r="18" fill="#FDE047" />
            <circle r="14" fill="#FACC15" />
            <line x1="-12" y1="0" x2="12" y2="0" stroke="#FEF9C3" strokeWidth="2" />
            <line x1="0" y1="-12" x2="0" y2="12" stroke="#FEF9C3" strokeWidth="2" />
          </g>
        )}
        {/* Dome lid */}
        <path d="M80 56 Q120 18 160 56 Z" fill="#FFFFFF" opacity="0.2" stroke="#FFFFFF" strokeWidth="2" strokeOpacity="0.45" />
        <rect x="78" y="54" width="84" height="6" rx="3" fill="#FFFFFF" opacity="0.6" />
        <path d="M92 66 L98 140" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" opacity="0.26" />
      </svg>
    );
  }

  // 10. Auto-generated cozy Food/Snack art for any new custom product
  const picked = COLOR_THEMES[hashString(name || id) % COLOR_THEMES.length];
  return (
    <svg viewBox="0 0 240 180" className="h-full w-full" aria-hidden="true">
      <defs>
        <radialGradient id={`${safeId}-bg`} cx="50%" cy="42%" r="65%">
          <stop offset="0%" stopColor={picked.bg} />
          <stop offset="100%" stopColor="#0D172B" />
        </radialGradient>
      </defs>
      <rect width="240" height="180" fill={`url(#${safeId}-bg)`} />
      <ellipse cx="120" cy="138" rx="64" ry="12" fill="#060C18" opacity="0.5" />
      {category === 'Foods' ? (
        <>
          {/* Cozy plate + dome snack */}
          <ellipse cx="120" cy="126" rx="62" ry="16" fill="#E2E8F0" opacity="0.9" />
          <ellipse cx="120" cy="122" rx="48" ry="11" fill="#CBD5E1" />
          <path d="M74 118 C74 72 166 72 166 118 Z" fill={picked.top} />
          <circle cx="120" cy="70" r="7" fill={picked.bot} />
          <path d="M90 100 Q106 84 128 84" stroke="#FFFFFF" strokeWidth="3.5" fill="none" strokeLinecap="round" opacity="0.35" />
        </>
      ) : (
        <>
          {/* Cozy snack pouch / donut badge */}
          <circle cx="120" cy="90" r="40" fill={picked.top} />
          <circle cx="120" cy="90" r="15" fill={picked.bg} />
          <path d="M92 78 Q106 60 130 62" stroke={picked.bot} strokeWidth="6" fill="none" strokeLinecap="round" opacity="0.7" />
          <circle cx="96" cy="100" r="4" fill="#FDE047" />
          <circle cx="144" cy="82" r="4" fill="#FFFFFF" opacity="0.85" />
          <circle cx="136" cy="112" r="3.5" fill={picked.straw} />
        </>
      )}
    </svg>
  );
});

const ProductVisualInner: React.FC<ProductVisualProps> = ({
  product,
  aspectClass = 'aspect-[4/3]',
  editMode = false,
  onChangePhoto,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setImgFailed(false);
  }, [product.imageUrl]);

  const customSrc = !imgFailed && product.imageUrl ? product.imageUrl : '';

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !onChangePhoto) return;
    try {
      const dataUrl = await compressProductPhoto(file);
      setImgFailed(false);
      onChangePhoto(dataUrl);
    } catch {
      // Ignore invalid files quietly
    }
    e.target.value = '';
  };

  return (
    <div
      className={`relative w-full overflow-hidden rounded-xl bg-[#0D172B] ${aspectClass}`}
    >
      {customSrc ? (
        <img
          src={customSrc}
          alt={product.name}
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <CozyArtSvg
          id={product.id}
          name={product.name}
          category={product.category}
        />
      )}

      {editMode && onChangePhoto && (
        <div className="absolute right-1.5 bottom-1.5 left-1.5 flex items-center justify-end gap-1">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            onChange={handleFile}
            className="hidden"
          />
          {customSrc && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setImgFailed(false);
                onChangePhoto('');
              }}
              aria-label={`Remove photo for ${product.name}`}
              title="Use default text card"
              className="mr-auto flex h-7 w-7 items-center justify-center rounded-lg bg-[#0B1324]/85 text-[#FB7185] hover:bg-[#FB7185] hover:text-[#0B1324]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setCameraOpen(true);
            }}
            aria-label={`Take photo for ${product.name}`}
            title="Take photo"
            className="flex h-7 items-center gap-1 rounded-lg bg-[#38BDF8] px-2 text-[10px] font-semibold text-[#0B1324] hover:bg-[#7DD3FC]"
          >
            <Camera className="h-3 w-3" />
            <span>Snap</span>
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              fileRef.current?.click();
            }}
            aria-label={`Upload photo for ${product.name}`}
            title="Upload photo"
            className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#0B1324]/85 text-[#F1F5F9] hover:bg-[#38BDF8] hover:text-[#0B1324]"
          >
            <ImagePlus className="h-3 w-3" />
          </button>
        </div>
      )}

      {cameraOpen && onChangePhoto && (
        <CameraCaptureModal
          title={`Take photo for ${product.name}`}
          onCapture={(dataUrl) => {
            setImgFailed(false);
            onChangePhoto(dataUrl);
          }}
          onClose={() => setCameraOpen(false)}
        />
      )}
    </div>
  );
};

export const ProductVisual = React.memo(
  ProductVisualInner,
  (prev, next) =>
    prev.product.id === next.product.id &&
    prev.product.name === next.product.name &&
    prev.product.category === next.product.category &&
    prev.product.imageUrl === next.product.imageUrl &&
    prev.aspectClass === next.aspectClass &&
    prev.editMode === next.editMode &&
    prev.isGeneratingArt === next.isGeneratingArt
);
