export type PosCategory = 'Foods' | 'Snacks' | 'Drinks' | 'Accessories';

export type DisplayCurrency = 'KHR' | 'USD';

export type PosTabId = 'inventory' | 'sales' | 'report';

export interface PosProduct {
  id: string;
  name: string;
  khmerName: string;
  category: PosCategory;
  priceKHR: number;
  priceLabel: string;
  /** Optional explicit unit cost in KHR (overrides profitPct if provided). */
  costKHR: number | null;
  /** Optional explicit unit profit in KHR (overrides profitPct if provided). */
  fixedProfitKHR: number | null;
  /** Default profit percentage of selling price (defaults to 40%). */
  profitPct: number;
  /** Optional custom uploaded or pasted photo URL (empty uses built-in visual). */
  imageUrl?: string;
  totalStock: number;
  soldQty: number;
  unitLabel: string;
  note: string;
  sortOrder: number;
}

export interface StoreConfig {
  exchangeRate: number;
  extraExpensesKHR: number;
  tipKHR: number;
  displayCurrency: DisplayCurrency;
  goalRevenueKHR: number;
  /** Default expected profit target as % of total sale revenue (legacy fallback). */
  expectedProfitPct: number;
  /** Total Goal Profit target as % of full-stock actual profit (defaults to 90%). */
  goalProfitSharePct: number;
  timerDurationSec: number;
  timerRemainingSec: number;
  timerRunning: boolean;
  timerStartedAtMs: number;
  googleSheetId?: string;
  googleSheetUrl?: string;
  googleSheetTabName?: string;
  googleSheetLastSyncMs?: number;
  googleAppsScriptUrl?: string;
}

export interface ShiftNote {
  id: string;
  text: string;
  timeLabel: string;
  createdAtMs: number;
}

export type SyncStatus = 'connecting' | 'synced' | 'saving' | 'offline' | 'error';
