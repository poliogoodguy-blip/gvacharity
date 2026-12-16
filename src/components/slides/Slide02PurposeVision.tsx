import React from 'react';
import {
  ArrowRight,
  Coins,
  HandHeart,
  Heart,
  ShoppingBag,
} from 'lucide-react';

export const Slide02PurposeVision: React.FC = () => {
  return (
    <div className="flex min-h-full w-full items-start justify-center px-4 py-5 sm:px-10 lg:h-full lg:items-center lg:px-14 lg:py-6">
      <div className="my-auto mx-auto flex w-full max-w-5xl flex-col gap-7 rounded-[2.25rem] border-2 border-[#5CE1E6]/25 bg-[#121C36]/45 p-6 backdrop-blur-md sm:p-9">
        {/* Clean Header */}
        <div className="text-center">
          <p className="text-xs font-semibold text-[#5CE1E6]">០២ · គោលបំណង</p>
          <h2
            className="font-display mt-1.5 text-2xl font-bold text-[#F8FAFC] sm:text-4xl"
            style={{ textWrap: 'balance' }}
          >
            រួមគ្នាលក់ដើម្បី{' '}
            <span className="text-[#4ADE80]">បង្កើនថវិកាបរិច្ចាគសប្បុរសធម៌</span>
          </h2>
        </div>

        {/* Clean 3-Step Flow: Sales -> Profit -> Charity */}
        <div className="grid grid-cols-1 items-center gap-4 md:grid-cols-11">
          <div className="flex flex-col items-center rounded-[2rem] border-2 border-[#5CE1E6]/40 bg-[#1B2744]/75 p-6 text-center backdrop-blur-xl md:col-span-3">
            <div className="flex h-16 w-16 items-center justify-center rounded-3xl border border-[#5CE1E6]/35 bg-[#0D1323] text-[#5CE1E6]">
              <ShoppingBag className="h-8 w-8" />
            </div>
            <h3 className="mt-4 text-lg font-bold text-[#F8FAFC]">១. ការលក់ផលិតផល</h3>
            <p className="mt-1.5 text-xs text-[#F8FAFC]/80">
              ភេសជ្ជៈ អាហារ និងគ្រឿងលម្អ
            </p>
          </div>

          <div className="flex items-center justify-center md:col-span-1">
            <div className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#5CE1E6]/45 bg-[#1B2744] text-[#5CE1E6]">
              <ArrowRight className="h-5 w-5 rotate-90 md:rotate-0" />
            </div>
          </div>

          <div className="flex flex-col items-center rounded-[2rem] border-2 border-[#FFD166]/45 bg-[#1B2744]/75 p-6 text-center backdrop-blur-xl md:col-span-3">
            <div className="flex h-16 w-16 items-center justify-center rounded-3xl border border-[#FFD166]/35 bg-[#0D1323] text-[#FFD166]">
              <Coins className="h-8 w-8" />
            </div>
            <h3 className="mt-4 text-lg font-bold text-[#F8FAFC]">២. ប្រាក់ចំណេញ</h3>
            <p className="mt-1.5 text-xs text-[#F8FAFC]/80">
              ដកថ្លៃដើម និងថ្លៃដឹកជញ្ជូនរួច
            </p>
          </div>

          <div className="flex items-center justify-center md:col-span-1">
            <div className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#4ADE80]/55 bg-[#4ADE80]/20 text-[#4ADE80]">
              <ArrowRight className="h-5 w-5 rotate-90 md:rotate-0" />
            </div>
          </div>

          <div className="flex flex-col items-center rounded-[2rem] border-2 border-[#4ADE80]/55 bg-[#4ADE80]/12 p-6 text-center backdrop-blur-xl md:col-span-3">
            <div className="relative flex h-16 w-16 items-center justify-center rounded-3xl border border-[#4ADE80]/45 bg-[#0D1323] text-[#4ADE80]">
              <HandHeart className="h-8 w-8" />
              <Heart className="absolute top-2 right-2 h-3.5 w-3.5 fill-[#FF8FAB] text-[#FF8FAB]" />
            </div>
            <h3 className="mt-4 text-lg font-bold text-[#F8FAFC]">៣. បរិច្ចាគសប្បុរសធម៌</h3>
            <p className="mt-1.5 text-xs text-[#F8FAFC]/85">
              ប្រគល់ជូនអង្គការសប្បុរសធម៌
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
