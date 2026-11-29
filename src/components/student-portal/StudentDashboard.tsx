import React, { useMemo } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  FileBarChart2,
  Flame,
  Mic,
  Sparkles,
  Star,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SUPPORTED_LANGUAGES } from '../../data/seedData';
import { StudentMascot } from './StudentMascot';

function computeRealDayStreak(dates: string[]): number {
  if (dates.length === 0) return 0;
  const uniqueDays = Array.from(
    new Set(
      dates
        .map((iso) => {
          const d = new Date(iso);
          if (Number.isNaN(d.getTime())) return '';
          return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
            d.getDate()
          ).padStart(2, '0')}`;
        })
        .filter(Boolean)
    )
  ).sort((a, b) => (a > b ? -1 : 1));

  if (uniqueDays.length === 0) return 0;

  const today = new Date();
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(today.getDate()).padStart(2, '0')}`;
  const yesterday = new Date(today.getTime() - 86400000);
  const yesterdayKey = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(yesterday.getDate()).padStart(2, '0')}`;

  if (uniqueDays[0] !== todayKey && uniqueDays[0] !== yesterdayKey) {
    return 0;
  }

  let streak = 1;
  for (let i = 1; i < uniqueDays.length; i++) {
    const prev = new Date(`${uniqueDays[i - 1]}T00:00:00`).getTime();
    const curr = new Date(`${uniqueDays[i]}T00:00:00`).getTime();
    if (Math.round((prev - curr) / 86400000) === 1) {
      streak += 1;
    } else {
      break;
    }
  }
  return streak;
}

export const StudentDashboard: React.FC = () => {
  const {
    studentPortal,
    passages,
    openStudentReadingPassage,
    openStudentPracticeWords,
    openStudentReport,
    setStudentSection,
  } = useApp();

  const student = studentPortal?.student;
  const assessments = studentPortal?.assessments || [];
  const practiceSessions = studentPortal?.practiceSessions || [];
  const badges = studentPortal?.badges || [];
  const recommendedWords = studentPortal?.recommendedWords || [];

  const activeLang =
    SUPPORTED_LANGUAGES.find((l) => l.code === student?.preferredLanguage) ||
    SUPPORTED_LANGUAGES[0];

  const assignedPassages = useMemo(() => {
    if (!student) return [];
    const assignedIds = new Set(student.assignedPassageIds || []);
    const assigned = passages.filter((p) => assignedIds.has(p.id));
    if (assigned.length > 0) return assigned.slice(0, 4);

    const sameLang = passages.filter((p) => p.language === student.preferredLanguage);
    return (sameLang.length > 0 ? sameLang : passages).slice(0, 4);
  }, [passages, student]);

  const completedIds = useMemo(
    () => new Set(assessments.map((a) => a.passageId)),
    [assessments]
  );

  const dayStreak = useMemo(
    () =>
      computeRealDayStreak([
        ...assessments.map((a) => a.date),
        ...practiceSessions.map((p) => p.date),
      ]),
    [assessments, practiceSessions]
  );

  const earnedBadgesCount = badges.filter((b) => b.earned).length;
  const firstName = student?.name.split(' ')[0] || 'Reader';

  return (
    <div className="space-y-5">
      {/* 1. Compact Friendly Hero + Start Reading CTA */}
      <section className="rounded-2xl border border-[#E8EDF2] dark:border-[#3D3322] bg-white dark:bg-[#1B1D20] p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
            <StudentMascot
              mood={assessments.length > 0 ? 'cheering' : 'happy'}
              className="h-16 w-16 sm:h-20 sm:w-20 shrink-0"
            />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#0D9488] dark:text-[#4DB6AC] truncate">
                {student?.className} · {activeLang.nativeName}
              </div>
              <h1 className="mt-0.5 font-display text-xl font-bold text-[#172033] dark:text-[#ECEBE6] sm:text-2xl">
                Namaste, {firstName}!
              </h1>
              <p
                dir={activeLang.rtl ? 'rtl' : 'ltr'}
                className="mt-0.5 font-indic text-xs sm:text-sm text-[#64748B] dark:text-[#CBCAC4] line-clamp-2"
              >
                {activeLang.childGreeting}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => openStudentReadingPassage(assignedPassages[0]?.id)}
            className="btn-tactile inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] dark:bg-[#1E7A70] dark:hover:bg-[#17655C] px-5 py-3 text-sm sm:text-base font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer shadow-[0_2px_6px_rgba(13,148,136,0.2)] transition-colors"
          >
            <Mic className="h-5 w-5" aria-hidden="true" />
            <span>Start Reading</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* 3-Card Compact Activity Strip */}
        <div className="mt-5 grid grid-cols-3 gap-2.5 border-t border-[#E8EDF2] dark:border-[#2C3036] pt-4">
          <div className="rounded-xl border border-[#E8EDF2] dark:border-[#2C3036] bg-[#F8FAFC] dark:bg-[#23262A] p-3">
            <div className="text-[11px] font-medium text-[#64748B] dark:text-[#9398A0]">
              Stories Read
            </div>
            <div className="mt-1 font-mono-num text-xl sm:text-2xl font-bold text-[#172033] dark:text-[#ECEBE6]">
              {assessments.length}
            </div>
          </div>

          <div className="rounded-xl border border-[#E8EDF2] dark:border-[#2C3036] bg-[#F8FAFC] dark:bg-[#23262A] p-3">
            <div className="text-[11px] font-medium text-[#64748B] dark:text-[#9398A0]">
              Stars Earned
            </div>
            <div className="mt-1 flex items-center gap-1 font-mono-num text-xl sm:text-2xl font-bold text-[#F59E0B] dark:text-amber-300">
              <Star className="h-4.5 w-4.5 fill-[#F59E0B] text-[#F59E0B] shrink-0" aria-hidden="true" />
              <span>{studentPortal?.stars ?? 0}</span>
            </div>
          </div>

          <div className="rounded-xl border border-[#E8EDF2] dark:border-[#2C3036] bg-[#F8FAFC] dark:bg-[#23262A] p-3">
            <div className="text-[11px] font-medium text-[#64748B] dark:text-[#9398A0]">
              Day Streak
            </div>
            <div className="mt-1 flex items-center gap-1 font-mono-num text-xl sm:text-2xl font-bold text-[#6366F1] dark:text-indigo-400">
              <Flame className="h-4.5 w-4.5 fill-[#F59E0B] text-[#F59E0B] shrink-0" aria-hidden="true" />
              <span>{dayStreak}d</span>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Assigned Stories */}
      <section className="rounded-2xl border border-[#E8EDF2] dark:border-[#2C3036] bg-white dark:bg-[#1B1D20] p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="mb-3.5 flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base sm:text-lg font-semibold text-[#172033] dark:text-[#ECEBE6]">
              Assigned Stories
            </h2>
            <p className="text-xs text-[#64748B] dark:text-[#9398A0]">
              Grade {student?.grade} reading picks from {student?.teacherName || 'your teacher'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => openStudentReadingPassage()}
            className="min-h-[36px] text-xs font-semibold text-[#0D9488] dark:text-[#4DB6AC] hover:underline cursor-pointer shrink-0"
          >
            All Languages →
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {assignedPassages.map((passage) => {
            const isDone = completedIds.has(passage.id);
            const langObj = SUPPORTED_LANGUAGES.find((l) => l.code === passage.language);
            return (
              <div
                key={passage.id}
                className="flex flex-col justify-between rounded-xl border border-[#E8EDF2] dark:border-[#2C3036] bg-[#F8FAFC] dark:bg-[#23262A] p-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-[#64748B] dark:text-[#9398A0]">
                    <span>
                      {langObj?.nativeName || passage.language} · {passage.wordCount} words
                    </span>
                    {isDone && (
                      <span className="inline-flex items-center gap-1 text-[#16A34A] dark:text-emerald-400 font-semibold">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Done</span>
                      </span>
                    )}
                  </div>
                  <h3
                    dir={langObj?.rtl ? 'rtl' : 'ltr'}
                    className="mt-1 font-indic text-base font-semibold text-[#172033] dark:text-[#ECEBE6]"
                  >
                    {passage.title}
                  </h3>
                  <p className="text-[11px] text-[#64748B] dark:text-[#9398A0]">{passage.titleEn}</p>
                </div>

                <button
                  type="button"
                  onClick={() => openStudentReadingPassage(passage.id)}
                  className={`btn-tactile mt-3 inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer transition-colors ${
                    isDone
                      ? 'border border-[#E8EDF2] bg-white text-[#172033] hover:bg-[#CCFBF1]/40 hover:border-[#0D9488]/40 dark:border-[#363B42] dark:bg-[#1B1D20] dark:text-[#ECEBE6]'
                      : 'bg-[#0D9488] text-white hover:bg-[#0F766E] dark:bg-[#1E7A70]'
                  }`}
                >
                  <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isDone ? 'Read Again' : 'Read Story'}</span>
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. Recommended Practice & My Reports + Badges */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <section className="rounded-2xl border border-[#E8EDF2] dark:border-[#2C3036] bg-white dark:bg-[#1B1D20] p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] lg:col-span-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EEF2FF] dark:bg-indigo-950/60 text-[#6366F1] dark:text-indigo-400">
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                </span>
                <h2 className="font-display text-base font-semibold text-[#172033] dark:text-[#ECEBE6]">
                  Recommended Practice
                </h2>
              </div>
              <span className="font-mono-num text-xs font-semibold text-[#64748B] dark:text-[#9398A0]">
                {recommendedWords.length} words
              </span>
            </div>

            {recommendedWords.length === 0 ? (
              <p className="mt-3 text-xs leading-relaxed text-[#64748B] dark:text-[#9CA1AA]">
                Read any story aloud to build your personal practice deck, or try starter word cards right now!
              </p>
            ) : (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {recommendedWords.slice(0, 6).map((word) => (
                  <span
                    key={word}
                    className="rounded-xl border border-[#C7D2FE] dark:border-[#4B3F24] bg-[#EEF2FF]/70 dark:bg-[#272116] px-2.5 py-1 font-indic text-sm font-semibold text-[#4338CA] dark:text-amber-200"
                  >
                    {word}
                  </span>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => openStudentPracticeWords(recommendedWords)}
            className="btn-tactile mt-4 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#6366F1] hover:bg-[#4F46E5] px-4 py-2 text-xs font-semibold text-white cursor-pointer transition-colors"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>
              {recommendedWords.length > 0
                ? `Practise ${recommendedWords.length} Words`
                : 'Open Word Cards'}
            </span>
          </button>
        </section>

        <section className="rounded-2xl border border-[#E8EDF2] dark:border-[#2C3036] bg-white dark:bg-[#1B1D20] p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] lg:col-span-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#CCFBF1] dark:bg-[#1C2A28] text-[#0D9488] dark:text-[#4DB6AC]">
                  <Award className="h-4 w-4" aria-hidden="true" />
                </span>
                <h2 className="font-display text-base font-semibold text-[#172033] dark:text-[#ECEBE6]">
                  Badges &amp; Reports
                </h2>
              </div>
              <span className="font-mono-num text-xs font-semibold text-[#0D9488] dark:text-[#4DB6AC]">
                {earnedBadgesCount}/{badges.length} Badges
              </span>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2">
              {badges.slice(0, 4).map((badge) => (
                <div
                  key={badge.id}
                  className={`rounded-xl border p-2.5 ${
                    badge.earned
                      ? 'border-[#99F6E4] dark:border-[#294540] bg-[#CCFBF1]/45 dark:bg-[#1C2A28]'
                      : 'border-[#E8EDF2] dark:border-[#2C3036] bg-[#F8FAFC] dark:bg-[#23262A] opacity-65'
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <Star
                      className={`h-3.5 w-3.5 shrink-0 ${
                        badge.earned ? 'fill-[#F59E0B] text-[#F59E0B]' : 'text-[#94A3B8]'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="truncate text-xs font-semibold text-[#172033] dark:text-[#ECEBE6]">
                      {badge.title}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-4 flex gap-2">
            <button
              type="button"
              onClick={() => setStudentSection('reports')}
              className="btn-tactile inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#E8EDF2] dark:border-[#363B42] bg-[#F8FAFC] dark:bg-[#23262A] px-3 py-2 text-xs font-semibold text-[#172033] dark:text-[#ECEBE6] hover:bg-[#CCFBF1]/40 hover:border-[#0D9488]/40 cursor-pointer transition-colors"
            >
              <FileBarChart2 className="h-4 w-4 text-[#0D9488] dark:text-[#4DB6AC]" aria-hidden="true" />
              <span>My Reports</span>
            </button>
            <button
              type="button"
              onClick={() => setStudentSection('profile')}
              className="btn-tactile inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#E8EDF2] dark:border-[#363B42] bg-[#F8FAFC] dark:bg-[#23262A] px-3 py-2 text-xs font-semibold text-[#172033] dark:text-[#ECEBE6] hover:bg-[#EEF2FF]/60 hover:border-[#6366F1]/40 cursor-pointer transition-colors"
            >
              <Award className="h-4 w-4 text-[#F59E0B]" aria-hidden="true" />
              <span>All Badges</span>
            </button>
          </div>
        </section>
      </div>

      {/* 4. Recent Reading Activities (Tap to open My Reports) */}
      {assessments.length > 0 && (
        <section className="rounded-2xl border border-[#E8EDF2] dark:border-[#2C3036] bg-white dark:bg-[#1B1D20] p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-semibold text-[#172033] dark:text-[#ECEBE6]">
              Recent Reading Activities
            </h2>
            <button
              type="button"
              onClick={() => setStudentSection('reports')}
              className="text-xs font-semibold text-[#0D9488] dark:text-[#4DB6AC] hover:underline cursor-pointer"
            >
              Open My Reports →
            </button>
          </div>
          <div className="divide-y divide-[#E8EDF2] dark:divide-[#2C3036]">
            {[...assessments]
              .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
              .slice(0, 4)
              .map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => openStudentReport(item.id)}
                  className="flex w-full min-h-[52px] items-center justify-between gap-3 py-2.5 text-left hover:bg-[#F8FAFC] dark:hover:bg-[#23262A] rounded-xl px-2 transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="font-indic text-sm font-semibold text-[#172033] dark:text-[#ECEBE6] truncate">
                      {item.passageTitle}
                    </div>
                    <div className="text-xs text-[#64748B] dark:text-[#9398A0]">
                      {new Date(item.date).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                      })}{' '}
                      · {item.correctWords}/{item.totalPassageWords} clear words
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono-num text-xs font-semibold text-[#0D9488] dark:text-[#4DB6AC]">
                      {item.accuracy}%
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-[#94A3B8]" aria-hidden="true" />
                  </div>
                </button>
              ))}
          </div>
        </section>
      )}
    </div>
  );
};
