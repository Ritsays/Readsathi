import React, { useMemo, useState } from 'react';
import { ArrowUpDown, Printer, Search } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SUPPORTED_LANGUAGES } from '../../data/seedData';
import { getReadingStatusFromAccuracy } from '../../services/assessmentEngine';
import { StatusIndicator } from '../shared/StatusIndicator';

export const AssessmentHistory: React.FC = () => {
  const { assessments, students, classes, openAssessmentReport } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [classFilter, setClassFilter] = useState('all');
  const [languageFilter, setLanguageFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'date' | 'accuracy' | 'cwpm'>('date');
  const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc');

  const filtered = useMemo(() => {
    return assessments
      .filter((a) => {
        const stu = students.find((s) => s.id === a.studentId);
        const matchClass = classFilter === 'all' || a.classId === classFilter;
        const matchLang =
          languageFilter === 'all' || (a.language || 'hi-IN') === languageFilter;
        const matchSearch =
          !searchQuery.trim() ||
          (stu?.name.toLowerCase().includes(searchQuery.toLowerCase()) ?? false) ||
          a.passageTitle.toLowerCase().includes(searchQuery.toLowerCase());
        return matchClass && matchLang && matchSearch;
      })
      .sort((a, b) => {
        const mul = sortDir === 'desc' ? -1 : 1;
        if (sortBy === 'date') {
          return (new Date(a.date).getTime() - new Date(b.date).getTime()) * mul;
        }
        if (sortBy === 'accuracy') return (a.accuracy - b.accuracy) * mul;
        return (a.cwpm - b.cwpm) * mul;
      });
  }, [assessments, students, classFilter, languageFilter, searchQuery, sortBy, sortDir]);

  const toggleSort = (col: 'date' | 'accuracy' | 'cwpm') => {
    if (sortBy === col) {
      setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortBy(col);
      setSortDir('desc');
    }
  };

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Assessment History
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Search, filter, and print complete fluency and error records across all students and languages.
          </p>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
        >
          <Printer className="h-4 w-4" aria-hidden="true" />
          <span>Print History</span>
        </button>
      </div>

      {/* Filters */}
      <div className="no-print flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-64">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search student or passage..."
              aria-label="Search assessment history"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 py-2 pl-9 pr-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
            />
          </div>

          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            aria-label="Filter by class"
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-700 dark:text-slate-200"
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
            aria-label="Filter by language"
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-700 dark:text-slate-200"
          >
            <option value="all">All Languages</option>
            {SUPPORTED_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.name}
              </option>
            ))}
          </select>
        </div>

        <div className="text-xs text-slate-500 dark:text-slate-400">
          Showing {filtered.length} of {assessments.length} assessments
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <table className="w-full min-w-[860px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-xs font-medium text-slate-500 dark:text-slate-400">
              <th className="px-4 py-3">Student</th>
              <th className="px-3 py-3">Class</th>
              <th className="px-3 py-3">Language</th>
              <th className="px-3 py-3">
                <button
                  type="button"
                  onClick={() => toggleSort('date')}
                  className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
                >
                  <span>Date</span>
                  <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                </button>
              </th>
              <th className="px-3 py-3">Passage</th>
              <th className="px-3 py-3 text-right">
                <button
                  type="button"
                  onClick={() => toggleSort('accuracy')}
                  className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
                >
                  <span>Accuracy</span>
                  <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                </button>
              </th>
              <th className="px-3 py-3 text-right">
                <button
                  type="button"
                  onClick={() => toggleSort('cwpm')}
                  className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
                >
                  <span>CWPM</span>
                  <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                </button>
              </th>
              <th className="px-3 py-3 text-right">Errors (Skip/Sub/Add)</th>
              <th className="px-4 py-3">Status &amp; Storage</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.length === 0 ? (
              <tr>
                <td
                  colSpan={9}
                  className="px-4 py-10 text-center text-slate-500 dark:text-slate-400"
                >
                  No assessment records match your search.
                </td>
              </tr>
            ) : (
              filtered.map((a) => {
                const stu = students.find((s) => s.id === a.studentId);
                const cls = classes.find((c) => c.id === a.classId);
                const langOpt = SUPPORTED_LANGUAGES.find(
                  (l) => l.code === (a.language || 'hi-IN')
                );
                return (
                  <tr
                    key={a.id}
                    onClick={() => openAssessmentReport(a.id)}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer"
                  >
                    <td className="px-4 py-3 font-medium text-slate-900 dark:text-slate-100">
                      {stu?.name ?? 'Unknown'}
                    </td>
                    <td className="px-3 py-3 text-xs text-slate-600 dark:text-slate-400">
                      {cls?.name ?? `Gr ${a.grade}`}
                    </td>
                    <td className="px-3 py-3 text-xs text-slate-600 dark:text-slate-400">
                      {langOpt?.name || a.language}
                    </td>
                    <td className="px-3 py-3 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {new Date(a.date).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </td>
                    <td
                      dir={langOpt?.rtl ? 'rtl' : 'ltr'}
                      className="px-3 py-3 font-hindi text-xs text-slate-700 dark:text-slate-300"
                    >
                      {a.passageTitle}
                    </td>
                    <td className="px-3 py-3 text-right font-mono-num font-semibold text-slate-900 dark:text-slate-100">
                      {a.accuracy}%
                    </td>
                    <td className="px-3 py-3 text-right font-mono-num text-slate-700 dark:text-slate-300">
                      {a.cwpm}
                    </td>
                    <td className="px-3 py-3 text-right font-mono-num text-xs text-slate-600 dark:text-slate-400">
                      {a.skippedWords} / {a.substitutedWords} / {a.additionalWords}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-col gap-0.5">
                        <StatusIndicator
                          status={getReadingStatusFromAccuracy(a.accuracy)}
                        />
                        <span className="text-[11px] text-slate-400 dark:text-slate-500">
                          {a.syncStatus}
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
