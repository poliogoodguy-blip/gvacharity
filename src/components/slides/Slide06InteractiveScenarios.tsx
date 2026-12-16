import React, { useState } from 'react';
import { BookOpen, Target } from 'lucide-react';
import { ProductItem, SimpleDecisionInputs, TierMix } from '../../types/presentation';
import { GoalProfitApplyPayload, GoalStrategy } from '../../types/goalProfit';
import { GoalProfitPlanner } from '../GoalProfitPlanner';

interface Slide04AnalysisProps {
  products: ProductItem[];
  inputs: SimpleDecisionInputs;
  profitFactor: number;
  exchangeRate: number;
  tierMix: TierMix;
  isEditingMode: boolean;
  goalProfitUSD: number;
  goalStrategy: GoalStrategy;
  onToggleEditingMode: () => void;
  onChangeInputs: (patch: Partial<SimpleDecisionInputs>) => void;
  onResetInputs: () => void;
  onApplyGoalProfitPlan: (payload: GoalProfitApplyPayload) => void;
}

export const Slide06InteractiveScenarios: React.FC<Slide04AnalysisProps> = ({
  products,
  inputs,
  profitFactor,
  exchangeRate,
  goalProfitUSD,
  goalStrategy,
  onChangeInputs,
  onApplyGoalProfitPlan,
}) => {
  const [activeTab, setActiveTab] = useState<'goal' | 'info'>('goal');

  return (
    <div className="flex min-h-full w-full flex-col px-4 py-4 sm:px-8 lg:h-full lg:justify-center lg:px-10">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 rounded-[2rem] border-2 border-[#5CE1E6]/25 bg-[#121C36]/45 p-3.5 backdrop-blur-md sm:p-5 lg:h-full lg:max-h-[92vh]">
        {/* Clean Header + Mode Tabs */}
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold text-[#5CE1E6]">០៤ · ការវិភាគ និងសំណើ</p>
            <h2 className="font-display mt-0.5 text-2xl font-bold text-[#F8FAFC]">
              គណនាគោលដៅចំណេញ
            </h2>
          </div>

          <div className="flex items-center rounded-2xl border border-[#5CE1E6]/30 bg-[#0D1323]/80 p-1">
            <button
              type="button"
              onClick={() => setActiveTab('goal')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'goal'
                  ? 'bg-[#4ADE80] font-bold text-[#0D1323]'
                  : 'text-[#4ADE80] hover:text-[#F8FAFC]'
              }`}
            >
              <Target className="h-3.5 w-3.5" />
              <span>គោលដៅចំណេញ</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('info')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'info'
                  ? 'bg-[#5CE1E6] font-bold text-[#0D1323]'
                  : 'text-[#5CE1E6] hover:text-[#F8FAFC]'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>រូបមន្ត</span>
            </button>
          </div>
        </div>

        {activeTab === 'goal' && (
          <div className="soft-scroll flex-1 overflow-y-auto pr-1">
            <GoalProfitPlanner
              products={products}
              inputs={inputs}
              profitFactor={profitFactor}
              exchangeRate={exchangeRate}
              currentGoalProfitUSD={goalProfitUSD}
              currentStrategy={goalStrategy}
              onChangeInputs={onChangeInputs}
              onApplyPlan={onApplyGoalProfitPlan}
            />
          </div>
        )}

        {activeTab === 'info' && (
          <div className="grid grid-cols-1 gap-4 lg:min-h-0 lg:flex-1 lg:grid-cols-12">
            <div className="flex flex-col justify-center gap-2.5 rounded-3xl border border-[#5CE1E6]/30 bg-[#0D1323]/80 p-5 lg:col-span-6">
              <h3 className="text-base font-bold text-[#F8FAFC]">រូបមន្តគណនា</h3>
              <div className="space-y-2 text-xs">
                <div className="rounded-xl border border-[#5CE1E6]/20 bg-[#1B2744]/65 px-3.5 py-2.5">
                  <span className="font-bold text-[#5CE1E6]">១. អ្នកទិញសរុប</span>
                  <p className="mt-0.5 text-[#F8FAFC]">
                    (មនុស្ស × % អ្នកទិញ) + (អ្នកទិញ × % ទិញម្ដងទៀត)
                  </p>
                </div>
                <div className="rounded-xl border border-[#5CE1E6]/20 bg-[#1B2744]/65 px-3.5 py-2.5">
                  <span className="font-bold text-[#5CE1E6]">២. ទុនត្រូវការ</span>
                  <p className="mt-0.5 text-[#F8FAFC]">
                    គោលដៅចំណេញ × ((១ − អត្រាចំណេញ %) ÷ អត្រាចំណេញ %)
                  </p>
                </div>
                <div className="rounded-xl border border-[#4ADE80]/35 bg-[#4ADE80]/10 px-3.5 py-2.5">
                  <span className="font-bold text-[#4ADE80]">៣. ចំណូលគោលដៅ</span>
                  <p className="mt-0.5 text-[#F8FAFC]">
                    ទុនត្រូវការ + គោលដៅចំណេញ
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-col justify-center gap-3 rounded-3xl border border-[#4ADE80]/35 bg-[#1B2744]/65 p-5 lg:col-span-6">
              <h3 className="text-base font-bold text-[#F8FAFC]">ឧទាហរណ៍លេខ ១០០</h3>
              <div className="rounded-xl border border-[#5CE1E6]/25 bg-[#0D1323]/80 p-3.5 text-xs space-y-1">
                <p className="font-bold text-[#5CE1E6]">សិស្ស ១០០ នាក់៖</p>
                <p className="text-[#F8FAFC]/90">
                  • ៨០% មកទិញ = <strong className="text-[#FFD166]">៨០ នាក់</strong>
                </p>
                <p className="text-[#F8FAFC]/90">
                  • ៥០% ទិញម្ដងទៀត = <strong className="text-[#4ADE80]">+៤០ ដង</strong> (សរុប ១២០ ដង)
                </p>
              </div>
              <div className="rounded-xl border border-[#5CE1E6]/25 bg-[#0D1323]/80 p-3.5 text-xs">
                <p className="font-bold text-[#5CE1E6]">ចំណូល $100 (Profit 45%)៖</p>
                <div className="mt-2 flex h-3 w-full overflow-hidden rounded-full bg-[#1B2744]">
                  <div className="h-full bg-[#5CE1E6]" style={{ width: '55%' }} />
                  <div className="h-full bg-[#4ADE80]" style={{ width: '45%' }} />
                </div>
                <div className="mt-1.5 flex justify-between text-xs font-mono-tabular">
                  <span className="text-[#5CE1E6]">ថ្លៃដើម $55</span>
                  <span className="text-[#4ADE80]">ចំណេញ $45</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
