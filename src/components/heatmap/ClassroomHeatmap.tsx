import React, { useMemo, useState } from 'react';
import { ArrowUpDown, Search } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SUPPORTED_LANGUAGES } from '../../data/seedData';
import { getReadingStatusFromAccuracy } from '../../services/assessmentEngine';
import { ReadingLevelStatus } from '../../types';
import { StatusIndicator } from '../shared/StatusIndicator';

export const ClassroomHeatmap: React.FC = () => {
  const { students, classes, assessments, openStudentProfile, openAssessmentReport } =
    useApp();

  const [gradeFilter, setGradeFilter] = useState<string>('all');
  const [levelFilter, setLevelFilter] = useState<string>('all');
  const [classFilter, setClassFilter] = useState<string>('all');
  const [languageFilter, setLanguageFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc' | 'name'>('asc');

  const studentRows = useMemo(() => {
    return students.map((stu) => {
      const stuAssessments = [...assessments]
        .filter((a) => a.studentId === stu.id)
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

      const latest = stuAssessments[0] ?? null;
      const previous = stuAssessments[1] ?? null;
      const status: ReadingLevelStatus = getReadingStatusFromAccuracy(
        latest?.accuracy ?? null
      );
      const cls = classes.find((c) => c.id === stu.classId);
      const langOpt = SUPPORTED_LANGUAGES.find(
        (l) => l.code === (stu.preferredLanguage || 'hi-IN')
      );

      return {
        student: stu,
        className: cls?.name ?? 'Class',
        langName: langOpt?.name ?? 'Hindi',
        latest,
        previous,
        recentHistory: stuAssessments.slice(0, 3),
        status,
      };
    });
  }, [students, classes, assessments]);

  const filteredRows = useMemo(() => {
    const list = studentRows.filter((row) => {
      const matchGrade =
        gradeFilter === 'all' || row.student.grade === Number(gradeFilter);
      const matchClass =
        classFilter === 'all' || row.student.classId === classFilter;
      const matchLevel = levelFilter === 'all' || row.status === levelFilter;
      const matchLang =
        languageFilter === 'all' ||
        (row.student.preferredLanguage || 'hi-IN') === languageFilter;
      const matchSearch =
        !searchQuery.trim() ||
        row.student.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        row.student.studentCode.toLowerCase().includes(searchQuery.toLowerCase());
      return matchGrade && matchClass && matchLevel && matchLang && matchSearch;
    });

    return [...list].sort((a, b) => {
      if (sortOrder === 'name') {
        return a.student.name.localeCompare(b.student.name);
      }
      const accA = a.latest?.accuracy ?? -1;
      const accB = b.latest?.accuracy ?? -1;
      return sortOrder === 'asc' ? accA - accB : accB - accA;
    });
  }, [
    studentRows,
    gradeFilter,
    classFilter,
    levelFilter,
    languageFilter,
    searchQuery,
    sortOrder,
  ]);

  const summary = useMemo(() => {
    const total = filteredRows.length;
    const assessed = filteredRows.filter((r) => r.latest !== null);
    const avgAccuracy =
      assessed.length > 0
        ? Math.round(
            assessed.reduce((s, r) => s + (r.latest?.accuracy ?? 0), 0) /
              assessed.length
          )
        : 0;
    const needingSupport = assessed.filter(
      (r) => (r.latest?.accuracy ?? 0) < 75
    ).length;
    const completionPct =
      total > 0 ? Math.round((assessed.length / total) * 100) : 0;

    const wordFreq = new Map<string, number>();
    assessed.forEach((r) => {
      r.latest?.difficultWords.forEach((w) => {
        wordFreq.set(w, (wordFreq.get(w) || 0) + 1);
      });
    });
    const commonWords = Array.from(wordFreq.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);

    return {
      total,
      assessedCount: assessed.length,
      avgAccuracy,
      needingSupport,
      completionPct,
      commonWords,
    };
  }, [filteredRows]);

  const getCellBg = (accuracy: number | null) => {
    if (accuracy === null)
      return 'bg-[#F8FAFC] dark:bg-slate-800 text-[#64748B] dark:text-slate-400';
    if (accuracy >= 80)
      return 'bg-[#DCFCE7]/80 dark:bg-emerald-950/60 text-[#15803D] dark:text-emerald-200';
    if (accuracy >= 65)
      return 'bg-[#FEF3C7]/85 dark:bg-amber-950/60 text-[#B45309] dark:text-amber-200';
    return 'bg-[#FEE2E2]/85 dark:bg-rose-950/60 text-[#B91C1C] dark:text-rose-200';
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-[#172033] dark:text-slate-100">
          Classroom Reading Heatmap
        </h1>
        <p className="mt-1 text-sm text-[#64748B] dark:text-slate-400">
          Spot classroom reading bottlenecks across students, fluency metrics, and languages.
        </p>
      </div>

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#E8EDF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="text-xs text-[#64748B] dark:text-slate-400">Students Assessed</div>
          <div className="mt-1 font-mono-num text-2xl font-semibold text-[#172033] dark:text-slate-100">
            {summary.assessedCount}{' '}
            <span className="text-sm font-normal text-[#64748B] dark:text-slate-400">
              / {summary.total} ({summary.completionPct}%)
            </span>
          </div>
        </div>
        <div className="rounded-2xl border border-[#E8EDF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="text-xs text-[#64748B] dark:text-slate-400">Average Accuracy</div>
          <div className="mt-1 font-mono-num text-2xl font-semibold text-[#0D9488] dark:text-teal-400">
            {summary.avgAccuracy}%
          </div>
        </div>
        <div className="rounded-2xl border border-[#E8EDF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="text-xs text-[#64748B] dark:text-slate-400">
            Needing Additional Support
          </div>
          <div className="mt-1 font-mono-num text-2xl font-semibold text-[#EF4444] dark:text-rose-400">
            {summary.needingSupport}
          </div>
        </div>
        <div className="rounded-2xl border border-[#E8EDF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="text-xs text-[#64748B] dark:text-slate-400">Common Difficult Words</div>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {summary.commonWords.length === 0 ? (
              <span className="text-xs text-[#64748B] dark:text-slate-500">None flagged</span>
            ) : (
              summary.commonWords.map(([w, count]) => (
                <span
                  key={w}
                  className="rounded-md border border-[#E8EDF2] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 px-2 py-0.5 font-hindi text-xs text-[#172033] dark:text-slate-200"
                >
                  {w} ({count})
                </span>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Controls Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#E8EDF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-52">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search student..."
              aria-label="Search students in heatmap"
              className="w-full rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 py-1.5 pl-9 pr-3 text-sm text-[#172033] dark:text-slate-100 placeholder:text-[#64748B]/70 focus:border-[#0D9488] focus:bg-white focus:outline-none"
            />
          </div>

          <select
            value={gradeFilter}
            onChange={(e) => setGradeFilter(e.target.value)}
            aria-label="Filter by grade"
            className="rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 px-3 py-1.5 text-sm text-[#172033] dark:text-slate-200 focus:border-[#0D9488] focus:outline-none"
          >
            <option value="all">All Grades</option>
            {[1, 2, 3, 4, 5].map((g) => (
              <option key={g} value={g}>
                Grade {g}
              </option>
            ))}
          </select>

          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            aria-label="Filter by class"
            className="rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 px-3 py-1.5 text-sm text-[#172033] dark:text-slate-200 focus:border-[#0D9488] focus:outline-none"
          >
            <option value="all">All Classes</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={languageFilter}
            onChange={(e) => setLanguageFilter(e.target.value)}
            aria-label="Filter by preferred language"
            className="rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 px-3 py-1.5 text-sm text-[#172033] dark:text-slate-200 focus:border-[#0D9488] focus:outline-none"
          >
            <option value="all">All Languages</option>
            {SUPPORTED_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.name}
              </option>
            ))}
          </select>

          <select
            value={levelFilter}
            onChange={(e) => setLevelFilter(e.target.value)}
            aria-label="Filter by reading level"
            className="rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 px-3 py-1.5 text-sm text-[#172033] dark:text-slate-200 focus:border-[#0D9488] focus:outline-none"
          >
            <option value="all">All Statuses</option>
            <option value="On Track">On Track (≥80%)</option>
            <option value="Needs Practice">Needs Practice (65–79%)</option>
            <option value="Needs Attention">Needs Attention (&lt;65%)</option>
            <option value="Not Yet Assessed">Not Yet Assessed</option>
          </select>
        </div>

        <button
          type="button"
          onClick={() =>
            setSortOrder((prev) =>
              prev === 'asc' ? 'desc' : prev === 'desc' ? 'name' : 'asc'
            )
          }
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-[#172033] dark:text-slate-200 hover:bg-[#F8FAFC] dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ArrowUpDown className="h-3.5 w-3.5 text-[#64748B]" aria-hidden="true" />
          <span>
            Sort:{' '}
            {sortOrder === 'asc'
              ? 'Lowest Accuracy First'
              : sortOrder === 'desc'
                ? 'Highest Accuracy First'
                : 'Name A–Z'}
          </span>
        </button>
      </div>

      {/* Heatmap Matrix Table */}
      <div className="overflow-x-auto rounded-2xl border border-[#E8EDF2] dark:border-slate-800 bg-white dark:bg-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <table className="w-full min-w-[820px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[#E8EDF2] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/60 text-xs font-medium text-[#64748B] dark:text-slate-400">
              <th className="px-4 py-3 font-medium">Student</th>
              <th className="px-3 py-3 font-medium">Class &amp; Language</th>
              <th className="px-3 py-3 text-center font-medium">Latest Accuracy</th>
              <th className="px-3 py-3 text-center font-medium">Previous Accuracy</th>
              <th className="px-3 py-3 text-center font-medium">Speed (CWPM)</th>
              <th className="px-3 py-3 text-center font-medium">Comprehension</th>
              <th className="px-3 py-3 text-center font-medium">Errors (Skip/Sub)</th>
              <th className="px-4 py-3 font-medium">Reading Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E8EDF2] dark:divide-slate-800">
            {filteredRows.length === 0 ? (
              <tr>
                <td
                  colSpan={8}
                  className="px-4 py-10 text-center text-[#64748B] dark:text-slate-400"
                >
                  No students match the selected filters.
                </td>
              </tr>
            ) : (
              filteredRows.map((row) => (
                <tr
                  key={row.student.id}
                  className="hover:bg-[#F8FAFC]/80 dark:hover:bg-slate-800/40"
                >
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => openStudentProfile(row.student.id)}
                      className="font-semibold text-[#172033] dark:text-slate-100 hover:text-[#0D9488] dark:hover:text-teal-400 cursor-pointer text-left"
                    >
                      {row.student.name}
                    </button>
                    <div className="font-mono-num text-[11px] text-[#64748B] dark:text-slate-500">
                      {row.student.studentCode}
                    </div>
                  </td>
                  <td className="px-3 py-3 text-xs text-[#64748B] dark:text-slate-400">
                    <div className="text-[#172033] dark:text-slate-300">{row.className}</div>
                    <div className="text-[11px] text-[#64748B] dark:text-slate-500">
                      {row.langName}
                    </div>
                  </td>
                  <td className="px-2 py-2 text-center">
                    {row.latest ? (
                      <button
                        type="button"
                        onClick={() => openAssessmentReport(row.latest!.id)}
                        className={`inline-block w-20 rounded-lg py-1.5 font-mono-num text-xs font-semibold cursor-pointer ${getCellBg(
                          row.latest.accuracy
                        )}`}
                      >
                        {row.latest.accuracy}%
                      </button>
                    ) : (
                      <span className="inline-block w-20 rounded-lg bg-[#F8FAFC] dark:bg-slate-800 py-1.5 text-xs text-[#64748B] dark:text-slate-500">
                        —
                      </span>
                    )}
                  </td>
                  <td className="px-2 py-2 text-center">
                    {row.previous ? (
                      <button
                        type="button"
                        onClick={() => openAssessmentReport(row.previous!.id)}
                        className={`inline-block w-20 rounded-lg py-1.5 font-mono-num text-xs font-semibold cursor-pointer ${getCellBg(
                          row.previous.accuracy
                        )}`}
                      >
                        {row.previous.accuracy}%
                      </button>
                    ) : (
                      <span className="inline-block w-20 rounded-lg bg-[#F8FAFC] dark:bg-slate-800/60 py-1.5 text-xs text-[#64748B] dark:text-slate-500">
                        —
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-3 text-center font-mono-num text-xs font-medium text-[#172033] dark:text-slate-200">
                    {row.latest ? `${row.latest.cwpm}` : '—'}
                  </td>
                  <td className="px-3 py-3 text-center">
                    {row.latest?.comprehensionScore !== undefined ? (
                      <span
                        className={`inline-block w-16 rounded-lg py-1 font-mono-num text-xs font-semibold ${getCellBg(
                          row.latest.comprehensionScore
                        )}`}
                      >
                        {row.latest.comprehensionScore}%
                      </span>
                    ) : (
                      <span className="text-xs text-[#64748B] dark:text-slate-500">—</span>
                    )}
                  </td>
                  <td className="px-3 py-3 text-center font-mono-num text-xs text-[#64748B] dark:text-slate-400">
                    {row.latest
                      ? `${row.latest.skippedWords} / ${row.latest.substitutedWords}`
                      : '—'}
                  </td>
                  <td className="px-4 py-3">
                    <StatusIndicator status={row.status} />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
