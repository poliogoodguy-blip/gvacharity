import { DisplayCurrency, PosCategory, PosProduct, StoreConfig } from '../types/pos';

export const DEFAULT_ITEM_PROFIT_PCT = 40;
export const DEFAULT_EXPECTED_PROFIT_PCT = 45;
export const DEFAULT_GOAL_PROFIT_SHARE_PCT = 90;

export const POS_CATEGORIES: PosCategory[] = [
  'Foods',
  'Snacks',
  'Drinks',
  'Others',
];

export const CATEGORY_LABELS: Record<PosCategory, { en: string; km: string }> = {
  Foods: { en: 'Foods', km: 'អាហារ' },
  Snacks: { en: 'Snacks', km: 'អាហារសម្រន់' },
  Drinks: { en: 'Drinks', km: 'ភេសជ្ជៈ' },
  Others: { en: 'Others', km: 'ផ្សេងៗ' },
};

function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[] = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      if (a[i - 1] === b[j - 1]) {
        dp[j] = prev;
      } else {
        dp[j] = 1 + Math.min(prev, dp[j], dp[j - 1]);
      }
      prev = temp;
    }
  }
  return dp[n];
}

export function normalizePosCategory(raw: unknown): PosCategory | null {
  const s = String(raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z]/g, '');
  if (!s) return null;

  if (s === 'foods' || s === 'food' || s === 'meal' || s === 'meals') return 'Foods';
  if (s === 'snacks' || s === 'snack') return 'Snacks';
  if (
    s === 'drinks' ||
    s === 'drink' ||
    s === 'beverage' ||
    s === 'beverages' ||
    s === 'tea' ||
    s === 'coffee'
  ) {
    return 'Drinks';
  }
  if (
    s === 'others' ||
    s === 'other' ||
    s === 'accessories' ||
    s === 'accessory' ||
    s === 'misc'
  ) {
    return 'Others';
  }

  // Fuzzy match for minor typing mistakes (e.g. "fods", "snaks", "drnk", "othes")
  const candidates: Array<{ target: string; cat: PosCategory }> = [
    { target: 'foods', cat: 'Foods' },
    { target: 'food', cat: 'Foods' },
    { target: 'snacks', cat: 'Snacks' },
    { target: 'snack', cat: 'Snacks' },
    { target: 'drinks', cat: 'Drinks' },
    { target: 'drink', cat: 'Drinks' },
    { target: 'others', cat: 'Others' },
    { target: 'other', cat: 'Others' },
  ];

  let bestCat: PosCategory | null = null;
  let bestDist = Infinity;
  for (const c of candidates) {
    const d = levenshteinDistance(s, c.target);
    if (d < bestDist) {
      bestDist = d;
      bestCat = c.cat;
    }
  }

  const maxAllowed = s.length >= 5 ? 2 : 1;
  return bestDist <= maxAllowed ? bestCat : null;
}

export const USER_SHEET_ID = '1eBhSZsOTneEo015ODy4ZjDUD6XyQblZncU6YncNZAsc';
export const USER_SHEET_URL =
  'https://docs.google.com/spreadsheets/d/1eBhSZsOTneEo015ODy4ZjDUD6XyQblZncU6YncNZAsc/edit?usp=sharing';

export const DEFAULT_STORE_CONFIG: StoreConfig = {
  exchangeRate: 4000,
  extraExpensesKHR: 0,
  tipKHR: 0,
  displayCurrency: 'KHR',
  goalRevenueKHR: 0,
  expectedProfitPct: DEFAULT_EXPECTED_PROFIT_PCT,
  goalProfitSharePct: DEFAULT_GOAL_PROFIT_SHARE_PCT,
  timerDurationSec: 4 * 3600,
  timerRemainingSec: 4 * 3600,
  timerRunning: false,
  timerStartedAtMs: 0,
  googleSheetId: USER_SHEET_ID,
  googleSheetUrl: USER_SHEET_URL,
  googleSheetTabName: '',
  googleSheetLastSyncMs: 0,
  googleAppsScriptUrl: '',
};

