import { LiquidityTier, ProductCategory, ProductItem, SimpleDecisionInputs, TierMix } from './presentation';

export type GoalStrategy = 'balanced' | 'safe';

export interface GoalStrategyMeta {
  key: GoalStrategy;
  nameKhmer: string;
  nameEnglish: string;
  shortLabel: string;
  descriptionKhmer: string;
  badge: string;
  tierMix: TierMix;
}

export interface GoalProfitCalculation {
  targetProfitUSD: number;
  targetProfitKHR: number;
  strategy: GoalStrategy;
  recommendedProfitFactor: number;
  
  // Reverse calculated financial targets
  requiredBudgetUSD: number;
  requiredBudgetKHR: number;
  targetRevenueUSD: number;
  targetRevenueKHR: number;
  budgetSurplusUSD: number;
  budgetSurplusKHR: number;
  
  // Strategic Tier Mix
  tierMix: TierMix;
  tierBudgetsKHR: Record<LiquidityTier, number>;
  
  // Stock allocation
  recommendedQtyById: Record<string, number>;
  totalUnits: number;
  totalCostUSD: number;
  totalCostKHR: number;
  projectedProfitUSD: number;
  projectedProfitKHR: number;
  
  // Operational targets
  requiredTotalOrders: number;
  requiredOrdersPerDay: number;
  averageSpendPerOrderUSD: number;
  averageSpendPerOrderKHR: number;
  
  // Items breakdown
  keptCount: number;
  removedCount: number;
  keptItems: { id: string; name: string; khmerLabel: string; qty: number; tier: LiquidityTier; category: ProductCategory }[];
  removedItems: { id: string; name: string; khmerLabel: string; tier: LiquidityTier; category: ProductCategory }[];
  
  // Advisory notes
  advisoryNotes: { text: string; tone: 'good' | 'warn' }[];
}

export interface GoalProfitApplyPayload {
  targetProfitUSD: number;
  strategy: GoalStrategy;
  recommendedProfitFactor: number;
  requiredBudgetUSD: number;
  tierMix: TierMix;
  recommendedQtyById: Record<string, number>;
  inputs: SimpleDecisionInputs;
}
