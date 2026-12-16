/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { X } from 'lucide-react';
import { AuroraCanvas } from './components/AuroraCanvas';
import { PasswordGate } from './components/PasswordGate';
import { PresentationControls } from './components/PresentationControls';
import { SlideSidebar } from './components/SlideSidebar';
import { Slide01Introduction } from './components/slides/Slide01Introduction';
import { Slide02PurposeVision } from './components/slides/Slide02PurposeVision';
import { Slide03ProposedProducts } from './components/slides/Slide03ProposedProducts';
import { Slide04FinancialPlanning } from './components/slides/Slide04FinancialPlanning';
import { Slide05Inventory } from './components/slides/Slide05Inventory';
import { Slide06InteractiveScenarios } from './components/slides/Slide06InteractiveScenarios';
import { Slide07Actuals } from './components/slides/Slide07Actuals';
import {
  computeAiStockRecommendation,
  DEFAULT_ACTUALS_STATE,
  DEFAULT_EXCHANGE_RATE,
  DEFAULT_PROFIT_FACTOR,
  DEFAULT_SIMPLE_INPUTS,
  DEFAULT_TIER_MIX,
  DELIVERY_DEDUCTION_ITEM_IDS,
  formatKHR,
  formatUSD,
  getEffectiveUnitCostInKHR,
  INITIAL_PRODUCTS,
  PRODUCT_CATEGORIES,
  SLIDES,
} from './data/presentationData';
import {
  ActualProductRecord,
  ActualsState,
  CurrencyCode,
  ProductItem,
  ProfitMode,
  SimpleDecisionInputs,
  TierMix,
} from './types/presentation';
import { GoalProfitApplyPayload, GoalStrategy } from './types/goalProfit';

const STORAGE_KEY = 'grade12ab_christmas_stall_presentation_v5';
const VALID_CATEGORIES = new Set<string>(PRODUCT_CATEGORIES);

interface SavedPresentationSnapshot {
  version: number;
  savedAt: string;
  products: ProductItem[];
  exchangeRate: number;
  profitFactor: number;
  inputs: SimpleDecisionInputs;
  tierMix: TierMix;
  actuals?: ActualsState;
}

function hydrateProducts(rawProducts: unknown): ProductItem[] {
  if (!Array.isArray(rawProducts) || rawProducts.length === 0) {
    return INITIAL_PRODUCTS;
  }
  const hasValidCategories = rawProducts.every(
    (p: ProductItem) => p && typeof p.category === 'string' && VALID_CATEGORIES.has(p.category)
  );
  if (!hasValidCategories) {
    return INITIAL_PRODUCTS;
  }
  return rawProducts.map((p: ProductItem) => ({
    ...p,
    profitMode: p.profitMode === 'fixed' ? 'fixed' : 'percentage',
    fixedProfitAmount:
      typeof p.fixedProfitAmount === 'number' ? p.fixedProfitAmount : 1500,
    fixedProfitCurrency:
      p.fixedProfitCurrency === 'USD' ? 'USD' : 'KHR',
    hasDeliveryDeduction:
      typeof p.hasDeliveryDeduction === 'boolean'
        ? p.hasDeliveryDeduction
        : DELIVERY_DEDUCTION_ITEM_IDS.has(p.id),
    deliveryDeductionKHR:
      typeof p.deliveryDeductionKHR === 'number' ? p.deliveryDeductionKHR : 0,
  }));
}

function loadSavedSnapshot(): Partial<SavedPresentationSnapshot> | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed as Partial<SavedPresentationSnapshot>;
  } catch {
    return null;
  }
}

