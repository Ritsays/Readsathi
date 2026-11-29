import React from 'react';

export const BRAND_LOGO_SRC =
  '/assets/aistudio/c341f402-5a4f-4777-98ae-b6e9139536fe_ab088aee.png';

interface BrandMarkProps {
  compact?: boolean;
}

export const BrandMark: React.FC<BrandMarkProps> = ({ compact = false }) => {
  return (
    <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
      <img
        src={BRAND_LOGO_SRC}
        alt="Read Saathi"
        className="h-9 w-9 rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-white object-contain p-0.5 shrink-0"
      />
      {!compact && (
        <span className="font-display text-base font-bold tracking-tight text-[#172033] dark:text-white">
          Read Saathi
        </span>
      )}
    </div>
  );
};
