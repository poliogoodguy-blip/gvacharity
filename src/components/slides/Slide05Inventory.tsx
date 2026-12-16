import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Camera,
  Check,
  Edit3,
  ImagePlus,
  Link2,
  Minus,
  Pencil,
  Plus,
  Redo2,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Truck,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import {
  compressImageToDataUrl,
  computeAiStockRecommendation,
  computeStockDecreaseReallocation,
  formatKHR,
  formatUSD,
  getEffectiveUnitCostInKHR,
  getSellingPriceInKHR,
  PRODUCT_CATEGORIES,
  rebalanceTierMix,
  TIER_META,
} from '../../data/presentationData';
import {
  CurrencyCode,
  LiquidityTier,
  ProductCategory,
  ProductItem,
  SimpleDecisionInputs,
  TierMix,
} from '../../types/presentation';
import { GoalProfitApplyPayload, GoalStrategy } from '../../types/goalProfit';

interface Slide06InventoryProps {
  products: ProductItem[];
  inputs: SimpleDecisionInputs;
  profitFactor: number;
  exchangeRate: number;
  tierMix: TierMix;
  autoSyncAi: boolean;
  isEditingMode: boolean;
  goalProfitUSD?: number;
  goalStrategy?: GoalStrategy;
  canUndo?: boolean;
  canRedo?: boolean;
  onUndo?: () => void;
  onRedo?: () => void;
  onToggleEditingMode: () => void;
  onToggleAutoSyncAi: () => void;
  onChangeTierMix: (next: TierMix) => void;
  onUpdateProduct: (id: string, patch: Partial<ProductItem>) => void;
  onUpdatePriceQuick: (id: string, sellingPrice: number, undecided: boolean) => void;
  onUpdateDeliveryDeduction: (id: string, amountKHR: number) => void;
  onAddProduct: (item: Omit<ProductItem, 'id'>) => void;
  onDeleteProduct: (id: string) => void;
  onApplyAiInventory: (recommendedMap: Record<string, number>) => void;
  onResetInventory: () => void;
  onApplyGoalProfitPlan?: (payload: GoalProfitApplyPayload) => void;
}

const DEFAULT_FALLBACK_IMAGE =
  'https://commons.wikimedia.org/wiki/Special:FilePath/Gift_box.jpg?width=480';

