import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import {
  CATEGORY_LABELS,
  formatKHR,
  formatMoneyPair,
  formatUSD,
  getUnitEconomics,
  POS_CATEGORIES,
} from '../../data/initialCatalog';
import {
  DisplayCurrency,
  PosCategory,
  PosProduct,
} from '../../types/pos';
import { ProductVisual } from './ProductVisual';
import { RepeatButton } from './RepeatButton';

interface InventoryTabProps {
  products: PosProduct[];
  exchangeRate: number;
  displayCurrency: DisplayCurrency;
  searchQuery: string;
  editMode: boolean;
  selectedIds: Set<string>;
  generatingArtId?: string | null;
  onToggleSelect: (id: string) => void;
  onSelectVisible: (ids: string[]) => void;
  onQuickStockDelta: (product: PosProduct, delta: number) => void;
  onSetStock: (productId: string, totalStock: number) => void;
  onSaveProduct: (product: PosProduct) => void;
  onGenerateArt?: (product: PosProduct) => void;
  onAddProduct: () => void;
  onDeleteProduct: (productId: string) => void;
}

export const InventoryTab: React.FC<InventoryTabProps> = ({
  products,
  exchangeRate,
  displayCurrency,
  searchQuery,
  editMode,
  selectedIds,
  generatingArtId,
  onToggleSelect,
  onSelectVisible,
  onQuickStockDelta,
  onSetStock,
  onSaveProduct,
  onGenerateArt,
  onAddProduct,
  onDeleteProduct,
}) => {
  const [selectedCat, setSelectedCat] = useState<'All' | PosCategory>('All');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (selectedCat !== 'All' && p.category !== selectedCat) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.khmerName.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [products, selectedCat, searchQuery]);

  const stats = useMemo(() => {
    let totalUnits = 0;
    let remainingUnits = 0;
    let retailValueKHR = 0;
    let lowOrOut = 0;

    products.forEach((p) => {
      const rem = p.totalStock - p.soldQty;
      totalUnits += p.totalStock;
      remainingUnits += Math.max(0, rem);
      retailValueKHR += p.totalStock * p.priceKHR;
      if (rem <= 10) lowOrOut += 1;
    });

    return { totalUnits, remainingUnits, retailValueKHR, lowOrOut };
  }, [products]);

  const retailPair = formatMoneyPair(
    stats.retailValueKHR,
    exchangeRate,
    displayCurrency
  );

  const visibleIds = filtered.map((p) => p.id);
  const allVisibleSelected =
    visibleIds.length > 0 && visibleIds.every((id) => selectedIds.has(id));

  return (
    <div className="mx-auto w-full max-w-6xl space-y-4">
      {/* Compact Navy Overview Strip */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
        <div className="rounded-2xl border border-[#263B63] bg-[#13203A] p-3 sm:p-4">
          <p className="text-[11px] font-medium text-[#94A3B8]">Stock Left</p>
          <p className="font-mono-tabular mt-0.5 text-xl font-bold text-[#F1F5F9] sm:text-2xl">
            {stats.remainingUnits}
          </p>
          <p className="font-mono-tabular text-[11px] text-[#94A3B8]">
            of {stats.totalUnits} total
          </p>
        </div>

        <div className="rounded-2xl border border-[#263B63] bg-[#13203A] p-3 sm:p-4">
          <p className="text-[11px] font-medium text-[#94A3B8]">Full Value</p>
          <p className="font-mono-tabular mt-0.5 text-lg font-bold text-[#38BDF8] sm:text-2xl">
            {retailPair.main}
          </p>
          <p className="font-mono-tabular text-[11px] text-[#94A3B8]">
            {retailPair.sub}
          </p>
        </div>

        <div className="rounded-2xl border border-[#263B63] bg-[#13203A] p-3 sm:p-4">
          <p className="text-[11px] font-medium text-[#94A3B8]">Low / Out</p>
          <p
            className={`font-mono-tabular mt-0.5 text-xl font-bold sm:text-2xl ${
              stats.lowOrOut > 0 ? 'text-[#FBBF24]' : 'text-[#34D399]'
            }`}
          >
            {stats.lowOrOut}
          </p>
          <p className="text-[11px] text-[#94A3B8]">≤ 10 left</p>
        </div>
      </div>

      {/* Category Filter + Always-Visible Add Product Button */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          <button
            type="button"
            onClick={() => setSelectedCat('All')}
            className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
              selectedCat === 'All'
                ? 'bg-[#38BDF8] text-[#0B1324]'
                : 'border border-[#263B63] bg-[#13203A] text-[#94A3B8] hover:text-[#F1F5F9]'
            }`}
          >
            All ({products.length})
          </button>
          {POS_CATEGORIES.map((cat) => {
            const count = products.filter((p) => p.category === cat).length;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCat(cat)}
                className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
                  selectedCat === cat
                    ? 'bg-[#38BDF8] text-[#0B1324]'
                    : 'border border-[#263B63] bg-[#13203A] text-[#94A3B8] hover:text-[#F1F5F9]'
                }`}
              >
                {CATEGORY_LABELS[cat].en} ({count})
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          {editMode && (
            <button
              type="button"
              onClick={() =>
                onSelectVisible(allVisibleSelected ? [] : visibleIds)
              }
              className="rounded-xl border border-[#263B63] bg-[#13203A] px-3 py-2 text-xs font-semibold text-[#F1F5F9] hover:bg-[#1B2C4D]"
            >
              {allVisibleSelected ? 'Clear All' : 'Select All'}
            </button>
          )}
          <button
            type="button"
            onClick={onAddProduct}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#38BDF8] px-3.5 py-2 text-xs font-semibold text-[#0B1324] whitespace-nowrap hover:bg-[#7DD3FC]"
          >
            <Plus className="h-4 w-4" />
            <span>Add Product</span>
          </button>
        </div>
      </div>

      {/* Visual Stock Cards Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#263B63] bg-[#13203A] p-10 text-center text-sm text-[#94A3B8]">
          No items match your search.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => (
            <StockCard
              key={item.id}
              item={item}
              exchangeRate={exchangeRate}
              displayCurrency={displayCurrency}
              editMode={editMode}
              isSelected={selectedIds.has(item.id)}
              isGeneratingArt={generatingArtId === item.id}
              onToggleSelect={() => onToggleSelect(item.id)}
              onQuickStockDelta={(delta) => onQuickStockDelta(item, delta)}
              onSetStock={(val) => onSetStock(item.id, val)}
              onSaveProduct={onSaveProduct}
              onGenerateArt={onGenerateArt ? () => onGenerateArt(item) : undefined}
              onDeleteProduct={() => onDeleteProduct(item.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
};

interface StockCardProps {
  item: PosProduct;
  exchangeRate: number;
  displayCurrency: DisplayCurrency;
  editMode: boolean;
  isSelected: boolean;
  isGeneratingArt?: boolean;
  onToggleSelect: () => void;
  onQuickStockDelta: (delta: number) => void;
  onSetStock: (totalStock: number) => void;
  onSaveProduct: (product: PosProduct) => void;
  onGenerateArt?: () => void;
  onDeleteProduct: () => void;
}

const StockCard: React.FC<StockCardProps> = ({
  item,
  exchangeRate,
  displayCurrency,
  editMode,
  isSelected,
  isGeneratingArt = false,
  onToggleSelect,
  onQuickStockDelta,
  onSetStock,
  onSaveProduct,
  onGenerateArt,
  onDeleteProduct,
}) => {
  const [stockDraft, setStockDraft] = useState(String(item.totalStock));
  const [pendingDelta, setPendingDelta] = useState(0);
  const pendingDeltaRef = useRef(0);
  const econ = getUnitEconomics(item);
  const [nameDraft, setNameDraft] = useState(item.name);
  const [origDraft, setOrigDraft] = useState(String(Math.round(econ.unitCostKHR)));
  const [priceDraft, setPriceDraft] = useState(String(item.priceKHR));
  const [profitDraft, setProfitDraft] = useState(String(Math.round(econ.effectivePct)));

  useEffect(() => {
    setStockDraft(String(Math.max(0, item.totalStock + pendingDelta)));
  }, [item.totalStock, pendingDelta]);

  useEffect(() => {
    const latestEcon = getUnitEconomics(item);
    setNameDraft(item.name);
    setOrigDraft(String(Math.round(latestEcon.unitCostKHR)));
    setPriceDraft(String(item.priceKHR));
    setProfitDraft(String(Math.round(latestEcon.effectivePct)));
  }, [item.name, item.priceKHR, item.costKHR, item.fixedProfitKHR, item.profitPct]);

  const commitOrigPrice = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) {
      if (item.costKHR !== null) {
        onSaveProduct({ ...item, costKHR: null, fixedProfitKHR: null });
      }
      return;
    }
    const num = Math.max(0, Math.round(parseFloat(trimmed) || 0));
    setOrigDraft(String(num));
    const currentCost = Math.round(getUnitEconomics(item).unitCostKHR);
    if (num !== currentCost || item.costKHR === null) {
      const nextPct =
        item.priceKHR > 0
          ? Math.max(0, Math.min(100, Math.round(((item.priceKHR - num) / item.priceKHR) * 1000) / 10))
          : 0;
      onSaveProduct({
        ...item,
        costKHR: num,
        fixedProfitKHR: null,
        profitPct: nextPct,
      });
    }
  };

  const applyStockStep = (delta: number) => {
    const nextTotal = Math.max(
      0,
      Math.min(100000, item.totalStock + pendingDeltaRef.current + delta)
    );
    const actualDelta = nextTotal - item.totalStock;
    if (actualDelta === pendingDeltaRef.current) return;
    pendingDeltaRef.current = actualDelta;
    setPendingDelta(actualDelta);
  };

  const flushStockDelta = () => {
    const delta = pendingDeltaRef.current;
    if (delta !== 0) {
      pendingDeltaRef.current = 0;
      setPendingDelta(0);
      onQuickStockDelta(delta);
    }
  };

  const numericStock = Math.max(0, Math.round(parseFloat(stockDraft) || 0));
  const currentStock = numericStock - item.soldQty;
  const pricePair = formatMoneyPair(item.priceKHR, exchangeRate, displayCurrency);
  const isOut = currentStock <= 0;
  const isLow = currentStock > 0 && currentStock <= 10;

  const commitStock = (val: number) => {
    const clean = Math.max(0, Math.min(100000, Math.round(val)));
    setStockDraft(String(clean));
    if (clean !== item.totalStock) {
      onSetStock(clean);
    }
  };

  return (
    <div
      className={`relative flex flex-col overflow-hidden rounded-2xl border bg-[#13203A] p-3 transition-colors ${
        editMode && isSelected
          ? 'border-[#38BDF8] ring-2 ring-[#38BDF8]/30'
          : 'border-[#263B63]'
      }`}
    >
      {/* Multi-select checkbox in Edit Mode */}
      {editMode && (
        <div className="mb-2 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onToggleSelect}
            aria-label={`Select ${item.name}`}
            className={`flex h-7 items-center gap-1.5 rounded-lg px-2 text-[11px] font-semibold transition-colors ${
              isSelected
                ? 'bg-[#38BDF8] text-[#0B1324]'
                : 'border border-[#263B63] bg-[#0B1324] text-[#94A3B8]'
            }`}
          >
            <Check
              className={`h-3.5 w-3.5 ${isSelected ? 'opacity-100' : 'opacity-30'}`}
            />
            <span>{isSelected ? 'Selected' : 'Select'}</span>
          </button>

          <button
            type="button"
            onClick={onDeleteProduct}
            aria-label={`Delete ${item.name}`}
            className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FB7185]/15 text-[#FB7185] hover:bg-[#FB7185] hover:text-[#0B1324]"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Top Row: Cozy Art Thumbnail + Product Info */}
      <div className="flex items-center gap-3">
        <div className="w-28 shrink-0">
          <ProductVisual
            product={item}
            aspectClass="aspect-[4/3]"
            editMode={editMode}
            onChangePhoto={(dataUrl) => onSaveProduct({ ...item, imageUrl: dataUrl })}
            onGenerateArt={onGenerateArt}
            isGeneratingArt={isGeneratingArt}
          />
        </div>

        <div className="min-w-0 flex-1">
          {!editMode ? (
            <>
              <span
                className={`font-mono-tabular inline-block rounded-lg px-2 py-0.5 text-[11px] font-bold ${
                  isOut
                    ? 'bg-[#FB7185]/20 text-[#FB7185]'
                    : isLow
                    ? 'bg-[#FBBF24]/20 text-[#FBBF24]'
                    : 'bg-[#34D399]/18 text-[#34D399]'
                }`}
              >
                {currentStock} left
              </span>
              <h3 className="mt-1 truncate text-base font-semibold text-[#F1F5F9]">
                {item.name}
              </h3>
              <p className="font-mono-tabular text-xs text-[#94A3B8]">
                <span className="font-semibold text-[#38BDF8]">
                  {item.priceLabel || pricePair.main}
                </span>
                {' · '}
                {formatUSD(item.priceKHR / exchangeRate)}
              </p>
              <p className="font-mono-tabular mt-0.5 text-[11px] text-[#34D399]">
                +{formatKHR(econ.unitProfitKHR)} ({Math.round(econ.effectivePct)}%)
              </p>
            </>
          ) : (
            <div className="space-y-1.5">
              <input
                type="text"
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                onBlur={() => {
                  const trimmed = nameDraft.trim();
                  if (trimmed && trimmed !== item.name) {
                    onSaveProduct({ ...item, name: trimmed });
                  }
                }}
                aria-label="Edit product name"
                className="w-full rounded-lg border border-[#263B63] bg-[#0B1324] px-2 py-1 text-xs font-semibold text-[#F1F5F9] focus:border-[#38BDF8] focus:outline-none"
              />
              <div className="grid grid-cols-3 gap-1">
                <label className="block">
                  <span className="text-[9px] text-[#94A3B8]">Orig ៛</span>
                  <input
                    type="number"
                    min={0}
                    step={100}
                    value={origDraft}
                    onChange={(e) => setOrigDraft(e.target.value)}
                    onBlur={() => commitOrigPrice(origDraft)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                    }}
                    aria-label="Edit original price in KHR"
                    className="font-mono-tabular w-full rounded-lg border border-[#263B63] bg-[#0B1324] px-1.5 py-1 text-[11px] font-semibold text-[#FBBF24]"
                  />
                </label>
                <label className="block">
                  <span className="text-[9px] text-[#94A3B8]">Sell ៛</span>
                  <input
                    type="number"
                    min={0}
                    step={100}
                    value={priceDraft}
                    onChange={(e) => setPriceDraft(e.target.value)}
                    onBlur={() => {
                      const num = Math.max(0, Math.round(parseFloat(priceDraft) || 0));
                      if (num !== item.priceKHR) {
                        const keepPlus = item.priceLabel.includes('+');
                        onSaveProduct({
                          ...item,
                          priceKHR: num,
                          priceLabel: keepPlus ? `${formatKHR(num)}+` : formatKHR(num),
                        });
                      }
                    }}
                    aria-label="Edit price in KHR"
                    className="font-mono-tabular w-full rounded-lg border border-[#263B63] bg-[#0B1324] px-1.5 py-1 text-[11px] font-semibold text-[#38BDF8]"
                  />
                </label>
                <label className="block">
                  <span className="text-[9px] text-[#94A3B8]">Profit %</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={profitDraft}
                    onChange={(e) => setProfitDraft(e.target.value)}
                    onBlur={() => {
                      const num = Math.max(0, Math.min(100, parseFloat(profitDraft) || 0));
                      if (num !== Math.round(econ.effectivePct)) {
                        onSaveProduct({
                          ...item,
                          profitPct: num,
                          costKHR: null,
                          fixedProfitKHR: null,
                        });
                      }
                    }}
                    aria-label="Edit profit percent"
                    className="font-mono-tabular w-full rounded-lg border border-[#263B63] bg-[#0B1324] px-1.5 py-1 text-[11px] font-semibold text-[#34D399]"
                  />
                </label>
              </div>
              <select
                value={item.category}
                onChange={(e) =>
                  onSaveProduct({
                    ...item,
                    category: e.target.value as PosCategory,
                  })
                }
                aria-label="Edit category"
                className="w-full rounded-lg border border-[#263B63] bg-[#0B1324] px-2 py-1 text-[11px] text-[#F1F5F9]"
              >
                {POS_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      {/* Super Clear Beginner-Friendly Original Price + Total Stock Controls */}
      <div className="mt-3 space-y-2 border-t border-[#263B63]/70 pt-3">
        <div className="grid grid-cols-2 gap-2">
          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-medium text-[#94A3B8]">
              Original Price (៛)
            </span>
            <input
              type="number"
              min={0}
              step={100}
              value={origDraft}
              onChange={(e) => setOrigDraft(e.target.value)}
              onBlur={() => commitOrigPrice(origDraft)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
              }}
              aria-label={`Original price for ${item.name}`}
              className="font-mono-tabular w-full rounded-xl border border-[#263B63] bg-[#0B1324] px-2.5 py-1.5 text-center text-sm font-bold text-[#FBBF24] focus:border-[#FBBF24] focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-medium text-[#94A3B8]">
              Total Stock ({item.unitLabel})
            </span>
            <input
              type="number"
              min={0}
              value={stockDraft}
              onChange={(e) => setStockDraft(e.target.value)}
              onBlur={() => commitStock(parseFloat(stockDraft) || 0)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
              }}
              aria-label={`Total stock for ${item.name}`}
              className="font-mono-tabular w-full rounded-xl border border-[#263B63] bg-[#0B1324] px-2.5 py-1.5 text-center text-sm font-bold text-[#F1F5F9] focus:border-[#38BDF8] focus:outline-none"
            />
          </label>
        </div>

        <div className="grid grid-cols-6 gap-1.5">
          {[-10, -5, -1].map((delta) => (
            <RepeatButton
              key={delta}
              disabled={numericStock <= 0}
              onStep={() => applyStockStep(delta)}
              onRelease={flushStockDelta}
              aria-label={`Hold or tap to change stock by ${delta} for ${item.name}`}
              className="flex h-10 items-center justify-center rounded-xl bg-[#FB7185]/14 font-mono-tabular text-xs font-bold text-[#FB7185] transition-colors hover:bg-[#FB7185] hover:text-[#0B1324] active:scale-95 disabled:opacity-35"
            >
              {delta}
            </RepeatButton>
          ))}
          {[1, 5, 10].map((delta) => (
            <RepeatButton
              key={delta}
              onStep={() => applyStockStep(delta)}
              onRelease={flushStockDelta}
              aria-label={`Hold or tap to change stock by +${delta} for ${item.name}`}
              className="flex h-10 items-center justify-center rounded-xl bg-[#34D399]/16 font-mono-tabular text-xs font-bold text-[#34D399] transition-colors hover:bg-[#34D399] hover:text-[#0B1324] active:scale-95"
            >
              +{delta}
            </RepeatButton>
          ))}
        </div>
      </div>
    </div>
  );
};
