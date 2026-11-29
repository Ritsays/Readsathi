import React, { useMemo, useState } from 'react';
import { ArrowLeft, Check, CheckCircle2, Sparkles, Star, Volume2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { speakParentMessage } from '../../services/parentComm';
import {
  playAssessmentCompleteChime,
  playCorrectWordChime,
} from '../../services/soundEffects';
import { PracticeSession } from '../../types';

const FALLBACK_STARTER_WORDS = ['सुबह', 'स्कूल', 'किताब', 'दोस्त', 'कहानी', 'बगीचा'];

export const StudentWordPractice: React.FC = () => {
  const {
    studentPortal,
    studentPracticeWords,
    submitStudentPractice,
    setStudentSection,
    settings,
  } = useApp();

  const student = studentPortal?.student;
  const targetWords = useMemo(() => {
    const base =
      studentPracticeWords.length > 0
        ? studentPracticeWords
        : studentPortal?.recommendedWords?.length
          ? studentPortal.recommendedWords
          : FALLBACK_STARTER_WORDS;
    return Array.from(new Set(base)).slice(0, 10);
  }, [studentPracticeWords, studentPortal?.recommendedWords]);

  const [practicedSet, setPracticedSet] = useState<Set<string>>(new Set());
  const [speakingWord, setSpeakingWord] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [completedBanner, setCompletedBanner] = useState(false);

  const toggleWordDone = (word: string) => {
    setPracticedSet((prev) => {
      const next = new Set(prev);
      if (next.has(word)) {
        next.delete(word);
      } else {
        next.add(word);
        playCorrectWordChime();
      }
      return next;
    });
  };

  const handleSpeakWord = (word: string) => {
    if (!student) return;
    setSpeakingWord(word);
    speakParentMessage(
      word,
      student.preferredLanguage,
      Math.max(0.75, settings.speechRate - 0.1),
      () => setSpeakingWord(null),
      () => setSpeakingWord(null)
    );
  };

  const handleCompleteSet = async () => {
    if (!student || practicedSet.size === 0) return;
    setSaving(true);
    const completed = Array.from(practicedSet);
    const scorePercent = Math.round((completed.length / targetWords.length) * 100);
    const session: PracticeSession = {
      id: `stu-prac-${Date.now()}`,
      studentId: student.studentId,
      date: new Date().toISOString(),
      focusArea: 'Student Self Word Practice',
      targetWords,
      completedWords: completed,
      durationSeconds: completed.length * 12,
      scorePercent,
    };

    try {
      await submitStudentPractice(session);
      playAssessmentCompleteChime();
      setCompletedBanner(true);
    } finally {
      setSaving(false);
    }
  };

  const progressPct = Math.round((practicedSet.size / Math.max(1, targetWords.length)) * 100);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <button
            type="button"
            onClick={() => setStudentSection('home')}
            className="mb-1 inline-flex items-center gap-1 text-xs font-semibold text-[#64748B] hover:text-[#172033] dark:text-[#9CA1AA] dark:hover:text-[#ECEBE6] cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Home</span>
          </button>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-[#172033] dark:text-[#ECEBE6]">
            Word Practice Cards
          </h1>
          <p className="mt-0.5 text-xs sm:text-sm text-[#64748B] dark:text-[#9CA1AA]">
            Tap Hear Word, say it clearly aloud, and mark each card Got It!
          </p>
        </div>

        <div className="font-mono-num text-sm font-semibold text-[#0D9488] dark:text-[#4DB6AC]">
          {practicedSet.size}/{targetWords.length} Mastered
        </div>
      </div>

      {/* Gamified Progress Bar */}
      <div className="h-3 w-full overflow-hidden rounded-full bg-[#E8EDF2] dark:bg-[#23262A]">
        <div
          className="h-full rounded-full bg-[#0D9488] dark:bg-[#4DB6AC] transition-all duration-300"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {completedBanner && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 dark:border-[#294540] bg-emerald-50 dark:bg-[#1C2A28] p-4 text-sm text-[#15803D] dark:text-emerald-200">
          <div className="flex items-center gap-2 font-semibold">
            <Star className="h-5 w-5 fill-[#F59E0B] text-[#F59E0B]" />
            <span>Awesome practice! You earned +2 Reading Stars!</span>
          </div>
          <button
            type="button"
            onClick={() => setStudentSection('home')}
            className="btn-tactile min-h-[40px] rounded-xl bg-[#0D9488] hover:bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
          >
            Back to Home
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
        {targetWords.map((word) => {
          const mastered = practicedSet.has(word);
          const isSpeaking = speakingWord === word;
          return (
            <div
              key={word}
              className={`rounded-2xl border p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors ${
                mastered
                  ? 'border-[#0D9488] dark:border-[#2A786F] bg-[#CCFBF1]/45 dark:bg-[#1C2A28]'
                  : 'border-[#E8EDF2] dark:border-[#2C3036] bg-white dark:bg-[#1B1D20]'
              }`}
            >
              <div className="font-indic text-2xl font-semibold text-[#172033] dark:text-[#ECEBE6]">
                {word}
              </div>

              <div className="mt-4 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleSpeakWord(word)}
                  className="btn-tactile inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#E8EDF2] dark:border-[#363B42] bg-[#F8FAFC] dark:bg-[#23262A] px-3 py-2 text-xs font-semibold text-[#172033] dark:text-[#ECEBE6] hover:bg-[#CCFBF1]/35 cursor-pointer transition-colors"
                >
                  <Volume2 className="h-4 w-4 text-[#0D9488] dark:text-[#4DB6AC]" aria-hidden="true" />
                  <span>{isSpeaking ? 'Speaking...' : 'Hear Word'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => toggleWordDone(word)}
                  className={`btn-tactile inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer transition-colors ${
                    mastered
                      ? 'bg-[#16A34A] hover:bg-[#15803D] text-white'
                      : 'bg-[#6366F1] hover:bg-[#4F46E5] text-white'
                  }`}
                >
                  <Check className="h-4 w-4" aria-hidden="true" />
                  <span>{mastered ? 'Done!' : 'Got It'}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          disabled={practicedSet.size === 0 || saving}
          onClick={() => void handleCompleteSet()}
          className="btn-tactile inline-flex min-h-[48px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] px-6 py-3 text-sm font-semibold text-white cursor-pointer disabled:opacity-50 transition-colors"
        >
          {saving ? (
            <span>Saving stars...</span>
          ) : (
            <>
              <CheckCircle2 className="h-4.5 w-4.5" aria-hidden="true" />
              <span>Save Practice Progress</span>
              <Sparkles className="h-4.5 w-4.5" aria-hidden="true" />
            </>
          )}
        </button>
      </div>
    </div>
  );
};
