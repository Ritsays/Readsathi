import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronLeft, ChevronRight, Globe2 } from 'lucide-react';
import { SUPPORTED_LANGUAGES } from '../../data/seedData';
import { LanguageCode } from '../../types';

interface CompactLanguageSelectorProps {
  selectedLang: LanguageCode;
  onSelect: (code: LanguageCode) => void;
  aiKeyConfigured?: boolean;
  compact?: boolean;
}

export const CompactLanguageSelector: React.FC<CompactLanguageSelectorProps> = ({
  selectedLang,
  onSelect,
  aiKeyConfigured = false,
  compact = false,
}) => {
  const [listOpen, setListOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const activeIndex = Math.max(
    0,
    SUPPORTED_LANGUAGES.findIndex((l) => l.code === selectedLang)
  );
  const activeLang = SUPPORTED_LANGUAGES[activeIndex] || SUPPORTED_LANGUAGES[0];

  const hasBrowserSpeechRec =
    typeof window !== 'undefined' &&
    Boolean(
      (window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition ||
        (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition
    );

  const isLimitedBrowserAsr =
    activeLang.code === 'or-IN' || activeLang.code === 'as-IN' || !hasBrowserSpeechRec;

  const stepLanguage = (dir: -1 | 1) => {
    const nextIdx =
      (activeIndex + dir + SUPPORTED_LANGUAGES.length) % SUPPORTED_LANGUAGES.length;
    onSelect(SUPPORTED_LANGUAGES[nextIdx].code);
  };

  useEffect(() => {
    const handleOutside = (ev: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(ev.target as Node)) {
        setListOpen(false);
      }
    };
    const handleEsc = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setListOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  return (
    <div ref={containerRef} className="relative">
      {/* Single Active Language Control + Quick Interactive Prev/Next Stepper */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => stepLanguage(-1)}
          aria-label="Previous language"
          className="btn-tactile flex h-[46px] w-[42px] shrink-0 items-center justify-center rounded-xl border border-[#E8EDF2] dark:border-[#343941] bg-[#F8FAFC] dark:bg-[#23262A] text-[#64748B] dark:text-[#CBCAC4] hover:border-[#0D9488] hover:text-[#0D9488] cursor-pointer transition-colors"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          aria-expanded={listOpen}
          aria-haspopup="listbox"
          onClick={() => setListOpen((v) => !v)}
          className="btn-tactile flex min-h-[46px] flex-1 min-w-0 items-center justify-between gap-2.5 rounded-xl border border-[#E8EDF2] dark:border-[#363B42] bg-[#F8FAFC] dark:bg-[#23262A] px-3.5 py-2 text-left hover:border-[#0D9488] cursor-pointer transition-colors"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <Globe2 className="h-4 w-4 shrink-0 text-[#0D9488] dark:text-[#4DB6AC]" aria-hidden="true" />
            <div className="min-w-0">
              <div className="flex items-baseline gap-1.5 truncate">
                <span className="font-indic text-sm font-semibold text-[#172033] dark:text-[#EFECE6]">
                  {activeLang.nativeName}
                </span>
                <span className="text-xs font-medium text-[#64748B] dark:text-[#9CA3AF]">
                  · {activeLang.name}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span className="font-mono-num text-[11px] font-semibold text-[#64748B] dark:text-[#9CA3AF]">
              {activeIndex + 1}/{SUPPORTED_LANGUAGES.length}
            </span>
            <ChevronDown
              className={`h-4 w-4 text-[#0D9488] dark:text-[#4DB6AC] transition-transform ${
                listOpen ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </div>
        </button>

        <button
          type="button"
          onClick={() => stepLanguage(1)}
          aria-label="Next language"
          className="btn-tactile flex h-[46px] w-[42px] shrink-0 items-center justify-center rounded-xl border border-[#E8EDF2] dark:border-[#343941] bg-[#F8FAFC] dark:bg-[#23262A] text-[#64748B] dark:text-[#CBCAC4] hover:border-[#0D9488] hover:text-[#0D9488] cursor-pointer transition-colors"
        >
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Scrollable Window of All 13 Languages */}
      {listOpen && (
        <div
          role="listbox"
          aria-label="Choose a reading language"
          className="absolute left-0 right-0 top-full mt-1.5 max-h-52 overflow-y-auto rounded-2xl border border-[#E8EDF2] dark:border-[#363B42] bg-white dark:bg-[#1F2227] p-1.5 shadow-lg z-40"
        >
          {SUPPORTED_LANGUAGES.map((lang) => {
            const active = lang.code === activeLang.code;
            return (
              <button
                key={lang.code}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  onSelect(lang.code);
                  setListOpen(false);
                }}
                className={`flex w-full min-h-[42px] items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#CCFBF1]/70 dark:bg-[#1C2A28] text-[#0F766E] dark:text-[#6FD3C9] font-semibold'
                    : 'text-[#172033] dark:text-[#CBCAC4] hover:bg-[#F8FAFC] dark:hover:bg-[#292D32]'
                }`}
              >
                <div className="flex items-baseline gap-2 min-w-0 truncate">
                  <span className="font-indic text-sm font-semibold">{lang.nativeName}</span>
                  <span className="text-xs text-[#64748B] dark:text-slate-400">{lang.name}</span>
                </div>
                {active && (
                  <Check className="h-4 w-4 shrink-0 text-[#0D9488] dark:text-[#4DB6AC]" aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Minimal 1-Line Capability Hint */}
      {!compact && (
        <div className="mt-1.5 text-[11px] text-[#64748B] dark:text-[#9398A0]">
          {isLimitedBrowserAsr
            ? aiKeyConfigured
              ? `${activeLang.scriptName} · AI transcription`
              : `${activeLang.scriptName} · Audio recording ready`
            : `${activeLang.scriptName} · Voice ready`}
        </div>
      )}
    </div>
  );
};
