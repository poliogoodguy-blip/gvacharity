import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckSquare,
  Coins,
  Edit3,
  Minus,
  Pencil,
  Percent,
  Plus,
  RotateCcw,
  Search,
  Square,
  Truck,
  X,
} from 'lucide-react';
import {
  DEFAULT_EXCHANGE_RATE,
  DEFAULT_PROFIT_FACTOR,
  formatKHR,
  formatUSD,
  getOriginalCostInKHR,
  getSellingPriceInKHR,
} from '../../data/presentationData';
import {
  CurrencyCode,
  ProductCategory,
  ProductItem,
  ProfitMode,
  SimpleDecisionInputs,
  TierMix,
} from '../../types/presentation';
import { GoalStrategy } from '../../types/goalProfit';

interface Slide05ProfitProps {
  products: ProductItem[];
  categories: ProductCategory[];
  inputs: SimpleDecisionInputs;
  profitFactor: number;
  exchangeRate: number;
  tierMix: TierMix;
  isEditingMode: boolean;
  goalProfitUSD?: number;
  goalStrategy?: GoalStrategy;
  onToggleEditingMode: () => void;
  onChangeProfitFactor: (val: number) => void;
  onChangeExchangeRate: (rate: number) => void;
  onUpdateOriginalCost: (id: string, costKHR: number | null) => void;
  onUpdateDeliveryDeduction: (id: string, amountKHR: number) => void;
  onBulkProfitMode: (
    ids: string[],
    mode: ProfitMode,
    fixedAmount?: number,
    fixedCurrency?: CurrencyCode
  ) => void;
  onResetSlide05: () => void;
}

