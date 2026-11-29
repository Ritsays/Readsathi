import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  HelpCircle,
  Info,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SUPPORTED_LANGUAGES } from '../../data/seedData';
import { isComplexWordForLanguage } from '../../services/hindiNlp';
import { speakParentMessage } from '../../services/parentComm';
import { ReadingAssessment, WordAnalysisToken } from '../../types';

interface AnalyseMyWordsPanelProps {
  assessment: ReadingAssessment;
}

export const AnalyseMyWordsPanel: React.FC<AnalyseMyWordsPanelProps> = ({
  assessment,
}) => {
  const { openStudentPracticeWords, settings } = useApp();

  const langInfo =
    SUPPORTED_LANGUAGES.find((l) => l.code === assessment.language) ||
    SUPPORTED_LANGUAGES[0];
  const isRtl = Boolean(langInfo.rtl);

  const expectedTokens = useMemo(
    () => assessment.wordTokens.filter((t) => Boolean(t.expectedWord)),
    [assessment.wordTokens]
  );

  const [selectedToken, setSelectedToken] = useState<WordAnalysisToken | null>(
    () => expectedTokens.find((t) => t.status !== 'correct') || expectedTokens[0] || null
  );
  const [speakingWord, setSpeakingWord] = useState<string | null>(null);
  const [ttsHint, setTtsHint] = useState<string | null>(null);

  const clearWords = useMemo(
    () =>
      Array.from(
        new Set(
          expectedTokens
            .filter((t) => t.status === 'correct' && t.expectedWord)
            .map((t) => t.expectedWord as string)
        )
      ),
    [expectedTokens]
  );

  const practiceWords = useMemo(
    () =>
      Array.from(
        new Set(
          expectedTokens
            .filter(
              (t) =>
                t.expectedWord &&
                (t.status === 'skipped' || t.status === 'substituted')
            )
            .map((t) => t.expectedWord as string)
        )
      ),
    [expectedTokens]
  );

  const uncertainWords = useMemo(
    () =>
      Array.from(
        new Set(
          expectedTokens
            .filter((t) => t.status === 'uncertain' && t.expectedWord)
            .map((t) => t.expectedWord as string)
        )
      ),
    [expectedTokens]
  );

  const handleHearWord = (word: string) => {
    setTtsHint(null);
    setSpeakingWord(word);
    speakParentMessage(
      word,
      assessment.language,
      Math.max(0.75, settings.speechRate - 0.1),
      () => setSpeakingWord(null),
      (err) => {
        setSpeakingWord(null);
        setTtsHint(err);
      }
    );
  };

  const getWordTip = (tok: WordAnalysisToken): string => {
    const word = tok.expectedWord || '';
    const complex = isComplexWordForLanguage(word, assessment.language);
    if (tok.status === 'correct') {
      return 'You read this word clearly! Keep up the steady pace.';
    }
    if (tok.status === 'skipped') {
      return complex
        ? 'This is a longer or joined-letter word that was skipped. Tap "Hear Word", break it into two small parts, and say it slowly.'
        : 'This word was skipped. Point with your finger under each word as you read so none get missed.';
    }
    if (tok.status === 'substituted') {
      return complex
        ? 'This word has multiple syllables or vowel marks. Listen carefully to the ending sound and try reading it aloud twice.'
        : 'A different word was heard here. Look closely at the first letter and vowel mark before saying it aloud.';
    }
    return 'Speech capture was slightly unsure here. Tap "Hear Word" and listen to your own recording to check if it sounded clear.';
  };

  const getChipStyle = (tok: WordAnalysisToken, isSelected: boolean) => {
    const ring = isSelected ? 'ring-2 ring-offset-1 ring-[#172033] dark:ring-white' : '';
    switch (tok.status) {
      case 'correct':
        return `${ring} border-emerald-200 dark:border-emerald-800/70 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200`;
      case 'uncertain':
        return `${ring} border-[#C7D2FE] dark:border-sky-800/70 bg-[#EEF2FF] dark:bg-sky-950/40 text-[#4338CA] dark:text-sky-200`;
      default:
        return `${ring} border-amber-300 dark:border-amber-700/70 bg-amber-50 dark:bg-[#3A2D19] text-amber-950 dark:text-amber-200`;
    }
  };

  return (
    <div className="space-y-4 rounded-2xl border border-[#E8EDF2] dark:border-[#2C3036] bg-white dark:bg-[#1B1D20] p-4 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="font-display text-lg font-semibold text-[#172033] dark:text-[#ECEBE6]">
            Analyse My Words
          </h3>
          <p className="text-xs text-[#64748B] dark:text-[#9CA1AA]">
            Tap any word below to hear how it sounds and practise tricky ones.
          </p>
        </div>

        {practiceWords.length > 0 && (
          <button
            type="button"
            onClick={() => openStudentPracticeWords(practiceWords)}
            className="no-print btn-tactile inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#6366F1] hover:bg-[#4F46E5] px-4 py-2 text-xs font-semibold text-white cursor-pointer shrink-0 transition-colors"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>Practise {practiceWords.length} Words</span>
          </button>
        )}
      </div>

      {/* Summary Counts */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#16A34A] dark:text-emerald-300">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Clear</span>
          </div>
          <div className="mt-1 font-mono-num text-xl font-bold text-[#15803D] dark:text-emerald-200">
            {clearWords.length}
          </div>
        </div>

        <div className="rounded-xl border border-amber-200/80 dark:border-[#4B3F24] bg-amber-50/70 dark:bg-[#272116] p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#D97706] dark:text-amber-300">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Practise</span>
          </div>
          <div className="mt-1 font-mono-num text-xl font-bold text-[#B45309] dark:text-amber-200">
            {practiceWords.length}
          </div>
        </div>

        <div className="rounded-xl border border-[#C7D2FE] dark:border-sky-900/60 bg-[#EEF2FF]/70 dark:bg-sky-950/30 p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#6366F1] dark:text-sky-300">
            <HelpCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Check</span>
          </div>
          <div className="mt-1 font-mono-num text-xl font-bold text-[#4338CA] dark:text-sky-200">
            {uncertainWords.length}
          </div>
        </div>
      </div>

      {/* Interactive Story Word Map (Accessible: Icon + Color + Label) */}
      <div>
        <div className="mb-2 flex flex-wrap items-center gap-3 text-[11px] font-medium text-[#64748B] dark:text-[#9398A0]">
          <span className="inline-flex items-center gap-1 text-[#16A34A] dark:text-emerald-400">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Read Clearly</span>
          </span>
          <span className="inline-flex items-center gap-1 text-[#D97706] dark:text-amber-300">
            <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Skipped / Changed</span>
          </span>
          <span className="inline-flex items-center gap-1 text-[#6366F1] dark:text-sky-300">
            <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Unsure Match</span>
          </span>
        </div>

        <div
          dir={isRtl ? 'rtl' : 'ltr'}
          className="flex flex-wrap gap-2 rounded-xl border border-[#E8EDF2] dark:border-[#2C3036] bg-[#F8FAFC] dark:bg-[#222529] p-4"
        >
          {expectedTokens.map((tok) => {
            const isSelected = selectedToken?.id === tok.id;
            return (
              <button
                key={tok.id}
                type="button"
                onClick={() => setSelectedToken(tok)}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 py-1.5 font-indic text-base font-medium transition-all cursor-pointer ${getChipStyle(
                  tok,
                  isSelected
                )}`}
              >
                {tok.status === 'correct' ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 opacity-80" aria-hidden="true" />
                ) : tok.status === 'uncertain' ? (
                  <HelpCircle className="h-3.5 w-3.5 shrink-0 opacity-80" aria-hidden="true" />
                ) : (
                  <AlertCircle className="h-3.5 w-3.5 shrink-0 opacity-80" aria-hidden="true" />
                )}
                <span>{tok.expectedWord}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Word Helper Card */}
      {selectedToken && selectedToken.expectedWord && (
        <div className="no-print rounded-xl border border-[#99F6E4] dark:border-[#294540] bg-[#CCFBF1]/35 dark:bg-[#192826] p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-[#0F766E] dark:text-[#4DB6AC]">
                Word Helper
              </div>
              <div className="mt-1 flex flex-wrap items-baseline gap-2.5">
                <span
                  dir={isRtl ? 'rtl' : 'ltr'}
                  className="font-indic text-2xl font-bold text-[#172033] dark:text-[#ECEBE6]"
                >
                  {selectedToken.expectedWord}
                </span>
                {selectedToken.status === 'substituted' && selectedToken.spokenWord && (
                  <span className="text-xs text-[#64748B] dark:text-[#CBCAC4]">
                    (Heard as:{' '}
                    <strong className="font-indic text-[#D97706] dark:text-amber-300">
                      {selectedToken.spokenWord}
                    </strong>
                    )
                  </span>
                )}
                {selectedToken.status === 'skipped' && (
                  <span className="text-xs font-semibold text-[#D97706] dark:text-amber-300">
                    (Word was skipped)
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[#172033]/80 dark:text-[#CBCAC4]">
                {getWordTip(selectedToken)}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleHearWord(selectedToken.expectedWord!)}
                className="btn-tactile inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] dark:bg-[#1E7A70] px-4 py-2 text-xs font-semibold text-white cursor-pointer transition-colors"
              >
                <Volume2 className="h-4 w-4" aria-hidden="true" />
                <span>{speakingWord === selectedToken.expectedWord ? 'Speaking...' : 'Hear Word'}</span>
              </button>

              {selectedToken.status !== 'correct' && (
                <button
                  type="button"
                  onClick={() =>
                    openStudentPracticeWords([
                      selectedToken.expectedWord!,
                      ...practiceWords.filter((w) => w !== selectedToken.expectedWord),
                    ])
                  }
                  className="btn-tactile inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#E8EDF2] dark:border-[#363B42] bg-white dark:bg-[#23262A] px-3.5 py-2 text-xs font-semibold text-[#172033] dark:text-[#ECEBE6] hover:bg-[#F8FAFC] cursor-pointer"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#6366F1]" aria-hidden="true" />
                  <span>Practise Word</span>
                </button>
              )}
            </div>
          </div>

          {ttsHint && (
            <p className="mt-2 text-[11px] text-[#D97706] dark:text-amber-300">{ttsHint}</p>
          )}
        </div>
      )}

      {/* Transparency Note */}
      <div className="flex items-start gap-2 text-[11px] text-[#64748B] dark:text-[#9398A0]">
        <Info className="h-3.5 w-3.5 mt-0.5 shrink-0" aria-hidden="true" />
        <span>
          Word matching compares speech-to-text recognition with the story text. Sometimes microphone capture mishears a word — tap &ldquo;Listen to My Reading&rdquo; to verify by ear!
        </span>
      </div>
    </div>
  );
};
