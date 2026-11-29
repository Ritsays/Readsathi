import React from 'react';
import {
  AlertCircle,
  BookOpen,
  FileBarChart2,
  Home,
  LogOut,
  Mic,
  Moon,
  Sparkles,
  Star,
  Sun,
  User,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useApp } from '../../context/AppContext';
import { StudentNavSection } from '../../types';
import { BrandMark } from '../shared/BrandMark';

const BOTTOM_TABS: {
  id: StudentNavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'read', label: 'Read', icon: Mic },
  { id: 'reports', label: 'My Reports', icon: FileBarChart2 },
  { id: 'profile', label: 'Profile', icon: User },
];

export const StudentShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    studentPortal,
    studentSection,
    setStudentSection,
    settings,
    toggleTheme,
    signOutUser,
    routeGuardAlert,
    dismissRouteGuardAlert,
  } = useApp();

  const student = studentPortal?.student;
  const stars = studentPortal?.stars ?? 0;

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#172033] dark:bg-[#141517] dark:text-[#ECEBE6] flex flex-col md:flex-row print:block">
      {/* Desktop Left Sidebar */}
      <aside className="no-print hidden md:flex md:w-56 lg:w-60 md:shrink-0 md:flex-col md:border-r md:border-[#E8EDF2] dark:md:border-[#2C3036] md:bg-white dark:md:bg-[#1B1D20] md:sticky md:top-0 md:h-screen">
        <div className="flex h-14 items-center border-b border-[#E8EDF2] dark:border-[#2C3036] px-4">
          <BrandMark compact />
        </div>

        <nav className="flex-1 space-y-1.5 px-3 py-4" aria-label="Student Navigation">
          {BOTTOM_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = studentSection === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStudentSection(tab.id)}
                className={`btn-tactile flex w-full min-h-[44px] items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#CCFBF1]/70 text-[#0F766E] dark:bg-[#1E7A70] dark:text-white'
                    : 'text-[#64748B] dark:text-[#CBCAC4] hover:bg-[#F8FAFC] hover:text-[#172033] dark:hover:bg-[#23262A]'
                }`}
              >
                <Icon
                  className={`h-4.5 w-4.5 shrink-0 ${
                    active ? 'text-[#0D9488] dark:text-white' : 'text-[#94A3B8]'
                  }`}
                  aria-hidden="true"
                />
                <span>{tab.label}</span>
              </button>
            );
          })}

          <div className="pt-2">
            <button
              type="button"
              onClick={() => setStudentSection('practice')}
              className={`btn-tactile flex w-full min-h-[44px] items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors cursor-pointer ${
                studentSection === 'practice'
                  ? 'bg-[#EEF2FF] text-[#6366F1] border border-[#C7D2FE] dark:bg-[#252A4A] dark:text-indigo-200 dark:border-indigo-700'
                  : 'text-[#64748B] dark:text-[#CBCAC4] hover:bg-[#F8FAFC] hover:text-[#172033] dark:hover:bg-[#23262A]'
              }`}
            >
              <Sparkles
                className={`h-4.5 w-4.5 shrink-0 ${
                  studentSection === 'practice' ? 'text-[#6366F1]' : 'text-[#F59E0B]'
                }`}
                aria-hidden="true"
              />
              <span>Word Practice</span>
            </button>
          </div>
        </nav>

        {/* Student Profile Summary + Exit */}
        <div className="border-t border-[#E8EDF2] dark:border-[#2C3036] p-3.5 space-y-3">
          {student && (
            <div className="rounded-xl border border-[#E8EDF2] dark:border-[#3D3322] bg-[#F8FAFC] dark:bg-[#23201A] p-3">
              <div className="truncate text-xs font-semibold text-[#172033] dark:text-[#ECEBE6]">
                {student.name}
              </div>
              <div className="mt-0.5 truncate text-[11px] text-[#64748B] dark:text-[#9398A0]">
                {student.className} · {student.studentCode}
              </div>
              <div className="mt-2 inline-flex items-center gap-1 rounded-lg bg-[#FEF3C7] dark:bg-amber-950/50 px-2 py-0.5 text-xs font-semibold text-[#B45309] dark:text-amber-300">
                <Star className="h-3.5 w-3.5 fill-[#F59E0B] text-[#F59E0B]" aria-hidden="true" />
                <span className="font-mono-num">{stars} Stars</span>
              </div>
            </div>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={settings.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#E8EDF2] dark:border-[#343941] bg-white dark:bg-[#23262A] text-[#64748B] dark:text-[#CBCAC4] hover:bg-[#F8FAFC] hover:text-[#172033] cursor-pointer transition-colors"
            >
              {settings.theme === 'dark' ? (
                <Sun className="h-4 w-4 text-[#F59E0B]" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="inline-flex flex-1 min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-[#E8EDF2] dark:border-[#343941] bg-white dark:bg-[#23262A] px-3 text-xs font-semibold text-[#172033] dark:text-[#CBCAC4] hover:bg-[#F8FAFC] cursor-pointer transition-colors"
            >
              <LogOut className="h-3.5 w-3.5 text-[#64748B]" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Compact Mobile Top Header */}
        <header className="no-print sticky top-0 z-30 flex h-12 md:hidden items-center justify-between gap-2 border-b border-[#E8EDF2] dark:border-[#2C3036] bg-white/95 dark:bg-[#1B1D20]/95 backdrop-blur-sm px-3.5">
          <div className="flex items-center gap-2 min-w-0">
            <BrandMark compact />
            {student && (
              <span className="truncate text-xs font-semibold text-[#64748B] dark:text-[#CBCAC4]">
                · {student.name.split(' ')[0]}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div className="inline-flex items-center gap-1 rounded-xl border border-[#FDE68A] dark:border-[#4B3F24] bg-[#FEF3C7]/70 dark:bg-[#272116] px-2.5 py-1 text-xs font-semibold text-[#B45309] dark:text-amber-300">
              <Star className="h-3.5 w-3.5 fill-[#F59E0B] text-[#F59E0B]" aria-hidden="true" />
              <span className="font-mono-num">{stars}</span>
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={settings.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E8EDF2] dark:border-[#343941] bg-white dark:bg-[#23262A] text-[#64748B] dark:text-[#CBCAC4] cursor-pointer"
            >
              {settings.theme === 'dark' ? (
                <Sun className="h-4 w-4 text-[#F59E0B]" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={() => void signOutUser()}
              aria-label="Sign Out"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E8EDF2] dark:border-[#343941] bg-white dark:bg-[#23262A] text-[#64748B] dark:text-[#CBCAC4] cursor-pointer"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Route Guard Banner */}
        {routeGuardAlert && (
          <div className="no-print border-b border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-[#2A2215] px-4 py-2 text-xs text-amber-900 dark:text-amber-200">
            <div className="mx-auto flex max-w-4xl items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{routeGuardAlert.message}</span>
              </div>
              <button
                type="button"
                onClick={dismissRouteGuardAlert}
                aria-label="Dismiss notice"
                className="rounded p-1 hover:bg-amber-100 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Main Content (with bottom padding on mobile for fixed bottom nav) */}
        <main className="flex-1 pb-24 md:pb-8 print:pb-0">
          <motion.div
            key={studentSection}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="mx-auto max-w-4xl px-4 py-4 sm:px-6 lg:py-7 print:max-w-none print:p-0"
          >
            {children}
          </motion.div>
        </main>

        <footer className="no-print hidden md:block border-t border-[#E8EDF2] dark:border-[#2C3036] py-3.5 px-6 text-center text-xs text-[#64748B] dark:text-[#8E939B]">
          <span className="inline-flex items-center gap-1.5">
            <BookOpen className="h-3.5 w-3.5 text-[#0D9488] dark:text-[#4DB6AC]" />
            <span>Read Saathi Student Reading Zone · {student?.schoolName}</span>
          </span>
        </footer>
      </div>

      {/* Fixed Mobile Bottom Navigation (Home, Read, My Reports, Profile) */}
      <nav
        aria-label="Mobile Student Navigation"
        className="no-print fixed inset-x-0 bottom-0 z-40 flex md:hidden border-t border-[#E8EDF2] dark:border-[#2C3036] bg-white/95 dark:bg-[#1B1D20]/98 backdrop-blur-md px-1.5 py-1 shadow-[0_-4px_16px_rgba(15,23,42,0.06)]"
      >
        {BOTTOM_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = studentSection === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStudentSection(tab.id)}
              className={`flex flex-1 min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                active
                  ? 'bg-[#CCFBF1]/70 dark:bg-[#1C2A28] text-[#0F766E] dark:text-[#4DB6AC]'
                  : 'text-[#64748B] dark:text-[#9398A0]'
              }`}
            >
              <Icon
                className={`h-4.5 w-4.5 ${active ? 'text-[#0D9488]' : ''}`}
                aria-hidden="true"
              />
              <span className="truncate max-w-full">{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
