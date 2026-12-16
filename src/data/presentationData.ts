import {
  ActualsState,
  LiquidityTier,
  ProductCategory,
  ProductItem,
  SimpleDecisionInputs,
  SlideDefinition,
  TierMix,
} from '../types/presentation';

export const SLIDES: SlideDefinition[] = [
  {
    id: 1,
    code: '01',
    title: 'សេចក្ដីផ្ដើម',
    subtitle: 'ស្តង់សប្បុរសធម៌បុណ្យណូអែល',
  },
  {
    id: 2,
    code: '02',
    title: 'គោលបំណង',
    subtitle: 'លក់ → ចំណេញ → បរិច្ចាគ',
  },
  {
    id: 3,
    code: '03',
    title: 'បញ្ជីមុខទំនិញ',
    subtitle: 'ទំនិញ ៣ ប្រភេទ (១០ មុខ)',
  },
  {
    id: 4,
    code: '04',
    title: 'ការវិភាគ និងសំណើ',
    subtitle: 'គោលដៅចំណេញ និងផែនការលក់',
  },
  {
    id: 5,
    code: '05',
    title: 'Profit Margin',
    subtitle: 'អត្រាចំណេញ និងថ្លៃដើម',
  },
  {
    id: 6,
    code: '06',
    title: 'ស្តុកទំនិញ',
    subtitle: 'គ្រប់គ្រងស្តុក និង AI ផ្ទេរថវិកា',
  },
  {
    id: 7,
    code: '07',
    title: 'ជាក់ស្ដែង',
    subtitle: 'កត់ត្រាការលក់ និងស្តុកនៅសល់ពិត',
  },
];

export const DELIVERY_DEDUCTION_ITEM_IDS = new Set<string>([]);

export const PRODUCT_CATEGORIES: ProductCategory[] = [
  '01. ភេសជ្ជៈ (Beverages)',
  '02. អាហារ (Foods)',
  '03. ផ្សេងៗ (Others)',
];

export const DEFAULT_EXCHANGE_RATE = 4050; // 4,050៛ per $1 USD
export const DEFAULT_PROFIT_FACTOR = 45; // 45% target profit factor

export const DEFAULT_SIMPLE_INPUTS: SimpleDecisionInputs = {
  availableBudgetUSD: 950,
  totalPeople: 1000,
  buyerPct: 80,
  returningRatePct: 50,
  durationDays: 3,
};

export const DEFAULT_TIER_MIX: TierMix = {
  liquidPct: 80,
  mediumPct: 20,
  nonLiquidPct: 0,
};

export const DEFAULT_ACTUALS_STATE: ActualsState = {
  recordsById: {},
  extraExpensesKHR: 0,
  notes: [],
};

export const TIER_META: Record<
  LiquidityTier,
  { label: string; hint: string; color: string; bg: string }
> = {
  liquid: {
    label: 'Liquid (លក់លឿន)',
    hint: 'ភេសជ្ជៈ និងអាហារ',
    color: 'text-[#4ADE80]',
    bg: 'bg-[#4ADE80]',
  },
  medium: {
    label: 'Medium (មធ្យម)',
    hint: 'គ្រឿងលម្អ',
    color: 'text-[#5CE1E6]',
    bg: 'bg-[#5CE1E6]',
  },
  'non-liquid': {
    label: 'Non-liquid (យឺត)',
    hint: 'ផ្សេងៗ',
    color: 'text-[#FFD166]',
    bg: 'bg-[#FFD166]',
  },
};

const wm = (file: string) =>
  `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file)}?width=480`;

