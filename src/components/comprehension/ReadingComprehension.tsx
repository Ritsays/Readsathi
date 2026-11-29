import React, { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Mic, MicOff } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SUPPORTED_LANGUAGES } from '../../data/seedData';
import {
  evaluateComprehensionAnswer,
  isFluentDecoderWithLowComprehension,
} from '../../services/comprehensionEngine';
import { ComprehensionResponse } from '../../types';

export const ReadingComprehension: React.FC = () => {
  const {
    students,
    assessments,
    passages,
    selectedAssessmentId,
    saveComprehensionResult,
  } = useApp();

  const sortedAssessments = useMemo(
    () =>
      [...assessments].sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
      ),
    [assessments]
  );

  const [assessmentId, setAssessmentId] = useState<string>(
    selectedAssessmentId || sortedAssessments[0]?.id || ''
  );

  const activeAssessment =
    assessments.find((a) => a.id === assessmentId) || sortedAssessments[0] || null;
  const student = students.find((s) => s.id === activeAssessment?.studentId) || null;
  const passage = passages.find((p) => p.id === activeAssessment?.passageId) || null;
  const activeLang = activeAssessment?.language || passage?.language || 'hi-IN';
  const langInfo = SUPPORTED_LANGUAGES.find((l) => l.code === activeLang);
  const isRtl = Boolean(langInfo?.rtl);

  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [inputMethods, setInputMethods] = useState<Record<string, 'voice' | 'text'>>({});
  const [evaluated, setEvaluated] = useState<ComprehensionResponse[]>([]);
  const [listeningQuestionId, setListeningQuestionId] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [savedBanner, setSavedBanner] = useState<boolean>(false);

  // Identify students across the school with high fluency (>=80%) but low comprehension (<65%)
  const fluentDecodersList = useMemo(() => {
    return assessments
      .filter((a) =>
        isFluentDecoderWithLowComprehension(a.accuracy, a.comprehensionScore)
      )
      .map((a) => ({
        assessment: a,
        studentName: students.find((s) => s.id === a.studentId)?.name ?? 'Student',
      }));
  }, [assessments, students]);

  const handleVoiceAnswer = (questionId: string) => {
    setVoiceError(null);
    const w = window as unknown as Record<string, new () => {
      lang: string;
      interimResults: boolean;
      onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
      onerror: ((ev: { error?: string }) => void) | null;
      onend: (() => void) | null;
      start: () => void;
    }>;
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechRec) {
      setVoiceError(
        `Speech recognition is not available in this browser for ${langInfo?.name || activeLang}. Please type the student's oral answer below.`
      );
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = activeLang;
      rec.interimResults = false;
      setListeningQuestionId(questionId);
      rec.onresult = (ev) => {
        const transcript = ev.results[0]?.[0]?.transcript || '';
        if (transcript) {
          setAnswers((prev) => ({ ...prev, [questionId]: transcript }));
          setInputMethods((prev) => ({ ...prev, [questionId]: 'voice' }));
        }
      };
      rec.onerror = (ev) => {
        setListeningQuestionId(null);
        if (ev.error === 'language-not-supported') {
          setVoiceError(
            `Speech recognition is not supported for ${langInfo?.name || activeLang} (${activeLang}) on this browser. Please type the student's spoken answer.`
          );
        } else if (ev.error !== 'no-speech' && ev.error !== 'aborted') {
          setVoiceError(`Voice capture error (${ev.error || 'unknown'}). You can type the answer directly.`);
        }
      };
      rec.onend = () => setListeningQuestionId(null);
      rec.start();
    } catch {
      setListeningQuestionId(null);
      setVoiceError('Could not start speech recognition. Please type the student answer.');
    }
  };

  const handleEvaluate = () => {
    if (!passage || !activeAssessment) return;
    const results = passage.comprehensionQuestions.map((q) =>
      evaluateComprehensionAnswer(
        q,
        answers[q.id] || '',
        inputMethods[q.id] || 'text',
        activeLang
      )
    );
    setEvaluated(results);
  };

  const handleTeacherOverride = (
    questionId: string,
    status: ComprehensionResponse['teacherStatus']
  ) => {
    setEvaluated((prev) =>
      prev.map((r) =>
        r.questionId === questionId
          ? {
              ...r,
              teacherStatus: status,
              autoScore:
                status === 'Approved' ? 100 : status === 'Partial' ? 60 : 25,
            }
          : r
      )
    );
  };

  const handleSaveScore = () => {
    if (!activeAssessment || evaluated.length === 0) return;
    const avgScore = Math.round(
      evaluated.reduce((s, r) => s + r.autoScore, 0) / evaluated.length
    );
    saveComprehensionResult(activeAssessment.id, avgScore, evaluated);
    setSavedBanner(true);
    setTimeout(() => setSavedBanner(false), 3000);
  };

  if (!activeAssessment || !passage) {
    return (
      <div className="rounded-2xl border border-dashed border-[#E8EDF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center text-sm text-[#64748B] dark:text-slate-400">
        Complete a reading assessment first to evaluate passage comprehension.
      </div>
    );
  }

  const currentScore =
    evaluated.length > 0
      ? Math.round(evaluated.reduce((s, r) => s + r.autoScore, 0) / evaluated.length)
      : activeAssessment.comprehensionScore;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#172033] dark:text-slate-100">
            Reading Comprehension
          </h1>
          <p className="mt-1 text-sm text-[#64748B] dark:text-slate-400">
            Evaluated separately from word-reading fluency to catch students who decode words without understanding meaning.
          </p>
        </div>

        <select
          value={activeAssessment.id}
          onChange={(e) => {
            setAssessmentId(e.target.value);
            setAnswers({});
            setEvaluated([]);
            setVoiceError(null);
          }}
          aria-label="Select assessment for comprehension"
          className="rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-[#172033] dark:text-slate-200 focus:border-[#0D9488] focus:outline-none"
        >
          {sortedAssessments.map((a) => {
            const stuName = students.find((s) => s.id === a.studentId)?.name ?? 'Student';
            return (
              <option key={a.id} value={a.id}>
                {stuName} — {a.passageTitle} ({a.language} · {a.accuracy}%)
              </option>
            );
          })}
        </select>
      </div>

      {/* Fluency vs Comprehension Separation Card */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#E8EDF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="text-xs text-[#64748B] dark:text-slate-400">
            Student &amp; Passage ({langInfo?.name || activeLang})
          </div>
          <div className="mt-1 font-semibold text-[#172033] dark:text-slate-100">
            {student?.name}
          </div>
          <div
            dir={isRtl ? 'rtl' : 'ltr'}
            className="font-hindi text-xs text-[#64748B] dark:text-slate-400"
          >
            {passage.title}
          </div>
        </div>
        <div className="rounded-2xl border border-[#E8EDF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="text-xs text-[#64748B] dark:text-slate-400">
            Reading Fluency Accuracy
          </div>
          <div className="mt-1 font-mono-num text-2xl font-semibold text-[#0D9488] dark:text-teal-400">
            {activeAssessment.accuracy}%
          </div>
          <div className="text-[11px] text-[#64748B] dark:text-slate-500">
            Word decoding &amp; pronunciation
          </div>
        </div>
        <div className="rounded-2xl border border-[#E8EDF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="text-xs text-[#64748B] dark:text-slate-400">
            Comprehension Score (Separate)
          </div>
          <div className="mt-1 font-mono-num text-2xl font-semibold text-[#6366F1] dark:text-indigo-400">
            {currentScore !== undefined ? `${currentScore}%` : 'Not Evaluated'}
          </div>
          <div className="text-[11px] text-[#64748B] dark:text-slate-500">
            Meaning &amp; story understanding
          </div>
        </div>
      </div>

      {/* Passage Reference + Questions */}
      <div className="rounded-2xl border border-[#E8EDF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-6">
        <div className="rounded-xl border border-[#E8EDF2] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950 p-4">
          <div className="text-xs font-medium text-[#64748B] dark:text-slate-400">
            Passage Reference
          </div>
          <p
            dir={isRtl ? 'rtl' : 'ltr'}
            className="mt-1.5 font-hindi text-lg leading-relaxed text-[#172033] dark:text-slate-100"
          >
            {passage.text}
          </p>
        </div>

        {voiceError && (
          <div className="rounded-xl border border-[#F59E0B]/30 dark:border-amber-800 bg-[#FEF3C7]/60 dark:bg-amber-950/40 px-4 py-2.5 text-xs text-[#92400E] dark:text-amber-200">
            {voiceError}
          </div>
        )}

        <div className="space-y-4">
          {passage.comprehensionQuestions.map((q, idx) => {
            const res = evaluated.find((e) => e.questionId === q.id);
            const isListening = listeningQuestionId === q.id;
            const nativeQ = q.questionNative || q.questionHi || q.questionEn;
            return (
              <div
                key={q.id}
                className="rounded-xl border border-[#E8EDF2] dark:border-slate-800 p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div
                      dir={isRtl ? 'rtl' : 'ltr'}
                      className="font-hindi text-base font-semibold text-[#172033] dark:text-slate-100"
                    >
                      {idx + 1}. {nativeQ}
                    </div>
                    <div className="text-xs text-[#64748B] dark:text-slate-400">
                      {q.questionEn}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleVoiceAnswer(q.id)}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium shrink-0 cursor-pointer transition-colors ${
                      isListening
                        ? 'border-[#EF4444]/30 dark:border-rose-700 bg-[#FEE2E2]/70 dark:bg-rose-950/60 text-[#EF4444] dark:text-rose-200'
                        : 'border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-800 text-[#172033] dark:text-slate-200 hover:bg-[#F8FAFC] dark:hover:bg-slate-700'
                    }`}
                  >
                    {isListening ? (
                      <>
                        <MicOff className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Listening ({activeLang})...</span>
                      </>
                    ) : (
                      <>
                        <Mic className="h-3.5 w-3.5 text-[#0D9488]" aria-hidden="true" />
                        <span>Answer by Voice</span>
                      </>
                    )}
                  </button>
                </div>

                <input
                  type="text"
                  dir={isRtl ? 'rtl' : 'ltr'}
                  value={answers[q.id] || ''}
                  onChange={(e) => {
                    setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }));
                    setInputMethods((prev) => ({ ...prev, [q.id]: 'text' }));
                  }}
                  placeholder={`Type or speak student's answer in ${langInfo?.name || 'selected language'}...`}
                  className="w-full rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-hindi text-sm text-[#172033] dark:text-slate-100 placeholder:text-[#64748B]/70 focus:border-[#0D9488] focus:outline-none"
                />

                <div className="text-[11px] text-[#64748B] dark:text-slate-500">
                  Sample Answer:{' '}
                  <span className="font-hindi" dir={isRtl ? 'rtl' : 'ltr'}>
                    {q.sampleAnswerNative}
                  </span>
                </div>

                {res && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800/70 px-3 py-2 text-xs text-[#172033] dark:text-slate-200">
                    <span>
                      Meaning Match:{' '}
                      <strong className="font-mono-num">{res.autoScore}%</strong> · Status:{' '}
                      <strong>{res.teacherStatus}</strong>
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[#64748B] dark:text-slate-400">Teacher Review:</span>
                      {(['Approved', 'Partial', 'Needs Support'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => handleTeacherOverride(q.id, st)}
                          className={`rounded-lg px-2 py-0.5 text-[11px] font-medium cursor-pointer transition-colors ${
                            res.teacherStatus === st
                              ? 'bg-[#0D9488] text-white'
                              : 'border border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-900 text-[#64748B] dark:text-slate-300'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <button
            type="button"
            onClick={handleEvaluate}
            className="rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-xs font-semibold text-[#172033] dark:text-slate-200 hover:bg-[#F8FAFC] dark:hover:bg-slate-700 cursor-pointer"
          >
            Analyse Comprehension Meaning
          </button>

          {evaluated.length > 0 && (
            <button
              type="button"
              onClick={handleSaveScore}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0D9488] px-5 py-2 text-xs font-semibold text-white hover:bg-[#0F766E] cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>Save Comprehension Score</span>
            </button>
          )}
        </div>

        {savedBanner && (
          <div className="text-xs font-medium text-[#16A34A] dark:text-emerald-400">
            Comprehension score saved separately from fluency metrics.
          </div>
        )}
      </div>

      {/* Fluent Decoders Struggling With Meaning */}
      <div className="rounded-2xl border border-[#E8EDF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FEF3C7] dark:bg-amber-950/60 text-[#F59E0B] dark:text-amber-400">
            <AlertCircle className="h-4 w-4" aria-hidden="true" />
          </div>
          <h2 className="font-display text-base font-semibold text-[#172033] dark:text-slate-100">
            Fluent Decoders Needing Comprehension Support
          </h2>
        </div>
        <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400">
          Students who read words accurately (≥80% fluency) yet scored below 65% in story comprehension.
        </p>

        {fluentDecodersList.length === 0 ? (
          <p className="mt-3 text-xs text-[#64748B] dark:text-slate-400">
            No fluency-comprehension mismatch flagged currently.
          </p>
        ) : (
          <div className="mt-3 divide-y divide-[#E8EDF2] dark:divide-slate-800">
            {fluentDecodersList.map((item) => (
              <div
                key={item.assessment.id}
                className="flex items-center justify-between py-2.5 text-sm"
              >
                <div>
                  <span className="font-semibold text-[#172033] dark:text-slate-100">
                    {item.studentName}
                  </span>{' '}
                  <span className="font-hindi text-xs text-[#64748B] dark:text-slate-400">
                    ({item.assessment.passageTitle})
                  </span>
                </div>
                <div className="font-mono-num text-xs text-[#64748B] dark:text-slate-400">
                  Fluency:{' '}
                  <strong className="text-[#16A34A] dark:text-emerald-400">
                    {item.assessment.accuracy}%
                  </strong>{' '}
                  · Comprehension:{' '}
                  <strong className="text-[#EF4444] dark:text-rose-400">
                    {item.assessment.comprehensionScore}%
                  </strong>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
