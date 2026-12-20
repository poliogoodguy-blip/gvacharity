import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Minus, Plus, StickyNote, Trash2, X } from 'lucide-react';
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
  ShiftNote,
} from '../../types/pos';
import { ProductVisual } from './ProductVisual';
import { RepeatButton } from './RepeatButton';

interface SalesTabProps {
  products: PosProduct[];
  notes: ShiftNote[];
  exchangeRate: number;
  displayCurrency: DisplayCurrency;
  extraExpensesKHR: number;
  tipKHR: number;
  searchQuery: string;
  editMode: boolean;
  selectedIds: Set<string>;
  generatingArtId?: string | null;
  onToggleSelect: (id: string) => void;
  onSelectVisible: (ids: string[]) => void;
  onSoldDelta: (product: PosProduct, delta: number) => void;
  onSaveProduct: (product: PosProduct) => void;
  onGenerateArt?: (product: PosProduct) => void;
  onAddProduct: () => void;
  onDeleteProduct: (productId: string) => void;
  onUpdateExtraExpenses: (amountKHR: number) => void;
  onTipDelta: (deltaKHR: number) => void;
  onSetTip: (amountKHR: number) => void;
  onAddNote: (text: string) => void;
  onDeleteNote: (noteId: string) => void;
}

export const SalesTab: React.FC<SalesTabProps> = ({
  products,
  notes,
  exchangeRate,
  displayCurrency,
  extraExpensesKHR,
  tipKHR,
  searchQuery,
  editMode,
  selectedIds,
  generatingArtId,
  onToggleSelect,
  onSelectVisible,
  onSoldDelta,
  onSaveProduct,
  onGenerateArt,
  onAddProduct,
  onDeleteProduct,
  onUpdateExtraExpenses,
  onTipDelta,
  onSetTip,
  onAddNote,
  onDeleteNote,
}) => {
  const [selectedCat, setSelectedCat] = useState<'All' | PosCategory>('All');
  const [expenseDraft, setExpenseDraft] = useState(
    extraExpensesKHR > 0 ? String(extraExpensesKHR) : ''
  );
  const [tipDraft, setTipDraft] = useState(tipKHR > 0 ? String(tipKHR) : '');
  const [showNotes, setShowNotes] = useState(false);
  const [noteDraft, setNoteDraft] = useState('');

  useEffect(() => {
    setExpenseDraft(extraExpensesKHR > 0 ? String(extraExpensesKHR) : '');
  }, [extraExpensesKHR]);

  useEffect(() => {
    setTipDraft(tipKHR > 0 ? String(tipKHR) : '');
  }, [tipKHR]);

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

  const totals = useMemo(() => {
    let soldUnits = 0;
    let remainingUnits = 0;
    let productRevenueKHR = 0;
    let grossProfitKHR = 0;

    products.forEach((p) => {
      soldUnits += p.soldQty;
      remainingUnits += Math.max(0, p.totalStock - p.soldQty);
      productRevenueKHR += p.soldQty * p.priceKHR;
      const econ = getUnitEconomics(p);
      grossProfitKHR += p.soldQty * econ.unitProfitKHR;
    });

    const revenueKHR = productRevenueKHR + tipKHR;
    const netProfitKHR = grossProfitKHR + tipKHR - extraExpensesKHR;
    return { soldUnits, remainingUnits, revenueKHR, netProfitKHR };
  }, [products, tipKHR, extraExpensesKHR]);

  const commitExpense = () => {
    const num = Math.max(0, Math.round(parseFloat(expenseDraft) || 0));
    setExpenseDraft(num > 0 ? String(num) : '');
    if (num !== extraExpensesKHR) onUpdateExtraExpenses(num);
  };

  const commitTip = () => {
    const num = Math.max(0, Math.round(parseFloat(tipDraft) || 0));
    setTipDraft(num > 0 ? String(num) : '');
    if (num !== tipKHR) onSetTip(num);
  };

  const revPair = formatMoneyPair(totals.revenueKHR, exchangeRate, displayCurrency);
  const netPair = formatMoneyPair(totals.netProfitKHR, exchangeRate, displayCurrency);
  const tipPair = formatMoneyPair(tipKHR, exchangeRate, displayCurrency);
  const visibleIds = filtered.map((p) => p.id);
  const allVisibleSelected =
    visibleIds.length > 0 && visibleIds.every((id) => selectedIds.has(id));

  return (
    <div className="mx-auto w-full max-w-6xl space-y-4">
      {/* Compact Navy KPI Strip */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
        <div className="rounded-2xl border border-[#263B63] bg-[#13203A] p-3 sm:p-4">
          <p className="text-[11px] font-medium text-[#94A3B8]">Sold Today</p>
          <p className="font-mono-tabular mt-0.5 text-xl font-bold text-[#F1F5F9] sm:text-2xl">
            {totals.soldUnits}
          </p>
          <p className="font-mono-tabular text-[11px] text-[#94A3B8]">
            {totals.remainingUnits} left
          </p>
        </div>

        <div className="rounded-2xl border border-[#263B63] bg-[#13203A] p-3 sm:p-4">
          <p className="text-[11px] font-medium text-[#94A3B8]">Revenue</p>
          <p className="font-mono-tabular mt-0.5 text-lg font-bold text-[#38BDF8] sm:text-2xl">
            {revPair.main}
          </p>
          <p className="font-mono-tabular text-[11px] text-[#94A3B8]">
            {revPair.sub}
          </p>
        </div>

        <div className="rounded-2xl border border-[#263B63] bg-[#13203A] p-3 sm:p-4">
          <p className="text-[11px] font-medium text-[#94A3B8]">Profit</p>
          <p
            className={`font-mono-tabular mt-0.5 text-lg font-bold sm:text-2xl ${
              totals.netProfitKHR >= 0 ? 'text-[#34D399]' : 'text-[#FB7185]'
            }`}
          >
            {netPair.main}
          </p>
          <p className="font-mono-tabular text-[11px] text-[#94A3B8]">
            {netPair.sub}
          </p>
        </div>

        <div className="rounded-2xl border border-[#263B63] bg-[#13203A] p-3 sm:p-4">
          <p className="text-[11px] font-medium text-[#94A3B8]">Expenses (៛)</p>
          <input
            type="number"
            min={0}
            step={500}
            value={expenseDraft}
            placeholder="0"
            onChange={(e) => setExpenseDraft(e.target.value)}
            onBlur={commitExpense}
            onKeyDown={(e) => {
              if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
            }}
            aria-label="Extra expenses in KHR"
            className="font-mono-tabular mt-0.5 w-full rounded-lg border border-[#263B63] bg-[#0B1324] px-2 py-1 text-base font-bold text-[#F1F5F9] placeholder:text-[#64748B] focus:border-[#38BDF8] focus:outline-none"
          />
        </div>
      </div>

      {/* Top Tip Quick-Add Bar (Sales only — no stock) */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#263B63] bg-[#13203A] px-3.5 py-2.5 sm:px-4">
        <div className="flex items-baseline gap-2.5">
          <span className="text-xs font-semibold text-[#FBBF24]">Tip</span>
          {editMode ? (
            <input
              type="number"
              min={0}
              step={100}
              value={tipDraft}
              placeholder="0"
              onChange={(e) => setTipDraft(e.target.value)}
              onBlur={commitTip}
              onKeyDown={(e) => {
                if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
              }}
              aria-label="Tip total in KHR"
              className="font-mono-tabular w-24 rounded-lg border border-[#263B63] bg-[#0B1324] px-2 py-1 text-sm font-bold text-[#FBBF24] placeholder:text-[#64748B] focus:border-[#38BDF8] focus:outline-none"
            />
          ) : (
            <span className="font-mono-tabular text-sm font-bold text-[#F1F5F9] sm:text-base">
              {tipPair.main}{' '}
              <span className="text-xs font-normal text-[#94A3B8]">
                · {tipPair.sub}
              </span>
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {[100, 500, 1000, 4000].map((amt) => (
            <button
              key={amt}
              type="button"
              onClick={() => onTipDelta(amt)}
              className="font-mono-tabular h-9 rounded-xl bg-[#FBBF24]/15 px-3 text-xs font-bold text-[#FBBF24] whitespace-nowrap transition-colors hover:bg-[#FBBF24] hover:text-[#0B1324] active:scale-95"
            >
              +{amt}
            </button>
          ))}
          {tipKHR > 0 && (
            <button
              type="button"
              onClick={() => onTipDelta(-100)}
              aria-label="Subtract 100 Riel from Tip"
              className="font-mono-tabular flex h-9 items-center justify-center rounded-xl border border-[#263B63] bg-[#0B1324] px-2.5 text-xs font-semibold text-[#94A3B8] hover:text-[#F1F5F9] active:scale-95"
            >
              -100
            </button>
          )}
        </div>
      </div>

      {/* Category Filter + Notes / Edit Helpers */}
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
          {POS_CATEGORIES.map((cat) => (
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
              {CATEGORY_LABELS[cat].en}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {editMode && (
            <>
              <button
                type="button"
                onClick={() =>
                  onSelectVisible(allVisibleSelected ? [] : visibleIds)
                }
                className="rounded-xl border border-[#263B63] bg-[#13203A] px-3 py-2 text-xs font-semibold text-[#F1F5F9]"
              >
                {allVisibleSelected ? 'Clear All' : 'Select All'}
              </button>
              <button
                type="button"
                onClick={onAddProduct}
                className="inline-flex items-center gap-1 rounded-xl bg-[#38BDF8] px-3 py-2 text-xs font-semibold text-[#0B1324]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setShowNotes(true)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#263B63] bg-[#13203A] px-3.5 py-2 text-xs font-semibold text-[#F1F5F9] whitespace-nowrap hover:bg-[#1B2C4D]"
          >
            <StickyNote className="h-3.5 w-3.5 text-[#38BDF8]" />
            <span>Notes ({notes.length})</span>
          </button>
        </div>
      </div>

      {/* Big Image Tap-to-Sell POS Cards */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#263B63] bg-[#13203A] p-10 text-center text-sm text-[#94A3B8]">
          No items match your search.
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {filtered.map((item) => (
            <SalesCard
              key={item.id}
              item={item}
              exchangeRate={exchangeRate}
              displayCurrency={displayCurrency}
              editMode={editMode}
              isSelected={selectedIds.has(item.id)}
              isGeneratingArt={generatingArtId === item.id}
              onToggleSelect={() => onToggleSelect(item.id)}
              onSoldDelta={(delta) => onSoldDelta(item, delta)}
              onSaveProduct={onSaveProduct}
              onGenerateArt={onGenerateArt ? () => onGenerateArt(item) : undefined}
              onDeleteProduct={() => onDeleteProduct(item.id)}
            />
          ))}
        </div>
      )}

      {/* Team Shift Notes Modal */}
      {showNotes && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#060C18]/70 p-4 backdrop-blur-sm"
          onClick={() => setShowNotes(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-[#263B63] bg-[#13203A] p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#F1F5F9]">
                Shared Shift Notes
              </h2>
              <button
                type="button"
                onClick={() => setShowNotes(false)}
                aria-label="Close notes"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#94A3B8] hover:bg-[#1B2C4D] hover:text-[#F1F5F9]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!noteDraft.trim()) return;
                onAddNote(noteDraft.trim());
                setNoteDraft('');
              }}
              className="mt-3 flex gap-2"
            >
              <input
                type="text"
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                placeholder="Write a quick note..."
                className="flex-1 rounded-xl border border-[#263B63] bg-[#0B1324] px-3 py-2 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:border-[#38BDF8] focus:outline-none"
              />
              <button
                type="submit"
                disabled={!noteDraft.trim()}
                className="rounded-xl bg-[#38BDF8] px-4 py-2 text-sm font-semibold text-[#0B1324] hover:bg-[#7DD3FC] disabled:opacity-40"
              >
                Add
              </button>
            </form>

            <div className="mt-4 max-h-64 space-y-2 overflow-y-auto">
              {notes.length === 0 ? (
                <p className="py-6 text-center text-sm text-[#94A3B8]">
                  No notes yet.
                </p>
              ) : (
                notes.map((n) => (
                  <div
                    key={n.id}
                    className="flex items-start justify-between gap-3 rounded-xl border border-[#263B63] bg-[#0B1324] px-3.5 py-2.5 text-sm"
                  >
                    <div className="min-w-0">
                      <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                        {n.timeLabel}
                      </span>
                      <p className="mt-0.5 break-words text-[#F1F5F9]">
                        {n.text}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteNote(n.id)}
                      aria-label="Delete note"
                      className="shrink-0 p-1 text-[#94A3B8] hover:text-[#FB7185]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

interface SalesCardProps {
  item: PosProduct;
  exchangeRate: number;
  displayCurrency: DisplayCurrency;
  editMode: boolean;
  isSelected: boolean;
  isGeneratingArt?: boolean;
  onToggleSelect: () => void;
  onSoldDelta: (delta: number) => void;
  onSaveProduct: (product: PosProduct) => void;
  onGenerateArt?: () => void;
  onDeleteProduct: () => void;
}

const SalesCard: React.FC<SalesCardProps> = ({
  item,
  exchangeRate,
  displayCurrency,
  editMode,
  isSelected,
  isGeneratingArt = false,
  onToggleSelect,
  onSoldDelta,
  onSaveProduct,
  onGenerateArt,
  onDeleteProduct,
}) => {
  const econ = getUnitEconomics(item);
  const [nameDraft, setNameDraft] = useState(item.name);
  const [origDraft, setOrigDraft] = useState(String(Math.round(econ.unitCostKHR)));
  const [priceDraft, setPriceDraft] = useState(String(item.priceKHR));
  const [pendingSold, setPendingSold] = useState(0);
  const pendingSoldRef = useRef(0);

  useEffect(() => {
    const latestEcon = getUnitEconomics(item);
    setNameDraft(item.name);
    setOrigDraft(String(Math.round(latestEcon.unitCostKHR)));
    setPriceDraft(String(item.priceKHR));
  }, [item.name, item.priceKHR, item.costKHR, item.fixedProfitKHR, item.profitPct]);

  const applySoldStep = (delta: number) => {
    const nextSold = Math.max(0, item.soldQty + pendingSoldRef.current + delta);
    const actualDelta = nextSold - item.soldQty;
    if (actualDelta === pendingSoldRef.current) return;
    pendingSoldRef.current = actualDelta;
    setPendingSold(actualDelta);
  };

  const flushSoldDelta = () => {
    const delta = pendingSoldRef.current;
    if (delta !== 0) {
      pendingSoldRef.current = 0;
      setPendingSold(0);
      onSoldDelta(delta);
    }
  };

  const displayedSold = Math.max(0, item.soldQty + pendingSold);
  const currentStock = item.totalStock - displayedSold;
  const pricePair = formatMoneyPair(item.priceKHR, exchangeRate, displayCurrency);
  const isOut = currentStock <= 0;
  const isLow = currentStock > 0 && currentStock <= 10;

  return (
    <div
      className={`flex flex-col overflow-hidden rounded-2xl border bg-[#13203A] p-2.5 transition-colors sm:p-3 ${
        editMode && isSelected
          ? 'border-[#38BDF8] ring-2 ring-[#38BDF8]/30'
          : 'border-[#263B63]'
      }`}
    >
      {editMode && (
        <div className="mb-2 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onToggleSelect}
            className={`flex h-7 items-center gap-1.5 rounded-lg px-2 text-[11px] font-semibold ${
              isSelected
                ? 'bg-[#38BDF8] text-[#0B1324]'
                : 'border border-[#263B63] bg-[#0B1324] text-[#94A3B8]'
            }`}
          >
            <Check className={`h-3.5 w-3.5 ${isSelected ? 'opacity-100' : 'opacity-30'}`} />
            <span>{isSelected ? 'Selected' : 'Select'}</span>
          </button>
          <button
            type="button"
            onClick={onDeleteProduct}
            aria-label={`Delete ${item.name}`}
            className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FB7185]/15 text-[#FB7185]"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Tappable Product Image -> Instantly logs +1 Sale in normal mode! */}
      {editMode ? (
        <div className="relative block w-full overflow-hidden rounded-xl text-left">
          <ProductVisual
            product={item}
            aspectClass="aspect-[4/3]"
            editMode={editMode}
            onChangePhoto={(dataUrl) => onSaveProduct({ ...item, imageUrl: dataUrl })}
            onGenerateArt={onGenerateArt}
            isGeneratingArt={isGeneratingArt}
          />
          <span
            className={`font-mono-tabular pointer-events-none absolute top-2 right-2 rounded-lg px-2 py-0.5 text-xs font-bold ${
              isOut
                ? 'bg-[#FB7185] text-[#0B1324]'
                : isLow
                ? 'bg-[#FBBF24] text-[#0B1324]'
                : 'bg-[#0B1324]/90 text-[#34D399]'
            }`}
          >
            {currentStock <= 0 ? 'Out' : `${currentStock} left`}
          </span>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => onSoldDelta(1)}
          aria-label={`Tap to sell 1 ${item.name}`}
          className="relative block w-full cursor-pointer overflow-hidden rounded-xl text-left active:opacity-90"
        >
          <ProductVisual
            product={item}
            aspectClass="aspect-[4/3]"
            editMode={false}
          />

          <span
            className={`font-mono-tabular pointer-events-none absolute top-2 right-2 rounded-lg px-2 py-0.5 text-xs font-bold ${
              isOut
                ? 'bg-[#FB7185] text-[#0B1324]'
                : isLow
                ? 'bg-[#FBBF24] text-[#0B1324]'
                : 'bg-[#0B1324]/90 text-[#34D399]'
            }`}
          >
            {currentStock <= 0 ? 'Out' : `${currentStock} left`}
          </span>

          {displayedSold > 0 && (
            <span className="font-mono-tabular pointer-events-none absolute bottom-2 left-2 rounded-lg bg-[#38BDF8] px-2 py-0.5 text-xs font-bold text-[#0B1324]">
              {displayedSold} sold
            </span>
          )}
        </button>
      )}

      {/* Small product name + price under the image (or inline edit fields!) */}
      {!editMode ? (
        <>
          <div className="mt-2 text-center">
            <h3 className="truncate text-sm font-semibold text-[#F1F5F9]">
              {item.name}
            </h3>
            <p className="font-mono-tabular text-xs text-[#94A3B8]">
              <span className="font-semibold text-[#38BDF8]">
                {item.priceLabel || pricePair.main}
              </span>
              {' · '}
              {formatUSD(item.priceKHR / exchangeRate)}
            </p>
          </div>

          <div className="mt-2.5 grid grid-cols-3 gap-1.5">
            <RepeatButton
              disabled={displayedSold <= 0}
              onStep={() => applySoldStep(-1)}
              onRelease={flushSoldDelta}
              aria-label={`Hold or tap to remove 1 sold ${item.name}`}
              className="flex h-10 items-center justify-center rounded-xl bg-[#1B2C4D] text-[#F1F5F9] active:bg-[#263B63] disabled:opacity-35"
            >
              <Minus className="h-4 w-4" />
            </RepeatButton>
            <RepeatButton
              onStep={() => applySoldStep(1)}
              onRelease={flushSoldDelta}
              aria-label={`Hold or tap to sell 1 ${item.name}`}
              className="flex h-10 items-center justify-center rounded-xl bg-[#38BDF8] font-mono-tabular text-sm font-bold text-[#0B1324] active:bg-[#7DD3FC]"
            >
              +1
            </RepeatButton>
            <RepeatButton
              onStep={() => applySoldStep(5)}
              onRelease={flushSoldDelta}
              aria-label={`Hold or tap to sell 5 ${item.name}`}
              className="flex h-10 items-center justify-center rounded-xl bg-[#34D399]/18 font-mono-tabular text-xs font-bold text-[#34D399] active:bg-[#34D399] active:text-[#0B1324]"
            >
              +5
            </RepeatButton>
          </div>
        </>
      ) : (
        <div className="mt-2.5 space-y-1.5">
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
            className="w-full rounded-lg border border-[#263B63] bg-[#0B1324] px-2.5 py-1.5 text-xs font-semibold text-[#F1F5F9] focus:border-[#38BDF8] focus:outline-none"
          />
          <div className="grid grid-cols-2 gap-1.5">
            <label className="block">
              <span className="text-[10px] text-[#94A3B8]">Orig ៛</span>
              <input
                type="number"
                min={0}
                step={100}
                value={origDraft}
                onChange={(e) => setOrigDraft(e.target.value)}
                onBlur={() => {
                  const num = Math.max(0, Math.round(parseFloat(origDraft) || 0));
                  setOrigDraft(String(num));
                  const currentCost = Math.round(getUnitEconomics(item).unitCostKHR);
                  if (num !== currentCost || item.costKHR === null) {
                    const nextPct =
                      item.priceKHR > 0
                        ? Math.max(
                            0,
                            Math.min(100, Math.round(((item.priceKHR - num) / item.priceKHR) * 1000) / 10)
                          )
                        : 0;
                    onSaveProduct({
                      ...item,
                      costKHR: num,
                      fixedProfitKHR: null,
                      profitPct: nextPct,
                    });
                  }
                }}
                aria-label="Original price in KHR"
                className="font-mono-tabular w-full rounded-lg border border-[#263B63] bg-[#0B1324] px-2 py-1 text-xs font-semibold text-[#FBBF24]"
              />
            </label>
            <label className="block">
              <span className="text-[10px] text-[#94A3B8]">Sell ៛</span>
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
                    const currentCost = Math.round(getUnitEconomics(item).unitCostKHR);
                    const nextPct =
                      num > 0
                        ? Math.max(
                            0,
                            Math.min(100, Math.round(((num - currentCost) / num) * 1000) / 10)
                          )
                        : 0;
                    onSaveProduct({
                      ...item,
                      priceKHR: num,
                      priceLabel: keepPlus ? `${formatKHR(num)}+` : formatKHR(num),
                      costKHR: item.costKHR ?? currentCost,
                      fixedProfitKHR: null,
                      profitPct: nextPct,
                    });
                  }
                }}
                aria-label="Selling price in KHR"
                className="font-mono-tabular w-full rounded-lg border border-[#263B63] bg-[#0B1324] px-2 py-1 text-xs font-semibold text-[#38BDF8]"
              />
            </label>
          </div>
          <p className="font-mono-tabular text-[10px] text-[#34D399]">
            Auto Profit: +{formatKHR(econ.unitProfitKHR)}
          </p>
          <select
            value={item.category}
            onChange={(e) =>
              onSaveProduct({
                ...item,
                category: e.target.value as PosCategory,
              })
            }
            aria-label={`Category for ${item.name}`}
            className="w-full rounded-lg border border-[#263B63] bg-[#0B1324] px-2 py-1 text-xs text-[#F1F5F9]"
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
  );
};
