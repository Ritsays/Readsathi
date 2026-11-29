import React, { useEffect, useState } from 'react';
import { Check, Download, FileText, Printer, X } from 'lucide-react';
import { SUPPORTED_LANGUAGES } from '../../data/seedData';
import {
  PrintableReportPayload,
  attemptPrintWithFallback,
  downloadPrintableHtml,
} from '../../services/printReport';
import { WordMatchStatus } from '../../types';

interface PrintPreviewModalProps {
  open: boolean;
  payload: PrintableReportPayload | null;
  filename: string;
  onClose: () => void;
}

function getTokenBadgeClass(status: WordMatchStatus): string {
  switch (status) {
    case 'correct':
      return 'bg-emerald-50 text-emerald-900 border-emerald-200';
    case 'skipped':
      return 'bg-rose-50 text-rose-800 border-rose-300 line-through';
    case 'substituted':
      return 'bg-orange-50 text-orange-900 border-orange-300';
    case 'additional':
      return 'bg-sky-50 text-sky-900 border-sky-300';
    case 'uncertain':
      return 'bg-amber-50 text-amber-900 border-amber-300';
  }
}

export const PrintPreviewModal: React.FC<PrintPreviewModalProps> = ({
  open,
  payload,
  filename,
  onClose,
}) => {
  const [downloaded, setDownloaded] = useState(false);
  const [printBlockedNotice, setPrintBlockedNotice] = useState(false);

  useEffect(() => {
    if (!open) {
      setDownloaded(false);
      setPrintBlockedNotice(false);
    }
  }, [open]);

  if (!open || !payload) return null;

  const langInfo = payload.assessment
    ? SUPPORTED_LANGUAGES.find((l) => l.code === payload.assessment?.language)
    : null;
  const isRtl = Boolean(langInfo?.rtl);

  const handleDownload = () => {
    downloadPrintableHtml(filename, payload);
    setDownloaded(true);
    setPrintBlockedNotice(false);
    window.setTimeout(() => setDownloaded(false), 3000);
  };

  const handleRetryNativePrint = () => {
    setPrintBlockedNotice(false);
    attemptPrintWithFallback(() => setPrintBlockedNotice(true));
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-5 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="print-preview-modal-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#E8EDF2] dark:border-[#2C3036] bg-white dark:bg-[#1B1D20] shadow-xl">
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#E8EDF2] dark:border-[#2C3036] px-5 py-4">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#CCFBF1] dark:bg-[#1C2A28] text-[#0D9488] dark:text-[#4DB6AC]">
              <FileText className="h-4.5 w-4.5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id="print-preview-modal-title"
                className="font-display text-base font-semibold text-[#172033] dark:text-[#ECEBE6]"
              >
                Printable Report Ready
              </h2>
              <p className="mt-0.5 text-xs text-[#64748B] dark:text-[#9CA1AA]">
                Embedded preview blocks browser print popups. Download the printable sheet below or press{' '}
                <kbd className="rounded border border-[#E8EDF2] dark:border-[#363B42] px-1.5 py-0.5 font-mono-num text-[11px]">
                  Ctrl+P
                </kbd>{' '}
                /{' '}
                <kbd className="rounded border border-[#E8EDF2] dark:border-[#363B42] px-1.5 py-0.5 font-mono-num text-[11px]">
                  Cmd+P
                </kbd>
                .
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close printable preview"
            className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F8FAFC] dark:text-[#9CA1AA] dark:hover:bg-[#292D32] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable White-Paper Preview Sheet */}
        <div className="flex-1 overflow-y-auto bg-[#F8FAFC] dark:bg-[#141517] p-4 sm:p-6">
          <div className="mx-auto max-w-2xl rounded-2xl border border-[#E8EDF2] bg-white p-5 sm:p-7 text-[#172033] shadow-xs space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-2 border-b border-[#E8EDF2] pb-3">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#0D9488]">
                  Read Saathi
                </div>
                <h3 className="font-display text-lg font-bold text-[#172033]">
                  {payload.title}
                </h3>
                <div className="text-xs text-[#64748B]">{payload.subtitle}</div>
              </div>
              <div className="text-[11px] text-[#64748B]">{payload.printedAtLabel}</div>
            </div>

            {payload.kind === 'assessment' && payload.assessment && (
              <>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  <div className="rounded-xl border border-[#E8EDF2] bg-[#F8FAFC] p-3">
                    <div className="text-[11px] text-[#64748B]">Accuracy</div>
                    <div className="font-mono-num text-xl font-bold text-[#0D9488]">
                      {payload.assessment.accuracy}%
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#E8EDF2] bg-[#F8FAFC] p-3">
                    <div className="text-[11px] text-[#64748B]">Reading Speed</div>
                    <div className="font-mono-num text-xl font-bold text-[#172033]">
                      {payload.assessment.durationSeconds >= 5 &&
                      (payload.assessment.correctWords > 0 ||
                        payload.assessment.recognizedTranscript.trim().length > 0)
                        ? `${payload.assessment.cwpm} CWPM`
                        : '—'}
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#E8EDF2] bg-[#F8FAFC] p-3">
                    <div className="text-[11px] text-[#64748B]">Correct Words</div>
                    <div className="font-mono-num text-xl font-bold text-[#16A34A]">
                      {payload.assessment.correctWords}/{payload.assessment.totalPassageWords}
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#E8EDF2] bg-[#F8FAFC] p-3">
                    <div className="text-[11px] text-[#64748B]">Skip / Sub / Add</div>
                    <div className="font-mono-num text-base font-bold text-[#172033] mt-1">
                      {payload.assessment.skippedWords} / {payload.assessment.substitutedWords} /{' '}
                      {payload.assessment.additionalWords}
                    </div>
                  </div>
                </div>

                <div>
                  <div className="mb-2 text-xs font-semibold text-[#172033]">
                    Word-Level Passage Analysis
                  </div>
                  <div
                    dir={isRtl ? 'rtl' : 'ltr'}
                    className="flex flex-wrap gap-1.5 rounded-xl border border-[#E8EDF2] bg-[#F8FAFC] p-4"
                  >
                    {payload.assessment.wordTokens.map((tok) => (
                      <span
                        key={tok.id}
                        className={`rounded-lg border px-2 py-0.5 font-indic text-sm ${getTokenBadgeClass(
                          tok.status
                        )}`}
                      >
                        {tok.expectedWord || tok.spokenWord}
                        {tok.status === 'substituted' && tok.spokenWord && (
                          <span className="ml-1 text-[11px]">({tok.spokenWord})</span>
                        )}
                      </span>
                    ))}
                  </div>
                </div>

                {payload.assessment.difficultWords.length > 0 && (
                  <div>
                    <div className="mb-1.5 text-xs font-semibold text-[#172033]">
                      Words to Practise
                    </div>
                    <div dir={isRtl ? 'rtl' : 'ltr'} className="flex flex-wrap gap-1.5">
                      {payload.assessment.difficultWords.map((w) => (
                        <span
                          key={w}
                          className="rounded-lg border border-orange-200 bg-orange-50 px-2.5 py-0.5 font-indic text-xs font-semibold text-orange-900"
                        >
                          {w}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {payload.tips && payload.tips.length > 0 && (
                  <div className="rounded-xl border border-[#E8EDF2] p-3.5">
                    <div className="mb-1 text-xs font-semibold text-[#172033]">
                      Practice Suggestions
                    </div>
                    <ul className="list-disc pl-4 space-y-1 text-xs text-[#64748B]">
                      {payload.tips.map((tip, idx) => (
                        <li key={idx}>{tip}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            )}

            {payload.kind === 'history' && payload.historyRows && (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E8EDF2] bg-[#F8FAFC] text-[#64748B]">
                      <th className="py-2 pr-2">Student</th>
                      <th className="py-2 pr-2">Language</th>
                      <th className="py-2 pr-2">Date</th>
                      <th className="py-2 pr-2">Passage</th>
                      <th className="py-2 pr-2 text-right">Accuracy</th>
                      <th className="py-2 text-right">CWPM</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8EDF2]">
                    {payload.historyRows.map((row, i) => (
                      <tr key={i}>
                        <td className="py-1.5 pr-2 font-medium">{row.studentName}</td>
                        <td className="py-1.5 pr-2">{row.languageName}</td>
                        <td className="py-1.5 pr-2 whitespace-nowrap">{row.dateLabel}</td>
                        <td className="py-1.5 pr-2 font-indic">{row.passageTitle}</td>
                        <td className="py-1.5 pr-2 text-right font-mono-num font-bold">
                          {row.accuracy}%
                        </td>
                        <td className="py-1.5 text-right font-mono-num">{row.cwpm}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[#E8EDF2] dark:border-[#2C3036] px-5 py-3.5">
          <div className="text-xs text-[#B45309] dark:text-amber-300">
            {printBlockedNotice
              ? 'Browser print is blocked in this embedded frame — use the Download button.'
              : ''}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleRetryNativePrint}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#E8EDF2] dark:border-[#363B42] bg-white dark:bg-[#23262A] px-4 py-2 text-xs font-semibold text-[#172033] dark:text-[#ECEBE6] hover:bg-[#F8FAFC] cursor-pointer"
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              <span>Try Browser Print</span>
            </button>

            <button
              type="button"
              onClick={handleDownload}
              className="btn-tactile inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white cursor-pointer transition-colors"
            >
              {downloaded ? (
                <Check className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Download className="h-4 w-4" aria-hidden="true" />
              )}
              <span>
                {downloaded
                  ? 'Downloaded! Open file to Print / Save PDF'
                  : 'Download Printable Report (.html)'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
