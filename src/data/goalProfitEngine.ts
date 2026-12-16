import {
  formatKHR,
  formatUSD,
  getEffectiveUnitCostInKHR,
  getSellingPriceInKHR,
} from './presentationData';
import { LiquidityTier, ProductItem, SimpleDecisionInputs, TierMix } from '../types/presentation';
import {
  GoalProfitCalculation,
  GoalStrategy,
  GoalStrategyMeta,
} from '../types/goalProfit';

export const GOAL_STRATEGIES: Record<GoalStrategy, GoalStrategyMeta> = {
  balanced: {
    key: 'balanced',
    nameKhmer: 'តុល្យភាព (Balanced)',
    nameEnglish: 'All 10 products',
    shortLabel: '១០ មុខ (ទាំងអស់)',
    descriptionKhmer: 'រក្សាទំនិញទាំង ១០ មុខ (Liquid 80%, Medium 20%)។',
    badge: '⚖️ តុល្យភាព · ១០ មុខ',
    tierMix: { liquidPct: 80, mediumPct: 20, nonLiquidPct: 0 },
  },
  safe: {
    key: 'safe',
    nameKhmer: 'សុវត្ថិភាព (Safe)',
    nameEnglish: 'Fast-selling 9 products',
    shortLabel: '៩ មុខ (លក់លឿន)',
    descriptionKhmer: 'រក្សាតែភេសជ្ជៈ និងអាហារ ៩ មុខលក់លឿនបំផុត។',
    badge: '🛡️ សុវត្ថិភាព · ៩ មុខ',
    tierMix: { liquidPct: 100, mediumPct: 0, nonLiquidPct: 0 },
  },
};

export const SAFE_MODE_PRODUCT_IDS: string[] = [
  'bev-matcha',
  'bev-honey-lemon',
  'bev-juice',
  'bev-choco-shake',
  'bev-milktea',
  'food-prohet',
  'food-mchou',
  'food-hotdog',
  'food-cookie',
];

export const BALANCED_MODE_PRODUCT_IDS: string[] = [
  ...SAFE_MODE_PRODUCT_IDS,
  'oth-accessories',
];

export function getCuratedProductsForStrategy(
  allProducts: ProductItem[],
  strategy: GoalStrategy
): ProductItem[] {
  if (strategy === 'balanced') {
    return allProducts.slice(0, 10);
  }
  const safeSet = new Set(SAFE_MODE_PRODUCT_IDS);
  return allProducts.filter(
    (p) => safeSet.has(p.id) || p.liquidityTier === 'liquid'
  );
}