export const Slide04FinancialPlanning: React.FC<Slide05ProfitProps> = ({
  products,
  categories,
  profitFactor,
  exchangeRate,
  isEditingMode,
  onToggleEditingMode,
  onChangeProfitFactor,
  onChangeExchangeRate,
  onUpdateOriginalCost,
  onUpdateDeliveryDeduction,
  onBulkProfitMode,
  onResetSlide05,
}) => {
  const [selectedCat, setSelectedCat] = useState<'All' | ProductCategory>('All');
  const [modeFilter, setModeFilter] = useState<'all' | ProfitMode>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [editingDeliveryId, setEditingDeliveryId] = useState<string | null>(null);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkFixedAmount, setBulkFixedAmount] = useState<string>('1500');
  const [bulkFixedCurrency, setBulkFixedCurrency] = useState<CurrencyCode>('KHR');

  const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const statusBadge = useMemo(() => {
    if (profitFactor <= 15) {
      return { text: 'ទាបពេក', cls: 'bg-[#FF8FAB]/15 text-[#FF8FAB] border-[#FF8FAB]/40' };
    }
    if (profitFactor <= 30) {
      return { text: 'មធ្យម', cls: 'bg-[#FFD166]/15 text-[#FFD166] border-[#FFD166]/40' };
    }
    if (profitFactor <= 55) {
      return { text: 'ល្អបំផុត', cls: 'bg-[#4ADE80]/15 text-[#4ADE80] border-[#4ADE80]/40' };
    }
    if (profitFactor <= 75) {
      return { text: 'ចំណេញខ្ពស់', cls: 'bg-[#FFD166]/15 text-[#FFD166] border-[#FFD166]/40' };
    }
    return { text: 'ខ្ពស់ពេក', cls: 'bg-[#FF8FAB]/15 text-[#FF8FAB] border-[#FF8FAB]/40' };
  }, [profitFactor]);

  const pricedProducts = useMemo(
    () => products.filter((p) => !p.priceUndecided),
    [products]
  );

  const modeCounts = useMemo(() => {
    let pct = 0;
    let fixed = 0;
    pricedProducts.forEach((p) => {
      if (p.profitMode === 'fixed') fixed += 1;
      else pct += 1;
    });
    return { pct, fixed };
  }, [pricedProducts]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return pricedProducts.filter((p) => {
      if (selectedCat !== 'All' && p.category !== selectedCat) return false;
      const itemMode: ProfitMode = p.profitMode === 'fixed' ? 'fixed' : 'percentage';
      if (modeFilter !== 'all' && itemMode !== modeFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.khmerLabel.toLowerCase().includes(q)
      );
    });
  }, [pricedProducts, selectedCat, modeFilter, searchQuery]);

  const toggleSelectItem = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const selectAllFiltered = () => {
    const ids = filteredProducts.map((p) => p.id);
    setSelectedIds((prev) => Array.from(new Set([...prev, ...ids])));
  };

  const clearSelection = () => setSelectedIds([]);

  const handleBulkApplyFixed = () => {
    if (selectedIds.length === 0) return;
    const amt = Math.max(0, parseFloat(bulkFixedAmount) || 0);
    onBulkProfitMode(selectedIds, 'fixed', amt, bulkFixedCurrency);
  };

  const handleBulkApplyPercentage = () => {
    if (selectedIds.length === 0) return;
    onBulkProfitMode(selectedIds, 'percentage');
  };

  return (
    <div className="flex min-h-full w-full flex-col px-4 py-4 sm:px-8 lg:h-full lg:justify-center lg:px-10">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 rounded-[2rem] border-2 border-[#5CE1E6]/25 bg-[#121C36]/45 p-4 backdrop-blur-md sm:p-5 lg:h-full lg:max-h-[700px]">
        {/* Clean Header */}
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold text-[#5CE1E6]">០៥ · Profit Margin</p>
            <h2 className="font-display mt-0.5 text-2xl font-bold text-[#F8FAFC] sm:text-3xl">
              អត្រាចំណេញ &amp; <span className="text-[#C4B5FD]">Fix Profit</span>
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isEditingMode && (
              <label className="flex items-center gap-1.5 rounded-2xl border border-[#5CE1E6]/35 bg-[#0D1323]/80 px-3 py-1 text-xs">
                <span className="text-[#5CE1E6]">$1 =</span>
                <input
                  type="number"
                  min={3500}
                  max={4500}
                  step={10}
                  value={exchangeRate}
                  onChange={(e) =>
                    onChangeExchangeRate(
                      Math.max(1000, parseFloat(e.target.value) || DEFAULT_EXCHANGE_RATE)
                    )
                  }
                  className="font-mono-tabular w-16 bg-transparent text-right font-bold text-[#F8FAFC] focus:outline-none"
                />
                <span className="text-[#5CE1E6]">៛</span>
              </label>
            )}

            <button
              type="button"
              onClick={() => {
                onResetSlide05();
                clearSelection();
              }}
              className="inline-flex items-center gap-1.5 rounded-2xl border border-[#5CE1E6]/35 bg-[#1B2744] px-3 py-1.5 text-xs font-semibold text-[#F8FAFC] hover:border-[#5CE1E6] whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5 text-[#5CE1E6]" />
              <span>{DEFAULT_PROFIT_FACTOR}%</span>
            </button>

            {!isEditingMode && (
              <button
                type="button"
                onClick={onToggleEditingMode}
                className="inline-flex items-center gap-1.5 rounded-2xl border border-[#4ADE80]/55 bg-[#4ADE80]/15 px-3 py-1.5 text-xs font-bold text-[#4ADE80] hover:bg-[#4ADE80]/25 whitespace-nowrap"
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>កែតម្លៃដើមពិត</span>
              </button>
            )}
          </div>
        </div>

        {/* Sleek Profit Percentage Control Strip */}
        <div className="rounded-2xl border border-[#5CE1E6]/30 bg-[#1B2744]/65 p-3.5 backdrop-blur-xl">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-[#5CE1E6]">Profit %</span>
              <span className={`rounded-lg border px-2 py-0.5 text-[10px] font-bold ${statusBadge.cls}`}>
                {statusBadge.text}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {[20, 35, 45, 60, 80].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onChangeProfitFactor(preset)}
                  className={`rounded-lg px-2 py-0.5 font-mono-tabular text-[11px] transition-colors ${
                    profitFactor === preset
                      ? 'bg-[#5CE1E6] font-bold text-[#0D1323]'
                      : 'bg-[#0D1323]/80 text-[#5CE1E6] hover:text-[#F8FAFC]'
                  }`}
                >
                  {preset}%
                </button>
              ))}
              <span className="font-mono-tabular ml-2 text-2xl font-bold text-[#4ADE80]">
                {profitFactor}%
              </span>
            </div>
          </div>

          <div className="mt-2 flex items-center gap-3">
            <button
              type="button"
              aria-label="បន្ថយអត្រាចំណេញ"
              onClick={() => onChangeProfitFactor(Math.max(1, profitFactor - 1))}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border border-[#5CE1E6]/30 bg-[#0D1323] text-[#F8FAFC]"
            >
              <Minus className="h-3 w-3" />
            </button>

            <input
              type="range"
              min={1}
              max={100}
              step={1}
              aria-label="កម្រិតអត្រាចំណេញ"
              value={profitFactor}
              onChange={(e) => onChangeProfitFactor(parseInt(e.target.value, 10))}
              className="soft-slider w-full"
            />

            <button
              type="button"
              aria-label="បង្កើនអត្រាចំណេញ"
              onClick={() => onChangeProfitFactor(Math.min(100, profitFactor + 1))}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border border-[#5CE1E6]/30 bg-[#0D1323] text-[#F8FAFC]"
            >
              <Plus className="h-3 w-3" />
            </button>
          </div>
        </div>

        {/* Compact Bulk Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#C4B5FD]/35 bg-[#1B2744]/75 p-2.5">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={selectAllFiltered}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#5CE1E6]/40 bg-[#0D1323]/85 px-2.5 py-1 text-xs font-bold text-[#5CE1E6] hover:bg-[#5CE1E6] hover:text-[#0D1323]"
            >
              <CheckSquare className="h-3.5 w-3.5" />
              <span>ជ្រើសទាំងអស់ ({filteredProducts.length})</span>
            </button>

            {selectedIds.length > 0 && (
              <button
                type="button"
                onClick={clearSelection}
                className="inline-flex items-center gap-1 rounded-xl border border-[#FF8FAB]/40 bg-[#0D1323]/85 px-2.5 py-1 text-xs font-semibold text-[#FF8FAB]"
              >
                <X className="h-3.5 w-3.5" />
                <span>{selectedIds.length}</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={handleBulkApplyPercentage}
              className="inline-flex items-center gap-1 rounded-xl border border-[#4ADE80]/50 bg-[#4ADE80]/15 px-3 py-1 text-xs font-bold text-[#4ADE80] disabled:opacity-40"
            >
              <Percent className="h-3 w-3" />
              <span>{profitFactor}%</span>
            </button>

            <div className="flex items-center gap-1 rounded-xl border border-[#C4B5FD]/50 bg-[#0D1323]/90 p-1">
              <Coins className="ml-1 h-3.5 w-3.5 text-[#C4B5FD]" />
              <input
                type="number"
                min={0}
                step={bulkFixedCurrency === 'USD' ? 0.25 : 500}
                aria-label="Fix Profit ជាក្រុម"
                value={bulkFixedAmount}
                onChange={(e) => setBulkFixedAmount(e.target.value)}
                className="font-mono-tabular w-16 bg-transparent px-1 text-right text-xs font-bold text-[#F8FAFC] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  const nextCur: CurrencyCode = bulkFixedCurrency === 'KHR' ? 'USD' : 'KHR';
                  setBulkFixedCurrency(nextCur);
                  setBulkFixedAmount(nextCur === 'USD' ? '0.50' : '1500');
                }}
                className="rounded-lg bg-[#1B2744] px-2 py-0.5 font-mono-tabular text-[11px] font-bold text-[#FFD166]"
              >
                {bulkFixedCurrency === 'KHR' ? '៛' : '$'}
              </button>
              <button
                type="button"
                disabled={selectedIds.length === 0}
                onClick={handleBulkApplyFixed}
                className="inline-flex items-center gap-1 rounded-lg bg-[#C4B5FD] px-2.5 py-0.5 text-xs font-bold text-[#0D1323] disabled:opacity-40"
              >
                <Check className="h-3 w-3" />
                <span>Fix</span>
              </button>
            </div>
          </div>
        </div>

        {/* Category Filter + Mode Filter + Search */}
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => setSelectedCat('All')}
              className={`rounded-xl px-3 py-1 text-xs font-medium whitespace-nowrap ${
                selectedCat === 'All'
                  ? 'bg-[#5CE1E6] font-bold text-[#0D1323]'
                  : 'bg-[#1B2744] text-[#F8FAFC]/80'
              }`}
            >
              ទាំងអស់ ({pricedProducts.length})
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCat(cat)}
                className={`rounded-xl px-3 py-1 text-xs font-medium whitespace-nowrap ${
                  selectedCat === cat
                    ? 'bg-[#5CE1E6] font-bold text-[#0D1323]'
                    : 'bg-[#1B2744] text-[#F8FAFC]/80'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="flex items-center rounded-xl border border-[#5CE1E6]/30 bg-[#0D1323]/80 p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setModeFilter('all')}
                className={`rounded-lg px-2 py-1 font-semibold ${
                  modeFilter === 'all' ? 'bg-[#5CE1E6] text-[#0D1323]' : 'text-[#F8FAFC]/75'
                }`}
              >
                ទាំងអស់
              </button>
              <button
                type="button"
                onClick={() => setModeFilter('percentage')}
                className={`rounded-lg px-2 py-1 font-semibold ${
                  modeFilter === 'percentage' ? 'bg-[#4ADE80] text-[#0D1323]' : 'text-[#4ADE80]'
                }`}
              >
                % ({modeCounts.pct})
              </button>
              <button
                type="button"
                onClick={() => setModeFilter('fixed')}
                className={`rounded-lg px-2 py-1 font-semibold ${
                  modeFilter === 'fixed' ? 'bg-[#C4B5FD] text-[#0D1323]' : 'text-[#C4B5FD]'
                }`}
              >
                Fix ({modeCounts.fixed})
              </button>
            </div>

            <div className="relative flex w-full items-center sm:w-48">
              <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#5CE1E6]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ស្វែងរក..."
                aria-label="ស្វែងរកទំនិញ"
                className="w-full rounded-xl border border-[#5CE1E6]/30 bg-[#0D1323]/85 py-1 pr-7 pl-8 text-xs text-[#F8FAFC] placeholder:text-[#5CE1E6]/55 focus:border-[#5CE1E6] focus:outline-none"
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
        </div>

        {/* Clean Product Cards Grid */}
        <div className="soft-scroll grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:min-h-0 lg:flex-1 lg:grid-cols-4 lg:overflow-y-auto lg:pr-1">
          {filteredProducts.map((item) => {
            const isSelected = selectedIdSet.has(item.id);
            const itemMode: ProfitMode = item.profitMode === 'fixed' ? 'fixed' : 'percentage';
            const sellKHR = getSellingPriceInKHR(item, exchangeRate);
            const effectiveOriginalKHR = getOriginalCostInKHR(
              item,
              profitFactor,
              exchangeRate
            );
            const deliveryKHR = Math.max(0, item.deliveryDeductionKHR || 0);
            const profitKHR = sellKHR - effectiveOriginalKHR - deliveryKHR;
            const realMarginPct = sellKHR > 0 ? (profitKHR / sellKHR) * 100 : 0;
            const isDeliveryEditing = editingDeliveryId === item.id;

            return (
              <div
                key={item.id}
                className={`flex flex-col justify-between rounded-2xl border p-3 backdrop-blur-md transition-all ${
                  isSelected
                    ? 'border-[#FFD166] bg-[#1B2744]/90'
                    : itemMode === 'fixed'
                    ? 'border-[#C4B5FD]/40 bg-[#0D1323]/80'
                    : 'border-[#5CE1E6]/25 bg-[#0D1323]/75'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-1.5">
                    <button
                      type="button"
                      onClick={() => toggleSelectItem(item.id)}
                      aria-label={`ជ្រើស ${item.name}`}
                      className={`inline-flex items-center gap-1 rounded-lg px-1.5 py-0.5 text-[10px] font-bold ${
                        isSelected ? 'bg-[#FFD166] text-[#0D1323]' : 'bg-[#1B2744] text-[#5CE1E6]'
                      }`}
                    >
                      {isSelected ? <CheckSquare className="h-3 w-3" /> : <Square className="h-3 w-3" />}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (itemMode === 'percentage') {
                          onBulkProfitMode(
                            [item.id],
                            'fixed',
                            item.fixedProfitAmount ?? (parseFloat(bulkFixedAmount) || 1500),
                            item.fixedProfitCurrency ?? bulkFixedCurrency
                          );
                        } else {
                          onBulkProfitMode([item.id], 'percentage');
                        }
                      }}
                      className={`rounded-lg px-2 py-0.5 text-[10px] font-bold ${
                        itemMode === 'fixed'
                          ? 'bg-[#C4B5FD]/25 text-[#C4B5FD]'
                          : 'bg-[#4ADE80]/15 text-[#4ADE80]'
                      }`}
                    >
                      {itemMode === 'fixed' ? 'Fix' : '%'}
                    </button>
                  </div>

                  <h4 className="mt-1.5 truncate text-sm font-bold text-[#F8FAFC]">
                    {item.name}
                  </h4>
                  <p className="truncate text-[11px] text-[#F8FAFC]/65">{item.khmerLabel}</p>
                </div>

                <div className="mt-2 space-y-1.5 border-t border-[#5CE1E6]/15 pt-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[#F8FAFC]/70">តម្លៃលក់</span>
                    <span className="font-mono-tabular font-bold text-[#F8FAFC]">
                      {formatKHR(sellKHR)}
                    </span>
                  </div>

                  {itemMode === 'fixed' && item.customOriginalCostKHR === null && (
                    <div className="flex items-center justify-between gap-1 rounded-xl border border-[#C4B5FD]/35 bg-[#C4B5FD]/10 px-2 py-1 text-[11px]">
                      <span className="font-semibold text-[#C4B5FD]">Fix:</span>
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min={0}
                          step={item.fixedProfitCurrency === 'USD' ? 0.25 : 500}
                          value={item.fixedProfitAmount ?? 0}
                          onChange={(e) =>
                            onBulkProfitMode(
                              [item.id],
                              'fixed',
                              Math.max(0, parseFloat(e.target.value) || 0),
                              item.fixedProfitCurrency ?? 'KHR'
                            )
                          }
                          className="font-mono-tabular w-14 rounded-lg bg-[#0D1323] px-1.5 py-0.5 text-right text-[11px] font-bold text-[#F8FAFC] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const nextCur: CurrencyCode =
                              item.fixedProfitCurrency === 'USD' ? 'KHR' : 'USD';
                            onBulkProfitMode(
                              [item.id],
                              'fixed',
                              nextCur === 'USD' ? 0.5 : 1500,
                              nextCur
                            );
                          }}
                          className="rounded bg-[#1B2744] px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold text-[#FFD166]"
                        >
                          {item.fixedProfitCurrency === 'USD' ? '$' : '៛'}
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between">
                    <span className="text-[#5CE1E6]">
                      {item.customOriginalCostKHR !== null ? 'តម្លៃដើមពិត' : 'តម្លៃដើម'}
                    </span>
                    <span className="font-mono-tabular font-semibold text-[#5CE1E6]">
                      {formatKHR(effectiveOriginalKHR)}
                    </span>
                  </div>

                  {isEditingMode && (
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        min={0}
                        step={100}
                        placeholder="តម្លៃដើមពិត (៛)"
                        value={
                          item.customOriginalCostKHR !== null
                            ? item.customOriginalCostKHR
                            : ''
                        }
                        onChange={(e) => {
                          const raw = e.target.value;
                          onUpdateOriginalCost(
                            item.id,
                            raw === '' ? null : Math.max(0, parseFloat(raw) || 0)
                          );
                        }}
                        className="font-mono-tabular w-full rounded-xl border border-[#5CE1E6]/35 bg-[#1B2744] px-2 py-1 text-right text-[11px] text-[#F8FAFC] focus:outline-none"
                      />
                      <span className="text-[10px] text-[#5CE1E6]">៛</span>
                    </div>
                  )}

                  {(item.hasDeliveryDeduction || deliveryKHR > 0) && (
                    <div className="rounded-xl border border-[#FFD166]/30 bg-[#1B2744]/65 px-2 py-1 text-[11px]">
                      <div className="flex items-center justify-between text-[#FFD166]">
                        <span className="flex items-center gap-1">
                          <Truck className="h-3 w-3" />
                          <span>ដឹកជញ្ជូន</span>
                        </span>
                        <div className="flex items-center gap-1">
                          <span className="font-mono-tabular">-{formatKHR(deliveryKHR)}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setEditingDeliveryId(isDeliveryEditing ? null : item.id)
                            }
                            aria-label={`កែថ្លៃដឹកជញ្ជូន ${item.name}`}
                            className="flex h-4 w-4 items-center justify-center rounded bg-[#0D1323] text-[#FFD166]"
                          >
                            <Pencil className="h-2.5 w-2.5" />
                          </button>
                        </div>
                      </div>
                      {isDeliveryEditing && (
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
                          className="font-mono-tabular mt-1 w-full rounded-lg border border-[#FFD166]/40 bg-[#0D1323] px-2 py-0.5 text-right text-[11px] text-[#F8FAFC] focus:outline-none"
                        />
                      )}
                    </div>
                  )}

                  <div className="flex items-center justify-between border-t border-[#5CE1E6]/15 pt-1.5 font-bold">
                    <span className="text-[#4ADE80]">ចំណេញ ({realMarginPct.toFixed(0)}%)</span>
                    <span
                      className={`font-mono-tabular ${
                        profitKHR >= 0 ? 'text-[#4ADE80]' : 'text-[#FF8FAB]'
                      }`}
                    >
                      {formatKHR(profitKHR)}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
