import React, { useEffect, useMemo, useState } from 'react';
import { Lock, SlidersHorizontal, X } from 'lucide-react';
import {
  DEFAULT_GOAL_PROFIT_SHARE_PCT,
  formatKHR,
  formatMoneyPair,
  formatUSD,
  getUnitEconomics,
} from '../../data/initialCatalog';
import { PosProduct, StoreConfig } from '../../types/pos';
import { ProductVisual } from './ProductVisual';

interface ReportTabProps {
  products: PosProduct[];
  config: StoreConfig;
  editMode: boolean;
  autoSyncActive?: boolean;
  googleSheetsSlot?: React.ReactNode;
  onPatchConfig: (patch: Partial<StoreConfig>) => void;
  onResetSales: () => void;
  onRestoreCatalog: () => void;
}

const EVENT_DAYS = [
  { label: 'Mon', shortDate: '21', dayOfMonth: 21 },
  { label: 'Tue', shortDate: '22', dayOfMonth: 22 },
  { label: 'Wed', shortDate: '23', dayOfMonth: 23 },
] as const;

const OPEN_HOUR = 7;
const OPEN_MIN = 30;
const CLOSE_HOUR = 16;
const CLOSE_MIN = 0;

function getTimeOfDayPeriod(hour24: number): 'Morning' | 'Noon' | 'Afternoon' | 'Evening' {
  if (hour24 >= 5 && hour24 < 12) return 'Morning';
  if (hour24 === 12) return 'Noon';
  if (hour24 >= 13 && hour24 < 18) return 'Afternoon';
  return 'Evening';
}

function formatNormalClockParts(date: Date): { timeText: string; ampm: string } {
  const h24 = date.getHours();
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  const m = String(date.getMinutes()).padStart(2, '0');
  const s = String(date.getSeconds()).padStart(2, '0');
  const ampm = h24 >= 12 ? 'PM' : 'AM';
  return { timeText: `${h12}:${m}:${s}`, ampm };
}

