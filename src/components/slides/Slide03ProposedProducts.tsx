import React, { useMemo, useState } from 'react';
import { Edit3, Truck } from 'lucide-react';
import { formatKHR, formatUSD } from '../../data/presentationData';
import { ProductCategory, ProductItem } from '../../types/presentation';
import { ProductImage } from '../ProductImage';

interface Slide03Props {
  products: ProductItem[];
  categories: ProductCategory[];
  exchangeRate: number;
  isEditingMode: boolean;
  onUpdatePrice: (id: string, sellingPrice: number, undecided: boolean) => void;
  onUpdateDeliveryDeduction: (id: string, amountKHR: number) => void;
  onUpdateProduct: (id: string, patch: Partial<ProductItem>) => void;
}

export const Slide03ProposedProducts: React.FC<Slide03Props> = ({
  products,
  categories,
  exchangeRate,
  isEditingMode,
  onUpdatePrice,
  onUpdateDeliveryDeduction,
  onUpdateProduct,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<'All' | ProductCategory>(
    'All'
  );

  const filteredProducts = useMemo(() => {
    if (selectedCategory === 'All') return products;
    return products.filter((p) => p.category === selectedCategory);
  }, [products, selectedCategory]);

  return (
    <div className="flex min-h-full w-full flex-col px-4 py-4 sm:px-8 lg:h-full lg:justify-center lg:px-10">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-3.5 rounded-[2rem] border-2 border-[#5CE1E6]/25 bg-[#121C36]/45 p-4 backdrop-blur-md sm:p-5 lg:h-full lg:max-h-[690px]">
        {/* Clean Header */}
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold text-[#5CE1E6]">០៣ · បញ្ជីមុខទំនិញ</p>
            <h2 className="font-display mt-0.5 text-2xl font-bold text-[#F8FAFC] sm:text-3xl">
              ទំនិញទាំង <span className="text-[#5CE1E6]">{categories.length} ប្រភេទ</span>
            </h2>
          </div>

          <span className="text-xs font-semibold text-[#F8FAFC]/85">
            សរុប <strong className="font-mono-tabular text-[#FFD166]">{products.length}</strong>{' '}
            មុខទំនិញ
          </span>
        </div>

        {/* 3-Category Filter Bar */}
        <div
          className="flex items-center gap-1.5 overflow-x-auto rounded-2xl border border-[#5CE1E6]/25 bg-[#0D1323]/80 p-1.5"
          role="tablist"
          aria-label="ប្រភេទទំនិញ"
        >
          <button
            type="button"
            role="tab"
            aria-selected={selectedCategory === 'All'}
            onClick={() => setSelectedCategory('All')}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-medium transition-all whitespace-nowrap shrink-0 ${
              selectedCategory === 'All'
                ? 'bg-[#5CE1E6] font-bold text-[#0D1323]'
                : 'text-[#F8FAFC]/80 hover:bg-[#1B2744] hover:text-[#F8FAFC]'
            }`}
          >
            ទាំងអស់ ({products.length})
          </button>

          {categories.map((cat) => {
            const count = products.filter((p) => p.category === cat).length;
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-medium transition-all whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#5CE1E6] font-bold text-[#0D1323]'
                    : 'text-[#F8FAFC]/80 hover:bg-[#1B2744] hover:text-[#F8FAFC]'
                }`}
              >
                {cat} ({count})
              </button>
            );
          })}
        </div>

        {/* Clean Photo Product Grid */}
        <div className="soft-scroll grid grid-cols-1 gap-3 sm:grid-cols-2 lg:min-h-0 lg:flex-1 lg:grid-cols-4 lg:overflow-y-auto lg:pr-1">
          {filteredProducts.map((product) => (
            <div
              key={product.id}
              className="group flex flex-col justify-between rounded-3xl border border-[#5CE1E6]/25 bg-[#1B2744]/65 p-3 backdrop-blur-md transition-all hover:border-[#5CE1E6]/60"
            >
              <div>
                <ProductImage
                  src={product.imageUrl}
                  alt={`${product.name} - ${product.khmerLabel}`}
                  category={product.category}
                  isIllustrative={product.isIllustrativeImage}
                  editable={isEditingMode}
                  onChangeImage={(newUrl) =>
                    onUpdateProduct(product.id, {
                      imageUrl: newUrl,
                      isIllustrativeImage: false,
                    })
                  }
                />

                <div className="mt-2.5 px-1">
                  <div className="flex items-start justify-between gap-1.5">
                    <h3 className="text-sm font-bold leading-snug text-[#F8FAFC]">
                      {product.name}
                    </h3>
                    {product.hasDeliveryDeduction && (
                      <span
                        title="កាត់ថ្លៃដឹកជញ្ជូន"
                        className="inline-flex shrink-0 items-center gap-0.5 rounded-lg border border-[#FFD166]/40 bg-[#FFD166]/15 px-1.5 py-0.5 text-[9px] font-bold text-[#FFD166]"
                      >
                        <Truck className="h-2.5 w-2.5" />
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#F8FAFC]/75">{product.khmerLabel}</p>
                </div>
              </div>

              {/* Clean Price Tag Footer */}
              <div className="mt-2.5 border-t border-[#5CE1E6]/15 px-1 pt-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-[#5CE1E6]">តម្លៃលក់</span>
                  {product.priceUndecided ? (
                    <span className="rounded-lg bg-[#FFD166]/15 px-2 py-0.5 text-xs font-bold text-[#FFD166]">
                      មិនទាន់កំណត់
                    </span>
                  ) : (
                    <span className="font-mono-tabular text-sm font-bold text-[#4ADE80]">
                      {product.proposedPriceDisplay}
                    </span>
                  )}
                </div>

                {/* Delivery Deduction Input ONLY in Editing Mode */}
                {isEditingMode && product.hasDeliveryDeduction && (
                  <div className="mt-2 flex items-center gap-1.5 rounded-xl border border-[#FFD166]/35 bg-[#0D1323]/75 px-2 py-1 text-[11px]">
                    <Truck className="h-3 w-3 shrink-0 text-[#FFD166]" />
                    <input
                      type="number"
                      min={0}
                      step={100}
                      placeholder="ថ្លៃដឹកជញ្ជូន (៛)"
                      aria-label={`Delivery Deduction សម្រាប់ ${product.name}`}
                      value={product.deliveryDeductionKHR || ''}
                      onChange={(e) =>
                        onUpdateDeliveryDeduction(
                          product.id,
                          Math.max(0, parseFloat(e.target.value) || 0)
                        )
                      }
                      className="font-mono-tabular w-full bg-transparent text-right text-[11px] text-[#F8FAFC] placeholder:text-[#FFD166]/55 focus:outline-none"
                    />
                    <span className="text-[10px] text-[#FFD166]">៛</span>
                  </div>
                )}

                {/* Quick Inline Price Edit ONLY in Editing Mode */}
                {isEditingMode && (
                  <div className="mt-1.5 flex items-center gap-1.5 rounded-xl border border-[#5CE1E6]/35 bg-[#0D1323]/80 px-2 py-1">
                    <Edit3 className="h-3 w-3 shrink-0 text-[#5CE1E6]" />
                    <input
                      type="number"
                      min={0}
                      step={product.currency === 'USD' ? 0.5 : 500}
                      aria-label={`កែតម្លៃលក់សម្រាប់ ${product.name}`}
                      placeholder={product.currency === 'USD' ? 'USD' : 'កែតម្លៃ (៛)'}
                      value={product.priceUndecided ? '' : product.sellingPrice}
                      onChange={(e) => {
                        const raw = e.target.value;
                        if (raw === '' || parseFloat(raw) <= 0) {
                          onUpdatePrice(product.id, 0, true);
                        } else {
                          onUpdatePrice(product.id, parseFloat(raw), false);
                        }
                      }}
                      className="font-mono-tabular w-full bg-transparent text-xs text-[#F8FAFC] placeholder:text-[#5CE1E6]/55 focus:outline-none"
                    />
                    <span className="text-[11px] font-bold text-[#5CE1E6]">
                      {product.currency === 'USD' ? '$' : '៛'}
                    </span>
                  </div>
                )}

                {!isEditingMode && product.currency === 'USD' && !product.priceUndecided && (
                  <p className="mt-0.5 text-right font-mono-tabular text-[10px] text-[#5CE1E6]">
                    ≈ {formatKHR(product.sellingPrice * exchangeRate)}
                  </p>
                )}
                {!isEditingMode && product.hasDeliveryDeduction && product.deliveryDeductionKHR > 0 && (
                  <p className="mt-0.5 text-right font-mono-tabular text-[10px] text-[#FFD166]">
                    ដឹកជញ្ជូន {formatKHR(product.deliveryDeductionKHR)} ({formatUSD(product.deliveryDeductionKHR / exchangeRate)})
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
