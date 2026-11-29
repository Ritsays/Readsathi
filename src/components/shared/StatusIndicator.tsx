import React from 'react';
import { AlertCircle, CheckCircle2, Clock, MinusCircle } from 'lucide-react';
import { ReadingLevelStatus } from '../../types';

interface StatusIndicatorProps {
  status: ReadingLevelStatus;
}

export const StatusIndicator: React.FC<StatusIndicatorProps> = ({ status }) => {
  switch (status) {
    case 'On Track':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#DCFCE7]/70 dark:bg-emerald-950/50 px-2 py-0.5 text-xs font-medium text-[#16A34A] dark:text-emerald-400 whitespace-nowrap">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>On Track</span>
        </span>
      );
    case 'Needs Practice':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#FEF3C7]/80 dark:bg-amber-950/50 px-2 py-0.5 text-xs font-medium text-[#B45309] dark:text-amber-400 whitespace-nowrap">
          <Clock className="h-3.5 w-3.5 text-[#F59E0B] dark:text-amber-400 shrink-0" aria-hidden="true" />
          <span>Needs Practice</span>
        </span>
      );
    case 'Needs Attention':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#FEE2E2]/80 dark:bg-rose-950/50 px-2 py-0.5 text-xs font-medium text-[#EF4444] dark:text-rose-400 whitespace-nowrap">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Needs Attention</span>
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#F1F5F9] dark:bg-slate-800 px-2 py-0.5 text-xs font-medium text-[#64748B] dark:text-slate-400 whitespace-nowrap">
          <MinusCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Not Yet Assessed</span>
        </span>
      );
  }
};
