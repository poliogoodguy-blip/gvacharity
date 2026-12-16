import React, { useMemo, useState } from 'react';
import {
  Check,
  Clock,
  Coins,
  Scale,
  ShieldCheck,
  Sparkles,
  Target,
  Users,
} from 'lucide-react';
import { formatKHR, formatUSD } from '../data/presentationData';
import { computeGoalProfitPlan, GOAL_STRATEGIES } from '../data/goalProfitEngine';
import { ProductItem, SimpleDecisionInputs } from '../types/presentation';
import { GoalProfitApplyPayload, GoalStrategy } from '../types/goalProfit';

interface GoalProfitPlannerProps {
  products: ProductItem[];
  inputs: SimpleDecisionInputs;
  profitFactor: number;
  exchangeRate: number;
  currentGoalProfitUSD?: number;
  currentStrategy?: GoalStrategy;
  onChangeInputs?: (patch: Partial<SimpleDecisionInputs>) => void;
  onApplyPlan: (payload: GoalProfitApplyPayload) => void;
}

export const GoalProfitPlanner: React.FC<GoalProfitPlannerProps> = ({
  products,
  inputs,
  profitFactor,
  exchangeRate,
  currentGoalProfitUSD = 500,
  currentStrategy = 'balanced',
  onChangeInputs,
  onApplyPlan,
}) => {
  const [targetProfitUSD, setTargetProfitUSD] = useState<number>(currentGoalProfitUSD);
  const [strategy, setStrategy] = useState<GoalStrategy>(currentStrategy);

  const [buyerPct, setBuyerPct] = useState<number>(inputs.buyerPct ?? 80);
  const [repurchasePct, setRepurchasePct] = useState<number>(inputs.returningRatePct ?? 50);

  const [durationDays, setDurationDays] = useState<2 | 3 | 4>(() => {
    if (inputs.durationDays === 2 || inputs.durationDays === 4) {
      return inputs.durationDays;
    }
    return 3;
  });

  const [totalPeople, setTotalPeople] = useState<number>(inputs.totalPeople || 1000);
  const [peopleInput, setPeopleInput] = useState<string>(String(inputs.totalPeople || 1000));

  const [currencyMode, setCurrencyMode] = useState<'USD' | 'KHR'>('USD');
  const [rielInput, setRielInput] = useState<string>(
    String(currentGoalProfitUSD * exchangeRate)
  );
  const [justApplied, setJustApplied] = useState<boolean>(false);

  const activeInputs = useMemo<SimpleDecisionInputs>(() => {
    const validPeople = totalPeople > 0 ? totalPeople : 1000;
    return {
      ...inputs,
      totalPeople: validPeople,
      buyerPct,
      returningRatePct: repurchasePct,
      durationDays,
    };
  }, [inputs, totalPeople, buyerPct, repurchasePct, durationDays]);

  const plan = useMemo(
    () =>
      computeGoalProfitPlan(
        products,
        activeInputs,
        targetProfitUSD,
        strategy,
        exchangeRate,
        profitFactor
      ),
    [products, activeInputs, targetProfitUSD, strategy, exchangeRate, profitFactor]
  );

  const feasibility = useMemo(() => {
    const people = totalPeople > 0 ? totalPeople : 1000;
    const buyers = Math.max(1, Math.round((people * buyerPct) / 100));
    const repurchase = Math.round((buyers * repurchasePct) / 100);
    const totalOrders = buyers + repurchase;

    const daysOptions = ([2, 3, 4] as const).map((d) => {
      const ordersPerDay = Math.ceil(totalOrders / d);
      const ordersPerHour = Math.ceil(ordersPerDay / 6);
      let label: string;
      let toneClass: string;
      let score: number;

      if (d === 2) {
        if (ordersPerHour > 75) {
          label = 'តឹងតែងខ្លាំង';
          toneClass = 'border-[#FF8FAB]/45 bg-[#FF8FAB]/12 text-[#FF8FAB]';
          score = 55;
        } else {
          label = 'រហ័ស';
          toneClass = 'border-[#FFD166]/45 bg-[#FFD166]/12 text-[#FFD166]';
          score = 72;
        }
      } else if (d === 3) {
        label = 'ល្អបំផុត';
        toneClass = 'border-[#4ADE80]/45 bg-[#4ADE80]/12 text-[#4ADE80]';
        score = 95;
      } else {
        label = 'ស្រួល តែយូរ';
        toneClass = 'border-[#5CE1E6]/45 bg-[#5CE1E6]/12 text-[#5CE1E6]';
        score = 84;
      }

      return { days: d, ordersPerDay, ordersPerHour, label, toneClass, score };
    });

    const active = daysOptions.find((o) => o.days === durationDays) ?? daysOptions[1];
    return { daysOptions, active, totalOrders, buyers, repurchase };
  }, [totalPeople, buyerPct, repurchasePct, durationDays]);

  const handleProfitChange = (valUSD: number) => {
    const clamped = Math.max(50, Math.round(valUSD));
    setTargetProfitUSD(clamped);
    setRielInput(String(Math.round(clamped * exchangeRate)));
  };

  const handleRielChange = (valKHR: number) => {
    const clamped = Math.max(200000, Math.round(valKHR));
    setRielInput(String(clamped));
    setTargetProfitUSD(Math.round(clamped / exchangeRate));
  };

  const handlePeopleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    setPeopleInput(raw);
    const parsed = parseInt(raw, 10);
    if (!isNaN(parsed) && parsed > 0) {
      setTotalPeople(parsed);
      onChangeInputs?.({ totalPeople: parsed });
    }
  };

  const handleSelectDuration = (d: 2 | 3 | 4) => {
    setDurationDays(d);
    onChangeInputs?.({ durationDays: d });
  };

  const handleApply = () => {
    onApplyPlan({
      targetProfitUSD: plan.targetProfitUSD,
      strategy: plan.strategy,
      recommendedProfitFactor: plan.recommendedProfitFactor,
      requiredBudgetUSD: plan.requiredBudgetUSD,
      tierMix: plan.tierMix,
      recommendedQtyById: plan.recommendedQtyById,
      inputs: activeInputs,
    });
    setJustApplied(true);
    setTimeout(() => setJustApplied(false), 2200);
  };

  const PRESETS_PROFIT = [300, 500, 750, 1000];

  return (
    <div className="rounded-3xl border border-[#5CE1E6]/30 bg-[#0D1323]/60 p-3.5 sm:p-4">
      {/* Compact Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <Target className="h-4 w-4 text-[#4ADE80]" />
          <h3 className="font-display text-sm font-bold text-[#F8FAFC] sm:text-base">
            គោលដៅចំណេញ (Goal Profit)
          </h3>
        </div>

        <button
          type="button"
          onClick={handleApply}
          className={`inline-flex items-center gap-1.5 rounded-2xl px-4 py-1.5 text-xs font-bold transition-all shrink-0 ${
            justApplied
              ? 'bg-[#4ADE80] text-[#0D1323]'
              : 'bg-gradient-to-r from-[#5CE1E6] to-[#4ADE80] text-[#0D1323] hover:brightness-110'
          }`}
        >
          {justApplied ? <Check className="h-3.5 w-3.5" /> : <Sparkles className="h-3.5 w-3.5" />}
          <span>{justApplied ? 'បានអនុវត្ត' : 'អនុវត្តផែនការ'}</span>
        </button>
      </div>

      {/* Main 2-Column Layout */}
      <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-12">
        {/* Left: Controls (6 Cols) */}
        <div className="flex flex-col gap-3 rounded-2xl border border-[#5CE1E6]/25 bg-[#0D1323]/80 p-3 lg:col-span-6">
          {/* 1. Target Profit */}
          <div>
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="goal-profit-input" className="flex items-center gap-1.5 font-bold text-[#FFD166]">
                <Coins className="h-3.5 w-3.5" />
                <span>គោលដៅចំណេញ</span>
              </label>
              <div className="flex items-center rounded-xl border border-[#5CE1E6]/25 bg-[#1B2744] p-0.5 text-[10px] font-bold">
                <button
                  type="button"
                  onClick={() => setCurrencyMode('USD')}
                  className={`rounded-lg px-2 py-0.5 ${
                    currencyMode === 'USD' ? 'bg-[#5CE1E6] text-[#0D1323]' : 'text-[#F8FAFC]/75'
                  }`}
                >
                  $
                </button>
                <button
                  type="button"
                  onClick={() => setCurrencyMode('KHR')}
                  className={`rounded-lg px-2 py-0.5 ${
                    currencyMode === 'KHR' ? 'bg-[#5CE1E6] text-[#0D1323]' : 'text-[#F8FAFC]/75'
                  }`}
                >
                  ៛
                </button>
              </div>
            </div>

            <div className="mt-1.5 flex items-center gap-2">
              <div className="relative flex-1">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono-tabular font-bold text-[#4ADE80]">
                  {currencyMode === 'USD' ? '$' : '៛'}
                </span>
                {currencyMode === 'USD' ? (
                  <input
                    id="goal-profit-input"
                    type="number"
                    min={50}
                    max={10000}
                    step={25}
                    value={targetProfitUSD}
                    onChange={(e) => handleProfitChange(parseFloat(e.target.value) || 0)}
                    className="font-mono-tabular w-full rounded-xl border border-[#4ADE80]/45 bg-[#1B2744] py-1.5 pr-3 pl-7 text-sm font-bold text-[#F8FAFC] focus:border-[#4ADE80] focus:outline-none"
                  />
                ) : (
                  <input
                    id="goal-profit-input"
                    type="number"
                    min={200000}
                    max={40000000}
                    step={100000}
                    value={rielInput}
                    onChange={(e) => handleRielChange(parseFloat(e.target.value) || 0)}
                    className="font-mono-tabular w-full rounded-xl border border-[#4ADE80]/45 bg-[#1B2744] py-1.5 pr-3 pl-7 text-sm font-bold text-[#F8FAFC] focus:border-[#4ADE80] focus:outline-none"
                  />
                )}
              </div>

              <span className="font-mono-tabular rounded-xl border border-[#5CE1E6]/25 bg-[#1B2744]/70 px-3 py-2 text-xs font-bold text-[#5CE1E6]">
                {currencyMode === 'USD'
                  ? formatKHR(plan.targetProfitKHR)
                  : formatUSD(plan.targetProfitUSD)}
              </span>
            </div>

            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {PRESETS_PROFIT.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => handleProfitChange(p)}
                  className={`rounded-xl px-2.5 py-0.5 font-mono-tabular text-[11px] font-semibold transition-colors ${
                    targetProfitUSD === p
                      ? 'bg-[#4ADE80] font-bold text-[#0D1323]'
                      : 'border border-[#5CE1E6]/25 bg-[#1B2744] text-[#5CE1E6]'
                  }`}
                >
                  ${p}
                </button>
              ))}
            </div>
          </div>

          {/* 2. Total People Input */}
          <div className="border-t border-[#5CE1E6]/15 pt-2.5">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="total-people-input" className="flex items-center gap-1.5 font-bold text-[#5CE1E6]">
                <Users className="h-3.5 w-3.5" />
                <span>ចំនួនមនុស្សសរុប</span>
              </label>
              <span className="font-mono-tabular text-[11px] font-semibold text-[#4ADE80]">
                អ្នកទិញ ~{feasibility.buyers.toLocaleString()} នាក់
              </span>
            </div>

            <input
              id="total-people-input"
              type="number"
              min={50}
              max={20000}
              step={50}
              value={peopleInput}
              onChange={handlePeopleInputChange}
              placeholder="ឧ. 1000"
              className="font-mono-tabular mt-1.5 w-full rounded-xl border border-[#5CE1E6]/35 bg-[#1B2744] px-3 py-1.5 text-sm font-bold text-[#F8FAFC] focus:border-[#4ADE80] focus:outline-none"
            />
          </div>

          {/* 3. Magnetic Step-5% Sliders */}
          <div className="space-y-2 border-t border-[#5CE1E6]/15 pt-2.5">
            <div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#F8FAFC]/85">អត្រាអ្នកទិញ (Step 5%)</span>
                <span className="font-mono-tabular font-bold text-[#4ADE80]">
                  {buyerPct}% ({feasibility.buyers.toLocaleString()} នាក់)
                </span>
              </div>
              <input
                type="range"
                min={20}
                max={100}
                step={5}
                value={buyerPct}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10);
                  setBuyerPct(val);
                  onChangeInputs?.({ buyerPct: val });
                }}
                className="soft-slider mt-1 w-full"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#F8FAFC]/85">អត្រាទិញម្ដងទៀត (Step 5%)</span>
                <span className="font-mono-tabular font-bold text-[#FFD166]">
                  {repurchasePct}% (+{feasibility.repurchase.toLocaleString()} ដង)
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={repurchasePct}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10);
                  setRepurchasePct(val);
                  onChangeInputs?.({ returningRatePct: val });
                }}
                className="soft-slider mt-1 w-full"
              />
            </div>
          </div>

          {/* 4. Duration Days (2, 3, 4 days) + Concise Feasibility Line */}
          <div className="border-t border-[#5CE1E6]/15 pt-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 font-bold text-[#F8FAFC]">
                <Clock className="h-3.5 w-3.5 text-[#5CE1E6]" />
                <span>រយៈពេលបើកស្តង់</span>
              </span>
              <span className={`rounded-lg border px-2 py-0.5 text-[10px] font-bold ${feasibility.active.toneClass}`}>
                {feasibility.active.label} ({feasibility.active.score}%)
              </span>
            </div>

            <div className="mt-1.5 grid grid-cols-3 gap-2">
              {feasibility.daysOptions.map((opt) => {
                const isSelected = durationDays === opt.days;
                return (
                  <button
                    key={opt.days}
                    type="button"
                    onClick={() => handleSelectDuration(opt.days)}
                    className={`flex flex-col items-center rounded-xl py-1.5 px-2 transition-all ${
                      isSelected
                        ? 'bg-gradient-to-r from-[#5CE1E6] to-[#4ADE80] text-[#0D1323] font-bold'
                        : 'border border-[#5CE1E6]/25 bg-[#1B2744]/75 text-[#F8FAFC]/85 hover:border-[#5CE1E6]'
                    }`}
                  >
                    <span className="text-xs font-bold">{opt.days} ថ្ងៃ</span>
                    <span className={`font-mono-tabular text-[10px] ${isSelected ? 'text-[#0D1323]' : 'text-[#5CE1E6]'}`}>
                      {opt.ordersPerDay} ដង/ថ្ងៃ
                    </span>
                  </button>
                );
              })}
            </div>

            <p className="mt-1.5 text-[11px] text-[#F8FAFC]/75">
              ≈ <strong className="font-mono-tabular text-[#5CE1E6]">{feasibility.active.ordersPerHour} នាក់/ម៉ោង</strong> · ចំណូលត្រូវការ{' '}
              <strong className="font-mono-tabular text-[#4ADE80]">
                {formatUSD(plan.targetRevenueUSD / durationDays)}/ថ្ងៃ
              </strong>
            </p>
          </div>

          {/* 5. Balanced (11) vs Safe (10) Buttons */}
          <div className="grid grid-cols-2 gap-2 border-t border-[#5CE1E6]/15 pt-2.5">
            <button
              type="button"
              onClick={() => setStrategy('balanced')}
              className={`flex items-center justify-between rounded-xl border-2 px-3 py-2 text-left transition-all ${
                strategy === 'balanced'
                  ? 'border-[#4ADE80] bg-[#4ADE80]/15'
                  : 'border-[#5CE1E6]/25 bg-[#1B2744]/60'
              }`}
            >
              <div>
                <span className="flex items-center gap-1 text-xs font-bold text-[#4ADE80]">
                  <Scale className="h-3.5 w-3.5" />
                  <span>តុល្យភាព</span>
                </span>
                <span className="text-[10px] text-[#F8FAFC]/75">រក្សាទាំង ១០ មុខ</span>
              </div>
              {strategy === 'balanced' && <Check className="h-3.5 w-3.5 text-[#4ADE80]" />}
            </button>

            <button
              type="button"
              onClick={() => setStrategy('safe')}
              className={`flex items-center justify-between rounded-xl border-2 px-3 py-2 text-left transition-all ${
                strategy === 'safe'
                  ? 'border-[#FFD166] bg-[#FFD166]/15'
                  : 'border-[#5CE1E6]/25 bg-[#1B2744]/60'
              }`}
            >
              <div>
                <span className="flex items-center gap-1 text-xs font-bold text-[#FFD166]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>សុវត្ថិភាព</span>
                </span>
                <span className="text-[10px] text-[#F8FAFC]/75">រក្សា ៩ មុខលក់លឿន</span>
              </div>
              {strategy === 'safe' && <Check className="h-3.5 w-3.5 text-[#FFD166]" />}
            </button>
          </div>
        </div>

        {/* Right: 4 KPIs + Immediate Item Quantities (6 Cols) */}
        <div className="flex flex-col gap-2.5 rounded-2xl border border-[#5CE1E6]/25 bg-[#0D1323]/80 p-3 lg:col-span-6">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="text-[#5CE1E6]">លទ្ធផលគណនា</span>
            <span
              className={`rounded-lg px-2 py-0.5 text-[10px] font-bold ${
                strategy === 'safe'
                  ? 'bg-[#FFD166]/15 text-[#FFD166]'
                  : 'bg-[#4ADE80]/15 text-[#4ADE80]'
              }`}
            >
              {GOAL_STRATEGIES[strategy].badge}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl border border-[#5CE1E6]/25 bg-[#1B2744]/75 p-2.5">
              <span className="text-[10px] font-semibold text-[#5CE1E6]">ទុនត្រូវរៀបចំ</span>
              <p className="font-mono-tabular text-base font-bold text-[#F8FAFC]">
                {formatUSD(plan.requiredBudgetUSD)}
              </p>
              <span className="font-mono-tabular text-[10px] text-[#4ADE80]">
                {formatKHR(plan.requiredBudgetKHR)}
              </span>
            </div>

            <div className="rounded-xl border border-[#4ADE80]/25 bg-[#1B2744]/75 p-2.5">
              <span className="text-[10px] font-semibold text-[#4ADE80]">ចំណូលគោលដៅ</span>
              <p className="font-mono-tabular text-base font-bold text-[#4ADE80]">
                {formatUSD(plan.targetRevenueUSD)}
              </p>
              <span className="font-mono-tabular text-[10px] text-[#F8FAFC]/75">
                {formatKHR(plan.targetRevenueKHR)}
              </span>
            </div>

            <div className="rounded-xl border border-[#FFD166]/25 bg-[#1B2744]/75 p-2.5">
              <span className="text-[10px] font-semibold text-[#FFD166]">ស្តុកសរុប</span>
              <p className="font-mono-tabular text-base font-bold text-[#F8FAFC]">
                {plan.totalUnits.toLocaleString()} <span className="text-xs font-normal text-[#FFD166]">ឯកតា</span>
              </p>
              <span className="font-mono-tabular text-[10px] text-[#F8FAFC]/75">
                ≈ {Math.ceil(plan.totalUnits / durationDays)}/ថ្ងៃ · {plan.keptCount} មុខ
              </span>
            </div>

            <div className="rounded-xl border border-[#C4B5FD]/25 bg-[#1B2744]/75 p-2.5">
              <span className="text-[10px] font-semibold text-[#C4B5FD]">គោលដៅលក់</span>
              <p className="font-mono-tabular text-base font-bold text-[#C4B5FD]">
                {feasibility.active.ordersPerDay} <span className="text-xs font-normal text-[#F8FAFC]">ដង/ថ្ងៃ</span>
              </p>
              <span className="font-mono-tabular text-[10px] text-[#F8FAFC]/75">
                មធ្យម {formatKHR(plan.averageSpendPerOrderKHR)}/ដង
              </span>
            </div>
          </div>

          {/* Immediate Product List */}
          <div className="soft-scroll flex-1 min-h-[200px] overflow-y-auto rounded-xl border border-[#5CE1E6]/25 bg-[#121C36]/75 p-2.5">
            <div className="flex items-center justify-between text-xs font-bold text-[#F8FAFC]">
              <span>បញ្ជីមុខទំនិញ ({plan.keptCount} មុខ)</span>
              <span className="text-[11px] text-[#4ADE80]">
                {plan.totalUnits.toLocaleString()} ឯកតា
              </span>
            </div>

            <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2 text-xs">
              {plan.keptItems.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between rounded-xl border border-[#5CE1E6]/20 bg-[#1B2744]/75 px-2.5 py-1.5"
                >
                  <span className="truncate pr-2 font-medium text-[#F8FAFC]">
                    {item.name}
                  </span>
                  <span className="font-mono-tabular text-xs font-bold text-[#4ADE80] shrink-0">
                    {item.qty}
                  </span>
                </div>
              ))}
            </div>

            {plan.removedItems.length > 0 && (
              <p className="mt-2 border-t border-[#5CE1E6]/15 pt-1.5 text-[11px] text-[#FF8FAB]/90">
                ដកចេញ៖ {plan.removedItems.map((r) => r.name).join(', ')}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