export default function App() {
  const initialSnapshot = useMemo(() => loadSavedSnapshot(), []);

  // Password Gate: Lock entire app on first visit until GVACharity2027 is provided
  const [isLocked, setIsLocked] = useState<boolean>(() => {
    return !sessionStorage.getItem('gva_charity_authenticated_2027');
  });

  const [currentSlide, setCurrentSlide] = useState<number>(1);
  const [direction, setDirection] = useState<number>(1);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);

  const [isEditingMode, setIsEditingMode] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  // Connected shared state across all 6 slides
  const [products, setProducts] = useState<ProductItem[]>(() =>
    hydrateProducts(initialSnapshot?.products)
  );
  const [pastProducts, setPastProducts] = useState<ProductItem[][]>([]);
  const [futureProducts, setFutureProducts] = useState<ProductItem[][]>([]);

  const commitProducts = useCallback(
    (updater: ProductItem[] | ((prev: ProductItem[]) => ProductItem[])) => {
      setProducts((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        if (next === prev) return prev;
        setPastProducts((h) => [...h.slice(-19), prev]);
        setFutureProducts([]);
        return next;
      });
    },
    []
  );

  const handleUndoProducts = useCallback(() => {
    setPastProducts((past) => {
      if (past.length === 0) return past;
      const previous = past[past.length - 1];
      setProducts((cur) => {
        setFutureProducts((fut) => [cur, ...fut.slice(0, 19)]);
        return previous;
      });
      return past.slice(0, -1);
    });
  }, []);

  const handleRedoProducts = useCallback(() => {
    setFutureProducts((fut) => {
      if (fut.length === 0) return fut;
      const next = fut[0];
      setProducts((cur) => {
        setPastProducts((past) => [...past.slice(-19), cur]);
        return next;
      });
      return fut.slice(1);
    });
  }, []);
  const [exchangeRate, setExchangeRate] = useState<number>(() =>
    typeof initialSnapshot?.exchangeRate === 'number'
      ? initialSnapshot.exchangeRate
      : DEFAULT_EXCHANGE_RATE
  );
  const [profitFactor, setProfitFactor] = useState<number>(() =>
    typeof initialSnapshot?.profitFactor === 'number'
      ? initialSnapshot.profitFactor
      : DEFAULT_PROFIT_FACTOR
  );
  const [inputs, setInputs] = useState<SimpleDecisionInputs>(() =>
    initialSnapshot?.inputs
      ? { ...DEFAULT_SIMPLE_INPUTS, ...initialSnapshot.inputs }
      : DEFAULT_SIMPLE_INPUTS
  );
  const [tierMix, setTierMix] = useState<TierMix>(() =>
    initialSnapshot?.tierMix
      ? { ...DEFAULT_TIER_MIX, ...initialSnapshot.tierMix }
      : DEFAULT_TIER_MIX
  );
  const [actuals, setActuals] = useState<ActualsState>(() =>
    initialSnapshot?.actuals
      ? { ...DEFAULT_ACTUALS_STATE, ...initialSnapshot.actuals }
      : DEFAULT_ACTUALS_STATE
  );

  // Goal Profit (គោលដៅចំណេញ) Reverse Planning state
  const [goalProfitUSD, setGoalProfitUSD] = useState<number>(500);
  const [goalStrategy, setGoalStrategy] = useState<GoalStrategy>('balanced');

  // Optional auto-sync toggle on Slide 06 Inventory
  const [autoSyncAi, setAutoSyncAi] = useState<boolean>(false);

  // Online Save status indicator
  const [isSavingOnline, setIsSavingOnline] = useState<boolean>(false);
  const [justSaved, setJustSaved] = useState<boolean>(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(
    initialSnapshot?.savedAt ?? null
  );

  const shouldReduceMotion = useReducedMotion();

  // Load shared online state from server when app mounts
  useEffect(() => {
    let isMounted = true;
    const fetchOnlineState = async () => {
      try {
        const res = await fetch('/api/presentation/online-state');
        if (!res.ok) return;
        const data = await res.json();
        if (data?.snapshot && isMounted) {
          const snap = data.snapshot;
          if (snap.version === 5 && Array.isArray(snap.products) && snap.products.length > 0) {
            setProducts(hydrateProducts(snap.products));
          }
          if (snap.actuals && typeof snap.actuals === 'object') {
            setActuals({ ...DEFAULT_ACTUALS_STATE, ...snap.actuals });
          }
          if (typeof snap.exchangeRate === 'number') {
            setExchangeRate(snap.exchangeRate);
          }
          if (typeof snap.profitFactor === 'number') {
            setProfitFactor(snap.profitFactor);
          }
          if (snap.inputs) {
            setInputs((prev) => ({ ...prev, ...snap.inputs }));
          }
          if (snap.tierMix) {
            setTierMix((prev) => ({ ...prev, ...snap.tierMix }));
          }
          if (typeof snap.goalProfitUSD === 'number') {
            setGoalProfitUSD(snap.goalProfitUSD);
          }
          if (snap.goalStrategy === 'balanced' || snap.goalStrategy === 'safe') {
            setGoalStrategy(snap.goalStrategy);
          }
          if (snap.savedAt) {
            setLastSavedAt(snap.savedAt);
          }
        }
      } catch {
        // Fall back gracefully to local storage
      }
    };
    fetchOnlineState();
    return () => {
      isMounted = false;
    };
  }, []);

  const buildSnapshot = useCallback((): SavedPresentationSnapshot => {
    const nowStr = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
    return {
      version: 5,
      savedAt: nowStr,
      products,
      exchangeRate,
      profitFactor,
      inputs,
      tierMix,
      actuals,
    };
  }, [products, exchangeRate, profitFactor, inputs, tierMix, actuals]);

  // Online Server Save Handler (with local cache fallback)
  const handleSaveOnline = useCallback(async () => {
    setIsSavingOnline(true);
    setSaveError(null);
    const snap = buildSnapshot();
    try {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(snap));
      } catch {
        // Ignore quota error
      }

      const res = await fetch('/api/presentation/online-state', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          password: 'GVACharity2027',
          snapshot: {
            ...snap,
            goalProfitUSD,
            goalStrategy,
          },
        }),
      });

      const data = await res.json();
      if (res.ok && data?.success) {
        setLastSavedAt(data.savedAt || snap.savedAt);
        setJustSaved(true);
        setTimeout(() => setJustSaved(false), 2400);
      } else {
        setSaveError(data?.error || 'បរាជ័យក្នុងការរក្សាទុកលើប្រព័ន្ធអនឡាញ');
        setTimeout(() => setSaveError(null), 4000);
      }
    } catch (err) {
      console.error('Online save error:', err);
      setSaveError('មិនអាចភ្ជាប់ទៅ Server អនឡាញបានទេ');
      setTimeout(() => setSaveError(null), 4000);
    } finally {
      setIsSavingOnline(false);
    }
  }, [buildSnapshot, goalProfitUSD, goalStrategy]);

  // Lock Screen Handler
  const handleLockScreen = useCallback(() => {
    sessionStorage.removeItem('gva_charity_authenticated_2027');
    setIsLocked(true);
    setMobileMenuOpen(false);
  }, []);

  const activeSlideMeta = useMemo(
    () => SLIDES.find((s) => s.id === currentSlide) ?? SLIDES[0],
    [currentSlide]
  );

  const goToSlide = useCallback(
    (targetSlide: number) => {
      const clamped = Math.max(1, Math.min(SLIDES.length, targetSlide));
      if (clamped === currentSlide) return;
      setDirection(clamped > currentSlide ? 1 : -1);
      setCurrentSlide(clamped);
      setMobileMenuOpen(false);
    },
    [currentSlide]
  );

  const handleNext = useCallback(() => {
    goToSlide(currentSlide + 1);
  }, [currentSlide, goToSlide]);

  const handlePrev = useCallback(() => {
    goToSlide(currentSlide - 1);
  }, [currentSlide, goToSlide]);

  const toggleFullscreen = useCallback(async () => {
    if (!isFullscreen) {
      setIsFullscreen(true);
      setMobileMenuOpen(false);
      try {
        if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
          await document.documentElement.requestFullscreen();
        }
      } catch {
        // Iframes may block browser fullscreen; full-canvas presentation layout still engages.
      }
    } else {
      setIsFullscreen(false);
      try {
        if (document.fullscreenElement && document.exitFullscreen) {
          await document.exitFullscreen();
        }
      } catch {
        // Ignore
      }
    }
  }, [isFullscreen]);

  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement) {
        setIsFullscreen((prev) => (prev ? false : prev));
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Keyboard navigation (disabled while password gate is locked)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isLocked) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      const isEditingInput =
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select' ||
        target?.isContentEditable;
      if (isEditingInput) return;

      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        e.preventDefault();
        handleNext();
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        handlePrev();
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        toggleFullscreen();
      } else if (e.key === 'Escape' && isFullscreen) {
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleNext, handlePrev, toggleFullscreen, isFullscreen, isLocked]);

  // Connected Product CRUD Handlers (shared across Slides 03, 04, 05, 06)
  const handleUpdatePriceQuick = useCallback(
    (id: string, sellingPrice: number, undecided: boolean) => {
      setProducts((prev) =>
        prev.map((item) => {
          if (item.id !== id) return item;
          return {
            ...item,
            sellingPrice,
            priceUndecided: undecided,
            proposedPriceDisplay: undecided
              ? 'មិនទាន់កំណត់'
              : item.currency === 'USD'
              ? formatUSD(sellingPrice)
              : formatKHR(sellingPrice),
          };
        })
      );
    },
    []
  );

  const handleUpdateDeliveryDeduction = useCallback(
    (id: string, amountKHR: number) => {
      setProducts((prev) =>
        prev.map((item) =>
          item.id === id
            ? {
                ...item,
                hasDeliveryDeduction: true,
                deliveryDeductionKHR: Math.max(0, amountKHR),
              }
            : item
        )
      );
    },
    []
  );

  const handleUpdateProduct = useCallback(
    (id: string, patch: Partial<ProductItem>) => {
      setProducts((prev) =>
        prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
      );
    },
    []
  );

  const handleAddProduct = useCallback(
    (newItem: Omit<ProductItem, 'id'>) => {
      commitProducts((prev) => [
        ...prev,
        {
          ...newItem,
          id: `custom-${Date.now()}`,
        },
      ]);
    },
    [commitProducts]
  );

  const handleDeleteProduct = useCallback(
    (id: string) => {
      commitProducts((prev) => {
        const target = prev.find((p) => p.id === id);
        if (!target) return prev;
        const remaining = prev.filter((p) => p.id !== id);
        const freedCostKHR =
          Math.max(0, target.plannedQty) *
          getEffectiveUnitCostInKHR(target, profitFactor, exchangeRate);

        if (freedCostKHR <= 0) return remaining;

        const liquidTargets = remaining.filter(
          (p) =>
            p.liquidityTier === 'liquid' &&
            !p.priceUndecided &&
            getEffectiveUnitCostInKHR(p, profitFactor, exchangeRate) > 0
        );
        const fallbackTargets =
          liquidTargets.length > 0
            ? liquidTargets
            : remaining.filter(
                (p) =>
                  !p.priceUndecided &&
                  getEffectiveUnitCostInKHR(p, profitFactor, exchangeRate) > 0
              );

        if (fallbackTargets.length === 0) return remaining;

        const perItemBudget = freedCostKHR / fallbackTargets.length;
        const targetIdSet = new Set(fallbackTargets.map((p) => p.id));

        return remaining.map((p) => {
          if (!targetIdSet.has(p.id)) return p;
          const unitCost = getEffectiveUnitCostInKHR(p, profitFactor, exchangeRate);
          const extraUnits = unitCost > 0 ? Math.floor(perItemBudget / unitCost) : 0;
          return {
            ...p,
            plannedQty: p.plannedQty + Math.max(0, extraUnits),
          };
        });
      });
    },
    [commitProducts, profitFactor, exchangeRate]
  );

  // Slide 05 (Profit Factor/Margin): Custom Original Cost, Bulk Fix Profit / Percentage & Reset
  const handleUpdateOriginalCost = useCallback(
    (id: string, costKHR: number | null) => {
      setProducts((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, customOriginalCostKHR: costKHR } : item
        )
      );
    },
    []
  );

  const handleBulkProfitMode = useCallback(
    (
      ids: string[],
      mode: ProfitMode,
      fixedAmount?: number,
      fixedCurrency?: CurrencyCode
    ) => {
      const idSet = new Set(ids);
      setProducts((prev) =>
        prev.map((item) => {
          if (!idSet.has(item.id)) return item;
          if (mode === 'percentage') {
            return {
              ...item,
              profitMode: 'percentage',
            };
          }
          return {
            ...item,
            profitMode: 'fixed',
            fixedProfitAmount:
              typeof fixedAmount === 'number'
                ? Math.max(0, fixedAmount)
                : item.fixedProfitAmount ?? 1500,
            fixedProfitCurrency: fixedCurrency ?? item.fixedProfitCurrency ?? 'KHR',
          };
        })
      );
    },
    []
  );

  const handleResetSlide05 = useCallback(() => {
    setProfitFactor(DEFAULT_PROFIT_FACTOR);
    setExchangeRate(DEFAULT_EXCHANGE_RATE);
    setProducts((prev) =>
      prev.map((item) => ({
        ...item,
        profitMode: 'percentage',
        fixedProfitAmount: 1500,
        fixedProfitCurrency: 'KHR',
        customOriginalCostKHR: null,
        deliveryDeductionKHR: 0,
      }))
    );
  }, []);

  // Slide 06 (Inventory): Apply AI Recommendation & Reset Inventory to Normal
  const handleApplyAiInventory = useCallback(
    (recommendedMap: Record<string, number>) => {
      setProducts((prev) =>
        prev.map((p) =>
          recommendedMap[p.id] !== undefined
            ? { ...p, plannedQty: recommendedMap[p.id] }
            : p
        )
      );
    },
    []
  );

  const handleChangeTierMix = useCallback(
    (nextMix: TierMix) => {
      setTierMix(nextMix);
      if (autoSyncAi) {
        setProducts((prev) => {
          const ai = computeAiStockRecommendation(
            prev,
            inputs,
            profitFactor,
            exchangeRate,
            nextMix
          );
          return prev.map((p) =>
            ai.recommendedQtyById[p.id] !== undefined
              ? { ...p, plannedQty: ai.recommendedQtyById[p.id] }
              : p
          );
        });
      }
    },
    [autoSyncAi, inputs, profitFactor, exchangeRate]
  );

  const handleResetInventory = useCallback(() => {
    setProducts(INITIAL_PRODUCTS);
    setTierMix(DEFAULT_TIER_MIX);
    setAutoSyncAi(false);
  }, []);

  // Slide 04 (Analysis): Simple 5-Input Handlers (with optional auto-sync to Slide 06 AI)
  const handleChangeInputs = useCallback(
    (patch: Partial<SimpleDecisionInputs>) => {
      setInputs((prev) => {
        const nextInputs = { ...prev, ...patch };
        if (autoSyncAi) {
          setProducts((curProducts) => {
            const ai = computeAiStockRecommendation(
              curProducts,
              nextInputs,
              profitFactor,
              exchangeRate,
              tierMix
            );
            return curProducts.map((p) =>
              ai.recommendedQtyById[p.id] !== undefined
                ? { ...p, plannedQty: ai.recommendedQtyById[p.id] }
                : p
            );
          });
        }
        return nextInputs;
      });
    },
    [autoSyncAi, profitFactor, exchangeRate, tierMix]
  );

  const handleResetInputs = useCallback(() => {
    setInputs(DEFAULT_SIMPLE_INPUTS);
  }, []);

  // Shared Goal Profit (គោលដៅចំណេញ) Reverse Planning Handler (Slides 04, 05, 06)
  const handleApplyGoalProfitPlan = useCallback(
    (payload: GoalProfitApplyPayload) => {
      setGoalProfitUSD(payload.targetProfitUSD);
      setGoalStrategy(payload.strategy);
      setProfitFactor(payload.recommendedProfitFactor);
      setTierMix(payload.tierMix);
      setInputs((prev) => ({
        ...prev,
        ...(payload.inputs || {}),
        availableBudgetUSD: Math.max(100, payload.requiredBudgetUSD),
      }));
      setProducts((prev) =>
        prev.map((item) => {
          if (payload.recommendedQtyById[item.id] !== undefined) {
            return {
              ...item,
              plannedQty: payload.recommendedQtyById[item.id],
            };
          }
          return item;
        })
      );
    },
    []
  );

  const handleUpdateActualRecord = useCallback(
    (productId: string, patch: Partial<ActualProductRecord>) => {
      setActuals((prev) => {
        const current = prev.recordsById[productId] ?? {
          soldQty: 0,
          actualPriceKHR: null,
          actualCostKHR: null,
          note: '',
        };
        return {
          ...prev,
          recordsById: {
            ...prev.recordsById,
            [productId]: { ...current, ...patch },
          },
        };
      });
    },
    []
  );

  const handleUpdateExtraExpenses = useCallback((amountKHR: number) => {
    setActuals((prev) => ({
      ...prev,
      extraExpensesKHR: Math.max(0, amountKHR),
    }));
  }, []);

  const handleAddActualNote = useCallback((text: string) => {
    const nowStr = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
    setActuals((prev) => ({
      ...prev,
      notes: [
        { id: `note-${Date.now()}`, timeLabel: nowStr, text },
        ...prev.notes,
      ],
    }));
  }, []);

  const handleDeleteActualNote = useCallback((noteId: string) => {
    setActuals((prev) => ({
      ...prev,
      notes: prev.notes.filter((n) => n.id !== noteId),
    }));
  }, []);

  const handleResetActuals = useCallback(() => {
    setActuals(DEFAULT_ACTUALS_STATE);
  }, []);

  const renderSlide = () => {
    switch (currentSlide) {
      case 1:
        return (
          <Slide01Introduction
            onGetStarted={handleNext}
            totalCategories={PRODUCT_CATEGORIES.length}
            totalProducts={products.length}
          />
        );
      case 2:
        return <Slide02PurposeVision />;
      case 3:
        return (
          <Slide03ProposedProducts
            products={products}
            categories={PRODUCT_CATEGORIES}
            exchangeRate={exchangeRate}
            isEditingMode={isEditingMode}
            onUpdatePrice={handleUpdatePriceQuick}
            onUpdateDeliveryDeduction={handleUpdateDeliveryDeduction}
            onUpdateProduct={handleUpdateProduct}
          />
        );
      case 4:
        // Moved 6th slide (Analysis & Proposal) -> 4th slide
        return (
          <Slide06InteractiveScenarios
            products={products}
            inputs={inputs}
            profitFactor={profitFactor}
            exchangeRate={exchangeRate}
            tierMix={tierMix}
            isEditingMode={isEditingMode}
            goalProfitUSD={goalProfitUSD}
            goalStrategy={goalStrategy}
            onToggleEditingMode={() => setIsEditingMode((v) => !v)}
            onChangeInputs={handleChangeInputs}
            onResetInputs={handleResetInputs}
            onApplyGoalProfitPlan={handleApplyGoalProfitPlan}
          />
        );
      case 5:
        // Moved 4th slide (Profit Factor/Margin) -> 5th slide
        return (
          <Slide04FinancialPlanning
            products={products}
            categories={PRODUCT_CATEGORIES}
            inputs={inputs}
            profitFactor={profitFactor}
            exchangeRate={exchangeRate}
            tierMix={tierMix}
            isEditingMode={isEditingMode}
            goalProfitUSD={goalProfitUSD}
            goalStrategy={goalStrategy}
            onToggleEditingMode={() => setIsEditingMode((v) => !v)}
            onChangeProfitFactor={setProfitFactor}
            onChangeExchangeRate={setExchangeRate}
            onUpdateOriginalCost={handleUpdateOriginalCost}
            onUpdateDeliveryDeduction={handleUpdateDeliveryDeduction}
            onBulkProfitMode={handleBulkProfitMode}
            onResetSlide05={handleResetSlide05}
          />
        );
      case 6:
        // Moved 5th slide (Inventory) -> 6th slide
        return (
          <Slide05Inventory
            products={products}
            inputs={inputs}
            profitFactor={profitFactor}
            exchangeRate={exchangeRate}
            tierMix={tierMix}
            autoSyncAi={autoSyncAi}
            isEditingMode={isEditingMode}
            goalProfitUSD={goalProfitUSD}
            goalStrategy={goalStrategy}
            canUndo={pastProducts.length > 0}
            canRedo={futureProducts.length > 0}
            onUndo={handleUndoProducts}
            onRedo={handleRedoProducts}
            onToggleEditingMode={() => setIsEditingMode((v) => !v)}
            onToggleAutoSyncAi={() => setAutoSyncAi((v) => !v)}
            onChangeTierMix={handleChangeTierMix}
            onUpdateProduct={handleUpdateProduct}
            onUpdatePriceQuick={handleUpdatePriceQuick}
            onUpdateDeliveryDeduction={handleUpdateDeliveryDeduction}
            onAddProduct={handleAddProduct}
            onDeleteProduct={handleDeleteProduct}
            onApplyAiInventory={handleApplyAiInventory}
            onResetInventory={handleResetInventory}
            onApplyGoalProfitPlan={handleApplyGoalProfitPlan}
          />
        );
      case 7:
        return (
          <Slide07Actuals
            products={products}
            actuals={actuals}
            profitFactor={profitFactor}
            exchangeRate={exchangeRate}
            onUpdateActualRecord={handleUpdateActualRecord}
            onUpdateExtraExpenses={handleUpdateExtraExpenses}
            onAddActualNote={handleAddActualNote}
            onDeleteActualNote={handleDeleteActualNote}
            onResetActuals={handleResetActuals}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className="relative flex h-dvh w-screen overflow-hidden bg-[#0D1323] text-[#F8FAFC]">
      {/* Persistent Left Sidebar (6 Slides + THANK YOU 3 Gerberas) */}
      {!isFullscreen && (
        <div className="hidden md:flex">
          <SlideSidebar
            slides={SLIDES}
            currentSlide={currentSlide}
            onSelectSlide={goToSlide}
            collapsed={sidebarCollapsed}
            onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
            onLockScreen={handleLockScreen}
          />
        </div>
      )}

      {/* Mobile Drawer */}
      {!isFullscreen && mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-[#070B16]/80 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 flex h-full w-72 flex-col border-r border-[#5CE1E6]/30 bg-[#0D1323] shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="បិទម៉ឺនុយស្លាយ"
              className="absolute top-4 right-4 z-30 flex h-8 w-8 items-center justify-center rounded-xl border border-[#5CE1E6]/35 bg-[#1B2744] text-[#F8FAFC]"
            >
              <X className="h-4 w-4" />
            </button>
            <SlideSidebar
              slides={SLIDES}
              currentSlide={currentSlide}
              onSelectSlide={goToSlide}
              collapsed={false}
              onToggleCollapse={() => setMobileMenuOpen(false)}
              onLockScreen={handleLockScreen}
            />
          </div>
        </div>
      )}

      {/* Main Slide Canvas */}
      <div className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
        <AuroraCanvas slideIndex={currentSlide} />

        <main className="soft-scroll relative z-10 min-h-0 flex-1 overflow-y-auto lg:overflow-hidden">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={currentSlide}
              initial={
                shouldReduceMotion
                  ? { opacity: 0 }
                  : { opacity: 0, x: direction * 20 }
              }
              animate={{ opacity: 1, x: 0 }}
              exit={
                shouldReduceMotion
                  ? { opacity: 0 }
                  : { opacity: 0, x: direction * -20 }
              }
              transition={{
                duration: shouldReduceMotion ? 0.12 : 0.22,
                ease: [0.16, 1, 0.3, 1],
              }}
              className="min-h-full w-full lg:h-full"
            >
              {renderSlide()}
            </motion.div>
          </AnimatePresence>
        </main>

        <PresentationControls
          currentSlide={currentSlide}
          totalSlides={SLIDES.length}
          slideMeta={activeSlideMeta}
          onPrev={handlePrev}
          onNext={handleNext}
          isEditingMode={isEditingMode}
          onToggleEditingMode={() => setIsEditingMode((v) => !v)}
          isFullscreen={isFullscreen}
          onToggleFullscreen={toggleFullscreen}
          onToggleMobileMenu={() => setMobileMenuOpen(true)}
          onSaveOnline={handleSaveOnline}
          onLockScreen={handleLockScreen}
          isSavingOnline={isSavingOnline}
          justSaved={justSaved}
          saveError={saveError}
          lastSavedAt={lastSavedAt}
        />
      </div>

      {/* Blizzard Security Lock Gate Screen (Protected by GVACharity2027) */}
      {isLocked && <PasswordGate onUnlock={() => setIsLocked(false)} />}
    </div>
  );
}