export const INITIAL_PRODUCTS: ProductItem[] = [
  // 01. ភេសជ្ជៈ (Beverages) — 5 items
  {
    id: 'bev-matcha',
    name: 'Matcha',
    khmerLabel: 'ម៉ាត់ឆាឡាតេ',
    category: '01. ភេសជ្ជៈ (Beverages)',
    currency: 'KHR',
    proposedPriceDisplay: '5,500៛',
    sellingPrice: 5500,
    priceUndecided: false,
    customOriginalCostKHR: null,
    hasDeliveryDeduction: false,
    deliveryDeductionKHR: 0,
    plannedQty: 80,
    unitLabel: 'កែវ',
    liquidityTier: 'liquid',
    imageUrl: wm('Matcha_green_tea_latte_art.jpg'),
    isIllustrativeImage: false,
  },
  {
    id: 'bev-honey-lemon',
    name: 'Honey Lemon Tea',
    khmerLabel: 'តែក្រូចឆ្មារទឹកឃ្មុំ',
    category: '01. ភេសជ្ជៈ (Beverages)',
    currency: 'KHR',
    proposedPriceDisplay: '4,500៛',
    sellingPrice: 4500,
    priceUndecided: false,
    customOriginalCostKHR: null,
    hasDeliveryDeduction: false,
    deliveryDeductionKHR: 0,
    plannedQty: 85,
    unitLabel: 'កែវ',
    liquidityTier: 'liquid',
    imageUrl: wm('Iced_lemon_tea_-_Rawlab_Juice_&_Tea.jpg'),
    isIllustrativeImage: false,
  },
  {
    id: 'bev-juice',
    name: 'Juice',
    khmerLabel: 'ទឹកផ្លែឈើស្រស់',
    category: '01. ភេសជ្ជៈ (Beverages)',
    currency: 'KHR',
    proposedPriceDisplay: '4,500៛',
    sellingPrice: 4500,
    priceUndecided: false,
    customOriginalCostKHR: null,
    hasDeliveryDeduction: false,
    deliveryDeductionKHR: 0,
    plannedQty: 75,
    unitLabel: 'កែវ',
    liquidityTier: 'liquid',
    imageUrl: wm('Mixed_Fruit_Iced_Tea_-_Kolkata_2015-04-12_7874.JPG'),
    isIllustrativeImage: false,
  },
  {
    id: 'bev-choco-shake',
    name: 'Iced-chocolate Shake',
    khmerLabel: 'សូកូឡាក្រឡុកទឹកកក',
    category: '01. ភេសជ្ជៈ (Beverages)',
    currency: 'KHR',
    proposedPriceDisplay: '5,500៛',
    sellingPrice: 5500,
    priceUndecided: false,
    customOriginalCostKHR: null,
    hasDeliveryDeduction: false,
    deliveryDeductionKHR: 0,
    plannedQty: 75,
    unitLabel: 'កែវ',
    liquidityTier: 'liquid',
    imageUrl: wm('Chocolate_milkshake.jpg'),
    isIllustrativeImage: false,
  },
  {
    id: 'bev-milktea',
    name: 'Milk Tea',
    khmerLabel: 'តែទឹកដោះគោ',
    category: '01. ភេសជ្ជៈ (Beverages)',
    currency: 'KHR',
    proposedPriceDisplay: '4,500៛',
    sellingPrice: 4500,
    priceUndecided: false,
    customOriginalCostKHR: null,
    hasDeliveryDeduction: false,
    deliveryDeductionKHR: 0,
    plannedQty: 85,
    unitLabel: 'កែវ',
    liquidityTier: 'liquid',
    imageUrl: wm('Classic_bubble_tea.jpg'),
    isIllustrativeImage: false,
  },

  // 02. អាហារ (Foods) — 4 items
  {
    id: 'food-prohet',
    name: 'ប្រហិតឆឹង',
    khmerLabel: 'ប្រហិតឆឹង',
    category: '02. អាហារ (Foods)',
    currency: 'KHR',
    proposedPriceDisplay: '3,500៛',
    sellingPrice: 3500,
    priceUndecided: false,
    customOriginalCostKHR: 2000,
    hasDeliveryDeduction: false,
    deliveryDeductionKHR: 0,
    plannedQty: 90,
    unitLabel: 'ចាន',
    liquidityTier: 'liquid',
    imageUrl: wm('Fishball.jpg'),
    isIllustrativeImage: false,
  },
  {
    id: 'food-mchou',
    name: 'ម្ជូរ',
    khmerLabel: 'ម្ជូរគ្រប់មុខ',
    category: '02. អាហារ (Foods)',
    currency: 'KHR',
    proposedPriceDisplay: '3,500៛+',
    sellingPrice: 3500,
    priceUndecided: false,
    customOriginalCostKHR: 2000,
    hasDeliveryDeduction: false,
    deliveryDeductionKHR: 0,
    plannedQty: 85,
    unitLabel: 'កែវ',
    liquidityTier: 'liquid',
    imageUrl: wm('Mango_pickle_06.jpg'),
    isIllustrativeImage: false,
  },
  {
    id: 'food-hotdog',
    name: 'Hot Dog',
    khmerLabel: 'Hot Dog',
    category: '02. អាហារ (Foods)',
    currency: 'KHR',
    proposedPriceDisplay: '1,500៛',
    sellingPrice: 1500,
    priceUndecided: false,
    customOriginalCostKHR: 800,
    hasDeliveryDeduction: false,
    deliveryDeductionKHR: 0,
    plannedQty: 130,
    unitLabel: 'ដើម',
    liquidityTier: 'liquid',
    imageUrl: wm('Hot_dog_with_mustard.jpg'),
    isIllustrativeImage: false,
  },
  {
    id: 'food-cookie',
    name: 'Cookie',
    khmerLabel: 'ខូឃី (Cookie)',
    category: '02. អាហារ (Foods)',
    currency: 'KHR',
    proposedPriceDisplay: '2,000៛',
    sellingPrice: 2000,
    priceUndecided: false,
    customOriginalCostKHR: 900,
    hasDeliveryDeduction: false,
    deliveryDeductionKHR: 0,
    plannedQty: 120,
    unitLabel: 'នំ',
    liquidityTier: 'liquid',
    imageUrl: wm('Chocolate_Chip_Cookies_-_kimberlykv.jpg'),
    isIllustrativeImage: false,
  },

  // 03. ផ្សេងៗ (Others) — 1 item (Flowers removed)
  {
    id: 'oth-accessories',
    name: 'Accessories',
    khmerLabel: 'គ្រឿងលម្អ (ចំណេញ 300–500៛)',
    category: '03. ផ្សេងៗ (Others)',
    currency: 'KHR',
    proposedPriceDisplay: '1,300–1,500៛',
    sellingPrice: 1400,
    priceUndecided: false,
    profitMode: 'fixed',
    fixedProfitAmount: 400,
    fixedProfitCurrency: 'KHR',
    customOriginalCostKHR: 1000,
    hasDeliveryDeduction: false,
    deliveryDeductionKHR: 0,
    plannedQty: 100,
    unitLabel: 'ឈុត',
    liquidityTier: 'medium',
    imageUrl: wm('Bracelet_(jewelry).jpg'),
    isIllustrativeImage: false,
  },
];