export const Slide05Inventory: React.FC<Slide06InventoryProps> = ({
  products,
  inputs,
  profitFactor,
  exchangeRate,
  tierMix,
  autoSyncAi,
  isEditingMode,
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
  onToggleEditingMode,
  onToggleAutoSyncAi,
  onChangeTierMix,
  onUpdateProduct,
  onUpdatePriceQuick,
  onUpdateDeliveryDeduction,
  onAddProduct,
  onDeleteProduct,
  onApplyAiInventory,
  onResetInventory,
}) => {
  const [tierFilter, setTierFilter] = useState<'all' | LiquidityTier>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [editingPriceId, setEditingPriceId] = useState<string | null>(null);
  const [editingUnitId, setEditingUnitId] = useState<string | null>(null);
  const [editingDeliveryId, setEditingDeliveryId] = useState<string | null>(null);
  const [editingImageUrlId, setEditingImageUrlId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [imageUrlDraft, setImageUrlDraft] = useState<string>('');
  const [showAddModal, setShowAddModal] = useState<boolean>(false);

  // Track which products had their stock decreased so AI recommends shifting freed budget to OTHER products
  const [decreasedIds, setDecreasedIds] = useState<string[]>([]);
  const [dismissReallocBanner, setDismissReallocBanner] = useState<boolean>(false);

  const rowImageFileRef = useRef<HTMLInputElement | null>(null);
  const [pendingImageTargetId, setPendingImageTargetId] = useState<string | null>(null);

  const addImageFileRef = useRef<HTMLInputElement | null>(null);
  const [newImageUrl, setNewImageUrl] = useState<string>('');
  const [newKhmerName, setNewKhmerName] = useState('');
  const [newEngName, setNewEngName] = useState('');
  const [newCategory, setNewCategory] = useState<ProductCategory>(PRODUCT_CATEGORIES[0]);
  const [newTier, setNewTier] = useState<LiquidityTier>('liquid');
  const [newCurrency, setNewCurrency] = useState<CurrencyCode>('KHR');
  const [newPrice, setNewPrice] = useState<string>('4500');
  const [newCustomCostKHR, setNewCustomCostKHR] = useState<string>('');
  const [newHasDelivery, setNewHasDelivery] = useState<boolean>(false);
  const [newDeliveryKHR, setNewDeliveryKHR] = useState<string>('0');
  const [newQty, setNewQty] = useState<string>('30');
  const [newUnitLabel, setNewUnitLabel] = useState<string>('កែវ');

  const aiRec = useMemo(
    () =>
      computeAiStockRecommendation(
        products,
        inputs,
        profitFactor,
        exchangeRate,
        tierMix
      ),
    [products, inputs, profitFactor, exchangeRate, tierMix]
  );

  // Smart AI remaining-budget reallocation when user decreases stock
  const reallocationProposal = useMemo(() => {
    if (decreasedIds.length === 0 || dismissReallocBanner) return null;
    return computeStockDecreaseReallocation(
      products,
      inputs,
      profitFactor,
      exchangeRate,
      decreasedIds
    );
  }, [products, inputs, profitFactor, exchangeRate, decreasedIds, dismissReallocBanner]);

  const inventoryTotals = useMemo(() => {
    let totalUnits = 0;
    let totalCostKHR = 0;
    let totalRevenueKHR = 0;

    products.forEach((p) => {
      const qty = Math.max(0, p.plannedQty);
      const sellKHR = getSellingPriceInKHR(p, exchangeRate);
      const costKHR = getEffectiveUnitCostInKHR(p, profitFactor, exchangeRate);
      totalUnits += qty;
      totalCostKHR += qty * costKHR;
      totalRevenueKHR += qty * sellKHR;
    });

    const budgetKHR = inputs.availableBudgetUSD * exchangeRate;
    const remainingBudgetKHR = budgetKHR - totalCostKHR;
    const expectedProfitKHR = totalRevenueKHR - totalCostKHR;

    return {
      totalUnits,
      totalCostKHR,
      totalRevenueKHR,
      expectedProfitKHR,
      budgetKHR,
      remainingBudgetKHR,
    };
  }, [products, profitFactor, exchangeRate, inputs.availableBudgetUSD]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (tierFilter !== 'all' && p.liquidityTier !== tierFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.khmerLabel.toLowerCase().includes(q)
      );
    });
  }, [products, tierFilter, searchQuery]);

  const handleQtyChange = (item: ProductItem, nextQty: number) => {
    const safeNext = Math.max(0, nextQty);
    if (safeNext < item.plannedQty) {
      setDecreasedIds((prev) =>
        prev.includes(item.id) ? prev : [...prev, item.id]
      );
      setDismissReallocBanner(false);
    }
    onUpdateProduct(item.id, { plannedQty: safeNext });
  };

  const handleApplyReallocation = () => {
    if (!reallocationProposal) return;
    const nextQtyMap: Record<string, number> = {};
    reallocationProposal.recommendations.forEach((rec) => {
      const cur = products.find((p) => p.id === rec.id);
      if (cur) {
        nextQtyMap[rec.id] = cur.plannedQty + rec.addQty;
      }
    });
    onApplyAiInventory(nextQtyMap);
    setDecreasedIds([]);
    setDismissReallocBanner(false);
  };

  const handleSliderChange = (key: keyof TierMix, val: number) => {
    onChangeTierMix(rebalanceTierMix(tierMix, key, val));
  };

  const handleRowImageFileSelected = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file || !pendingImageTargetId) return;
    try {
      const dataUrl = await compressImageToDataUrl(file);
      onUpdateProduct(pendingImageTargetId, {
        imageUrl: dataUrl,
        isIllustrativeImage: false,
      });
    } catch {
      // Ignore safely
    }
    setPendingImageTargetId(null);
    e.target.value = '';
  };

  const handleAddImageFileSelected = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setNewImageUrl(dataUrl);
    } catch {
      // Ignore safely
    }
    e.target.value = '';
  };

  const handleCreateProduct = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedKhmer = newKhmerName.trim();
    const trimmedEng = newEngName.trim();
    if (!trimmedKhmer && !trimmedEng) return;

    const parsedPrice = Math.max(0, parseFloat(newPrice) || 0);
    const undecided = parsedPrice <= 0;
    const parsedCost =
      newCustomCostKHR.trim() === ''
        ? null
        : Math.max(0, parseFloat(newCustomCostKHR) || 0);
    const parsedDelivery = newHasDelivery
      ? Math.max(0, parseFloat(newDeliveryKHR) || 0)
      : 0;
    const parsedQty = Math.max(0, parseInt(newQty || '0', 10) || 0);
    const trimmedImage = newImageUrl.trim();

    onAddProduct({
      name: trimmedEng || trimmedKhmer,
      khmerLabel: trimmedKhmer || trimmedEng,
      category: newCategory,
      currency: newCurrency,
      proposedPriceDisplay: undecided
        ? 'មិនទាន់កំណត់'
        : newCurrency === 'USD'
        ? formatUSD(parsedPrice)
        : formatKHR(parsedPrice),
      sellingPrice: parsedPrice,
      priceUndecided: undecided,
      profitMode: 'percentage',
      fixedProfitAmount: 1500,
      fixedProfitCurrency: 'KHR',
      customOriginalCostKHR: parsedCost,
      hasDeliveryDeduction: newHasDelivery,
      deliveryDeductionKHR: parsedDelivery,
      plannedQty: parsedQty,
      unitLabel: newUnitLabel.trim() || 'ដុំ',
      liquidityTier: newTier,
      imageUrl: trimmedImage || DEFAULT_FALLBACK_IMAGE,
      isIllustrativeImage: !trimmedImage,
    });

    setNewImageUrl('');
    setNewKhmerName('');
    setNewEngName('');
    setNewPrice('4500');
    setNewCustomCostKHR('');
    setNewHasDelivery(false);
    setNewDeliveryKHR('0');
    setNewQty('30');
    setNewUnitLabel('កែវ');
    setShowAddModal(false);
  };

  const hasDiffFromAi = useMemo(
    () =>
      products.some(
        (p) => (aiRec.recommendedQtyById[p.id] ?? 0) !== p.plannedQty
      ),
    [products, aiRec.recommendedQtyById]
  );

  return (
    <div className="flex min-h-full w-full flex-col px-4 py-4 sm:px-8 lg:h-full lg:justify-center lg:px-10">
      <input
        ref={rowImageFileRef}
        type="file"
        accept="image/*"
        onChange={handleRowImageFileSelected}
        className="hidden"
      />

      <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 rounded-[2rem] border-2 border-[#5CE1E6]/25 bg-[#121C36]/45 p-4 backdrop-blur-md sm:p-5 lg:h-full lg:max-h-[700px]">
        {/* Clean Header */}
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold text-[#5CE1E6]">០៦ · ស្តុកទំនិញ</p>
            <h2 className="font-display mt-0.5 text-2xl font-bold text-[#F8FAFC]">
              គ្រប់គ្រងស្តុក ({products.length} មុខ)
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {onUndo && (
              <button
                type="button"
                disabled={!canUndo}
                onClick={onUndo}
                title="ត្រឡប់ក្រោយ (Undo)"
                aria-label="ត្រឡប់ក្រោយ"
                className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#5CE1E6]/35 bg-[#1B2744] text-[#5CE1E6] disabled:opacity-35"
              >
                <Undo2 className="h-3.5 w-3.5" />
              </button>
            )}
            {onRedo && (
              <button
                type="button"
                disabled={!canRedo}
                onClick={onRedo}
                title="ទៅមុខវិញ (Redo)"
                aria-label="ទៅមុខវិញ"
                className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#5CE1E6]/35 bg-[#1B2744] text-[#5CE1E6] disabled:opacity-35"
              >
                <Redo2 className="h-3.5 w-3.5" />
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="inline-flex items-center gap-1.5 rounded-2xl bg-[#4ADE80] px-3.5 py-1.5 text-xs font-bold text-[#0D1323] hover:bg-[#6EE7B7] whitespace-nowrap"
            >
              <ImagePlus className="h-3.5 w-3.5" />
              <span>បន្ថែម</span>
            </button>

            {!isEditingMode && (
              <button
                type="button"
                onClick={onToggleEditingMode}
                className="inline-flex items-center gap-1 rounded-2xl border border-[#FFD166]/55 bg-[#FFD166]/15 px-3 py-1.5 text-xs font-bold text-[#FFD166] whitespace-nowrap"
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>ប្ដូររូប</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                onResetInventory();
                setDecreasedIds([]);
                setDismissReallocBanner(false);
              }}
              title="កំណត់ឡើងវិញ"
              aria-label="កំណត់ឡើងវិញ"
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#5CE1E6]/35 bg-[#1B2744] text-[#5CE1E6] hover:border-[#5CE1E6]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Top Row: 3-Tier Mix Sliders + Summary KPIs */}
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
          {/* Left 5 Cols: Tier Sliders */}
          <div className="flex flex-col justify-between rounded-3xl border border-[#5CE1E6]/30 bg-[#1B2744]/65 p-3.5 backdrop-blur-xl lg:col-span-5">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onChangeTierMix({ liquidPct: 80, mediumPct: 20, nonLiquidPct: 0 })}
                className={`flex-1 rounded-xl border py-1 text-[11px] font-bold transition-all ${
                  tierMix.mediumPct > 0
                    ? 'border-[#4ADE80] bg-[#4ADE80]/15 text-[#4ADE80]'
                    : 'border-[#5CE1E6]/25 bg-[#0D1323]/70 text-[#F8FAFC]/75'
                }`}
              >
                ⚖️ តុល្យភាព (80/20)
              </button>
              <button
                type="button"
                onClick={() => onChangeTierMix({ liquidPct: 100, mediumPct: 0, nonLiquidPct: 0 })}
                className={`flex-1 rounded-xl border py-1 text-[11px] font-bold transition-all ${
                  tierMix.mediumPct === 0 && tierMix.nonLiquidPct === 0
                    ? 'border-[#FFD166] bg-[#FFD166]/15 text-[#FFD166]'
                    : 'border-[#5CE1E6]/25 bg-[#0D1323]/70 text-[#F8FAFC]/75'
                }`}
              >
                🛡️ សុវត្ថិភាព (100/0)
              </button>
            </div>

            <div className="mt-2.5 space-y-2">
              <div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold text-[#4ADE80]">{TIER_META.liquid.label}</span>
                  <span className="font-mono-tabular text-[#F8FAFC]">
                    {tierMix.liquidPct}% · <span className="text-[#5CE1E6]">{formatUSD(aiRec.tierBudgetsKHR.liquid / exchangeRate)}</span>
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={tierMix.liquidPct}
                  onChange={(e) => handleSliderChange('liquidPct', parseInt(e.target.value, 10))}
                  className="soft-slider mt-1 w-full"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold text-[#5CE1E6]">{TIER_META.medium.label}</span>
                  <span className="font-mono-tabular text-[#F8FAFC]">
                    {tierMix.mediumPct}% · <span className="text-[#5CE1E6]">{formatUSD(aiRec.tierBudgetsKHR.medium / exchangeRate)}</span>
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={tierMix.mediumPct}
                  onChange={(e) => handleSliderChange('mediumPct', parseInt(e.target.value, 10))}
                  className="soft-slider mt-1 w-full"
                />
              </div>
            </div>
          </div>

          {/* Right 7 Cols: KPIs & Apply */}
          <div className="flex flex-col justify-between rounded-3xl border border-[#4ADE80]/35 bg-[#0D1323]/80 p-3.5 backdrop-blur-xl lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 text-xs font-bold text-[#4ADE80]">
                <Sparkles className="h-3.5 w-3.5" />
                <span>{aiRec.advisoryTitle}</span>
              </h3>

              <div className="flex items-center gap-2">
                <label className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#5CE1E6]/30 bg-[#1B2744] px-2.5 py-1 text-[11px] text-[#F8FAFC]">
                  <input
                    type="checkbox"
                    checked={autoSyncAi}
                    onChange={onToggleAutoSyncAi}
                    className="accent-[#4ADE80]"
                  />
                  <span>ស្វ័យប្រវត្តិ</span>
                </label>

                <button
                  type="button"
                  onClick={() => {
                    onApplyAiInventory(aiRec.recommendedQtyById);
                    setDecreasedIds([]);
                    setDismissReallocBanner(false);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-all whitespace-nowrap ${
                    hasDiffFromAi
                      ? 'bg-[#4ADE80] text-[#0D1323] hover:bg-[#6EE7B7]'
                      : 'border border-[#4ADE80]/40 bg-[#4ADE80]/15 text-[#4ADE80]'
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>អនុវត្តស្តុក AI</span>
                </button>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-2xl border border-[#5CE1E6]/25 bg-[#1B2744]/65 p-2.5">
                <span className="text-[10px] font-semibold text-[#5CE1E6]">ស្តុកសរុប</span>
                <p className="font-mono-tabular text-sm font-bold text-[#F8FAFC]">
                  {inventoryTotals.totalUnits.toLocaleString()}
                </p>
                <span className="font-mono-tabular text-[10px] text-[#F8FAFC]/65">
                  AI: {aiRec.recommendedTotalUnits.toLocaleString()}
                </span>
              </div>

              <div className="rounded-2xl border border-[#5CE1E6]/25 bg-[#1B2744]/65 p-2.5">
                <span className="text-[10px] font-semibold text-[#5CE1E6]">ថ្លៃដើមសរុប</span>
                <p className="font-mono-tabular text-sm font-bold text-[#F8FAFC]">
                  {formatUSD(inventoryTotals.totalCostKHR / exchangeRate)}
                </p>
                <span className="font-mono-tabular text-[10px] text-[#5CE1E6]">
                  {formatKHR(inventoryTotals.totalCostKHR)}
                </span>
              </div>

              <div className="rounded-2xl border border-[#5CE1E6]/25 bg-[#1B2744]/65 p-2.5">
                <span className="text-[10px] font-semibold text-[#5CE1E6]">ថវិកានៅសល់</span>
                <p
                  className={`font-mono-tabular text-sm font-bold ${
                    inventoryTotals.remainingBudgetKHR >= 0 ? 'text-[#4ADE80]' : 'text-[#FF8FAB]'
                  }`}
                >
                  {formatUSD(inventoryTotals.remainingBudgetKHR / exchangeRate)}
                </p>
                <span className="font-mono-tabular text-[10px] text-[#F8FAFC]/65">
                  /{formatUSD(inputs.availableBudgetUSD)}
                </span>
              </div>

              <div className="rounded-2xl border border-[#4ADE80]/45 bg-[#4ADE80]/12 p-2.5">
                <span className="text-[10px] font-bold text-[#4ADE80]">ចំណេញរំពឹងទុក</span>
                <p className="font-mono-tabular text-sm font-bold text-[#4ADE80]">
                  {formatUSD(inventoryTotals.expectedProfitKHR / exchangeRate)}
                </p>
                <span className="font-mono-tabular text-[10px] text-[#F8FAFC]/80">
                  {formatKHR(inventoryTotals.expectedProfitKHR)}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* AI Smart Remaining-Budget Reallocation Banner (Appears when stock is decreased) */}
        {reallocationProposal && (
          <div className="flex flex-col gap-2 rounded-2xl border-2 border-[#4ADE80]/60 bg-[#4ADE80]/12 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1 font-bold text-[#4ADE80]">
                <Sparkles className="h-4 w-4" />
                <span>
                  AI ណែនាំផ្ទេរថវិកានៅសល់ ({formatUSD(reallocationProposal.remainingBudgetKHR / exchangeRate)})
                </span>
              </span>
              <ArrowRight className="h-3.5 w-3.5 text-[#5CE1E6]" />
              <div className="flex flex-wrap items-center gap-1.5">
                {reallocationProposal.recommendations.map((rec) => (
                  <span
                    key={rec.id}
                    className="rounded-xl border border-[#5CE1E6]/40 bg-[#0D1323]/85 px-2.5 py-0.5 font-mono-tabular text-[11px] font-bold text-[#F8FAFC]"
                  >
                    {rec.name} <strong className="text-[#4ADE80]">+{rec.addQty}</strong> {rec.unitLabel}
                  </span>
                ))}
                <span className="font-mono-tabular text-[11px] font-bold text-[#FFD166]">
                  (+{formatKHR(reallocationProposal.totalAddedProfitKHR)} ចំណេញ)
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleApplyReallocation}
                className="inline-flex items-center gap-1 rounded-xl bg-[#4ADE80] px-3 py-1 text-xs font-bold text-[#0D1323] hover:bg-[#6EE7B7]"
              >
                <Check className="h-3.5 w-3.5" />
                <span>អនុវត្ត AI</span>
              </button>
              <button
                type="button"
                onClick={() => setDismissReallocBanner(true)}
                aria-label="បិទការណែនាំ"
                className="flex h-7 w-7 items-center justify-center rounded-xl border border-[#5CE1E6]/30 bg-[#0D1323]/75 text-[#F8FAFC]/70 hover:text-[#F8FAFC]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Tier Filter Bar + Search Input */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => setTierFilter('all')}
              className={`rounded-xl px-3 py-1 text-xs font-medium whitespace-nowrap ${
                tierFilter === 'all'
                  ? 'bg-[#5CE1E6] font-bold text-[#0D1323]'
                  : 'bg-[#1B2744] text-[#F8FAFC]/80'
              }`}
            >
              ទាំងអស់ ({products.length})
            </button>
            {(['liquid', 'medium'] as LiquidityTier[]).map((t) => {
              const count = products.filter((p) => p.liquidityTier === t).length;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTierFilter(t)}
                  className={`rounded-xl px-3 py-1 text-xs font-medium whitespace-nowrap ${
                    tierFilter === t
                      ? 'bg-[#5CE1E6] font-bold text-[#0D1323]'
                      : 'bg-[#1B2744] text-[#F8FAFC]/80'
                  }`}
                >
                  {TIER_META[t].label} ({count})
                </button>
              );
            })}
          </div>

          <div className="relative flex w-full shrink-0 items-center sm:w-56">
            <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#5CE1E6]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ស្វែងរក..."
              aria-label="ស្វែងរកទំនិញក្នុងស្តុក"
              className="w-full rounded-xl border border-[#5CE1E6]/30 bg-[#0D1323]/85 py-1.5 pr-7 pl-8 text-xs text-[#F8FAFC] placeholder:text-[#5CE1E6]/55 focus:border-[#5CE1E6] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="សម្អាត"
                className="absolute right-2 text-[#F8FAFC]"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>

        {/* Clean Inventory Cards Grid */}
        <div className="soft-scroll grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:min-h-0 lg:flex-1 lg:grid-cols-3 lg:overflow-y-auto lg:pr-1">
          {filteredProducts.map((item) => {
            const sellKHR = getSellingPriceInKHR(item, exchangeRate);
            const unitCostKHR = getEffectiveUnitCostInKHR(
              item,
              profitFactor,
              exchangeRate
            );
            const rowCostKHR = unitCostKHR * item.plannedQty;
            const aiSuggestedQty = aiRec.recommendedQtyById[item.id] ?? 0;
            const isPriceEditing = editingPriceId === item.id;
            const isUnitEditing = editingUnitId === item.id;
            const isDeliveryEditing = editingDeliveryId === item.id;
            const isUrlEditing = editingImageUrlId === item.id;
            const isConfirmingDelete = confirmDeleteId === item.id;
            const deliveryKHR = Math.max(0, item.deliveryDeductionKHR || 0);
            const tierMeta = TIER_META[item.liquidityTier];

            return (
              <div
                key={item.id}
                className="flex flex-col justify-between rounded-2xl border border-[#5CE1E6]/25 bg-[#0D1323]/80 p-3 backdrop-blur-md transition-colors hover:border-[#5CE1E6]/50"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-start gap-2.5">
                    <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-[#5CE1E6]/30 bg-[#1B2744]">
                      <img
                        src={item.imageUrl}
                        alt={item.khmerLabel}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                      {isEditingMode && (
                        <button
                          type="button"
                          onClick={() => {
                            setPendingImageTargetId(item.id);
                            rowImageFileRef.current?.click();
                          }}
                          aria-label={`ប្ដូររូប ${item.name}`}
                          className="absolute inset-0 flex items-center justify-center bg-[#0D1323]/75 text-[#4ADE80]"
                        >
                          <Camera className="h-4 w-4" />
                        </button>
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className={`inline-block h-2 w-2 rounded-full ${tierMeta.bg}`} />
                        <span className={`text-[10px] font-bold ${tierMeta.color}`}>
                          {tierMeta.label}
                        </span>
                      </div>
                      <h4 className="mt-0.5 truncate text-sm font-bold text-[#F8FAFC]">
                        {item.name}
                      </h4>
                      <p className="truncate text-[11px] text-[#F8FAFC]/65">{item.khmerLabel}</p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    {isEditingMode && (
                      <button
                        type="button"
                        onClick={() => {
                          if (isUrlEditing) {
                            setEditingImageUrlId(null);
                          } else {
                            setImageUrlDraft(item.imageUrl.startsWith('data:') ? '' : item.imageUrl);
                            setEditingImageUrlId(item.id);
                          }
                        }}
                        aria-label={`ដាក់ URL រូបភាព ${item.name}`}
                        className="flex h-7 w-7 items-center justify-center rounded-xl border border-[#5CE1E6]/35 bg-[#1B2744] text-[#5CE1E6]"
                      >
                        <Link2 className="h-3.5 w-3.5" />
                      </button>
                    )}

                    {isConfirmingDelete ? (
                      <div className="flex items-center gap-1 rounded-xl border border-[#FF8FAB]/50 bg-[#FF8FAB]/15 px-1.5 py-0.5 text-[10px]">
                        <span className="font-bold text-[#FF8FAB]">លុប?</span>
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteProduct(item.id);
                            setConfirmDeleteId(null);
                          }}
                          aria-label="បញ្ជាក់ការលុប"
                          className="flex h-5 w-5 items-center justify-center rounded-lg bg-[#FF8FAB] text-[#0D1323]"
                        >
                          <Check className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          aria-label="បោះបង់"
                          className="flex h-5 w-5 items-center justify-center rounded-lg bg-[#1B2744] text-[#F8FAFC]"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(item.id)}
                        title="លុប (ទុននឹងផ្ទេរទៅ Liquid ស្វ័យប្រវត្តិ)"
                        aria-label={`លុប ${item.name}`}
                        className="flex h-7 w-7 items-center justify-center rounded-xl border border-[#FF8FAB]/30 bg-[#FF8FAB]/10 text-[#FF8FAB] hover:bg-[#FF8FAB]/25"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {isConfirmingDelete && rowCostKHR > 0 && (
                  <p className="mt-1.5 rounded-lg bg-[#FF8FAB]/10 px-2 py-1 text-[10px] text-[#FFD166]">
                    លុបមុខនេះនឹងផ្ទេរទុន {formatUSD(rowCostKHR / exchangeRate)} ទៅបន្ថែមស្តុក Liquid ស្វ័យប្រវត្តិ។
                  </p>
                )}

                {isEditingMode && isUrlEditing && (
                  <div className="mt-2 flex items-center gap-1 rounded-xl border border-[#5CE1E6]/40 bg-[#1B2744] p-1 text-[11px]">
                    <input
                      type="url"
                      placeholder="https://..."
                      value={imageUrlDraft}
                      onChange={(e) => setImageUrlDraft(e.target.value)}
                      className="min-w-0 flex-1 bg-transparent px-2 py-0.5 text-[#F8FAFC] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (imageUrlDraft.trim()) {
                          onUpdateProduct(item.id, {
                            imageUrl: imageUrlDraft.trim(),
                            isIllustrativeImage: false,
                          });
                        }
                        setEditingImageUrlId(null);
                      }}
                      className="rounded-lg bg-[#4ADE80] px-2 py-0.5 font-bold text-[#0D1323]"
                    >
                      រក្សាទុក
                    </button>
                  </div>
                )}

                <div className="mt-2.5 space-y-2 border-t border-[#5CE1E6]/15 pt-2 text-xs">
                  {/* Selling Price */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#F8FAFC]/70">តម្លៃលក់</span>
                    {isPriceEditing ? (
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min={0}
                          step={item.currency === 'USD' ? 0.5 : 500}
                          autoFocus
                          value={item.priceUndecided ? '' : item.sellingPrice}
                          onChange={(e) => {
                            const raw = e.target.value;
                            if (raw === '' || parseFloat(raw) <= 0) {
                              onUpdatePriceQuick(item.id, 0, true);
                            } else {
                              onUpdatePriceQuick(item.id, parseFloat(raw), false);
                            }
                          }}
                          className="font-mono-tabular w-20 rounded-lg border border-[#5CE1E6]/50 bg-[#1B2744] px-2 py-0.5 text-right text-xs text-[#F8FAFC] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setEditingPriceId(null)}
                          className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#4ADE80] text-[#0D1323]"
                        >
                          <Check className="h-3 w-3" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono-tabular font-bold text-[#F8FAFC]">
                          {item.priceUndecided ? 'មិនទាន់កំណត់' : formatKHR(sellKHR)}
                        </span>
                        <button
                          type="button"
                          onClick={() => setEditingPriceId(item.id)}
                          aria-label={`កែតម្លៃ ${item.name}`}
                          className="flex h-5 w-5 items-center justify-center rounded-md bg-[#1B2744] text-[#5CE1E6]"
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Quantity & Unit */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#5CE1E6]">ស្តុក</span>
                    {isUnitEditing ? (
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min={0}
                          step={1}
                          autoFocus
                          value={item.plannedQty}
                          onChange={(e) =>
                            handleQtyChange(
                              item,
                              parseInt(e.target.value || '0', 10) || 0
                            )
                          }
                          className="font-mono-tabular w-14 rounded-lg border border-[#5CE1E6]/50 bg-[#1B2744] px-1.5 py-0.5 text-right text-xs text-[#F8FAFC] focus:outline-none"
                        />
                        <input
                          type="text"
                          value={item.unitLabel}
                          onChange={(e) =>
                            onUpdateProduct(item.id, { unitLabel: e.target.value })
                          }
                          className="w-12 rounded-lg border border-[#5CE1E6]/50 bg-[#1B2744] px-1 py-0.5 text-center text-xs text-[#F8FAFC] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setEditingUnitId(null)}
                          className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#4ADE80] text-[#0D1323]"
                        >
                          <Check className="h-3 w-3" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleQtyChange(item, item.plannedQty - 5)}
                          aria-label={`បន្ថយស្តុក ${item.name}`}
                          className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#1B2744] text-[#F8FAFC] hover:bg-[#FF8FAB]/25"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="font-mono-tabular min-w-[58px] text-center font-bold text-[#F8FAFC]">
                          {item.plannedQty} {item.unitLabel}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleQtyChange(item, item.plannedQty + 5)}
                          aria-label={`បង្កើនស្តុក ${item.name}`}
                          className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#1B2744] text-[#F8FAFC] hover:bg-[#4ADE80]/25"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingUnitId(item.id)}
                          aria-label={`កែឯកតា ${item.name}`}
                          className="flex h-5 w-5 items-center justify-center rounded-md bg-[#1B2744] text-[#5CE1E6]"
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Delivery Deduction */}
                  {(item.hasDeliveryDeduction || deliveryKHR > 0) && (
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-[#FFD166]/30 bg-[#1B2744]/65 px-2 py-1 text-[11px]">
                      <span className="flex items-center gap-1 text-[#FFD166]">
                        <Truck className="h-3 w-3" />
                        <span>ដឹកជញ្ជូន</span>
                      </span>
                      {isDeliveryEditing ? (
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            min={0}
                            step={100}
                            autoFocus
                            value={deliveryKHR || ''}
                            onChange={(e) =>
                              onUpdateDeliveryDeduction(
                                item.id,
                                Math.max(0, parseFloat(e.target.value) || 0)
                              )
                            }
                            className="font-mono-tabular w-16 rounded-lg bg-[#0D1323] px-1.5 py-0.5 text-right text-[11px] text-[#F8FAFC] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => setEditingDeliveryId(null)}
                            className="flex h-5 w-5 items-center justify-center rounded-md bg-[#FFD166] text-[#0D1323]"
                          >
                            <Check className="h-3 w-3" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1">
                          <span className="font-mono-tabular font-semibold text-[#FFD166]">
                            {deliveryKHR > 0 ? formatKHR(deliveryKHR) : '0៛'}
                          </span>
                          <button
                            type="button"
                            onClick={() => setEditingDeliveryId(item.id)}
                            aria-label={`កែថ្លៃដឹកជញ្ជូន ${item.name}`}
                            className="flex h-5 w-5 items-center justify-center rounded-md bg-[#0D1323] text-[#FFD166]"
                          >
                            <Pencil className="h-2.5 w-2.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Row Total & AI Suggestion */}
                  <div className="flex items-center justify-between border-t border-[#5CE1E6]/15 pt-1.5 text-[11px]">
                    <span className="font-mono-tabular text-[#F8FAFC]/70">
                      ដើម {formatUSD(rowCostKHR / exchangeRate)}
                    </span>

                    {aiSuggestedQty !== item.plannedQty ? (
                      <button
                        type="button"
                        onClick={() => onUpdateProduct(item.id, { plannedQty: aiSuggestedQty })}
                        className="rounded-lg bg-[#4ADE80]/15 px-2 py-0.5 font-mono-tabular font-bold text-[#4ADE80] hover:bg-[#4ADE80] hover:text-[#0D1323]"
                      >
                        AI: {aiSuggestedQty}
                      </button>
                    ) : (
                      <span className="font-semibold text-[#4ADE80]">✓ AI</span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Add New Product Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#070B16]/80 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleCreateProduct}
            className="soft-scroll max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-3xl border-2 border-[#5CE1E6]/45 bg-[#0D1323] p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#F8FAFC]">បន្ថែមទំនិញថ្មី</h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                aria-label="បិទ"
                className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#5CE1E6]/35 bg-[#1B2744] text-[#F8FAFC]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div className="rounded-2xl border border-[#4ADE80]/40 bg-[#1B2744]/65 p-3">
                <input
                  ref={addImageFileRef}
                  type="file"
                  accept="image/*"
                  onChange={handleAddImageFileSelected}
                  className="hidden"
                />
                <div className="flex items-center gap-3">
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#5CE1E6]/35 bg-[#0D1323]">
                    {newImageUrl ? (
                      <img src={newImageUrl} alt="Preview" className="h-full w-full object-cover" />
                    ) : (
                      <Camera className="h-5 w-5 text-[#5CE1E6]/70" />
                    )}
                  </div>
                  <div className="flex flex-1 flex-col gap-1.5">
                    <button
                      type="button"
                      onClick={() => addImageFileRef.current?.click()}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#4ADE80]/60 bg-[#4ADE80]/15 px-3 py-1.5 font-bold text-[#4ADE80]"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      <span>បង្ហោះរូបភាព</span>
                    </button>
                    <input
                      type="url"
                      placeholder="ឬ URL រូបភាព (https://...)"
                      value={newImageUrl.startsWith('data:') ? '' : newImageUrl}
                      onChange={(e) => setNewImageUrl(e.target.value)}
                      className="rounded-xl border border-[#5CE1E6]/30 bg-[#0D1323] px-2.5 py-1 text-[#F8FAFC] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <label className="block font-semibold text-[#5CE1E6]">ឈ្មោះ (ខ្មែរ)*</label>
                  <input
                    type="text"
                    required
                    value={newKhmerName}
                    onChange={(e) => setNewKhmerName(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#5CE1E6]/35 bg-[#1B2744] px-3 py-2 text-[#F8FAFC] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#5CE1E6]">ឈ្មោះ (English)</label>
                  <input
                    type="text"
                    value={newEngName}
                    onChange={(e) => setNewEngName(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#5CE1E6]/35 bg-[#1B2744] px-3 py-2 text-[#F8FAFC] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-[#5CE1E6]">ប្រភេទ</label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as ProductCategory)}
                    className="mt-1 w-full rounded-xl border border-[#5CE1E6]/35 bg-[#1B2744] px-2.5 py-2 text-[#F8FAFC] focus:outline-none"
                  >
                    {PRODUCT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-[#5CE1E6]">កម្រិត (Tier)</label>
                  <select
                    value={newTier}
                    onChange={(e) => setNewTier(e.target.value as LiquidityTier)}
                    className="mt-1 w-full rounded-xl border border-[#5CE1E6]/35 bg-[#1B2744] px-2.5 py-2 text-[#F8FAFC] focus:outline-none"
                  >
                    <option value="liquid">{TIER_META.liquid.label}</option>
                    <option value="medium">{TIER_META.medium.label}</option>
                    <option value="non-liquid">{TIER_META['non-liquid'].label}</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block font-semibold text-[#5CE1E6]">រូបិយប័ណ្ណ</label>
                  <select
                    value={newCurrency}
                    onChange={(e) => setNewCurrency(e.target.value as CurrencyCode)}
                    className="mt-1 w-full rounded-xl border border-[#5CE1E6]/35 bg-[#1B2744] px-2 py-2 text-[#F8FAFC] focus:outline-none"
                  >
                    <option value="KHR">៛</option>
                    <option value="USD">$</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-[#5CE1E6]">តម្លៃលក់</label>
                  <input
                    type="number"
                    min={0}
                    step={newCurrency === 'USD' ? 0.5 : 500}
                    value={newPrice}
                    onChange={(e) => setNewPrice(e.target.value)}
                    className="font-mono-tabular mt-1 w-full rounded-xl border border-[#5CE1E6]/35 bg-[#1B2744] px-2.5 py-2 text-[#F8FAFC] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#5CE1E6]">តម្លៃដើម (៛)</label>
                  <input
                    type="number"
                    min={0}
                    step={100}
                    placeholder="Auto"
                    value={newCustomCostKHR}
                    onChange={(e) => setNewCustomCostKHR(e.target.value)}
                    className="font-mono-tabular mt-1 w-full rounded-xl border border-[#5CE1E6]/35 bg-[#1B2744] px-2.5 py-2 text-[#F8FAFC] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-[#5CE1E6]">ស្តុកដំបូង</label>
                  <input
                    type="number"
                    min={0}
                    value={newQty}
                    onChange={(e) => setNewQty(e.target.value)}
                    className="font-mono-tabular mt-1 w-full rounded-xl border border-[#5CE1E6]/35 bg-[#1B2744] px-3 py-2 text-[#F8FAFC] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#5CE1E6]">ឯកតា</label>
                  <input
                    type="text"
                    value={newUnitLabel}
                    onChange={(e) => setNewUnitLabel(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#5CE1E6]/35 bg-[#1B2744] px-3 py-2 text-[#F8FAFC] focus:outline-none"
                  />
                </div>
              </div>

              <div className="rounded-2xl border border-[#FFD166]/35 bg-[#1B2744]/65 p-2.5">
                <label className="flex cursor-pointer items-center gap-2 font-semibold text-[#FFD166]">
                  <input
                    type="checkbox"
                    checked={newHasDelivery}
                    onChange={(e) => setNewHasDelivery(e.target.checked)}
                    className="accent-[#FFD166]"
                  />
                  <span>មានថ្លៃដឹកជញ្ជូន</span>
                </label>
                {newHasDelivery && (
                  <input
                    type="number"
                    min={0}
                    step={100}
                    placeholder="ថ្លៃដឹកជញ្ជូន (៛)"
                    value={newDeliveryKHR}
                    onChange={(e) => setNewDeliveryKHR(e.target.value)}
                    className="font-mono-tabular mt-2 w-full rounded-xl border border-[#FFD166]/45 bg-[#0D1323] px-3 py-1.5 text-[#F8FAFC] focus:outline-none"
                  />
                )}
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-xl border border-[#5CE1E6]/35 px-4 py-2 text-xs font-semibold text-[#F8FAFC]"
              >
                បោះបង់
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#4ADE80] px-5 py-2 text-xs font-bold text-[#0D1323] hover:bg-[#6EE7B7]"
              >
                បន្ថែម
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
