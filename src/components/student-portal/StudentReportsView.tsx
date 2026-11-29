import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  FileBarChart2,
  Mic,
  Printer,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SUPPORTED_LANGUAGES } from '../../data/seedData';
import {
  PrintableReportPayload,
  attemptPrintWithFallback,
} from '../../services/printReport';
import { AccuracyTrendChart } from '../shared/AccuracyTrendChart';
import { AudioReadingPlayer } from '../shared/AudioReadingPlayer';
import { PrintPreviewModal } from '../shared/PrintPreviewModal';
import { WeeklyProgressChart } from '../shared/WeeklyProgressChart';
import { AnalyseMyWordsPanel } from './AnalyseMyWordsPanel';
import { StudentMascot } from './StudentMascot';

export const StudentReportsView: React.FC = () => {
  const {
    studentPortal,
    studentSelectedReportId,
    openStudentReport,
    openStudentReadingPassage,
    openStudentPracticeWords,
  } = useApp();

  const student = studentPortal?.student;
  const assessments = studentPortal?.assessments || [];
  const practiceSessions = studentPortal?.practiceSessions || [];
  const [printPreviewOpen, setPrintPreviewOpen] = useState(false);

  const sortedAssessments = useMemo(
    () =>
      [...assessments].sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
      ),
    [assessments]
  );

  const activeReport =
    sortedAssessments.find((a) => a.id === studentSelectedReportId) ||
    sortedAssessments[0] ||
    null;

  const chartPoints = useMemo(() => {
    return [...assessments]
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
      .map((a) => ({
        label: new Date(a.date).toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
        }),
        value: a.accuracy,
      }));
  }, [assessments]);

  const practiceSuggestions = useMemo(() => {
    if (!activeReport) return [];
    const tips: string[] = [];
    if (activeReport.skippedWords >= 2) {
      tips.push(
        `Move your finger slowly under each line so ${activeReport.skippedWords} skipped words stay in view.`
      );
    }
    if (activeReport.substitutedWords >= 2 && activeReport.difficultWords.length > 0) {
      tips.push(
        `Use Word Practice Cards to hear and repeat: ${activeReport.difficultWords
          .slice(0, 3)
          .join(', ')}.`
      );
    }
    if (activeReport.accuracy >= 85) {
      tips.push('Awesome accuracy! Try reading the next story with natural pauses at full stops.');
    } else {
      tips.push('Try reading the same story one more time after practising the highlighted words!');
    }
    return tips;
  }, [activeReport]);

  if (!student) return null;

  if (!activeReport) {
    return (
      <div className="rounded-2xl border border-[#E8EDF2] dark:border-[#3D3322] bg-white dark:bg-[#1B1D20] p-6 sm:p-10 text-center shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="mx-auto flex justify-center">
          <StudentMascot mood="happy" className="h-24 w-24" />
        </div>
        <h1 className="mt-4 font-display text-2xl font-semibold text-[#172033] dark:text-[#ECEBE6]">
          Your Reading Reports Will Appear Here
        </h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-[#64748B] dark:text-[#9CA1AA]">
          Complete your first Read Aloud story to unlock your word analysis, voice replay, and accuracy chart!
        </p>
        <button
          type="button"
          onClick={() => openStudentReadingPassage()}
          className="btn-tactile mt-6 inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] dark:bg-[#1E7A70] px-6 py-3 text-sm font-semibold text-white cursor-pointer transition-colors"
        >
          <Mic className="h-4 w-4" aria-hidden="true" />
          <span>Start My First Story</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    );
  }

  const activeLang =
    SUPPORTED_LANGUAGES.find((l) => l.code === activeReport.language) ||
    SUPPORTED_LANGUAGES[0];
  const hasValidCwpm =
    activeReport.durationSeconds >= 5 &&
    (activeReport.correctWords > 0 || activeReport.recognizedTranscript.trim().length > 0);

  const printablePayload: PrintableReportPayload = {
    kind: 'assessment',
    title: `${student.name} — ${activeReport.passageTitle}`,
    subtitle: `${student.className} · ${activeLang.name} (${activeLang.nativeName}) · Grade ${activeReport.grade}`,
    printedAtLabel: `Printed ${new Date().toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })}`,
    assessment: activeReport,
    studentName: student.name,
    className: student.className,
    tips: practiceSuggestions,
  };

  const handlePrintClick = () => {
    attemptPrintWithFallback(() => setPrintPreviewOpen(true));
  };

  return (
    <div className="space-y-5">
      {/* Print Document Header */}
      <div className="print-only border-b border-slate-300 pb-3">
        <div className="flex items-baseline justify-between">
          <div className="font-display text-lg font-bold text-slate-900">
            Read Saathi — Student Reading Report ({student.name})
          </div>
          <div className="text-xs text-slate-600">
            {student.className} · Printed{' '}
            {new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
          </div>
        </div>
      </div>

      {/* Page Title & Selector */}
      <div className="no-print flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#CCFBF1] dark:bg-[#1C2A28] text-[#0D9488] dark:text-[#4DB6AC]">
            <FileBarChart2 className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-semibold text-[#172033] dark:text-[#ECEBE6]">
              My Reports
            </h1>
            <p className="text-xs text-[#64748B] dark:text-[#9CA1AA]">
              Listen to your voice, inspect word analysis, and track progress.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <select
            value={activeReport.id}
            onChange={(e) => openStudentReport(e.target.value)}
            aria-label="Choose reading report"
            className="min-h-[44px] flex-1 sm:flex-none rounded-xl border border-[#E8EDF2] dark:border-[#363B42] bg-white dark:bg-[#1B1D20] px-3.5 py-2 text-xs font-semibold text-[#172033] dark:text-[#ECEBE6] focus:border-[#0D9488] focus:outline-none cursor-pointer"
          >
            {sortedAssessments.map((item) => (
              <option key={item.id} value={item.id}>
                {item.passageTitle} ·{' '}
                {new Date(item.date).toLocaleDateString('en-IN', {
                  day: 'numeric',
                  month: 'short',
                })}{' '}
                ({item.accuracy}%)
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handlePrintClick}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#E8EDF2] dark:border-[#363B42] bg-white dark:bg-[#1B1D20] px-3.5 py-2 text-xs font-semibold text-[#172033] dark:text-[#ECEBE6] hover:bg-[#F8FAFC] cursor-pointer shrink-0 transition-colors"
          >
            <Printer className="h-4 w-4 text-[#64748B]" aria-hidden="true" />
            <span>Print Report</span>
          </button>
        </div>
      </div>

      {/* Selected Report Overview Card */}
      <section className="rounded-2xl border border-[#E8EDF2] dark:border-[#3D3322] bg-white dark:bg-[#1B1D20] p-5 sm:p-6 space-y-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] print:border-0 print:p-0">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between border-b border-[#E8EDF2] dark:border-[#2C3036] pb-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B] dark:text-[#9398A0]">
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                {new Date(activeReport.date).toLocaleDateString('en-IN', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })}
              </span>
              <span>·</span>
              <span className="font-semibold text-[#0D9488] dark:text-[#4DB6AC]">
                {activeLang.nativeName}
              </span>
              <span>·</span>
              <span>Grade {activeReport.grade}</span>
            </div>
            <h2
              dir={activeLang.rtl ? 'rtl' : 'ltr'}
              className="mt-1.5 font-indic text-xl sm:text-2xl font-semibold text-[#172033] dark:text-[#ECEBE6]"
            >
              {activeReport.passageTitle}
            </h2>
          </div>

          <button
            type="button"
            onClick={() => openStudentReadingPassage(activeReport.passageId)}
            className="no-print btn-tactile inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] dark:bg-[#1E7A70] px-4 py-2 text-xs font-semibold text-white cursor-pointer shrink-0 transition-colors"
          >
            <BookOpen className="h-4 w-4" aria-hidden="true" />
            <span>Read Story Again</span>
          </button>
        </div>

        {/* Encouraging Metrics Strip */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-[#E8EDF2] dark:border-[#2C3036] bg-[#F8FAFC] dark:bg-[#23262A] p-3.5">
            <div className="text-xs font-medium text-[#64748B] dark:text-[#9398A0]">Accuracy</div>
            <div className="mt-1 font-mono-num text-2xl font-bold text-[#0D9488] dark:text-[#4DB6AC]">
              {activeReport.accuracy}%
            </div>
          </div>

          <div className="rounded-xl border border-[#E8EDF2] dark:border-[#2C3036] bg-[#F8FAFC] dark:bg-[#23262A] p-3.5">
            <div className="text-xs font-medium text-[#64748B] dark:text-[#9398A0]">
              Words Clear
            </div>
            <div className="mt-1 font-mono-num text-2xl font-bold text-[#16A34A] dark:text-emerald-400">
              {activeReport.correctWords}/{activeReport.totalPassageWords}
            </div>
          </div>

          <div className="rounded-xl border border-[#E8EDF2] dark:border-[#2C3036] bg-[#F8FAFC] dark:bg-[#23262A] p-3.5">
            <div className="text-xs font-medium text-[#64748B] dark:text-[#9398A0]">
              To Practise
            </div>
            <div className="mt-1 font-mono-num text-2xl font-bold text-[#F59E0B] dark:text-amber-300">
              {activeReport.difficultWords.length}
            </div>
          </div>

          <div className="rounded-xl border border-[#E8EDF2] dark:border-[#2C3036] bg-[#F8FAFC] dark:bg-[#23262A] p-3.5">
            <div className="text-xs font-medium text-[#64748B] dark:text-[#9398A0]">
              Reading Speed
            </div>
            <div className="mt-1 font-mono-num text-2xl font-bold text-[#172033] dark:text-[#ECEBE6]">
              {hasValidCwpm ? (
                <>
                  {activeReport.cwpm}
                  <span className="ml-1 text-xs font-normal text-[#64748B]">CWPM</span>
                </>
              ) : (
                <span className="text-base font-semibold text-[#94A3B8]">—</span>
              )}
            </div>
          </div>
        </div>

        {/* Listen to My Reading (Secure Server/Local Playback) */}
        <div className="no-print">
          <AudioReadingPlayer
            assessmentId={activeReport.id}
            hasAudioRecording={activeReport.hasAudioRecording}
            fallbackDurationSeconds={activeReport.durationSeconds}
            title="Listen to My Reading"
            variant="student"
          />
        </div>
      </section>

      {/* Interactive Word-Level Analysis */}
      <AnalyseMyWordsPanel assessment={activeReport} />

      {/* Personalised Tips + Progress Chart */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <section className="rounded-2xl border border-[#E8EDF2] dark:border-[#2C3036] bg-white dark:bg-[#1B1D20] p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] lg:col-span-5">
          <div className="flex items-center gap-2 mb-3">
            <CheckCircle2 className="h-4 w-4 text-[#0D9488] dark:text-[#4DB6AC]" aria-hidden="true" />
            <h3 className="font-display text-base font-semibold text-[#172033] dark:text-[#ECEBE6]">
              Next Practice Steps
            </h3>
          </div>
          <ul className="space-y-2.5 text-xs leading-relaxed text-[#172033]/85 dark:text-[#CBCAC4]">
            {practiceSuggestions.map((tip, idx) => (
              <li
                key={idx}
                className="rounded-xl border border-[#E8EDF2] dark:border-[#2C3036] bg-[#F8FAFC] dark:bg-[#23262A] px-3.5 py-2.5"
              >
                {tip}
              </li>
            ))}
          </ul>

          {activeReport.difficultWords.length > 0 && (
            <button
              type="button"
              onClick={() => openStudentPracticeWords(activeReport.difficultWords)}
              className="no-print btn-tactile mt-4 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#6366F1] hover:bg-[#4F46E5] px-4 py-2.5 text-xs font-semibold text-white cursor-pointer transition-colors"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>Open Word Practice Cards</span>
            </button>
          )}
        </section>

        <section className="rounded-2xl border border-[#E8EDF2] dark:border-[#2C3036] bg-white dark:bg-[#1B1D20] p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] lg:col-span-7">
          <h3 className="mb-3 font-display text-base font-semibold text-[#172033] dark:text-[#ECEBE6]">
            Weekly Progress (Last 7 Days)
          </h3>
          <WeeklyProgressChart
            assessments={assessments}
            practiceSessions={practiceSessions}
            height={195}
            entityLabel="stories"
          />
        </section>
      </div>

      {/* Long-Term Accuracy Across Stories */}
      <section className="rounded-2xl border border-[#E8EDF2] dark:border-[#2C3036] bg-white dark:bg-[#1B1D20] p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <h3 className="mb-3 font-display text-base font-semibold text-[#172033] dark:text-[#ECEBE6]">
          My Accuracy Across Stories
        </h3>
        <AccuracyTrendChart data={chartPoints} height={200} primaryLabel="Accuracy" />
      </section>

      <PrintPreviewModal
        open={printPreviewOpen}
        payload={printablePayload}
        filename={`read-saathi-${student.studentCode}-${activeReport.id}.html`}
        onClose={() => setPrintPreviewOpen(false)}
      />
    </div>
  );
};
