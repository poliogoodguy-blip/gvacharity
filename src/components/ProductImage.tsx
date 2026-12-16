import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Coffee,
  Cookie,
  Gift,
  Link2,
  Package,
  Sparkles,
  Utensils,
  X,
} from 'lucide-react';
import { compressImageToDataUrl } from '../data/presentationData';
import { ProductCategory } from '../types/presentation';

interface ProductImageProps {
  src: string;
  alt: string;
  category: ProductCategory;
  isIllustrative: boolean;
  editable?: boolean;
  onChangeImage?: (newImageUrl: string) => void;
  heightClass?: string;
}

export const ProductImage: React.FC<ProductImageProps> = ({
  src,
  alt,
  category,
  isIllustrative,
  editable = false,
  onChangeImage,
  heightClass = 'h-36 sm:h-32 lg:h-28',
}) => {
  const [failed, setFailed] = useState(false);
  const [urlPromptOpen, setUrlPromptOpen] = useState(false);
  const [urlDraft, setUrlDraft] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const CategoryIcon = category.startsWith('01')
    ? Coffee
    : category.startsWith('02')
    ? Utensils
    : Sparkles;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !onChangeImage) return;
    try {
      const compressed = await compressImageToDataUrl(file);
      onChangeImage(compressed);
    } catch {
      // Ignore invalid image files cleanly
    }
    e.target.value = '';
  };

  return (
    <div
      className={`relative ${heightClass} w-full overflow-hidden rounded-2xl border border-[#5CE1E6]/25 bg-[#0D1323]/85`}
    >
      {!failed && src ? (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
      ) : (
        <div
          className="flex h-full w-full flex-col items-center justify-center gap-1.5"
          style={{
            background:
              'radial-gradient(circle at 30% 25%, rgba(92,225,230,0.28), rgba(27,39,68,0.75) 70%)',
          }}
        >
          <CategoryIcon className="h-7 w-7 text-[#5CE1E6]" />
        </div>
      )}

      {/* Subtle bottom scrim */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-[#0D1323]/70 to-transparent" />

      {failed && !editable && isIllustrative && (
        <span className="pointer-events-none absolute right-2 bottom-2 rounded-xl border border-[#5CE1E6]/35 bg-[#0D1323]/85 px-2 py-0.5 text-[10px] font-medium text-[#5CE1E6]">
          រូបភាពតំណាង
        </span>
      )}

      {/* Publish Own Image Controls in Editing Mode ("របៀបកែសម្រួល") */}
      {editable && onChangeImage && (
        <>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />

          {!urlPromptOpen ? (
            <div className="absolute right-2 bottom-2 left-2 flex items-center justify-between gap-1.5">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-1 rounded-xl border border-[#4ADE80]/70 bg-[#0D1323]/90 px-2.5 py-1 text-[10px] font-bold text-[#4ADE80] shadow-md backdrop-blur-md transition-colors hover:bg-[#4ADE80] hover:text-[#0D1323]"
              >
                <Camera className="h-3 w-3" />
                <span>បង្ហោះរូបភាព</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setUrlDraft(src.startsWith('data:') ? '' : src);
                  setUrlPromptOpen(true);
                }}
                title="ដាក់តំណភ្ជាប់រូបភាព (URL)"
                aria-label="ដាក់តំណភ្ជាប់រូបភាព"
                className="flex h-6 w-6 items-center justify-center rounded-xl border border-[#5CE1E6]/50 bg-[#0D1323]/90 text-[#5CE1E6] shadow-md backdrop-blur-md hover:bg-[#5CE1E6] hover:text-[#0D1323]"
              >
                <Link2 className="h-3 w-3" />
              </button>
            </div>
          ) : (
            <div className="absolute inset-x-1.5 bottom-1.5 flex items-center gap-1 rounded-xl border border-[#5CE1E6]/60 bg-[#0D1323]/95 p-1 shadow-lg">
              <input
                type="url"
                placeholder="https://..."
                value={urlDraft}
                onChange={(e) => setUrlDraft(e.target.value)}
                className="min-w-0 flex-1 bg-transparent px-1.5 text-[10px] text-[#F8FAFC] placeholder:text-[#5CE1E6]/50 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  if (urlDraft.trim()) {
                    onChangeImage(urlDraft.trim());
                  }
                  setUrlPromptOpen(false);
                }}
                className="rounded-lg bg-[#4ADE80] px-2 py-0.5 text-[10px] font-bold text-[#0D1323]"
              >
                យល់ព្រម
              </button>
              <button
                type="button"
                onClick={() => setUrlPromptOpen(false)}
                aria-label="បិទ"
                className="flex h-5 w-5 items-center justify-center rounded-lg text-[#F8FAFC]/70 hover:text-[#F8FAFC]"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};