export function computeGoalProfitPlan(
  allProducts: ProductItem[],
  inputs: SimpleDecisionInputs,
  targetProfitUSD: number,
  strategy: GoalStrategy,
  exchangeRate: number,
  currentProfitFactor: number
): GoalProfitCalculation {
  const safeTargetProfitUSD = Math.max(50, targetProfitUSD);
  const targetProfitKHR = safeTargetProfitUSD * exchangeRate;
  const stratMeta = GOAL_STRATEGIES[strategy];
  const tierMix: TierMix = { ...stratMeta.tierMix };

  const recommendedProfitFactor = Math.max(
    35,
    Math.min(65, Math.round(currentProfitFactor || 45))
  );

  const margin = recommendedProfitFactor / 100;

  const requiredBudgetKHR = targetProfitKHR * ((1 - margin) / margin);
  const requiredBudgetUSD = Math.round((requiredBudgetKHR / exchangeRate) * 100) / 100;
  const targetRevenueKHR = requiredBudgetKHR + targetProfitKHR;
  const targetRevenueUSD = Math.round((targetRevenueKHR / exchangeRate) * 100) / 100;

  const availableBudgetKHR = inputs.availableBudgetUSD * exchangeRate;
  const budgetSurplusKHR = availableBudgetKHR - requiredBudgetKHR;
  const budgetSurplusUSD = Math.round((budgetSurplusKHR / exchangeRate) * 100) / 100;

  const tierBudgetsKHR: Record<LiquidityTier, number> = {
    liquid: (requiredBudgetKHR * tierMix.liquidPct) / 100,
    medium: (requiredBudgetKHR * tierMix.mediumPct) / 100,
    'non-liquid': (requiredBudgetKHR * tierMix.nonLiquidPct) / 100,
  };

  const curated = getCuratedProductsForStrategy(allProducts, strategy);
  const recommendedQtyById: Record<string, number> = {};
  const keptItems: GoalProfitCalculation['keptItems'] = [];
  const removedItems: GoalProfitCalculation['removedItems'] = [];

  allProducts.forEach((p) => {
    recommendedQtyById[p.id] = 0;
  });

  (['liquid', 'medium', 'non-liquid'] as LiquidityTier[]).forEach((tier) => {
    const tierItems = curated.filter(
      (p) =>
        p.liquidityTier === tier &&
        !p.priceUndecided &&
        getEffectiveUnitCostInKHR(p, recommendedProfitFactor, exchangeRate) > 0
    );

    const inactiveItems = allProducts.filter(
      (p) => p.liquidityTier === tier && !tierItems.some((t) => t.id === p.id)
    );

    inactiveItems.forEach((item) => {
      removedItems.push({
        id: item.id,
        name: item.name,
        khmerLabel: item.khmerLabel,
        tier: item.liquidityTier,
        category: item.category,
      });
    });

    if (tierItems.length === 0 || tierBudgetsKHR[tier] <= 0) {
      tierItems.forEach((item) => {
        recommendedQtyById[item.id] = 0;
        removedItems.push({
          id: item.id,
          name: item.name,
          khmerLabel: item.khmerLabel,
          tier: item.liquidityTier,
          category: item.category,
        });
      });
      return;
    }

    const weights = tierItems.map((item) => {
      const unitCost = getEffectiveUnitCostInKHR(
        item,
        recommendedProfitFactor,
        exchangeRate
      );
      return 1 / Math.sqrt(Math.max(500, unitCost));
    });
    const sumWeights = weights.reduce((a, b) => a + b, 0);

    tierItems.forEach((item, idx) => {
      const unitCost = getEffectiveUnitCostInKHR(
        item,
        recommendedProfitFactor,
        exchangeRate
      );
      const allocatedKHR =
        sumWeights > 0 ? tierBudgetsKHR[tier] * (weights[idx] / sumWeights) : 0;
      const rawQty = unitCost > 0 ? Math.round(allocatedKHR / unitCost) : 0;
      const finalQty = Math.max(0, rawQty);
      recommendedQtyById[item.id] = finalQty;

      if (finalQty > 0) {
        keptItems.push({
          id: item.id,
          name: item.name,
          khmerLabel: item.khmerLabel,
          qty: finalQty,
          tier: item.liquidityTier,
          category: item.category,
        });
      } else {
        removedItems.push({
          id: item.id,
          name: item.name,
          khmerLabel: item.khmerLabel,
          tier: item.liquidityTier,
          category: item.category,
        });
      }
    });
  });

  let totalUnits = 0;
  let totalCostKHR = 0;
  let totalRevenueKHR = 0;

  allProducts.forEach((p) => {
    const qty = recommendedQtyById[p.id] ?? 0;
    const cost = getEffectiveUnitCostInKHR(p, recommendedProfitFactor, exchangeRate);
    const sell = getSellingPriceInKHR(p, exchangeRate);
    totalUnits += qty;
    totalCostKHR += qty * cost;
    totalRevenueKHR += qty * sell;
  });

  const projectedProfitKHR = totalRevenueKHR - totalCostKHR;
  const projectedProfitUSD = Math.round((projectedProfitKHR / exchangeRate) * 100) / 100;
  const totalCostUSD = Math.round((totalCostKHR / exchangeRate) * 100) / 100;

  const uniqueBuyers = Math.max(
    1,
    Math.round((inputs.totalPeople * inputs.buyerPct) / 100)
  );
  const returningOrders = Math.round(
    (uniqueBuyers * inputs.returningRatePct) / 100
  );
  const requiredTotalOrders = uniqueBuyers + returningOrders;
  const requiredOrdersPerDay = Math.ceil(
    requiredTotalOrders / Math.max(1, inputs.durationDays)
  );
  const averageSpendPerOrderKHR =
    requiredTotalOrders > 0 ? Math.round(targetRevenueKHR / requiredTotalOrders) : 0;
  const averageSpendPerOrderUSD =
    Math.round((averageSpendPerOrderKHR / exchangeRate) * 100) / 100;

  const advisoryNotes: { text: string; tone: 'good' | 'warn' }[] = [
    {
      tone: requiredBudgetUSD <= inputs.availableBudgetUSD ? 'good' : 'warn',
      text: `${formatUSD(requiredBudgetUSD)} (${formatKHR(requiredBudgetKHR)})`,
    },
  ];

  return {
    targetProfitUSD: safeTargetProfitUSD,
    targetProfitKHR,
    strategy,
    recommendedProfitFactor,
    requiredBudgetUSD,
    requiredBudgetKHR,
    targetRevenueUSD,
    targetRevenueKHR,
    budgetSurplusUSD,
    budgetSurplusKHR,
    tierMix,
    tierBudgetsKHR,
    recommendedQtyById,
    totalUnits,
    totalCostUSD,
    totalCostKHR,
    projectedProfitUSD,
    projectedProfitKHR,
    requiredTotalOrders,
    requiredOrdersPerDay,
    averageSpendPerOrderUSD,
    averageSpendPerOrderKHR,
    keptCount: keptItems.length,
    removedCount: removedItems.length,
    keptItems,
    removedItems,
    advisoryNotes,
  };
}
