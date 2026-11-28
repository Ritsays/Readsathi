import React, { useMemo, useState } from 'react';
import { CheckCircle2, Play, Sparkles, Volume2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SUPPORTED_LANGUAGES } from '../../data/seedData';
import { speakParentMessage } from '../../services/parentComm';
import { generatePracticeRecommendation } from '../../services/practiceEngine';

export const PersonalizedPractice: React.FC = () => {
  const {
    students,
    assessments,
    practiceSessions,
    passages,
    selectedStudentId,
    addPracticeSession,
    settings,
  } = useApp();

  const [studentId, setStudentId] = useState<string>(
    selectedStudentId || students[0]?.id || ''
  );
  const [practicing, setPracticing] = useState<boolean>(false);
  const [masteredSet, setMasteredSet] = useState<Set<string>>(new Set());
  const [practiceSavedMsg, setPracticeSavedMsg] = useState<string | null>(null);
  const [ttsNotice, setTtsNotice] = useState<string | null>(null);

  const student = students.find((s) => s.id === studentId) || students[0] || null;
  const studentLang = student?.preferredLanguage || 'hi-IN';
  const langInfo = SUPPORTED_LANGUAGES.find((l) => l.code === studentLang);
  const isRtl = Boolean(langInfo?.rtl);

  const recommendation = useMemo(() => {
    if (!student) return null;
    return generatePracticeRecommendation(
      student,
      assessments,
      practiceSessions,
      passages
    );
  }, [student, assessments, practiceSessions, passages]);

  const studentHistory = useMemo(() => {
    if (!student) return [];
    return [...practiceSessions]
      .filter((p) => p.studentId === student.id)
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [student, practiceSessions]);

  const handleToggleWordMastered = (word: string) => {
    setMasteredSet((prev) => {
      const next = new Set(prev);
      if (next.has(word)) next.delete(word);
      else next.add(word);
      return next;
    });
  };

  const handleCompletePractice = () => {
    if (!student || !recommendation) return;
    const targetWords = recommendation.targetWords.map((w) => w.word);
    const completedWords = targetWords.filter((w) => masteredSet.has(w));
    const scorePercent =
      targetWords.length > 0
        ? Math.round((completedWords.length / targetWords.length) * 100)
        : 100;

    addPracticeSession({
      studentId: student.id,
      date: new Date().toISOString(),
      focusArea: recommendation.focusTitle,
      targetWords,
      completedWords,
      durationSeconds: recommendation.estimatedMinutes * 45,
      scorePercent,
    });

    setPracticing(false);
    setMasteredSet(new Set());
    setPracticeSavedMsg(
      `Practice saved for ${student.name} (${scorePercent}% mastered). Recommendations have adapted!`
    );
    setTimeout(() => setPracticeSavedMsg(null), 4000);
  };

  const handleSpeak = (text: string, lang = studentLang) => {
    setTtsNotice(null);
    speakParentMessage(
      text,
      lang,
      settings.speechRate,
      undefined,
      (err) => setTtsNotice(err)
    );
  };

  if (!student || !recommendation) {
    return (
      <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center text-sm text-slate-500 dark:text-slate-400">
        Add students first to generate personalized practice exercises.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            AI Personalized Practice
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Adaptive word cards and reading drills tailored to each child&apos;s preferred language and recent assessment mistakes.
          </p>
        </div>

        <select
          value={student.id}
          onChange={(e) => {
            setStudentId(e.target.value);
            setPracticing(false);
            setMasteredSet(new Set());
            setTtsNotice(null);
          }}
          aria-label="Select student for personalized practice"
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm font-medium text-slate-800 dark:text-slate-200 focus:border-teal-600 focus:outline-none"
        >
          {students.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} (Grade {s.grade} · {s.preferredLanguage})
            </option>
          ))}
        </select>
      </div>

      {practiceSavedMsg && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 px-4 py-3 text-xs font-medium text-emerald-800 dark:text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{practiceSavedMsg}</span>
        </div>
      )}

      {ttsNotice && (
        <div className="rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-4 py-2.5 text-xs text-amber-800 dark:text-amber-200">
          {ttsNotice}
        </div>
      )}

      {/* Adaptive Focus Banner */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-teal-800 dark:text-teal-400">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {langInfo ? `${langInfo.name} (${langInfo.nativeName})` : studentLang} ·{' '}
                {recommendation.recommendedDifficulty} · ~{recommendation.estimatedMinutes} min
              </span>
            </div>
            <h2 className="mt-1 font-display text-xl font-bold text-slate-900 dark:text-slate-100">
              {recommendation.focusTitle}
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {recommendation.focusReason}
            </p>
            <p className="mt-2 rounded-lg bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-xs text-slate-700 dark:text-slate-300">
              <span className="font-semibold">Coaching Strategy:</span>{' '}
              {recommendation.strategyTip}
            </p>
          </div>

          {!practicing ? (
            <button
              type="button"
              onClick={() => {
                setMasteredSet(new Set());
                setPracticing(true);
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              <span>Start Practice</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleCompletePractice}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 dark:bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 dark:hover:bg-teal-500 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>Complete &amp; Save Practice</span>
            </button>
          )}
        </div>

        {/* Personalized Word Cards */}
        <div className="mt-6">
          <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-slate-100">
            Personalised Word Cards{' '}
            {practicing && '(Tap "Mark Read" as the student reads each card aloud)'}
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {recommendation.targetWords.map((card) => {
              const isMastered = masteredSet.has(card.word);
              return (
                <div
                  key={card.word}
                  className={`rounded-xl border p-4 transition-colors ${
                    isMastered
                      ? 'border-emerald-300 dark:border-emerald-700 bg-emerald-50/60 dark:bg-emerald-950/40'
                      : 'border-slate-200 dark:border-slate-800 bg-[#FAF9F6] dark:bg-slate-950'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div dir={isRtl ? 'rtl' : 'ltr'}>
                      <div className="font-hindi text-2xl font-bold text-slate-900 dark:text-slate-100">
                        {card.word}
                      </div>
                      <div className="mt-0.5 font-hindi text-xs text-slate-500 dark:text-slate-400">
                        Parts: {card.syllableHint}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSpeak(card.word, studentLang)}
                      aria-label={`Listen to ${card.word}`}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Volume2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      {card.reason}
                    </span>
                    {practicing && (
                      <button
                        type="button"
                        onClick={() => handleToggleWordMastered(card.word)}
                        className={`rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer ${
                          isMastered
                            ? 'bg-emerald-600 text-white'
                            : 'border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        {isMastered ? 'Mastered' : 'Mark Read'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Recommended Practice Passage */}
        {recommendation.recommendedPassage && (
          <div className="mt-6 rounded-xl border border-slate-200 dark:border-slate-800 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Practice Passage · Grade {recommendation.recommendedPassage.grade} ·{' '}
                  {recommendation.recommendedPassage.difficulty}
                </div>
                <h3
                  dir={
                    recommendation.recommendedPassage.language === 'ur-IN'
                      ? 'rtl'
                      : 'ltr'
                  }
                  className="font-hindi text-lg font-semibold text-slate-900 dark:text-slate-100"
                >
                  {recommendation.recommendedPassage.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() =>
                  handleSpeak(
                    recommendation.recommendedPassage!.text,
                    recommendation.recommendedPassage!.language
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Listen Model Reading</span>
              </button>
            </div>
            <p
              dir={
                recommendation.recommendedPassage.language === 'ur-IN'
                  ? 'rtl'
                  : 'ltr'
              }
              className="mt-3 font-hindi text-lg leading-loose text-slate-800 dark:text-slate-200"
            >
              {recommendation.recommendedPassage.text}
            </p>
          </div>
        )}
      </div>

      {/* Practice Improvement History */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Previous Practice Performance ({studentHistory.length})
        </h3>
        {studentHistory.length === 0 ? (
          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
            No practice sessions logged for {student.name} yet. Click Start Practice above to record one.
          </p>
        ) : (
          <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
            {studentHistory.map((p) => (
              <div
                key={p.id}
                className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {p.focusArea}
                  </div>
                  <div
                    dir={isRtl ? 'rtl' : 'ltr'}
                    className="font-hindi text-xs text-slate-500 dark:text-slate-400"
                  >
                    Words: {p.targetWords.join(', ')}
                  </div>
                </div>
                <div className="flex items-center gap-4 text-xs">
                  <span className="font-mono-num font-semibold text-teal-700 dark:text-teal-400">
                    {p.scorePercent}% mastered
                  </span>
                  <span className="text-slate-400 dark:text-slate-500">
                    {new Date(p.date).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                    })}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
