import React, { useMemo, useState } from 'react';
import {
  ClipboardCheck,
  Minus,
  Plus,
  RotateCcw,
  Search,
  StickyNote,
  Trash2,
  X,
} from 'lucide-react';
import {
  formatKHR,
  formatUSD,
  getEffectiveUnitCostInKHR,
  getSellingPriceInKHR,
  PRODUCT_CATEGORIES,
} from '../../data/presentationData';
import {
  ActualProductRecord,
  ActualsState,
  ProductCategory,
  ProductItem,
} from '../../types/presentation';

interface Slide07ActualsProps {
  products: ProductItem[];
  actuals: ActualsState;
  profitFactor: number;
  exchangeRate: number;
  onUpdateActualRecord: (
    productId: string,
    patch: Partial<ActualProductRecord>
  ) => void;
  onUpdateExtraExpenses: (amountKHR: number) => void;
  onAddActualNote: (text: string) => void;
  onDeleteActualNote: (noteId: string) => void;
  onResetActuals: () => void;
}

export const Slide07Actuals: React.FC<Slide07ActualsProps> = ({
  products,
  actuals,
  profitFactor,
  exchangeRate,
  onUpdateActualRecord,
  onUpdateExtraExpenses,
  onAddActualNote,
  onDeleteActualNote,
  onResetActuals,
}) => {
  const [selectedCat, setSelectedCat] = useState<'All' | ProductCategory>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [noteDraft, setNoteDraft] = useState<string>('');
  const [showNotesModal, setShowNotesModal] = useState<boolean>(false);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (selectedCat !== 'All' && p.category !== selectedCat) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.khmerLabel.toLowerCase().includes(q)
      );
    });
  }, [products, selectedCat, searchQuery]);

  const summary = useMemo(() => {
    let totalPlannedUnits = 0;
    let totalSoldUnits = 0;
    let totalRemainingUnits = 0;
    let totalActualRevenueKHR = 0;
    let totalActualCostKHR = 0;

    products.forEach((p) => {
      const rec = actuals.recordsById[p.id];
      const soldQty = Math.max(0, rec?.soldQty ?? 0);
      const plannedQty = Math.max(0, p.plannedQty);
      const remainingQty = Math.max(0, plannedQty - soldQty);

      const unitSellKHR =
        rec?.actualPriceKHR !== null && rec?.actualPriceKHR !== undefined
          ? rec.actualPriceKHR
          : getSellingPriceInKHR(p, exchangeRate);
      const unitCostKHR =
        rec?.actualCostKHR !== null && rec?.actualCostKHR !== undefined
          ? rec.actualCostKHR
          : getEffectiveUnitCostInKHR(p, profitFactor, exchangeRate);

      totalPlannedUnits += plannedQty;
      totalSoldUnits += soldQty;
      totalRemainingUnits += remainingQty;
      totalActualRevenueKHR += soldQty * unitSellKHR;
      totalActualCostKHR += soldQty * unitCostKHR;
    });

    const extraExpensesKHR = Math.max(0, actuals.extraExpensesKHR || 0);
    const netProfitKHR = totalActualRevenueKHR - totalActualCostKHR - extraExpensesKHR;

    return {
      totalPlannedUnits,
      totalSoldUnits,
      totalRemainingUnits,
      totalActualRevenueKHR,
      totalActualCostKHR,
      extraExpensesKHR,
      netProfitKHR,
    };
  }, [products, actuals, profitFactor, exchangeRate]);

  const handleSubmitNote = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = noteDraft.trim();
    if (!trimmed) return;
    onAddActualNote(trimmed);
    setNoteDraft('');
  };

  return (
    <div className="flex min-h-full w-full flex-col px-4 py-4 sm:px-8 lg:h-full lg:justify-center lg:px-10">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 rounded-[2rem] border-2 border-[#5CE1E6]/25 bg-[#121C36]/45 p-4 backdrop-blur-md sm:p-5 lg:h-full lg:max-h-[700px]">
        {/* Header */}
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold text-[#5CE1E6]">០៧ · ជាក់ស្ដែង</p>
            <h2 className="font-display mt-0.5 text-2xl font-bold text-[#F8FAFC]">
              កត់ត្រាការលក់ និងស្តុកនៅសល់ជាក់ស្ដែង
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Extra Actual Expenses Input */}
            <label className="flex items-center gap-1.5 rounded-2xl border border-[#FFD166]/35 bg-[#0D1323]/80 px-3 py-1.5 text-xs">
              <span className="font-semibold text-[#FFD166]">ចំណាយបន្ថែម៖</span>
              <input
                type="number"
                min={0}
                step={500}
                placeholder="0"
                value={actuals.extraExpensesKHR || ''}
                onChange={(e) =>
                  onUpdateExtraExpenses(Math.max(0, parseFloat(e.target.value) || 0))
                }
                className="font-mono-tabular w-20 bg-transparent text-right font-bold text-[#F8FAFC] focus:outline-none"
              />
              <span className="text-[#FFD166]">៛</span>
            </label>

            <button
              type="button"
              onClick={() => setShowNotesModal(true)}
              className="inline-flex items-center gap-1.5 rounded-2xl border border-[#5CE1E6]/40 bg-[#1B2744] px-3 py-1.5 text-xs font-bold text-[#5CE1E6] hover:border-[#5CE1E6]"
            >
              <StickyNote className="h-3.5 w-3.5" />
              <span>កំណត់ត្រា ({actuals.notes.length})</span>
            </button>

            <button
              type="button"
              onClick={onResetActuals}
              title="សម្អាតទិន្នន័យជាក់ស្ដែង"
              aria-label="កំណត់ឡើងវិញ"
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#5CE1E6]/35 bg-[#1B2744] text-[#5CE1E6] hover:border-[#FF8FAB] hover:text-[#FF8FAB]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* 4 Compact Live Actuals KPIs */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-2xl border border-[#5CE1E6]/30 bg-[#0D1323]/80 p-3">
            <span className="text-[11px] font-semibold text-[#5CE1E6]">លក់បានសរុប</span>
            <p className="font-mono-tabular mt-0.5 text-lg font-bold text-[#F8FAFC]">
              {summary.totalSoldUnits.toLocaleString()}{' '}
              <span className="text-xs font-normal text-[#5CE1E6]">
                / {summary.totalPlannedUnits.toLocaleString()}
              </span>
            </p>
          </div>

          <div className="rounded-2xl border border-[#FFD166]/30 bg-[#0D1323]/80 p-3">
            <span className="text-[11px] font-semibold text-[#FFD166]">ស្តុកនៅសល់</span>
            <p className="font-mono-tabular mt-0.5 text-lg font-bold text-[#FFD166]">
              {summary.totalRemainingUnits.toLocaleString()}{' '}
              <span className="text-xs font-normal text-[#F8FAFC]/70">ឯកតា</span>
            </p>
          </div>

          <div className="rounded-2xl border border-[#5CE1E6]/30 bg-[#0D1323]/80 p-3">
            <span className="text-[11px] font-semibold text-[#5CE1E6]">ចំណូលជាក់ស្ដែង</span>
            <p className="font-mono-tabular mt-0.5 text-lg font-bold text-[#F8FAFC]">
              {formatKHR(summary.totalActualRevenueKHR)}
            </p>
            <span className="font-mono-tabular text-[10px] text-[#5CE1E6]">
              {formatUSD(summary.totalActualRevenueKHR / exchangeRate)}
            </span>
          </div>

          <div className="rounded-2xl border border-[#4ADE80]/45 bg-[#4ADE80]/12 p-3">
            <span className="text-[11px] font-bold text-[#4ADE80]">ចំណេញសុទ្ធជាក់ស្ដែង</span>
            <p
              className={`font-mono-tabular mt-0.5 text-lg font-bold ${
                summary.netProfitKHR >= 0 ? 'text-[#4ADE80]' : 'text-[#FF8FAB]'
              }`}
            >
              {formatKHR(summary.netProfitKHR)}
            </p>
            <span className="font-mono-tabular text-[10px] text-[#F8FAFC]/80">
              {formatUSD(summary.netProfitKHR / exchangeRate)}
            </span>
          </div>
        </div>

        {/* Category Filter & Search */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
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
              ទាំងអស់ ({products.length})
            </button>
            {PRODUCT_CATEGORIES.map((cat) => (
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

          <div className="relative flex w-full shrink-0 items-center sm:w-56">
            <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#5CE1E6]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ស្វែងរក..."
              aria-label="ស្វែងរកទំនិញ"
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

        {/* Per-Product Actual Sales & Remaining Stock Grid */}
        <div className="soft-scroll grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:min-h-0 lg:flex-1 lg:grid-cols-3 lg:overflow-y-auto lg:pr-1">
          {filteredProducts.map((item) => {
            const rec = actuals.recordsById[item.id];
            const soldQty = Math.max(0, rec?.soldQty ?? 0);
            const plannedQty = Math.max(0, item.plannedQty);
            const remainingQty = plannedQty - soldQty;
            const unitSellKHR =
              rec?.actualPriceKHR !== null && rec?.actualPriceKHR !== undefined
                ? rec.actualPriceKHR
                : getSellingPriceInKHR(item, exchangeRate);
            const unitCostKHR =
              rec?.actualCostKHR !== null && rec?.actualCostKHR !== undefined
                ? rec.actualCostKHR
                : getEffectiveUnitCostInKHR(item, profitFactor, exchangeRate);

            const itemRevenueKHR = soldQty * unitSellKHR;
            const itemProfitKHR = soldQty * (unitSellKHR - unitCostKHR);

            return (
              <div
                key={item.id}
                className="flex flex-col justify-between rounded-2xl border border-[#5CE1E6]/25 bg-[#0D1323]/85 p-3"
              >
                {/* Top: Name & Remaining Badge */}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h4 className="truncate text-sm font-bold text-[#F8FAFC]">
                      {item.name}
                    </h4>
                    <p className="truncate text-[11px] text-[#F8FAFC]/65">
                      {item.khmerLabel} · ស្តុកដើម{' '}
                      <strong className="font-mono-tabular text-[#5CE1E6]">
                        {plannedQty} {item.unitLabel}
                      </strong>
                    </p>
                  </div>

                  <span
                    className={`shrink-0 rounded-xl px-2.5 py-0.5 font-mono-tabular text-[11px] font-bold ${
                      remainingQty <= 0
                        ? 'bg-[#FF8FAB]/20 text-[#FF8FAB]'
                        : remainingQty <= 10
                        ? 'bg-[#FFD166]/20 text-[#FFD166]'
                        : 'bg-[#4ADE80]/15 text-[#4ADE80]'
                    }`}
                  >
                    {remainingQty <= 0
                      ? remainingQty === 0
                        ? 'អស់ស្តុក (0)'
                        : `លក់លើស (+${Math.abs(remainingQty)})`
                      : `សល់ ${remainingQty}`}
                  </span>
                </div>

                {/* Middle: Sold Quantity Controls */}
                <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[#5CE1E6]/15 pt-2 text-xs">
                  <span className="font-semibold text-[#5CE1E6]">លក់បាន៖</span>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateActualRecord(item.id, {
                          soldQty: Math.max(0, soldQty - 1),
                        })
                      }
                      aria-label={`បន្ថយចំនួនលក់ ${item.name}`}
                      className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#1B2744] text-[#F8FAFC] hover:bg-[#FF8FAB]/25"
                    >
                      <Minus className="h-3 w-3" />
                    </button>

                    <input
                      type="number"
                      min={0}
                      value={soldQty}
                      onChange={(e) =>
                        onUpdateActualRecord(item.id, {
                          soldQty: Math.max(0, parseInt(e.target.value || '0', 10) || 0),
                        })
                      }
                      aria-label={`ចំនួនលក់បាន ${item.name}`}
                      className="font-mono-tabular w-14 rounded-lg border border-[#5CE1E6]/35 bg-[#1B2744] py-1 text-center text-xs font-bold text-[#F8FAFC] focus:border-[#4ADE80] focus:outline-none"
                    />

                    <button
                      type="button"
                      onClick={() =>
                        onUpdateActualRecord(item.id, { soldQty: soldQty + 1 })
                      }
                      aria-label={`បន្ថែម ១ ${item.name}`}
                      className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#1B2744] text-[#F8FAFC] hover:bg-[#4ADE80]/25"
                    >
                      <Plus className="h-3 w-3" />
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onUpdateActualRecord(item.id, { soldQty: soldQty + 5 })
                      }
                      className="rounded-lg border border-[#4ADE80]/40 bg-[#4ADE80]/15 px-2 py-1 font-mono-tabular text-[11px] font-bold text-[#4ADE80] hover:bg-[#4ADE80] hover:text-[#0D1323]"
                    >
                      +5
                    </button>
                  </div>
                </div>

                {/* Actual Revenue & Profit + Quick Note */}
                <div className="mt-2 space-y-1.5 border-t border-[#5CE1E6]/15 pt-2 text-[11px]">
                  <div className="flex items-center justify-between">
                    <span className="text-[#F8FAFC]/70">
                      ចំណូល៖{' '}
                      <strong className="font-mono-tabular text-[#F8FAFC]">
                        {formatKHR(itemRevenueKHR)}
                      </strong>
                    </span>
                    <span className="text-[#4ADE80]">
                      ចំណេញ៖{' '}
                      <strong className="font-mono-tabular">
                        {formatKHR(itemProfitKHR)}
                      </strong>
                    </span>
                  </div>

                  <input
                    type="text"
                    placeholder="កំណត់ត្រាខ្លី (ឧ. អស់មុនម៉ោង)..."
                    value={rec?.note ?? ''}
                    onChange={(e) =>
                      onUpdateActualRecord(item.id, { note: e.target.value })
                    }
                    className="w-full rounded-lg border border-[#5CE1E6]/20 bg-[#1B2744]/50 px-2.5 py-1 text-[11px] text-[#F8FAFC] placeholder:text-[#5CE1E6]/45 focus:border-[#5CE1E6] focus:outline-none"
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Actual Event Notes Modal */}
      {showNotesModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#070B16]/80 p-4 backdrop-blur-sm"
          onClick={() => setShowNotesModal(false)}
        >
          <div
            className="w-full max-w-lg rounded-3xl border-2 border-[#5CE1E6]/45 bg-[#0D1323] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ClipboardCheck className="h-5 w-5 text-[#4ADE80]" />
                <h3 className="text-base font-bold text-[#F8FAFC]">
                  កំណត់ត្រាហេតុការណ៍ជាក់ស្ដែង
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowNotesModal(false)}
                aria-label="បិទ"
                className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#5CE1E6]/35 bg-[#1B2744] text-[#F8FAFC]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitNote} className="mt-3 flex gap-2">
              <input
                type="text"
                placeholder="សរសេរកំណត់ត្រាជាក់ស្ដែង..."
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                className="flex-1 rounded-xl border border-[#5CE1E6]/35 bg-[#1B2744] px-3 py-2 text-xs text-[#F8FAFC] placeholder:text-[#5CE1E6]/50 focus:border-[#4ADE80] focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-xl bg-[#4ADE80] px-4 py-2 text-xs font-bold text-[#0D1323] hover:bg-[#6EE7B7]"
              >
                បន្ថែម
              </button>
            </form>

            <div className="soft-scroll mt-3 max-h-64 space-y-2 overflow-y-auto">
              {actuals.notes.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#F8FAFC]/60">
                  មិនទាន់មានកំណត់ត្រាទេ។
                </p>
              ) : (
                actuals.notes.map((n) => (
                  <div
                    key={n.id}
                    className="flex items-start justify-between gap-2 rounded-xl border border-[#5CE1E6]/25 bg-[#1B2744]/70 px-3 py-2 text-xs"
                  >
                    <div>
                      <span className="font-mono-tabular text-[10px] font-bold text-[#5CE1E6]">
                        {n.timeLabel}
                      </span>
                      <p className="text-[#F8FAFC]">{n.text}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteActualNote(n.id)}
                      aria-label="លុបកំណត់ត្រា"
                      className="text-[#FF8FAB] hover:text-[#FF8FAB]/80"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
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
