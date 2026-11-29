import React, { useMemo } from 'react';
import { ArrowRight, TrendingDown, TrendingUp } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { isComplexWordForLanguage } from '../../services/hindiNlp';
import { LanguageCode } from '../../types';

export const ReadingInsights: React.FC = () => {
  const { students, assessments, openStudentProfile, setActiveSection } = useApp();

  // 1. Student Growth Trends (trend-based from historical assessments)
  const growthTrends = useMemo(() => {
    const items: {
      studentId: string;
      name: string;
      grade: number;
      firstAcc: number;
      lastAcc: number;
      accDelta: number;
      cwpmDelta: number;
      assessmentCount: number;
    }[] = [];

    students.forEach((s) => {
      const list = assessments
        .filter((a) => a.studentId === s.id)
        .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
      if (list.length >= 2) {
        const first = list[0];
        const last = list[list.length - 1];
        items.push({
          studentId: s.id,
          name: s.name,
          grade: s.grade,
          firstAcc: first.accuracy,
          lastAcc: last.accuracy,
          accDelta: last.accuracy - first.accuracy,
          cwpmDelta: last.cwpm - first.cwpm,
          assessmentCount: list.length,
        });
      }
    });

    return items.sort((a, b) => b.accDelta - a.accDelta);
  }, [students, assessments]);

  // 2. Reading Difficulty Heatmap (recurring words across classroom)
  const wordDifficultyMatrix = useMemo(() => {
    const map = new Map<
      string,
      {
        word: string;
        language: LanguageCode;
        skipCount: number;
        subCount: number;
        studentIds: Set<string>;
      }
    >();

    assessments.forEach((a) => {
      a.wordTokens.forEach((t) => {
        if (!t.expectedWord) return;
        if (t.status !== 'skipped' && t.status !== 'substituted') return;
        const entry = map.get(t.expectedWord) || {
          word: t.expectedWord,
          language: a.language || 'hi-IN',
          skipCount: 0,
          subCount: 0,
          studentIds: new Set<string>(),
        };
        if (t.status === 'skipped') entry.skipCount += 1;
        if (t.status === 'substituted') entry.subCount += 1;
        entry.studentIds.add(a.studentId);
        map.set(t.expectedWord, entry);
      });
    });

    return Array.from(map.values())
      .map((item) => ({
        word: item.word,
        language: item.language,
        totalErrors: item.skipCount + item.subCount,
        skipCount: item.skipCount,
        subCount: item.subCount,
        studentCount: item.studentIds.size,
        isLong: isComplexWordForLanguage(item.word, item.language),
      }))
      .sort((a, b) => b.totalErrors - a.totalErrors)
      .slice(0, 14);
  }, [assessments]);

  // 3. Classroom Reading Gap Detector
  const classroomGaps = useMemo(() => {
    const gaps: {
      title: string;
      affectedStudents: number;
      gradeLabel: string;
      recommendation: string;
    }[] = [];

    [1, 2, 3, 4, 5].forEach((grade) => {
      const gradeAssessments = assessments.filter((a) => a.grade === grade);
      if (gradeAssessments.length === 0) return;

      const longWordStudents = new Set<string>();
      const slowPaceStudents = new Set<string>();

      gradeAssessments.forEach((a) => {
        const hasLongError = a.difficultWords.some((w) =>
          isComplexWordForLanguage(w, a.language || 'hi-IN')
        );
        if (hasLongError) longWordStudents.add(a.studentId);
        if (a.accuracy >= 75 && a.cwpm < 36) slowPaceStudents.add(a.studentId);
      });

      if (longWordStudents.size > 0) {
        gaps.push({
          title: `${longWordStudents.size} student${longWordStudents.size === 1 ? '' : 's'} in Grade ${grade} frequently struggle with longer or complex multi-syllable words.`,
          affectedStudents: longWordStudents.size,
          gradeLabel: `Grade ${grade}`,
          recommendation:
            'Run a 10-minute group syllable-clapping and sound-segmentation warm-up before story reading.',
        });
      }

      if (slowPaceStudents.size > 0) {
        gaps.push({
          title: `${slowPaceStudents.size} student${slowPaceStudents.size === 1 ? '' : 's'} in Grade ${grade} read accurately but below 36 CWPM.`,
          affectedStudents: slowPaceStudents.size,
          gradeLabel: `Grade ${grade}`,
          recommendation:
            'Pair students for 30-second repeated echo-reading sprints on familiar passages.',
        });
      }
    });

    return gaps;
  }, [assessments]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-[#172033] dark:text-slate-100">
          Reading Difficulty &amp; Growth Insights
        </h1>
        <p className="mt-1 text-sm text-[#64748B] dark:text-slate-400">
          Historical trend analysis, classroom reading gap detection, and recurring word-difficulty heatmaps.
        </p>
      </div>

      {/* Classroom Reading Gap Detector */}
      <section className="rounded-2xl border border-[#E8EDF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-[#172033] dark:text-slate-100">
              Classroom Reading Gap Detector
            </h2>
            <p className="text-xs text-[#64748B] dark:text-slate-400">
              Patterns detected across multiple student assessments
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveSection('practice')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D9488] dark:text-teal-400 hover:text-[#0F766E] dark:hover:text-teal-300 cursor-pointer"
          >
            <span>Assign Group Practice</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          {classroomGaps.length === 0 ? (
            <p className="text-sm text-[#64748B] dark:text-slate-400">
              Complete assessments across classes to surface classroom-wide reading patterns.
            </p>
          ) : (
            classroomGaps.map((gap, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-[#E8EDF2] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/50 p-4"
              >
                <div className="inline-block rounded-md bg-[#EEF2FF] dark:bg-indigo-950/60 px-2 py-0.5 text-[11px] font-semibold text-[#6366F1] dark:text-indigo-300">
                  {gap.gradeLabel} Pattern
                </div>
                <div className="mt-2 text-sm font-semibold text-[#172033] dark:text-slate-100">
                  {gap.title}
                </div>
                <p className="mt-1.5 text-xs text-[#64748B] dark:text-slate-400">
                  Recommended action: {gap.recommendation}
                </p>
              </div>
            ))
          )}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Student Growth Trends */}
        <section className="rounded-2xl border border-[#E8EDF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)] lg:col-span-6">
          <h2 className="font-display text-base font-semibold text-[#172033] dark:text-slate-100">
            Student Growth Trends
          </h2>
          <p className="mt-0.5 text-xs text-[#64748B] dark:text-slate-400">
            Observed accuracy and speed changes across repeat assessments (trend-based only, not guaranteed predictions).
          </p>

          {growthTrends.length === 0 ? (
            <p className="mt-6 text-sm text-[#64748B] dark:text-slate-400">
              Requires at least two assessments per student to compute growth trends.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-[#E8EDF2] dark:divide-slate-800">
              {growthTrends.map((item) => {
                const improving = item.accDelta >= 0;
                return (
                  <div
                    key={item.studentId}
                    className="flex items-center justify-between gap-3 py-3"
                  >
                    <div>
                      <button
                        type="button"
                        onClick={() => openStudentProfile(item.studentId)}
                        className="text-sm font-semibold text-[#172033] dark:text-slate-100 hover:text-[#0D9488] dark:hover:text-teal-400 cursor-pointer"
                      >
                        {item.name}
                      </button>
                      <div className="text-xs text-[#64748B] dark:text-slate-400">
                        Grade {item.grade} · {item.firstAcc}% → {item.lastAcc}% ({item.assessmentCount} tests)
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {improving ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#16A34A] dark:text-emerald-400 font-mono-num">
                          <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                          +{item.accDelta}%
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#EF4444] dark:text-rose-400 font-mono-num">
                          <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />
                          {item.accDelta}%
                        </span>
                      )}
                      <span className="font-mono-num text-xs text-[#64748B] dark:text-slate-400">
                        ({item.cwpmDelta >= 0 ? '+' : ''}
                        {item.cwpmDelta} CWPM)
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Word-Level Difficulty Heatmap */}
        <section className="rounded-2xl border border-[#E8EDF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)] lg:col-span-6">
          <h2 className="font-display text-base font-semibold text-[#172033] dark:text-slate-100">
            Word &amp; Pattern Difficulty Heatmap
          </h2>
          <p className="mt-0.5 text-xs text-[#64748B] dark:text-slate-400">
            Words most frequently skipped or substituted across classroom reading sessions
          </p>

          {wordDifficultyMatrix.length === 0 ? (
            <p className="mt-6 text-sm text-[#64748B] dark:text-slate-400">
              No difficult words logged yet.
            </p>
          ) : (
            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {wordDifficultyMatrix.map((w) => {
                const heatClass =
                  w.totalErrors >= 8
                    ? 'border-[#EF4444]/25 dark:border-rose-800/70 bg-[#FEE2E2]/60 dark:bg-rose-950/50 text-[#991B1B] dark:text-rose-200'
                    : w.totalErrors >= 4
                      ? 'border-[#F59E0B]/30 dark:border-amber-800/70 bg-[#FEF3C7]/65 dark:bg-amber-950/50 text-[#92400E] dark:text-amber-200'
                      : 'border-[#E8EDF2] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800/60 text-[#172033] dark:text-slate-100';
                return (
                  <div
                    key={w.word}
                    dir={w.language === 'ur-IN' ? 'rtl' : 'ltr'}
                    className={`rounded-xl border p-3 ${heatClass}`}
                  >
                    <div className="font-hindi text-lg font-semibold">{w.word}</div>
                    <div className="mt-1 font-mono-num text-[11px] opacity-85" dir="ltr">
                      {w.totalErrors} errors · {w.studentCount} students
                    </div>
                    <div className="text-[11px] opacity-75" dir="ltr">
                      {w.skipCount} skip · {w.subCount} sub
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