export const INITIAL_POS_PRODUCTS: PosProduct[] = [
  // 1. Foods
  {
    id: 'food-noodle',
    name: 'Noodle',
    khmerName: 'មី',
    category: 'Foods',
    priceKHR: 2000,
    priceLabel: '2,000៛',
    costKHR: null,
    fixedProfitKHR: null,
    profitPct: DEFAULT_ITEM_PROFIT_PCT,
    imageUrl: '',
    totalStock: 40,
    soldQty: 0,
    unitLabel: 'cup',
    note: '',
    sortOrder: 1,
  },
  {
    id: 'food-meatball',
    name: 'ប្រហិត',
    khmerName: 'Meatballs',
    category: 'Foods',
    priceKHR: 1000,
    priceLabel: '1,000៛+',
    costKHR: null,
    fixedProfitKHR: null,
    profitPct: DEFAULT_ITEM_PROFIT_PCT,
    imageUrl: '',
    totalStock: 60,
    soldQty: 0,
    unitLabel: 'skewer',
    note: '',
    sortOrder: 2,
  },
  {
    id: 'food-meatball-bread',
    name: 'នំប៉័ងប្រហិត',
    khmerName: 'Meatball Bread',
    category: 'Foods',
    priceKHR: 3000,
    priceLabel: '3,000៛',
    costKHR: null,
    fixedProfitKHR: null,
    profitPct: DEFAULT_ITEM_PROFIT_PCT,
    imageUrl: '',
    totalStock: 35,
    soldQty: 0,
    unitLabel: 'pc',
    note: '',
    sortOrder: 3,
  },

  // 2. Snacks
  {
    id: 'snack-small-hotdog',
    name: 'Small hot dog',
    khmerName: 'Small hot dog',
    category: 'Snacks',
    priceKHR: 1500,
    priceLabel: '1,500៛',
    costKHR: null,
    fixedProfitKHR: null,
    profitPct: DEFAULT_ITEM_PROFIT_PCT,
    imageUrl: '',
    totalStock: 50,
    soldQty: 0,
    unitLabel: 'pc',
    note: '',
    sortOrder: 4,
  },
  {
    id: 'snack-brownies',
    name: 'Brownies',
    khmerName: 'ប្រោននី',
    category: 'Snacks',
    priceKHR: 4500,
    priceLabel: '4,500៛',
    costKHR: null,
    fixedProfitKHR: null,
    profitPct: DEFAULT_ITEM_PROFIT_PCT,
    imageUrl: '',
    totalStock: 25,
    soldQty: 0,
    unitLabel: 'box',
    note: '',
    sortOrder: 5,
  },
  {
    id: 'snack-cookies',
    name: 'Cookies',
    khmerName: 'ខូគី',
    category: 'Snacks',
    priceKHR: 2000,
    priceLabel: '2,000៛',
    costKHR: null,
    fixedProfitKHR: null,
    profitPct: DEFAULT_ITEM_PROFIT_PCT,
    imageUrl: '',
    totalStock: 40,
    soldQty: 0,
    unitLabel: 'pc',
    note: '',
    sortOrder: 6,
  },
  {
    id: 'snack-candy',
    name: 'Candy',
    khmerName: 'ស្ករគ្រាប់',
    category: 'Snacks',
    priceKHR: 1000,
    priceLabel: '1,000៛',
    costKHR: null,
    fixedProfitKHR: null,
    profitPct: DEFAULT_ITEM_PROFIT_PCT,
    imageUrl: '',
    totalStock: 60,
    soldQty: 0,
    unitLabel: 'pack',
    note: '',
    sortOrder: 7,
  },

  // 3. Drinks
  {
    id: 'drink-matcha',
    name: 'Matcha',
    khmerName: 'ម៉ាត់ឆា',
    category: 'Drinks',
    priceKHR: 6000,
    priceLabel: '6,000៛',
    costKHR: null,
    fixedProfitKHR: null,
    profitPct: DEFAULT_ITEM_PROFIT_PCT,
    imageUrl: '',
    totalStock: 35,
    soldQty: 0,
    unitLabel: 'cup',
    note: '',
    sortOrder: 8,
  },
  {
    id: 'drink-iced-chocolate',
    name: 'Iced Chocolate',
    khmerName: 'សូកូឡាទឹកកក',
    category: 'Drinks',
    priceKHR: 5000,
    priceLabel: '5,000៛',
    costKHR: null,
    fixedProfitKHR: null,
    profitPct: DEFAULT_ITEM_PROFIT_PCT,
    imageUrl: '',
    totalStock: 35,
    soldQty: 0,
    unitLabel: 'cup',
    note: '',
    sortOrder: 9,
  },
  {
    id: 'drink-green-tea',
    name: 'Green Tea',
    khmerName: 'តែបៃតង',
    category: 'Drinks',
    priceKHR: 4000,
    priceLabel: '4,000៛',
    costKHR: null,
    fixedProfitKHR: null,
    profitPct: DEFAULT_ITEM_PROFIT_PCT,
    imageUrl: '',
    totalStock: 40,
    soldQty: 0,
    unitLabel: 'cup',
    note: '',
    sortOrder: 10,
  },
  {
    id: 'drink-lemon-tea',
    name: 'Lemon Tea',
    khmerName: 'តែក្រូចឆ្មា',
    category: 'Drinks',
    priceKHR: 3000,
    priceLabel: '3,000៛',
    costKHR: null,
    fixedProfitKHR: null,
    profitPct: DEFAULT_ITEM_PROFIT_PCT,
    imageUrl: '',
    totalStock: 45,
    soldQty: 0,
    unitLabel: 'cup',
    note: '',
    sortOrder: 11,
  },
  {
    id: 'drink-coffee',
    name: 'Coffee',
    khmerName: 'កាហ្វេ',
    category: 'Drinks',
    priceKHR: 4000,
    priceLabel: '4,000៛',
    costKHR: null,
    fixedProfitKHR: null,
    profitPct: DEFAULT_ITEM_PROFIT_PCT,
    imageUrl: '',
    totalStock: 35,
    soldQty: 0,
    unitLabel: 'cup',
    note: '',
    sortOrder: 12,
  },
  {
    id: 'drink-milk',
    name: 'Milk',
    khmerName: 'ទឹកដោះគោ',
    category: 'Drinks',
    priceKHR: 2000,
    priceLabel: '2,000៛',
    costKHR: null,
    fixedProfitKHR: null,
    profitPct: DEFAULT_ITEM_PROFIT_PCT,
    imageUrl: '',
    totalStock: 40,
    soldQty: 0,
    unitLabel: 'cup',
    note: '',
    sortOrder: 13,
  },

  // 4. Others (Lego, Keychain)
  {
    id: 'other-lego',
    name: 'Lego',
    khmerName: 'ឡេហ្គោ',
    category: 'Others',
    priceKHR: 3500,
    priceLabel: '3,500៛',
    costKHR: 2000,
    fixedProfitKHR: null,
    profitPct: 42.9,
    imageUrl: '',
    totalStock: 20,
    soldQty: 0,
    unitLabel: 'pc',
    note: '',
    sortOrder: 14,
  },
  {
    id: 'other-keychain',
    name: 'Keychain',
    khmerName: 'បន្តោងសោ',
    category: 'Others',
    priceKHR: 1500,
    priceLabel: '1,500៛',
    costKHR: 900,
    fixedProfitKHR: null,
    profitPct: DEFAULT_ITEM_PROFIT_PCT,
    imageUrl: '',
    totalStock: 58,
    soldQty: 0,
    unitLabel: 'pc',
    note: '',
    sortOrder: 15,
  },
];

