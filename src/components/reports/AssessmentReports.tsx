import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  MessageSquare,
  Mic,
  Printer,
  User,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SUPPORTED_LANGUAGES } from '../../data/seedData';
import { getReadingStatusFromAccuracy } from '../../services/assessmentEngine';
import {
  PrintableReportPayload,
  attemptPrintWithFallback,
} from '../../services/printReport';
import { WordMatchStatus } from '../../types';
import { AudioReadingPlayer } from '../shared/AudioReadingPlayer';
import { PrintPreviewModal } from '../shared/PrintPreviewModal';
import { StatusIndicator } from '../shared/StatusIndicator';

export const AssessmentReports: React.FC = () => {
  const {
    assessments,
    students,
    classes,
    selectedAssessmentId,
    openAssessmentReport,
    openStudentProfile,
    openParentUpdateForStudent,
    setActiveSection,
  } = useApp();

  const sortedAssessments = useMemo(
    () =>
      [...assessments].sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
      ),
    [assessments]
  );

  const activeAssessment =
    assessments.find((a) => a.id === selectedAssessmentId) ||
    sortedAssessments[0] ||
    null;

  const student = students.find((s) => s.id === activeAssessment?.studentId) || null;
  const classroom = classes.find((c) => c.id === activeAssessment?.classId) || null;
  const langInfo = SUPPORTED_LANGUAGES.find(
    (l) => l.code === (activeAssessment?.language || 'hi-IN')
  );
  const isRtl = Boolean(langInfo?.rtl);

  const [savedBanner, setSavedBanner] = useState<boolean>(false);
  const [printPreviewOpen, setPrintPreviewOpen] = useState<boolean>(false);

  const improvementSuggestions = useMemo(() => {
    if (!activeAssessment) return [];
    const tips: string[] = [];
    const langLabel = langInfo?.name || 'reading';

    if (activeAssessment.skippedWords >= 2) {
      tips.push(
        `Practice finger-tracking while reading to reduce word skipping (${activeAssessment.skippedWords} skipped).`
      );
    }
    if (activeAssessment.substitutedWords >= 2) {
      tips.push(
        `Review visually or phonetically similar ${langLabel} words (${activeAssessment.difficultWords
          .slice(0, 3)
          .join(', ')}).`
      );
    }
    if (activeAssessment.cwpm < 35) {
      tips.push(
        `Build pacing with short 30-second repeated readings of familiar Grade ${activeAssessment.grade} passages.`
      );
    }
    if (tips.length === 0) {
      tips.push(
        `Strong ${langLabel} fluency! Introduce expressive reading at sentence pauses and next-level passages.`
      );
    }
    return tips;
  }, [activeAssessment, langInfo?.name]);

  if (!activeAssessment) {
    return (
      <div className="rounded-2xl border border-dashed border-[#E8EDF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center">
        <p className="text-sm text-[#64748B] dark:text-slate-400">
          No reading assessment reports yet. Record a student reading aloud to generate your first report.
        </p>
        <button
          type="button"
          onClick={() => setActiveSection('assess')}
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#0D9488] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F766E] cursor-pointer"
        >
          <Mic className="h-4 w-4" aria-hidden="true" />
          <span>Start New Assessment</span>
        </button>
      </div>
    );
  }

  const status = getReadingStatusFromAccuracy(activeAssessment.accuracy);

  const printablePayload: PrintableReportPayload = {
    kind: 'assessment',
    title: `${student?.name ?? 'Student'} — ${activeAssessment.passageTitle}`,
    subtitle: `Grade ${activeAssessment.grade} · ${classroom?.name ?? 'Class'} · ${
      langInfo ? `${langInfo.name} (${langInfo.nativeName})` : activeAssessment.language
    }`,
    printedAtLabel: `Printed ${new Date().toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })}`,
    assessment: activeAssessment,
    studentName: student?.name ?? 'Student',
    className: classroom?.name ?? 'Class',
    tips: improvementSuggestions,
  };

  const handlePrintClick = () => {
    attemptPrintWithFallback(() => setPrintPreviewOpen(true));
  };

  const getTokenClass = (s: WordMatchStatus) => {
    switch (s) {
      case 'correct':
        return 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-900 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800/70';
      case 'skipped':
        return 'bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-200 border-rose-300 dark:border-rose-800/70 line-through';
      case 'substituted':
        return 'bg-orange-50 dark:bg-orange-950/50 text-orange-900 dark:text-orange-200 border-orange-300 dark:border-orange-800/70';
      case 'additional':
        return 'bg-sky-50 dark:bg-sky-950/50 text-sky-900 dark:text-sky-200 border-sky-300 dark:border-sky-800/70';
      case 'uncertain':
        return 'bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-200 border-amber-300 dark:border-amber-800/70';
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="no-print flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#172033] dark:text-slate-100">
            Assessment Report
          </h1>
          <p className="mt-1 text-sm text-[#64748B] dark:text-slate-400">
            Detailed fluency, word-level diagnostics, and acoustic review.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={activeAssessment.id}
            onChange={(e) => openAssessmentReport(e.target.value)}
            aria-label="Select assessment report"
            className="rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-[#172033] dark:text-slate-200 focus:border-[#0D9488] focus:outline-none"
          >
            {sortedAssessments.map((a) => {
              const stuName = students.find((s) => s.id === a.studentId)?.name ?? 'Student';
              return (
                <option key={a.id} value={a.id}>
                  {stuName} — {a.passageTitle} ({a.accuracy}%)
                </option>
              );
            })}
          </select>

          <button
            type="button"
            onClick={handlePrintClick}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-medium text-[#172033] dark:text-slate-200 hover:bg-[#F8FAFC] dark:hover:bg-slate-800 cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Print Report</span>
          </button>
        </div>
      </div>

      {/* Print Document Header */}
      <div className="print-only border-b border-slate-300 pb-3 mb-4">
        <div className="flex items-baseline justify-between">
          <div className="font-display text-lg font-bold text-[#172033]">
            Read Saathi — Reading Assessment Report
          </div>
          <div className="text-xs text-[#64748B]">
            Printed {new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
          </div>
        </div>
      </div>

      {/* Main Report Card */}
      <div className="space-y-6 rounded-2xl border border-[#E8EDF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-[0_1px_2px_rgba(15,23,42,0.04)] print:border-0 print:shadow-none print:p-0">
        {/* Header Metadata */}
        <div className="flex flex-col gap-4 border-b border-[#E8EDF2] dark:border-slate-800 pb-5 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B] dark:text-slate-400">
              <span>Grade {activeAssessment.grade}</span>
              <span aria-hidden="true">·</span>
              <span>{classroom?.name ?? 'Class'}</span>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-[#0D9488] dark:text-teal-400">
                {langInfo ? `${langInfo.name} (${langInfo.nativeName})` : activeAssessment.language}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {new Date(activeAssessment.date).toLocaleDateString('en-IN', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {activeAssessment.isDemoMode ? 'Demonstration Transcript' : 'Live Voice Recording'}
              </span>
              <span aria-hidden="true">·</span>
              <span>{activeAssessment.syncStatus}</span>
            </div>

            <h2 className="mt-1.5 font-display text-2xl font-semibold text-[#172033] dark:text-slate-100">
              {student?.name ?? 'Student'} —{' '}
              <span className="font-hindi" dir={isRtl ? 'rtl' : 'ltr'}>
                {activeAssessment.passageTitle}
              </span>
            </h2>
          </div>

          <div className="shrink-0">
            <StatusIndicator status={status} />
          </div>
        </div>

        {/* Metrics Strip */}
        <div className="print-avoid-break grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <div className="rounded-xl border border-[#E8EDF2] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/70 p-3.5 sm:p-4">
            <div className="text-xs text-[#64748B] dark:text-slate-400">Reading Accuracy</div>
            <div className="mt-1 font-mono-num text-2xl sm:text-3xl font-semibold text-[#0D9488] dark:text-teal-400">
              {activeAssessment.accuracy}%
            </div>
          </div>
          <div className="rounded-xl border border-[#E8EDF2] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/70 p-3.5 sm:p-4">
            <div className="text-xs text-[#64748B] dark:text-slate-400">Reading Speed</div>
            <div className="mt-1 font-mono-num text-2xl sm:text-3xl font-semibold text-[#172033] dark:text-slate-100">
              {activeAssessment.cwpm}
              <span className="ml-1 text-xs font-normal text-[#64748B] dark:text-slate-400">
                CWPM
              </span>
            </div>
          </div>
          <div className="rounded-xl border border-[#E8EDF2] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/70 p-3.5 sm:p-4">
            <div className="text-xs text-[#64748B] dark:text-slate-400">Skipped Words</div>
            <div className="mt-1 font-mono-num text-2xl sm:text-3xl font-semibold text-[#EF4444] dark:text-rose-400">
              {activeAssessment.skippedWords}
            </div>
          </div>
          <div className="rounded-xl border border-[#E8EDF2] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/70 p-3.5 sm:p-4">
            <div className="text-xs text-[#64748B] dark:text-slate-400">Substituted Words</div>
            <div className="mt-1 font-mono-num text-2xl sm:text-3xl font-semibold text-[#F59E0B] dark:text-orange-400">
              {activeAssessment.substitutedWords}
            </div>
          </div>
          <div className="col-span-2 sm:col-span-1 rounded-xl border border-[#E8EDF2] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/70 p-3.5 sm:p-4">
            <div className="text-xs text-[#64748B] dark:text-slate-400">Comprehension</div>
            <div className="mt-1 font-mono-num text-2xl sm:text-3xl font-semibold text-[#6366F1] dark:text-indigo-400">
              {activeAssessment.comprehensionScore !== undefined
                ? `${activeAssessment.comprehensionScore}%`
                : '—'}
            </div>
          </div>
        </div>

        {/* Audio Replay (Authenticated Server Stream + Local IndexedDB Fallback) */}
        {activeAssessment.hasAudioRecording && (
          <div className="no-print">
            <AudioReadingPlayer
              assessmentId={activeAssessment.id}
              hasAudioRecording={activeAssessment.hasAudioRecording}
              fallbackDurationSeconds={activeAssessment.durationSeconds}
              title="Student Voice Recording Replay"
              variant="teacher"
            />
          </div>
        )}

        {/* Word-Level Highlighted Passage */}
        <div>
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-[#172033] dark:text-slate-100">
              Word-Level Passage Highlighting
            </h3>
            <div className="flex flex-wrap gap-3 text-xs text-[#64748B] dark:text-slate-400">
              <span>Green: Correct</span>
              <span>Red: Skipped</span>
              <span>Orange: Substituted</span>
              <span>Blue: Additional</span>
              <span>Yellow: Uncertain</span>
            </div>
          </div>
          <div
            dir={isRtl ? 'rtl' : 'ltr'}
            className="flex flex-wrap gap-2 rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 p-5"
          >
            {activeAssessment.wordTokens.map((tok) => (
              <span
                key={tok.id}
                className={`rounded-lg border px-2.5 py-1 font-hindi text-lg ${getTokenClass(
                  tok.status
                )}`}
              >
                {tok.expectedWord || tok.spokenWord}
                {tok.status === 'substituted' && tok.spokenWord && (
                  <span className="ml-1 text-xs text-orange-700 dark:text-orange-300">
                    ({tok.spokenWord})
                  </span>
                )}
              </span>
            ))}
          </div>
        </div>

        {/* Words Requiring Practice & Pronunciation Indicators */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-[#E8EDF2] dark:border-slate-800 p-4">
            <h3 className="text-sm font-semibold text-[#172033] dark:text-slate-100">
              Words Requiring Practice
            </h3>
            {activeAssessment.difficultWords.length === 0 ? (
              <p className="mt-2 text-xs text-[#64748B] dark:text-slate-400">
                No difficult words flagged in this passage.
              </p>
            ) : (
              <div className="mt-3 flex flex-wrap gap-2" dir={isRtl ? 'rtl' : 'ltr'}>
                {activeAssessment.difficultWords.map((w) => (
                  <span
                    key={w}
                    className="rounded-lg border border-orange-200 dark:border-orange-800/70 bg-orange-50 dark:bg-orange-950/50 px-2.5 py-1 font-hindi text-sm font-medium text-orange-900 dark:text-orange-200"
                  >
                    {w}
                  </span>
                ))}
              </div>
            )}

            {activeAssessment.pronunciationReviewWords.length > 0 && (
              <div className="mt-4 border-t border-[#E8EDF2] dark:border-slate-800 pt-3">
                <div className="text-xs font-medium text-[#172033] dark:text-slate-300">
                  Pronunciation / ASR Review Flags:
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5" dir={isRtl ? 'rtl' : 'ltr'}>
                  {activeAssessment.pronunciationReviewWords.map((w) => (
                    <span
                      key={w}
                      className="rounded-md bg-[#FEF3C7] dark:bg-amber-950/50 px-2 py-0.5 font-hindi text-xs text-[#92400E] dark:text-amber-200"
                    >
                      {w}
                    </span>
                  ))}
                </div>
                <p className="mt-1.5 text-[11px] text-[#64748B] dark:text-slate-400">
                  {activeAssessment.acousticMetrics.accentFairnessNote}
                </p>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-[#E8EDF2] dark:border-slate-800 p-4">
            <h3 className="text-sm font-semibold text-[#172033] dark:text-slate-100">
              Fluency Indicators &amp; Improvement Suggestions
            </h3>
            <div className="mt-2 grid grid-cols-2 gap-2 text-xs text-[#64748B] dark:text-slate-400">
              <div>
                Acoustic Mode:{' '}
                <span className="font-medium text-[#172033] dark:text-slate-100">
                  {activeAssessment.acousticMetrics.analysisMode === 'actual-audio'
                    ? 'Actual Audio'
                    : 'Unavailable (Demo)'}
                </span>
              </div>
              <div>
                Rhythm:{' '}
                <span className="font-medium text-[#172033] dark:text-slate-100">
                  {activeAssessment.acousticMetrics.rhythmConsistency}
                </span>
              </div>
              <div>
                Long Pauses:{' '}
                <span className="font-mono-num font-medium text-[#172033] dark:text-slate-100">
                  {activeAssessment.acousticMetrics.pauseCount ?? 'Unavailable'}
                </span>
              </div>
              <div>
                Speaking Ratio:{' '}
                <span className="font-mono-num font-medium text-[#172033] dark:text-slate-100">
                  {activeAssessment.acousticMetrics.speakingRatioPercent !== null
                    ? `${activeAssessment.acousticMetrics.speakingRatioPercent}%`
                    : 'Unavailable'}
                </span>
              </div>
            </div>

            <ul className="mt-3 list-disc space-y-1.5 pl-4 text-xs text-[#64748B] dark:text-slate-300">
              {improvementSuggestions.map((tip, i) => (
                <li key={i}>{tip}</li>
              ))}
            </ul>
          </div>
        </div>

        <p className="text-[11px] text-[#64748B] dark:text-slate-500">
          Note: Read Saathi metrics provide classroom formative guidance and are not standardized clinical or diagnostic reading scores.
        </p>

        {/* Action Buttons */}
        <div className="no-print flex flex-wrap items-center gap-3 border-t border-[#E8EDF2] dark:border-slate-800 pt-5">
          <button
            type="button"
            onClick={() => {
              setSavedBanner(true);
              setTimeout(() => setSavedBanner(false), 2500);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0D9488] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F766E] cursor-pointer"
          >
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{savedBanner ? 'Assessment Saved!' : 'Save Assessment'}</span>
          </button>

          {student && (
            <button
              type="button"
              onClick={() => openStudentProfile(student.id)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8EDF2] dark:border-slate-700 px-4 py-2 text-xs font-medium text-[#172033] dark:text-slate-200 hover:bg-[#F8FAFC] dark:hover:bg-slate-800 cursor-pointer"
            >
              <User className="h-3.5 w-3.5" aria-hidden="true" />
              <span>View Student Progress</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setActiveSection('comprehension')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8EDF2] dark:border-slate-700 px-4 py-2 text-xs font-medium text-[#172033] dark:text-slate-200 hover:bg-[#F8FAFC] dark:hover:bg-slate-800 cursor-pointer"
          >
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Check Comprehension</span>
          </button>

          {student && (
            <button
              type="button"
              onClick={() =>
                openParentUpdateForStudent(student.id, activeAssessment.id)
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8EDF2] dark:border-slate-700 px-4 py-2 text-xs font-medium text-[#172033] dark:text-slate-200 hover:bg-[#F8FAFC] dark:hover:bg-slate-800 cursor-pointer"
            >
              <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Generate Parent Update</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setActiveSection('assess')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8EDF2] dark:border-slate-700 px-4 py-2 text-xs font-medium text-[#172033] dark:text-slate-200 hover:bg-[#F8FAFC] dark:hover:bg-slate-800 cursor-pointer"
          >
            <Mic className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Start New Assessment</span>
          </button>
        </div>
      </div>

      <PrintPreviewModal
        open={printPreviewOpen}
        payload={printablePayload}
        filename={`read-saathi-report-${activeAssessment.id}.html`}
        onClose={() => setPrintPreviewOpen(false)}
      />
    </div>
  );
};