export function getSellingPriceInKHR(
  item: ProductItem,
  exchangeRate: number
): number {
  if (item.priceUndecided || item.sellingPrice <= 0) return 0;
  return item.currency === 'USD'
    ? item.sellingPrice * exchangeRate
    : item.sellingPrice;
}

export function getFixedProfitInKHR(
  item: ProductItem,
  exchangeRate: number
): number {
  const amt = Math.max(0, item.fixedProfitAmount ?? 0);
  return item.fixedProfitCurrency === 'USD' ? amt * exchangeRate : amt;
}

export function getOriginalCostInKHR(
  item: ProductItem,
  profitFactor: number,
  exchangeRate: number
): number {
  if (item.customOriginalCostKHR !== null) {
    return item.customOriginalCostKHR;
  }
  const sellKHR = getSellingPriceInKHR(item, exchangeRate);
  if (item.profitMode === 'fixed') {
    const fixedKHR = getFixedProfitInKHR(item, exchangeRate);
    return Math.max(0, sellKHR - fixedKHR);
  }
  return sellKHR * (1 - profitFactor / 100);
}

/**
 * Total unit cost including Delivery Deduction (កាត់ថ្លៃដឹកជញ្ជូន)
 */
export function getEffectiveUnitCostInKHR(
  item: ProductItem,
  profitFactor: number,
  exchangeRate: number
): number {
  return (
    getOriginalCostInKHR(item, profitFactor, exchangeRate) +
    Math.max(0, item.deliveryDeductionKHR || 0)
  );
}

