import React from 'react';

interface BrandMarkProps {
  compact?: boolean;
}

export const BrandMark: React.FC<BrandMarkProps> = ({ compact = false }) => {
  return (
    <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
      <svg
        width="30"
        height="30"
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="36" height="36" rx="9" className="fill-slate-900 dark:fill-teal-600" />
        <path
          d="M8.5 12.5C11.2 11.4 14.8 11.8 18 13.8C21.2 11.8 24.8 11.4 27.5 12.5V24.5C24.8 23.4 21.2 23.8 18 25.8C14.8 23.8 11.2 23.4 8.5 24.5V12.5Z"
          stroke="#FFFFFF"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        <path d="M18 13.8V25.5" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" />
        <path
          d="M14.2 9.2C15.3 8.1 16.6 7.5 18 7.5C19.4 7.5 20.7 8.1 21.8 9.2"
          stroke="#2DD4BF"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <path
          d="M12.2 17.5V19.5M14.8 16.5V20.5M21.2 16.5V20.5M23.8 17.5V19.5"
          stroke="#5EEAD4"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
      </svg>
      {!compact && (
        <span className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white">
          Read Saathi
        </span>
      )}
    </div>
  );
};
