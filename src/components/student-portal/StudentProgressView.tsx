import React from 'react';
import { Award, BookOpen, Globe2, GraduationCap, School, Star } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SUPPORTED_LANGUAGES } from '../../data/seedData';
import { LanguageCode } from '../../types';
import { WeeklyProgressChart } from '../shared/WeeklyProgressChart';
import { StudentMascot } from './StudentMascot';

export const StudentProgressView: React.FC = () => {
  const { studentPortal, updateStudentPreferredLangLocal, setStudentSection } = useApp();

  const student = studentPortal?.student;
  const assessments = studentPortal?.assessments || [];
  const practiceSessions = studentPortal?.practiceSessions || [];
  const badges = studentPortal?.badges || [];
  const stars = studentPortal?.stars ?? 0;

  if (!student) return null;

  const activeLang =
    SUPPORTED_LANGUAGES.find((l) => l.code === student.preferredLanguage) ||
    SUPPORTED_LANGUAGES[0];

  return (
    <div className="space-y-5">
      {/* Student Profile Hero */}
      <section className="rounded-2xl border border-[#E8EDF2] dark:border-[#3D3322] bg-white dark:bg-[#1B1D20] p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4 min-w-0">
            <StudentMascot mood="cheering" className="h-16 w-16 sm:h-20 sm:w-20 shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#0D9488] dark:text-[#4DB6AC]">
                Reader Profile · ID {student.studentCode}
              </div>
              <h1 className="font-display text-xl sm:text-2xl font-bold text-[#172033] dark:text-[#ECEBE6] truncate">
                {student.name}
              </h1>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#64748B] dark:text-[#9CA1AA]">
                <span className="inline-flex items-center gap-1">
                  <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
                  {student.className} (Grade {student.grade})
                </span>
                <span className="inline-flex items-center gap-1">
                  <School className="h-3.5 w-3.5" aria-hidden="true" />
                  {student.schoolName}
                </span>
              </div>
            </div>
          </div>

          <div className="inline-flex items-center gap-2 self-start sm:self-center rounded-xl border border-[#FDE68A] dark:border-[#4B3F24] bg-[#FEF3C7]/70 dark:bg-[#272116] px-4 py-2.5 text-[#B45309] dark:text-amber-300 shrink-0">
            <Star className="h-5 w-5 fill-[#F59E0B] text-[#F59E0B]" />
            <span className="font-mono-num text-lg font-bold">{stars} Stars</span>
          </div>
        </div>

        {/* Preferred Reading Language Picker */}
        <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-t border-[#E8EDF2] dark:border-[#2C3036] pt-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#64748B] dark:text-[#CBCAC4]">
            <Globe2 className="h-4 w-4 text-[#0D9488] dark:text-[#4DB6AC]" aria-hidden="true" />
            <span>Preferred Reading Language:</span>
            <span className="font-indic font-semibold text-[#172033] dark:text-[#ECEBE6]">
              {activeLang.nativeName}
            </span>
          </div>

          <select
            value={student.preferredLanguage}
            onChange={(e) =>
              updateStudentPreferredLangLocal(e.target.value as LanguageCode)
            }
            aria-label="Preferred reading language"
            className="min-h-[44px] rounded-xl border border-[#E8EDF2] dark:border-[#363B42] bg-[#F8FAFC] dark:bg-[#23262A] px-3 py-2 text-xs font-semibold text-[#172033] dark:text-[#ECEBE6] focus:border-[#0D9488] focus:outline-none cursor-pointer"
          >
            {SUPPORTED_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.nativeName} · {l.name}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Weekly Progress Chart */}
      <section className="rounded-2xl border border-[#E8EDF2] dark:border-[#2C3036] bg-white dark:bg-[#1B1D20] p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="font-display text-base sm:text-lg font-semibold text-[#172033] dark:text-[#ECEBE6]">
            My Weekly Reading Progress
          </h2>
          <span className="text-xs font-medium text-[#64748B] dark:text-[#9398A0]">
            Last 7 Days
          </span>
        </div>
        <WeeklyProgressChart
          assessments={assessments}
          practiceSessions={practiceSessions}
          height={185}
          entityLabel="stories"
        />
      </section>

      {/* Achievement Badges */}
      <section className="rounded-2xl border border-[#E8EDF2] dark:border-[#2C3036] bg-white dark:bg-[#1B1D20] p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="mb-3.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Award className="h-4.5 w-4.5 text-[#0D9488] dark:text-[#4DB6AC]" />
            <h2 className="font-display text-base sm:text-lg font-semibold text-[#172033] dark:text-[#ECEBE6]">
              Achievement Badges
            </h2>
          </div>
          <span className="font-mono-num text-xs font-semibold text-[#64748B] dark:text-[#9398A0]">
            {badges.filter((b) => b.earned).length}/{badges.length} Unlocked
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {badges.map((b) => (
            <div
              key={b.id}
              className={`rounded-xl border p-4 ${
                b.earned
                  ? 'border-[#99F6E4] dark:border-[#294540] bg-[#CCFBF1]/45 dark:bg-[#1C2A28]'
                  : 'border-[#E8EDF2] dark:border-[#2C3036] bg-[#F8FAFC] dark:bg-[#23262A] opacity-65'
              }`}
            >
              <div className="flex items-center gap-2">
                <Star
                  className={`h-5 w-5 shrink-0 ${
                    b.earned ? 'fill-[#F59E0B] text-[#F59E0B]' : 'text-[#94A3B8]'
                  }`}
                />
                <div className="text-sm font-semibold text-[#172033] dark:text-[#ECEBE6]">
                  {b.title}
                </div>
              </div>
              <p className="mt-1.5 text-xs text-[#64748B] dark:text-[#9CA1AA]">
                {b.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Summary & Quick Link to My Reports */}
      <section className="rounded-2xl border border-[#E8EDF2] dark:border-[#2C3036] bg-white dark:bg-[#1B1D20] p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-[#172033] dark:text-[#ECEBE6]">
              Reading Activity Log
            </h2>
            <p className="text-xs text-[#64748B] dark:text-[#9398A0]">
              {assessments.length} stories completed · {practiceSessions.length} word practice sessions
            </p>
          </div>
          <button
            type="button"
            onClick={() => setStudentSection('reports')}
            className="btn-tactile inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#E8EDF2] dark:border-[#363B42] bg-[#F8FAFC] dark:bg-[#23262A] px-4 py-2 text-xs font-semibold text-[#172033] dark:text-[#ECEBE6] hover:bg-[#CCFBF1]/40 hover:border-[#0D9488]/40 cursor-pointer transition-colors"
          >
            <BookOpen className="h-4 w-4 text-[#0D9488] dark:text-[#4DB6AC]" />
            <span>View Detailed Reports</span>
          </button>
        </div>

        {practiceSessions.length > 0 && (
          <div className="mt-4 divide-y divide-[#E8EDF2] dark:divide-[#2C3036]">
            {[...practiceSessions].reverse().slice(0, 6).map((s) => (
              <div key={s.id} className="flex items-center justify-between py-2.5 text-sm">
                <div className="min-w-0 pr-3">
                  <div className="font-semibold text-[#172033] dark:text-[#ECEBE6] truncate">
                    {s.focusArea}
                  </div>
                  <div className="text-xs text-[#64748B] dark:text-[#9398A0]">
                    {s.completedWords.length}/{s.targetWords.length} words mastered
                  </div>
                </div>
                <span className="font-mono-num text-xs font-semibold text-[#0D9488] dark:text-[#4DB6AC] shrink-0">
                  {s.scorePercent}%
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