/**
 * Compresses an uploaded image File into a clean JPEG Data URL (max 640px)
 */
export function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image'));
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const img = new Image();
      img.onerror = () => resolve(dataUrl);
      img.onload = () => {
        const maxDim = 640;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export function formatKHR(amount: number): string {
  const rounded = Math.round(amount);
  const abs = Math.abs(rounded).toLocaleString('en-US');
  return rounded < 0 ? `-${abs}៛` : `${abs}៛`;
}

export function formatUSD(amount: number): string {
  const abs = Math.abs(amount).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return amount < 0 ? `-$${abs}` : `$${abs}`;
}

export function rebalanceTierMix(
  current: TierMix,
  changed: keyof TierMix,
  rawVal: number
): TierMix {
  const clamped = Math.max(0, Math.min(100, Math.round(rawVal)));
  const remaining = 100 - clamped;
  const others = (['liquidPct', 'mediumPct', 'nonLiquidPct'] as const).filter(
    (k) => k !== changed
  );
  const [k1, k2] = others;
  const sumOthers = current[k1] + current[k2];

  let v1 = 0;
  let v2 = 0;
  if (sumOthers <= 0) {
    v1 = Math.floor(remaining / 2);
    v2 = remaining - v1;
  } else {
    v1 = Math.round((current[k1] / sumOthers) * remaining);
    v2 = remaining - v1;
  }

  return {
    ...current,
    [changed]: clamped,
    [k1]: v1,
    [k2]: v2,
  };
}

export interface AiStockRecommendation {
  recommendedQtyById: Record<string, number>;
  recommendedTotalUnits: number;
  recommendedTotalCostKHR: number;
  recommendedTotalRevenueKHR: number;
  recommendedTotalProfitKHR: number;
  tierBudgetsKHR: Record<LiquidityTier, number>;
  advisoryTitle: string;
  advisoryNotes: { text: string; tone: 'good' | 'warn' }[];
}

export function computeAiStockRecommendation(
  products: ProductItem[],
  inputs: SimpleDecisionInputs,
  profitFactor: number,
  exchangeRate: number,
  tierMix: TierMix
): AiStockRecommendation {
  const budgetKHR = inputs.availableBudgetUSD * exchangeRate;
  const uniqueBuyers = Math.round((inputs.totalPeople * inputs.buyerPct) / 100);
  const returningOrders = Math.round((uniqueBuyers * inputs.returningRatePct) / 100);
  const expectedTotalOrders = Math.max(1, uniqueBuyers + returningOrders);

  // If a tier has 0 items, shift its percentage into liquid so budget isn't stranded
  const hasTier: Record<LiquidityTier, boolean> = {
    liquid: products.some((p) => p.liquidityTier === 'liquid' && !p.priceUndecided),
    medium: products.some((p) => p.liquidityTier === 'medium' && !p.priceUndecided),
    'non-liquid': products.some(
      (p) => p.liquidityTier === 'non-liquid' && !p.priceUndecided
    ),
  };

  let effectiveLiquidPct = tierMix.liquidPct;
  let effectiveMediumPct = hasTier.medium ? tierMix.mediumPct : 0;
  let effectiveNonLiquidPct = hasTier['non-liquid'] ? tierMix.nonLiquidPct : 0;
  if (!hasTier.medium) effectiveLiquidPct += tierMix.mediumPct;
  if (!hasTier['non-liquid']) effectiveLiquidPct += tierMix.nonLiquidPct;

  const tierBudgetPct: Record<LiquidityTier, number> = {
    liquid: effectiveLiquidPct,
    medium: effectiveMediumPct,
    'non-liquid': effectiveNonLiquidPct,
  };

  const tierBudgetsKHR: Record<LiquidityTier, number> = {
    liquid: (budgetKHR * tierBudgetPct.liquid) / 100,
    medium: (budgetKHR * tierBudgetPct.medium) / 100,
    'non-liquid': (budgetKHR * tierBudgetPct['non-liquid']) / 100,
  };

  const recommendedQtyById: Record<string, number> = {};

  (['liquid', 'medium', 'non-liquid'] as LiquidityTier[]).forEach((tier) => {
    const tierItems = products.filter(
      (p) =>
        p.liquidityTier === tier &&
        !p.priceUndecided &&
        getEffectiveUnitCostInKHR(p, profitFactor, exchangeRate) > 0
    );

    const undecidedTierItems = products.filter(
      (p) =>
        p.liquidityTier === tier &&
        (p.priceUndecided ||
          getEffectiveUnitCostInKHR(p, profitFactor, exchangeRate) <= 0)
    );

    undecidedTierItems.forEach((item) => {
      recommendedQtyById[item.id] = 0;
    });

    if (tierItems.length === 0 || tierBudgetPct[tier] <= 0) {
      tierItems.forEach((item) => {
        recommendedQtyById[item.id] = 0;
      });
      return;
    }

    const weights = tierItems.map((item) => {
      const unitCost = getEffectiveUnitCostInKHR(item, profitFactor, exchangeRate);
      return 1 / Math.sqrt(Math.max(500, unitCost));
    });
    const sumWeights = weights.reduce((a, b) => a + b, 0);

    tierItems.forEach((item, idx) => {
      const unitCost = getEffectiveUnitCostInKHR(item, profitFactor, exchangeRate);
      const itemAllocatedKHR =
        sumWeights > 0 ? tierBudgetsKHR[tier] * (weights[idx] / sumWeights) : 0;
      const rawQty = unitCost > 0 ? Math.round(itemAllocatedKHR / unitCost) : 0;
      recommendedQtyById[item.id] = Math.max(0, rawQty);
    });
  });

  let recommendedTotalUnits = 0;
  let recommendedTotalCostKHR = 0;
  let recommendedTotalRevenueKHR = 0;

  products.forEach((item) => {
    const qty = recommendedQtyById[item.id] ?? 0;
    const sellKHR = getSellingPriceInKHR(item, exchangeRate);
    const costKHR = getEffectiveUnitCostInKHR(item, profitFactor, exchangeRate);
    recommendedTotalUnits += qty;
    recommendedTotalCostKHR += qty * costKHR;
    recommendedTotalRevenueKHR += qty * sellKHR;
  });

  const recommendedTotalProfitKHR =
    recommendedTotalRevenueKHR - recommendedTotalCostKHR;

  const advisoryNotes: { text: string; tone: 'good' | 'warn' }[] = [
    {
      tone: 'good',
      text: `Liquid ${tierBudgetPct.liquid}% · ${expectedTotalOrders.toLocaleString()} ការទិញ`,
    },
    {
      tone: 'good',
      text: `ស្តុកណែនាំ ${recommendedTotalUnits.toLocaleString()} ឯកតា`,
    },
  ];

  const advisoryTitle = `AI ស្តុក (${formatUSD(inputs.availableBudgetUSD)} · ${inputs.durationDays} ថ្ងៃ)`;

  return {
    recommendedQtyById,
    recommendedTotalUnits,
    recommendedTotalCostKHR,
    recommendedTotalRevenueKHR,
    recommendedTotalProfitKHR,
    tierBudgetsKHR,
    advisoryTitle,
    advisoryNotes,
  };
}

export interface StockReallocationItem {
  id: string;
  name: string;
  khmerLabel: string;
  unitLabel: string;
  addQty: number;
  addedCostKHR: number;
  addedProfitKHR: number;
}

export interface StockReallocationProposal {
  remainingBudgetKHR: number;
  recommendations: StockReallocationItem[];
  totalAddedUnits: number;
  totalAddedCostKHR: number;
  totalAddedProfitKHR: number;
}

/**
 * When the user decreases stock of an item, recommends where the remaining budget
 * should go (prioritizing fast-selling liquid items with strong ROI, excluding decreasedIds).
 */
export function computeStockDecreaseReallocation(
  products: ProductItem[],
  inputs: SimpleDecisionInputs,
  profitFactor: number,
  exchangeRate: number,
  decreasedIds: string[]
): StockReallocationProposal | null {
  const budgetKHR = inputs.availableBudgetUSD * exchangeRate;
  let currentCostKHR = 0;
  products.forEach((p) => {
    currentCostKHR +=
      Math.max(0, p.plannedQty) *
      getEffectiveUnitCostInKHR(p, profitFactor, exchangeRate);
  });

  const remainingBudgetKHR = budgetKHR - currentCostKHR;
  if (remainingBudgetKHR < 800) return null;

  const excludedSet = new Set(decreasedIds);
  let candidates = products.filter((p) => {
    if (excludedSet.has(p.id) || p.priceUndecided) return false;
    const cost = getEffectiveUnitCostInKHR(p, profitFactor, exchangeRate);
    return cost > 0 && cost <= remainingBudgetKHR;
  });

  // Fallback if user decreased almost everything: allow all except the latest decreased item
  if (candidates.length === 0 && decreasedIds.length > 0) {
    const latestId = decreasedIds[decreasedIds.length - 1];
    candidates = products.filter((p) => {
      if (p.id === latestId || p.priceUndecided) return false;
      const cost = getEffectiveUnitCostInKHR(p, profitFactor, exchangeRate);
      return cost > 0 && cost <= remainingBudgetKHR;
    });
  }

  if (candidates.length === 0) return null;

  const ranked = candidates
    .map((item) => {
      const costKHR = getEffectiveUnitCostInKHR(item, profitFactor, exchangeRate);
      const sellKHR = getSellingPriceInKHR(item, exchangeRate);
      const unitProfitKHR = Math.max(0, sellKHR - costKHR);
      const roi = costKHR > 0 ? unitProfitKHR / costKHR : 0;
      const tierWeight =
        item.liquidityTier === 'liquid'
          ? 3
          : item.liquidityTier === 'medium'
          ? 1.4
          : 0.6;
      const score = tierWeight * (1 + roi);
      return { item, costKHR, unitProfitKHR, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  const sumScores = ranked.reduce((s, r) => s + r.score, 0);
  let budgetLeft = remainingBudgetKHR;
  const recommendations: StockReallocationItem[] = [];

  ranked.forEach((entry, idx) => {
    const targetSlice =
      idx === ranked.length - 1
        ? budgetLeft
        : Math.min(budgetLeft, (remainingBudgetKHR * entry.score) / sumScores);
    const addQty = Math.floor(targetSlice / entry.costKHR);
    if (addQty > 0) {
      const addedCostKHR = addQty * entry.costKHR;
      const addedProfitKHR = addQty * entry.unitProfitKHR;
      budgetLeft -= addedCostKHR;
      recommendations.push({
        id: entry.item.id,
        name: entry.item.name,
        khmerLabel: entry.item.khmerLabel,
        unitLabel: entry.item.unitLabel,
        addQty,
        addedCostKHR,
        addedProfitKHR,
      });
    }
  });

  if (recommendations.length === 0) return null;

  return {
    remainingBudgetKHR,
    recommendations,
    totalAddedUnits: recommendations.reduce((s, r) => s + r.addQty, 0),
    totalAddedCostKHR: recommendations.reduce((s, r) => s + r.addedCostKHR, 0),
    totalAddedProfitKHR: recommendations.reduce((s, r) => s + r.addedProfitKHR, 0),
  };
}
