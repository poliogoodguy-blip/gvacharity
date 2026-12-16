export type ProductCategory =
  | '01. ភេសជ្ជៈ (Beverages)'
  | '02. អាហារ (Foods)'
  | '03. ផ្សេងៗ (Others)';

export type CurrencyCode = 'KHR' | 'USD';

export type LiquidityTier = 'liquid' | 'medium' | 'non-liquid';

export type ProfitMode = 'percentage' | 'fixed';

export interface TierMix {
  liquidPct: number;
  mediumPct: number;
  nonLiquidPct: number;
}

export interface ProductItem {
  id: string;
  name: string;
  khmerLabel: string;
  category: ProductCategory;
  currency: CurrencyCode;
  /** Proposed display label e.g. "5,500៛", "3,500៛+", "1,300–1,500៛" */
  proposedPriceDisplay: string;
  /** Editable numeric selling price in product's currency (0 when undecided) */
  sellingPrice: number;
  priceUndecided: boolean;
  /** Profit calculation mode: Percentage (%) or Fixed Fiat Profit (៛ / $) */
  profitMode?: ProfitMode;
  /** Fixed profit amount per unit when profitMode === 'fixed' */
  fixedProfitAmount?: number;
  /** Currency for fixedProfitAmount ('KHR' | 'USD') */
  fixedProfitCurrency?: CurrencyCode;
  /** Optional user-entered actual original cost in KHR (null = auto-derived from Profit Factor or Fix Profit) */
  customOriginalCostKHR: number | null;
  /** Flag for items that include an editable Delivery Deduction (to be entered afterwards) */
  hasDeliveryDeduction?: boolean;
  /** Per-unit delivery deduction in KHR (defaults to 0 until entered) */
  deliveryDeductionKHR: number;
  /** Planned inventory stock quantity */
  plannedQty: number;
  /** Editable unit label in Khmer e.g. 'កែវ', 'នំ', 'ដុំ', 'ឈុត' */
  unitLabel: string;
  /** Liquidity classification for 3-tier allocation sliders */
  liquidityTier: LiquidityTier;
  imageUrl: string;
  isIllustrativeImage: boolean;
}

export interface SlideDefinition {
  id: number;
  code: string;
  title: string;
  subtitle: string;
}

export interface SimpleDecisionInputs {
  availableBudgetUSD: number; // default $950
  totalPeople: number; // default 1000
  buyerPct: number; // default 80%
  returningRatePct: number; // default 50%
  durationDays: 2 | 3 | 4; // default 3 days
}

export interface ActualProductRecord {
  soldQty: number;
  actualPriceKHR: number | null;
  actualCostKHR: number | null;
  note: string;
}

export interface ActualLogNote {
  id: string;
  timeLabel: string;
  text: string;
}

export interface ActualsState {
  recordsById: Record<string, ActualProductRecord>;
  extraExpensesKHR: number;
  notes: ActualLogNote[];
}