function formatDurationCompact(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h ${mins}m`;
  if (hours > 0) return `${hours}h ${mins}m`;
  const secs = totalSec % 60;
  return `${mins}m ${String(secs).padStart(2, '0')}s`;
}

function getStallScheduleState(nowMs: number) {
  const now = new Date(nowMs);
  const year = 2026;
  const month = 11; // December (0-indexed)

  let isOpen = false;
  let activeDayNum: number | null = null;
  let currentWindowEndMs = 0;
  let shiftProgressPct = 0;
  let nextOpenMs: number | null = null;
  let nextOpenLabel = '';
  let elapsedOpenHours = 0;

  for (const d of EVENT_DAYS) {
    const start = new Date(year, month, d.dayOfMonth, OPEN_HOUR, OPEN_MIN, 0, 0).getTime();
    const end = new Date(year, month, d.dayOfMonth, CLOSE_HOUR, CLOSE_MIN, 0, 0).getTime();

    if (nowMs >= start && nowMs < end) {
      isOpen = true;
      activeDayNum = d.dayOfMonth;
      currentWindowEndMs = end;
      shiftProgressPct = Math.min(100, Math.max(0, ((nowMs - start) / (end - start)) * 100));
      elapsedOpenHours += (nowMs - start) / 3600000;
    } else if (nowMs >= end) {
      elapsedOpenHours += (end - start) / 3600000;
    } else if (nowMs < start && nextOpenMs === null) {
      nextOpenMs = start;
      const isSameCalDay =
        now.getFullYear() === year &&
        now.getMonth() === month &&
        now.getDate() === d.dayOfMonth;
      const isTomorrow =
        now.getFullYear() === year &&
        now.getMonth() === month &&
        now.getDate() + 1 === d.dayOfMonth;
      nextOpenLabel = isSameCalDay
        ? 'today at 7:30 AM'
        : isTomorrow
        ? 'tomorrow at 7:30 AM'
        : `${d.label} Dec ${d.shortDate} · 7:30 AM`;
    }
  }

  const period = getTimeOfDayPeriod(now.getHours());
  const clock = formatNormalClockParts(now);
  const dateLabel = now.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

  return {
    clock,
    period,
    dateLabel,
    isOpen,
    activeDayNum,
    timeLeftTodayMs: isOpen ? Math.max(0, currentWindowEndMs - nowMs) : 0,
    shiftProgressPct,
    nextOpenMs,
    nextOpenLabel,
    timeUntilOpenMs: nextOpenMs ? Math.max(0, nextOpenMs - nowMs) : 0,
    elapsedOpenHours,
    eventEnded: !isOpen && nextOpenMs === null,
  };
}

export const ReportTab: React.FC<ReportTabProps> = ({
  products,
  config,
  editMode,
  autoSyncActive = false,
  googleSheetsSlot,
  onPatchConfig,
  onResetSales,
  onRestoreCatalog,
}) => {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [showSheetsModal, setShowSheetsModal] = useState(false);
  const [showSheetAuth, setShowSheetAuth] = useState(false);
  const [sheetPwdDraft, setSheetPwdDraft] = useState('');
  const [sheetPwdError, setSheetPwdError] = useState('');
  const [confirmAction, setConfirmAction] = useState<'sales' | 'catalog' | null>(null);
  const [goalDraft, setGoalDraft] = useState<string>(
    config.goalRevenueKHR > 0 ? String(config.goalRevenueKHR) : ''
  );
  const [goalProfitPctDraft, setGoalProfitPctDraft] = useState<string>(
    String(config.goalProfitSharePct ?? DEFAULT_GOAL_PROFIT_SHARE_PCT)
  );
  const [rateDraft, setRateDraft] = useState<string>(String(config.exchangeRate));

  useEffect(() => {
    setGoalDraft(config.goalRevenueKHR > 0 ? String(config.goalRevenueKHR) : '');
  }, [config.goalRevenueKHR]);

  useEffect(() => {
    setGoalProfitPctDraft(
      String(config.goalProfitSharePct ?? DEFAULT_GOAL_PROFIT_SHARE_PCT)
    );
  }, [config.goalProfitSharePct]);

  useEffect(() => {
    setRateDraft(String(config.exchangeRate));
  }, [config.exchangeRate]);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const schedule = useMemo(() => getStallScheduleState(nowMs), [nowMs]);

  const metrics = useMemo(() => {
    let totalStock = 0;
    let totalSold = 0;
    let expectedRevKHR = 0;
    let fullStockProfitKHR = 0;
    let actualProductRevKHR = 0;
    let actualGrossProfitKHR = 0;
    let topItem: PosProduct | null = null;

    products.forEach((p) => {
      totalStock += p.totalStock;
      totalSold += p.soldQty;
      expectedRevKHR += p.totalStock * p.priceKHR;
      actualProductRevKHR += p.soldQty * p.priceKHR;
      const econ = getUnitEconomics(p);
      fullStockProfitKHR += p.totalStock * econ.unitProfitKHR;
      actualGrossProfitKHR += p.soldQty * econ.unitProfitKHR;
      if (!topItem || p.soldQty > topItem.soldQty) topItem = p;
    });

    const tipKHR = config.tipKHR ?? 0;
    const actualRevKHR = actualProductRevKHR + tipKHR;
    const targetRevKHR =
      config.goalRevenueKHR > 0 ? config.goalRevenueKHR : expectedRevKHR;
    const targetProfitPct = Math.max(
      0,
      Math.min(100, config.goalProfitSharePct ?? DEFAULT_GOAL_PROFIT_SHARE_PCT)
    );
    const expectedProfitKHR = Math.round(fullStockProfitKHR * (targetProfitPct / 100));
    const actualNetProfitKHR =
      actualGrossProfitKHR + tipKHR - config.extraExpensesKHR;
    const profitGapKHR = Math.max(0, expectedProfitKHR - actualNetProfitKHR);
    const revGapKHR = Math.max(0, targetRevKHR - actualRevKHR);
    const revProgressPct =
      targetRevKHR > 0 ? Math.min(100, (actualRevKHR / targetRevKHR) * 100) : 0;
    const profitProgressPct =
      expectedProfitKHR > 0
        ? Math.min(100, Math.max(0, (actualNetProfitKHR / expectedProfitKHR) * 100))
        : 0;
    const unitsPerHour =
      schedule.elapsedOpenHours >= 0.05
        ? totalSold / schedule.elapsedOpenHours
        : 0;

    return {
      totalStock,
      totalSold,
      remainingUnits: Math.max(0, totalStock - totalSold),
      expectedRevKHR,
      targetRevKHR,
      actualProductRevKHR,
      actualRevKHR,
      revGapKHR,
      targetProfitPct,
      fullStockProfitKHR,
      expectedProfitKHR,
      actualNetProfitKHR,
      profitGapKHR,
      revProgressPct,
      profitProgressPct,
      tipKHR,
      topItem:
        topItem && (topItem as PosProduct).soldQty > 0
          ? (topItem as PosProduct)
          : null,
      unitsPerHour,
    };
  }, [
    products,
    config.goalRevenueKHR,
    config.goalProfitSharePct,
    config.extraExpensesKHR,
    config.tipKHR,
    schedule.elapsedOpenHours,
  ]);

  const revPair = formatMoneyPair(
    metrics.actualRevKHR,
    config.exchangeRate,
    config.displayCurrency
  );
  const targetPair = formatMoneyPair(
    metrics.targetRevKHR,
    config.exchangeRate,
    config.displayCurrency
  );
  const profitPair = formatMoneyPair(
    metrics.actualNetProfitKHR,
    config.exchangeRate,
    config.displayCurrency
  );
  const expectedProfitPair = formatMoneyPair(
    metrics.expectedProfitKHR,
    config.exchangeRate,
    config.displayCurrency
  );

  return (
    <div className="mx-auto w-full max-w-6xl space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Main Goal & Profit Progress Card */}
        <div className="rounded-2xl border border-[#263B63] bg-[#13203A] p-5 lg:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-[#94A3B8]">
                Expected Sell-Off vs Actual Report
              </p>
              <h2 className="mt-0.5 text-2xl font-bold text-[#F1F5F9]">
                {metrics.revProgressPct.toFixed(1)}% Reached
              </h2>
            </div>

            {editMode && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <label className="flex items-center gap-1.5 text-[#94A3B8]">
                  <span>Goal Profit %:</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={goalProfitPctDraft}
                    onChange={(e) => setGoalProfitPctDraft(e.target.value)}
                    onBlur={() => {
                      const val = Math.max(
                        0,
                        Math.min(
                          100,
                          parseFloat(goalProfitPctDraft) || DEFAULT_GOAL_PROFIT_SHARE_PCT
                        )
                      );
                      setGoalProfitPctDraft(String(val));
                      if (val !== config.goalProfitSharePct) {
                        onPatchConfig({ goalProfitSharePct: val });
                      }
                    }}
                    className="font-mono-tabular w-16 rounded-lg border border-[#263B63] bg-[#0B1324] px-2 py-1 text-right font-semibold text-[#34D399]"
                  />
                </label>

                <label className="flex items-center gap-1.5 text-[#94A3B8]">
                  <span>$1 =</span>
                  <input
                    type="number"
                    min={1000}
                    max={10000}
                    step={50}
                    value={rateDraft}
                    onChange={(e) => setRateDraft(e.target.value)}
                    onBlur={() => {
                      const val = Math.max(
                        1000,
                        Math.min(10000, Math.round(parseFloat(rateDraft) || 4100))
                      );
                      setRateDraft(String(val));
                      if (val !== config.exchangeRate) {
                        onPatchConfig({ exchangeRate: val });
                      }
                    }}
                    className="font-mono-tabular w-20 rounded-lg border border-[#263B63] bg-[#0B1324] px-2 py-1 text-right font-semibold text-[#38BDF8]"
                  />
                  <span>៛</span>
                </label>

                <label className="flex items-center gap-1.5 text-[#94A3B8]">
                  <span>Goal Rev ៛:</span>
                  <input
                    type="number"
                    min={0}
                    step={10000}
                    value={goalDraft}
                    placeholder={String(Math.round(metrics.expectedRevKHR))}
                    onChange={(e) => setGoalDraft(e.target.value)}
                    onBlur={() => {
                      const val = Math.max(0, Math.round(parseFloat(goalDraft) || 0));
                      setGoalDraft(val > 0 ? String(val) : '');
                      if (val !== config.goalRevenueKHR) {
                        onPatchConfig({ goalRevenueKHR: val });
                      }
                    }}
                    className="font-mono-tabular w-24 rounded-lg border border-[#263B63] bg-[#0B1324] px-2 py-1 text-right font-semibold text-[#F1F5F9]"
                  />
                </label>
              </div>
            )}
          </div>

          {/* Revenue Progress Bar */}
          <div className="mt-5 space-y-4">
            <div>
              <div className="flex items-baseline justify-between text-xs">
                <span className="font-medium text-[#F1F5F9]">
                  Sale Revenue:{' '}
                  <strong className="font-mono-tabular text-[#38BDF8]">
                    {revPair.main}
                  </strong>
                </span>
                <span className="font-mono-tabular text-[#94A3B8]">
                  Target {targetPair.main}
                </span>
              </div>
              <div className="mt-1.5 h-3 w-full overflow-hidden rounded-full bg-[#1B2C4D]">
                <div
                  className="h-full rounded-full bg-[#38BDF8] transition-all duration-300"
                  style={{ width: `${metrics.revProgressPct}%` }}
                />
              </div>
              <p className="mt-1 text-xs text-[#94A3B8]">
                {metrics.revGapKHR > 0
                  ? `${formatKHR(metrics.revGapKHR)} (${formatUSD(
                      metrics.revGapKHR / config.exchangeRate
                    )}) left to reach full sell-off`
                  : 'Revenue goal reached!'}
              </p>
            </div>

            {/* Total Goal Profit (90% of actual full-stock profit) */}
            <div>
              <div className="flex items-baseline justify-between text-xs">
                <span className="font-medium text-[#F1F5F9]">
                  Total Goal Profit ({metrics.targetProfitPct}% of actual):{' '}
                  <strong className="font-mono-tabular text-[#34D399]">
                    {profitPair.main}
                  </strong>
                </span>
                <span className="font-mono-tabular text-[#94A3B8]">
                  Target {expectedProfitPair.main}
                </span>
              </div>
              <div className="mt-1.5 h-3 w-full overflow-hidden rounded-full bg-[#1B2C4D]">
                <div
                  className="h-full rounded-full bg-[#34D399] transition-all duration-300"
                  style={{ width: `${metrics.profitProgressPct}%` }}
                />
              </div>
              <p className="mt-1 text-xs text-[#94A3B8]">
                {metrics.profitGapKHR > 0
                  ? `${formatKHR(metrics.profitGapKHR)} (${formatUSD(
                      metrics.profitGapKHR / config.exchangeRate
                    )}) away from ${metrics.targetProfitPct}% profit goal`
                  : 'Profit goal reached!'}
              </p>
            </div>
          </div>

          {/* 4 Simple Stats */}
          <div className="mt-5 grid grid-cols-2 gap-3 border-t border-[#263B63]/80 pt-4 sm:grid-cols-4">
            <div>
              <p className="text-[11px] text-[#94A3B8]">Sold / Total</p>
              <p className="font-mono-tabular mt-0.5 text-lg font-bold text-[#F1F5F9]">
                {metrics.totalSold} / {metrics.totalStock}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#94A3B8]">Remaining</p>
              <p className="font-mono-tabular mt-0.5 text-lg font-bold text-[#FBBF24]">
                {metrics.remainingUnits}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#94A3B8]">Top Seller</p>
              <p className="mt-0.5 truncate text-base font-bold text-[#F1F5F9]">
                {metrics.topItem ? metrics.topItem.name : '—'}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#94A3B8]">Sales Pace</p>
              <p className="font-mono-tabular mt-0.5 text-lg font-bold text-[#38BDF8]">
                {metrics.unitsPerHour > 0
                  ? `${metrics.unitsPerHour.toFixed(1)}/hr`
                  : '—'}
              </p>
            </div>
          </div>
        </div>

        {/* Live Normal Clock & Mon–Wed (Dec 21–23) 7:30 AM – 4:00 PM Schedule */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#263B63] bg-[#13203A] p-5">
          <div>
            <div className="flex items-center justify-between gap-2 text-xs text-[#94A3B8]">
              <span>{schedule.dateLabel}</span>
              <span
                className={`font-semibold ${
                  schedule.period === 'Morning'
                    ? 'text-[#FBBF24]'
                    : schedule.period === 'Noon'
                    ? 'text-[#38BDF8]'
                    : schedule.period === 'Afternoon'
                    ? 'text-[#34D399]'
                    : 'text-[#94A3B8]'
                }`}
              >
                {schedule.period}
              </span>
            </div>

            <div className="mt-2 flex items-baseline gap-1.5">
              <span className="font-mono-tabular text-3xl font-bold tracking-tight text-[#F1F5F9] sm:text-4xl">
                {schedule.clock.timeText}
              </span>
              <span className="font-mono-tabular text-sm font-semibold text-[#38BDF8]">
                {schedule.clock.ampm}
              </span>
            </div>

            <p className="mt-1.5 text-xs text-[#94A3B8]">
              {schedule.isOpen ? (
                <>
                  <span className="font-semibold text-[#34D399]">Open now</span>
                  {' · '}
                  <span className="font-mono-tabular">
                    {formatDurationCompact(schedule.timeLeftTodayMs)}
                  </span>{' '}
                  until 4:00 PM
                </>
              ) : schedule.eventEnded ? (
                <span>Event finished · Dec 21–23</span>
              ) : (
                <>
                  <span>Closed</span>
                  {' · '}
                  <span>Opens {schedule.nextOpenLabel}</span>
                  {' ('}
                  <span className="font-mono-tabular text-[#38BDF8]">
                    {formatDurationCompact(schedule.timeUntilOpenMs)}
                  </span>
                  {')'}
                </>
              )}
            </p>

            {/* Morning · Noon · Afternoon day progress */}
            <div className="mt-4">
              <div className="h-2 w-full overflow-hidden rounded-full bg-[#1B2C4D]">
                <div
                  className="h-full rounded-full bg-[#34D399] transition-all duration-500"
                  style={{ width: `${schedule.shiftProgressPct}%` }}
                />
              </div>
              <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#94A3B8]">
                <span
                  className={
                    schedule.period === 'Morning' ? 'font-semibold text-[#FBBF24]' : ''
                  }
                >
                  Morning 7:30a
                </span>
                <span
                  className={
                    schedule.period === 'Noon' ? 'font-semibold text-[#38BDF8]' : ''
                  }
                >
                  Noon 12:00p
                </span>
                <span
                  className={
                    schedule.period === 'Afternoon' ? 'font-semibold text-[#34D399]' : ''
                  }
                >
                  Afternoon 4:00p
                </span>
              </div>
            </div>
          </div>

          {/* Mon–Wed (21–23) Stall Days */}
          <div className="mt-4 border-t border-[#263B63]/80 pt-3.5">
            <p className="text-[11px] text-[#94A3B8]">
              Open Mon–Wed (Dec 21–23) · 7:30 AM – 4:00 PM
            </p>
            <div className="mt-2 grid grid-cols-3 gap-1.5 text-center text-xs">
              {EVENT_DAYS.map((d) => {
                const isToday = schedule.activeDayNum === d.dayOfMonth;
                return (
                  <div
                    key={d.dayOfMonth}
                    className={`rounded-lg border px-2 py-1.5 ${
                      isToday
                        ? 'border-[#34D399]/60 bg-[#34D399]/15 text-[#34D399]'
                        : 'border-[#263B63] bg-[#0B1324] text-[#94A3B8]'
                    }`}
                  >
                    <span className="font-semibold">
                      {d.label} {d.shortDate}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Live Visual Sales & Stock Breakdown Table */}
      <div className="overflow-hidden rounded-2xl border border-[#263B63] bg-[#13203A]">
        <div className="flex items-center justify-between border-b border-[#263B63] px-4 py-3 sm:px-5">
          <h3 className="text-sm font-semibold text-[#F1F5F9]">
            Live Stock &amp; Sales Summary
          </h3>
          <span className="font-mono-tabular text-xs text-[#94A3B8]">
            $1 = {config.exchangeRate.toLocaleString()}៛
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-[#263B63] text-xs font-medium text-[#94A3B8]">
                <th className="px-4 py-3">Product Name</th>
                <th className="px-3 py-3 text-right">Original Price</th>
                <th className="px-3 py-3 text-right">Selling Price</th>
                <th className="px-3 py-3 text-right">Total Stock</th>
                <th className="px-3 py-3 text-right">Order(s)</th>
                <th className="px-3 py-3 text-right">Current Stock</th>
                <th className="px-3 py-3 text-right">Total Revenue</th>
                <th className="px-4 py-3 text-right">Profit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#263B63]/60">
              {products.map((p) => {
                const currentStock = p.totalStock - p.soldQty;
                const econ = getUnitEconomics(p);
                const totalRevKHR = p.soldQty * p.priceKHR;
                const profitKHR = p.soldQty * econ.unitProfitKHR;

                return (
                  <tr key={p.id} className="hover:bg-[#1B2C4D]/45">
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2.5">
                        <div className="w-11 shrink-0">
                          <ProductVisual product={p} aspectClass="aspect-[4/3]" />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-[#F1F5F9]">
                            {p.name}
                          </p>
                          <p className="text-[11px] text-[#94A3B8]">
                            {p.category}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="font-mono-tabular px-3 py-2.5 text-right text-[#FBBF24]">
                      {formatKHR(econ.unitCostKHR)}
                    </td>
                    <td className="font-mono-tabular px-3 py-2.5 text-right text-[#F1F5F9]">
                      {formatKHR(p.priceKHR)}
                    </td>
                    <td className="font-mono-tabular px-3 py-2.5 text-right text-[#F1F5F9]">
                      {p.totalStock}
                    </td>
                    <td className="font-mono-tabular px-3 py-2.5 text-right font-semibold text-[#38BDF8]">
                      {p.soldQty}
                    </td>
                    <td
                      className={`font-mono-tabular px-3 py-2.5 text-right font-semibold ${
                        currentStock <= 0
                          ? 'text-[#FB7185]'
                          : currentStock <= 10
                          ? 'text-[#FBBF24]'
                          : 'text-[#F1F5F9]'
                      }`}
                    >
                      {currentStock}
                    </td>
                    <td className="font-mono-tabular px-3 py-2.5 text-right font-semibold text-[#38BDF8]">
                      {formatKHR(totalRevKHR)}
                    </td>
                    <td className="font-mono-tabular px-4 py-2.5 text-right font-semibold text-[#34D399]">
                      {formatKHR(profitKHR)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-[#263B63] bg-[#0B1324]/70 font-bold">
                <td className="px-4 py-3 text-[#F1F5F9]">
                  Accumulated Revenue:{' '}
                  <span className="font-mono-tabular text-[#38BDF8]">
                    {formatKHR(metrics.actualRevKHR)}
                  </span>
                  {metrics.tipKHR > 0 && (
                    <span className="ml-2 text-[11px] font-normal text-[#FBBF24]">
                      (+{formatKHR(metrics.tipKHR)} Tip)
                    </span>
                  )}
                </td>
                <td className="px-3 py-3 text-right text-[#94A3B8]">—</td>
                <td className="px-3 py-3 text-right text-[#94A3B8]">—</td>
                <td className="font-mono-tabular px-3 py-3 text-right text-[#F1F5F9]">
                  {metrics.totalStock}
                </td>
                <td className="font-mono-tabular px-3 py-3 text-right text-[#38BDF8]">
                  {metrics.totalSold}
                </td>
                <td className="font-mono-tabular px-3 py-3 text-right text-[#F1F5F9]">
                  {metrics.remainingUnits}
                </td>
                <td className="font-mono-tabular px-3 py-3 text-right text-[#38BDF8]">
                  {formatKHR(metrics.actualProductRevKHR)}
                </td>
                <td className="font-mono-tabular px-4 py-3 text-right text-[#34D399]">
                  {formatKHR(metrics.actualNetProfitKHR)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Discreet Password-Protected Spreadsheet Settings Icon */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-[#64748B]">
        <div className="flex items-center gap-2">
          {googleSheetsSlot && (
            <button
              type="button"
              onClick={() => {
                setSheetPwdDraft('');
                setSheetPwdError('');
                setShowSheetAuth(true);
              }}
              aria-label="Spreadsheet sync settings (password protected)"
              title="Spreadsheet settings (locked)"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#263B63]/60 bg-[#13203A]/50 text-[#64748B] transition-colors hover:border-[#38BDF8]/40 hover:text-[#94A3B8]"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Reset Controls (visible in Edit Mode) */}
        {editMode && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setConfirmAction('sales')}
              className="rounded-xl border border-[#263B63] bg-[#13203A] px-3.5 py-2 text-xs font-semibold text-[#94A3B8] hover:border-[#FB7185] hover:text-[#FB7185]"
            >
              Reset Daily Sales
            </button>
            <button
              type="button"
              onClick={() => setConfirmAction('catalog')}
              className="rounded-xl border border-[#263B63] bg-[#13203A] px-3.5 py-2 text-xs font-semibold text-[#94A3B8] hover:border-[#FB7185] hover:text-[#FB7185]"
            >
              Restore Default Menu
            </button>
          </div>
        )}
      </div>

      {/* Password Gate Modal (GVA2027) for Spreadsheet Settings */}
      {showSheetAuth && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#060C18]/75 p-4 backdrop-blur-sm"
          onClick={() => setShowSheetAuth(false)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              if (sheetPwdDraft.trim() === 'GVA2027') {
                setShowSheetAuth(false);
                setSheetPwdDraft('');
                setSheetPwdError('');
                setShowSheetsModal(true);
              } else {
                setSheetPwdError('Incorrect password.');
              }
            }}
            className="w-full max-w-xs rounded-2xl border border-[#263B63] bg-[#13203A] p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-[#38BDF8]" />
                <h3 className="text-sm font-semibold text-[#F1F5F9]">
                  Spreadsheet Settings
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowSheetAuth(false)}
                aria-label="Close password prompt"
                className="flex h-7 w-7 items-center justify-center rounded-lg text-[#94A3B8] hover:bg-[#1B2C4D]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-1.5 text-xs text-[#94A3B8]">
              Enter password to change spreadsheet settings.
            </p>

            <input
              type="password"
              autoFocus
              value={sheetPwdDraft}
              onChange={(e) => {
                setSheetPwdDraft(e.target.value);
                setSheetPwdError('');
              }}
              placeholder="Password"
              className="mt-3 w-full rounded-xl border border-[#263B63] bg-[#0B1324] px-3 py-2 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:border-[#38BDF8] focus:outline-none"
            />

            {sheetPwdError && (
              <p className="mt-2 text-xs text-[#FB7185]">{sheetPwdError}</p>
            )}

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowSheetAuth(false)}
                className="rounded-xl border border-[#263B63] bg-[#0B1324] px-3.5 py-2 text-xs font-semibold text-[#94A3B8]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#38BDF8] px-4 py-2 text-xs font-semibold text-[#0B1324] hover:bg-[#7DD3FC]"
              >
                Unlock
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Behind-the-scenes Google Sheets Sync Modal */}
      {showSheetsModal && googleSheetsSlot && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#060C18]/75 p-4 backdrop-blur-sm"
          onClick={() => setShowSheetsModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#263B63] bg-[#0B1324] p-3 shadow-2xl sm:p-4"
          >
            <button
              type="button"
              onClick={() => setShowSheetsModal(false)}
              aria-label="Close spreadsheet sync settings"
              className="absolute top-3 right-3 z-10 flex h-8 w-8 items-center justify-center rounded-lg border border-[#263B63] bg-[#13203A] text-[#94A3B8] hover:text-[#F1F5F9]"
            >
              <X className="h-4 w-4" />
            </button>
            {googleSheetsSlot}
          </div>
        </div>
      )}

      {confirmAction && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#060C18]/75 p-4 backdrop-blur-sm"
          onClick={() => setConfirmAction(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border border-[#263B63] bg-[#13203A] p-5 shadow-2xl"
          >
            <h3 className="text-base font-semibold text-[#F1F5F9]">
              {confirmAction === 'sales'
                ? 'Reset all daily sales to 0?'
                : 'Restore default menu?'}
            </h3>
            <p className="mt-1.5 text-sm text-[#94A3B8]">
              This updates all connected devices immediately.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="rounded-xl border border-[#263B63] bg-[#0B1324] px-4 py-2 text-sm font-semibold text-[#94A3B8]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (confirmAction === 'sales') onResetSales();
                  else onRestoreCatalog();
                  setConfirmAction(null);
                }}
                className="rounded-xl bg-[#FB7185] px-4 py-2 text-sm font-semibold text-[#0B1324]"
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
