import React, { useMemo, useState } from 'react';
import { ArrowRight, Globe2, Mic } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SUPPORTED_LANGUAGES } from '../../data/seedData';
import { getUiTranslations } from '../../data/translations';
import { getReadingStatusFromAccuracy } from '../../services/assessmentEngine';
import { AccuracyTrendChart, ChartPoint } from '../shared/AccuracyTrendChart';
import { StatusIndicator } from '../shared/StatusIndicator';

export const TeacherDashboard: React.FC = () => {
  const {
    students,
    classes,
    assessments,
    passages,
    teacherUser,
    settings,
    setActiveSection,
    openStudentProfile,
    openAssessmentReport,
    startAssessmentForStudent,
  } = useApp();

  const [filterBySelectedLang, setFilterBySelectedLang] = useState(false);

  const t = getUiTranslations(settings.interfaceLanguage);
  const selectedAssessLang =
    SUPPORTED_LANGUAGES.find((l) => l.code === settings.defaultAssessmentLanguage) ||
    SUPPORTED_LANGUAGES[0];
  const passagesInSelectedLang = useMemo(
    () => passages.filter((p) => p.language === selectedAssessLang.code).length,
    [passages, selectedAssessLang.code]
  );

  const stats = useMemo(() => {
    const latestByStudent = new Map<string, (typeof assessments)[number]>();
    const sorted = [...assessments].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    );
    sorted.forEach((a) => {
      if (!latestByStudent.has(a.studentId)) {
        latestByStudent.set(a.studentId, a);
      }
    });

    const assessedStudents = Array.from(latestByStudent.values());
    const avgAccuracy =
      assessments.length > 0
        ? Math.round(
            assessments.reduce((sum, a) => sum + a.accuracy, 0) / assessments.length
          )
        : 0;

    const needingAttention = students
      .map((s) => ({
        student: s,
        latest: latestByStudent.get(s.id) ?? null,
      }))
      .filter((item) => item.latest !== null && item.latest.accuracy < 75)
      .sort((a, b) => (a.latest?.accuracy ?? 0) - (b.latest?.accuracy ?? 0));

    return {
      totalStudents: students.length,
      assessmentsCompleted: assessments.length,
      needingAttentionCount: needingAttention.length,
      needingAttention,
      avgAccuracy,
      assessedStudentCount: assessedStudents.length,
    };
  }, [students, assessments]);

  const weeklyTrendData: ChartPoint[] = useMemo(() => {
    if (assessments.length === 0) return [];
    const latestTs = Math.max(...assessments.map((a) => new Date(a.date).getTime()));
    const weekMs = 7 * 24 * 60 * 60 * 1000;
    const buckets: ChartPoint[] = [];

    for (let w = 5; w >= 0; w--) {
      const bucketEnd = latestTs - w * weekMs + 1000;
      const bucketStart = latestTs - (w + 1) * weekMs;
      const inWeek = assessments.filter((a) => {
        const tms = new Date(a.date).getTime();
        return tms > bucketStart && tms <= bucketEnd;
      });
      const avg =
        inWeek.length > 0
          ? Math.round(inWeek.reduce((s, a) => s + a.accuracy, 0) / inWeek.length)
          : buckets.length > 0
            ? buckets[buckets.length - 1].value
            : stats.avgAccuracy;

      buckets.push({
        label: w === 0 ? 'This Week' : `Wk -${w}`,
        value: avg,
        count: inWeek.length,
      });
    }
    return buckets;
  }, [assessments, stats.avgAccuracy]);

  const recentAssessments = useMemo(() => {
    const source = filterBySelectedLang
      ? assessments.filter((a) => a.language === selectedAssessLang.code)
      : assessments;
    return [...source]
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 6);
  }, [assessments, filterBySelectedLang, selectedAssessLang.code]);

  const getStudentName = (id: string) =>
    students.find((s) => s.id === id)?.name ?? 'Unknown Student';

  const getLangLabel = (code: string) => {
    const lang = SUPPORTED_LANGUAGES.find((l) => l.code === code);
    return lang ? `${lang.name} (${lang.nativeName})` : code;
  };

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
    });

  const teacherFirstName =
    teacherUser?.name?.split(' ')[0] ||
    settings.teacherName.split(' ')[0] ||
    'Teacher';

  return (
    <div className="space-y-8" dir={t.rtl ? 'rtl' : 'ltr'}>
      {/* 1. Welcome Message & Primary Action */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display font-indic text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
            {t.dashboard.welcomePrefix} {teacherFirstName}!
          </h1>
          <p className="mt-1 font-indic text-sm text-slate-600 dark:text-slate-400">
            {t.dashboard.subtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setActiveSection('assess')}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Mic className="h-4 w-4" aria-hidden="true" />
          <span className="font-indic">{t.dashboard.startNewAssessment}</span>
        </button>
      </div>

      {/* 2. Four Compact Performance Metrics */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="font-indic text-xs font-medium text-slate-500 dark:text-slate-400">
            {t.dashboard.totalStudents}
          </div>
          <div className="mt-2 font-mono-num text-3xl font-semibold text-slate-900 dark:text-white">
            {stats.totalStudents}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {classes.length} {classes.length === 1 ? 'class' : 'classes'}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="font-indic text-xs font-medium text-slate-500 dark:text-slate-400">
            {t.dashboard.assessmentsCompleted}
          </div>
          <div className="mt-2 font-mono-num text-3xl font-semibold text-slate-900 dark:text-white">
            {stats.assessmentsCompleted}
          </div>
          <div className="mt-1 font-indic text-xs text-slate-500 dark:text-slate-400">
            {stats.assessedStudentCount} {t.dashboard.studentsAssessedSuffix}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="font-indic text-xs font-medium text-slate-500 dark:text-slate-400">
            {t.dashboard.needingAttention}
          </div>
          <div className="mt-2 font-mono-num text-3xl font-semibold text-amber-600 dark:text-amber-400">
            {stats.needingAttentionCount}
          </div>
          <div className="mt-1 font-indic text-xs text-slate-500 dark:text-slate-400">
            {t.dashboard.below75}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="font-indic text-xs font-medium text-slate-500 dark:text-slate-400">
            {t.dashboard.averageAccuracy}
          </div>
          <div className="mt-2 font-mono-num text-3xl font-semibold text-teal-700 dark:text-teal-400">
            {stats.avgAccuracy}%
          </div>
          <div className="mt-1 font-indic text-xs text-slate-500 dark:text-slate-400">
            {t.dashboard.acrossAllReadings}
          </div>
        </div>
      </div>

      {/* 3. Reading Progress Chart & 4. Students Requiring Attention */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display font-indic text-base font-semibold text-slate-900 dark:text-white">
                {t.dashboard.readingProgressTitle}
              </h2>
              <p className="font-indic text-xs text-slate-500 dark:text-slate-400">
                {t.dashboard.readingProgressSub}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveSection('insights')}
              className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="font-indic">{t.dashboard.insightsLink}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div dir="ltr">
            <AccuracyTrendChart
              data={weeklyTrendData}
              primaryLabel={t.dashboard.averageAccuracy}
            />
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display font-indic text-base font-semibold text-slate-900 dark:text-white">
                {t.dashboard.attentionTitle}
              </h2>
              <p className="font-indic text-xs text-slate-500 dark:text-slate-400">
                {t.dashboard.attentionSub}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveSection('heatmap')}
              className="font-indic text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.dashboard.heatmapLink}
            </button>
          </div>

          {students.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 dark:border-slate-700 p-6 text-center">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                Your classroom roster is empty
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Add your real students to start conducting voice reading assessments.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {classes.length === 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveSection('classes')}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Create Classroom
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setActiveSection('students')}
                  className="rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
                >
                  Register First Student
                </button>
              </div>
            </div>
          ) : stats.needingAttention.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 dark:border-slate-700 p-6 text-center font-indic text-sm text-slate-500 dark:text-slate-400">
              {t.dashboard.allOnTrackMsg}
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {stats.needingAttention.slice(0, 5).map(({ student, latest }) => {
                const status = getReadingStatusFromAccuracy(latest?.accuracy ?? null);
                return (
                  <div
                    key={student.id}
                    className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                  >
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => openStudentProfile(student.id)}
                        className="text-sm font-medium text-slate-900 dark:text-white hover:text-teal-700 dark:hover:text-teal-400 truncate block text-left cursor-pointer"
                      >
                        {student.name}
                      </button>
                      <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span>Grade {student.grade}</span>
                        <span aria-hidden="true">·</span>
                        <StatusIndicator status={status} />
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono-num text-sm font-semibold text-slate-900 dark:text-white">
                        {latest?.accuracy ?? 0}%
                      </span>
                      <button
                        type="button"
                        onClick={() => startAssessmentForStudent(student.id)}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 font-indic text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                      >
                        {t.dashboard.reassessBtn}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* 5. Recent Assessments (with quick active assessment language filter & readiness) */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display font-indic text-base font-semibold text-slate-900 dark:text-white">
              {t.dashboard.recentTitle}
            </h2>
            <p className="font-indic text-xs text-slate-500 dark:text-slate-400">
              {t.dashboard.recentSub}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setFilterBySelectedLang(false)}
                className={`rounded-md px-2.5 py-1 font-medium cursor-pointer transition-colors ${
                  !filterBySelectedLang
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {t.dashboard.allLanguagesChip}
              </button>
              <button
                type="button"
                onClick={() => setFilterBySelectedLang(true)}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium cursor-pointer transition-colors ${
                  filterBySelectedLang
                    ? 'bg-white dark:bg-slate-900 text-teal-800 dark:text-teal-300 shadow-xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <Globe2 className="h-3 w-3" aria-hidden="true" />
                <span className="font-indic">{selectedAssessLang.nativeName}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setActiveSection('assess')}
              className="rounded-lg border border-teal-200 dark:border-teal-800 bg-teal-50/70 dark:bg-teal-950/40 px-2.5 py-1 text-xs font-medium text-teal-800 dark:text-teal-300 hover:bg-teal-100 dark:hover:bg-teal-950/70 cursor-pointer"
            >
              {selectedAssessLang.name}: {passagesInSelectedLang}{' '}
              {t.dashboard.passagesReadySuffix}
            </button>

            <button
              type="button"
              onClick={() => setActiveSection('history')}
              className="font-indic text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.dashboard.viewAllHistory}
            </button>
          </div>
        </div>

        {recentAssessments.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-200 dark:border-slate-700 p-8 text-center">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {filterBySelectedLang
                ? `No assessments recorded in ${selectedAssessLang.name} (${selectedAssessLang.nativeName}) yet.`
                : 'No reading assessments recorded yet.'}
            </p>
            <button
              type="button"
              onClick={() => setActiveSection('assess')}
              className="mt-3 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
            >
              {t.dashboard.startNewAssessment}
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="pb-2.5 pr-4 font-indic">{t.dashboard.colStudent}</th>
                  <th className="pb-2.5 pr-4 font-indic">{t.dashboard.colLanguage}</th>
                  <th className="pb-2.5 pr-4 font-indic">{t.dashboard.colDate}</th>
                  <th className="pb-2.5 pr-4 text-right font-indic">{t.dashboard.colAccuracy}</th>
                  <th className="pb-2.5 pr-4 text-right font-indic">{t.dashboard.colSpeed}</th>
                  <th className="pb-2.5 font-indic">{t.dashboard.colResult}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {recentAssessments.map((a) => (
                  <tr
                    key={a.id}
                    onClick={() => openAssessmentReport(a.id)}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/60 cursor-pointer transition-colors"
                  >
                    <td className="py-3 pr-4 font-medium text-slate-900 dark:text-white whitespace-nowrap">
                      {getStudentName(a.studentId)}
                    </td>
                    <td className="py-3 pr-4 font-indic text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {getLangLabel(a.language)}
                    </td>
                    <td className="py-3 pr-4 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {formatDate(a.date)}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono-num font-medium text-slate-900 dark:text-white">
                      {a.accuracy}%
                    </td>
                    <td className="py-3 pr-4 text-right font-mono-num text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {a.cwpm} CWPM
                    </td>
                    <td className="py-3">
                      <StatusIndicator status={getReadingStatusFromAccuracy(a.accuracy)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