export function formatKHR(amount: number): string {
  return `${Math.round(amount).toLocaleString('en-US')}៛`;
}

export function formatUSD(amount: number): string {
  return `$${amount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatMoneyPair(
  amountKHR: number,
  exchangeRate: number,
  primary: DisplayCurrency
): { main: string; sub: string } {
  const rate = exchangeRate > 0 ? exchangeRate : 4000;
  const usd = amountKHR / rate;
  if (primary === 'USD') {
    return { main: formatUSD(usd), sub: formatKHR(amountKHR) };
  }
  return { main: formatKHR(amountKHR), sub: formatUSD(usd) };
}

/**
 * Resolve unit profit & cost using:
 * 1) Explicit costKHR if set
 * 2) Explicit fixedProfitKHR if set
 * 3) Default profitPct (40% of selling price)
 */
export function getUnitEconomics(product: PosProduct): {
  unitCostKHR: number;
  unitProfitKHR: number;
  effectivePct: number;
} {
  if (product.costKHR !== null && product.costKHR !== undefined) {
    const unitCostKHR = Math.max(0, product.costKHR);
    const unitProfitKHR = product.priceKHR - unitCostKHR;
    const effectivePct =
      product.priceKHR > 0 ? (unitProfitKHR / product.priceKHR) * 100 : 0;
    return { unitCostKHR, unitProfitKHR, effectivePct };
  }
  if (product.fixedProfitKHR !== null && product.fixedProfitKHR !== undefined) {
    const unitProfitKHR = Math.max(0, product.fixedProfitKHR);
    const unitCostKHR = Math.max(0, product.priceKHR - unitProfitKHR);
    const effectivePct =
      product.priceKHR > 0 ? (unitProfitKHR / product.priceKHR) * 100 : 0;
    return { unitCostKHR, unitProfitKHR, effectivePct };
  }
  const pct =
    typeof product.profitPct === 'number' && Number.isFinite(product.profitPct)
      ? Math.max(0, Math.min(100, product.profitPct))
      : DEFAULT_ITEM_PROFIT_PCT;
  const unitProfitKHR = Math.round(product.priceKHR * (pct / 100));
  const unitCostKHR = Math.max(0, product.priceKHR - unitProfitKHR);
  return { unitCostKHR, unitProfitKHR, effectivePct: pct };
}

/** Compress user-uploaded image file to a compact JPEG data URL for Firestore (< 45KB). */
export function compressProductPhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const maxW = 360;
        const maxH = 270;
        let w = img.width;
        let h = img.height;
        const ratio = Math.min(maxW / w, maxH / h, 1);
        w = Math.round(w * ratio);
        h = Math.round(h * ratio);

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
