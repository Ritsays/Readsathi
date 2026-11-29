import React, { useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  BookOpen,
  Bot,
  FileText,
  Globe2,
  Grid3X3,
  History,
  Languages,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Mic,
  Moon,
  Settings,
  Sparkles,
  Sun,
  TrendingUp,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useApp } from '../../context/AppContext';
import { SUPPORTED_LANGUAGES } from '../../data/seedData';
import {
  getUiTranslations,
  normalizeInterfaceLanguage,
} from '../../data/translations';
import { LanguageCode, NavSection } from '../../types';
import { BrandMark } from '../shared/BrandMark';

interface NavItem {
  id: NavSection;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_STRUCTURE: {
  groupKey: 'classroom' | 'assessment' | 'insights' | 'records';
  items: NavItem[];
}[] = [
  {
    groupKey: 'classroom',
    items: [
      { id: 'dashboard', icon: LayoutDashboard },
      { id: 'classes', icon: BookOpen },
      { id: 'students', icon: Users },
    ],
  },
  {
    groupKey: 'assessment',
    items: [
      { id: 'assess', icon: Mic },
      { id: 'reports', icon: FileText },
      { id: 'comprehension', icon: BarChart3 },
    ],
  },
  {
    groupKey: 'insights',
    items: [
      { id: 'heatmap', icon: Grid3X3 },
      { id: 'insights', icon: TrendingUp },
      { id: 'practice', icon: Sparkles },
      { id: 'assistant', icon: Bot },
    ],
  },
  {
    groupKey: 'records',
    items: [
      { id: 'parents', icon: MessageSquare },
      { id: 'history', icon: History },
      { id: 'settings', icon: Settings },
    ],
  },
];

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    activeSection,
    setActiveSection,
    isOnline,
    pendingSyncCount,
    settings,
    updateSettings,
    toggleTheme,
    teacherUser,
    signOutUser,
    routeGuardAlert,
    dismissRouteGuardAlert,
  } = useApp();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const uiLangCode = normalizeInterfaceLanguage(settings.interfaceLanguage);
  const t = getUiTranslations(uiLangCode);

  const handleNavClick = (id: NavSection) => {
    setActiveSection(id);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#172033] dark:bg-[#141517] dark:text-[#ECEBE6] lg:flex print:block">
      {/* Compact Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:w-60 lg:shrink-0 lg:flex-col lg:border-r lg:border-[#E8EDF2] dark:lg:border-[#2C3036] lg:bg-white dark:lg:bg-[#1B1D20]">
        <div className="flex h-14 items-center border-b border-[#E8EDF2] dark:border-slate-800 px-5">
          <BrandMark />
        </div>

        <nav
          className="flex-1 space-y-5 overflow-y-auto px-3 py-4"
          aria-label="Primary Navigation"
          dir={t.rtl ? 'rtl' : 'ltr'}
        >
          {NAV_STRUCTURE.map((group) => (
            <div key={group.groupKey}>
              <div className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8] dark:text-slate-500">
                {t.navGroups[group.groupKey]}
              </div>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeSection === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavClick(item.id)}
                      className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        isActive
                          ? 'bg-[#CCFBF1]/70 text-[#0F766E] font-semibold dark:bg-teal-950/70 dark:text-teal-300'
                          : 'text-[#64748B] dark:text-slate-400 hover:bg-[#F8FAFC] dark:hover:bg-slate-800 hover:text-[#172033] dark:hover:text-slate-100'
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          isActive
                            ? 'text-[#0D9488] dark:text-teal-400'
                            : 'text-[#94A3B8] dark:text-slate-500'
                        }`}
                        aria-hidden="true"
                      />
                      <span className="truncate font-indic">{t.nav[item.id]}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Signed-in Teacher Footer */}
        <div className="border-t border-[#E8EDF2] dark:border-slate-800 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              {teacherUser?.photoURL ? (
                <img
                  src={teacherUser.photoURL}
                  alt={teacherUser.name}
                  referrerPolicy="no-referrer"
                  className="h-8 w-8 rounded-full object-cover shrink-0 border border-[#E8EDF2]"
                />
              ) : (
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#CCFBF1] dark:bg-teal-900/60 text-xs font-semibold text-[#0F766E] dark:text-teal-300 shrink-0">
                  {(teacherUser?.name || settings.teacherName).charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <div className="truncate text-xs font-semibold text-[#172033] dark:text-white">
                  {teacherUser?.name || settings.teacherName}
                </div>
                <div className="truncate text-[11px] text-[#64748B] dark:text-slate-500">
                  {settings.schoolName}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void signOutUser()}
              title={t.topBar.signOut}
              aria-label={t.topBar.signOut}
              className="rounded-xl p-1.5 text-[#64748B] hover:bg-[#F8FAFC] dark:hover:bg-slate-800 hover:text-[#172033] dark:hover:text-slate-200 cursor-pointer shrink-0 transition-colors"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Clean Single-Row Top Bar (Desktop + Mobile) */}
        <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-[#E8EDF2] dark:border-slate-800 bg-white/95 dark:bg-slate-900/90 backdrop-blur-sm px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-xl p-1.5 text-[#64748B] dark:text-slate-200 hover:bg-[#F8FAFC] dark:hover:bg-slate-800 hover:text-[#172033] lg:hidden cursor-pointer"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <div className="lg:hidden">
              <BrandMark compact />
            </div>
            <span
              dir={t.rtl ? 'rtl' : 'ltr'}
              className="hidden sm:inline font-display font-indic text-sm font-semibold text-[#172033] dark:text-slate-200 truncate"
            >
              {t.sectionTitles[activeSection]}
            </span>
          </div>

          {/* Right Controls: Uniform Language Selectors, Theme Toggle, Primary Brand Teal Assess CTA */}
          <div className="flex items-center gap-2 shrink-0">
            {/* UI Interface Language Selector (all 13 languages) */}
            <div
              className="flex h-9 items-center gap-1.5 rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 px-2.5"
              title="Interface Language"
            >
              <Languages className="h-3.5 w-3.5 text-[#64748B] dark:text-slate-400 shrink-0" aria-hidden="true" />
              <span className="hidden xl:inline text-[11px] font-medium text-[#64748B] dark:text-slate-400">
                {t.topBar.uiLangLabel}:
              </span>
              <select
                value={uiLangCode}
                onChange={(e) =>
                  updateSettings({
                    interfaceLanguage: e.target.value as LanguageCode,
                  })
                }
                aria-label="Interface language selector"
                className="bg-transparent text-xs font-medium text-[#172033] dark:text-slate-200 focus:outline-none cursor-pointer max-w-[90px] sm:max-w-[130px]"
              >
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option
                    key={l.code}
                    value={l.code}
                    className="bg-white dark:bg-slate-900 text-[#172033] dark:text-slate-100"
                  >
                    {l.nativeName} · {l.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Assessment Language Selector (all 13 languages) */}
            <div
              className="hidden md:flex h-9 items-center gap-1.5 rounded-xl border border-[#E8EDF2] dark:border-teal-800/80 bg-[#F8FAFC] dark:bg-teal-950/40 px-2.5"
              title="Reading Assessment Language"
            >
              <Globe2 className="h-3.5 w-3.5 text-[#0D9488] dark:text-teal-400 shrink-0" aria-hidden="true" />
              <span className="hidden xl:inline text-[11px] font-medium text-[#64748B] dark:text-teal-300">
                {t.topBar.assessLangLabel}:
              </span>
              <select
                value={settings.defaultAssessmentLanguage}
                onChange={(e) =>
                  updateSettings({
                    defaultAssessmentLanguage: e.target.value as LanguageCode,
                  })
                }
                aria-label="Assessment language selector"
                className="bg-transparent text-xs font-medium text-[#172033] dark:text-teal-200 focus:outline-none cursor-pointer max-w-[130px]"
              >
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option
                    key={l.code}
                    value={l.code}
                    className="bg-white dark:bg-slate-900 text-[#172033] dark:text-slate-100"
                  >
                    {l.name} ({l.nativeName})
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={settings.theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-800 text-[#64748B] dark:text-slate-300 hover:bg-[#F8FAFC] hover:text-[#172033] dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              {settings.theme === 'dark' ? (
                <Sun className="h-4 w-4 text-[#F59E0B]" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={() => handleNavClick('assess')}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#0D9488] px-3.5 text-xs font-semibold text-white hover:bg-[#0F766E] whitespace-nowrap shrink-0 cursor-pointer transition-colors shadow-[0_1px_2px_rgba(13,148,136,0.2)]"
            >
              <Mic className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline font-indic">{t.topBar.assessBtn}</span>
            </button>
          </div>
        </header>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="no-print fixed inset-0 z-50 flex lg:hidden">
            <div
              className="fixed inset-0 bg-[#172033]/40 backdrop-blur-[1px]"
              onClick={() => setMobileMenuOpen(false)}
            />
            <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col border-r border-[#E8EDF2] bg-white dark:bg-slate-900 shadow-xl">
              <div className="flex h-14 items-center justify-between border-b border-[#E8EDF2] dark:border-slate-800 px-4">
                <BrandMark />
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="rounded-xl p-1.5 text-[#64748B] dark:text-slate-400 hover:bg-[#F8FAFC] dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>

              <div className="border-b border-[#E8EDF2] dark:border-slate-800 p-3 space-y-1.5">
                <label className="block text-[11px] font-medium text-[#64748B] dark:text-slate-400">
                  {t.topBar.assessLangLabel} Language
                </label>
                <select
                  value={settings.defaultAssessmentLanguage}
                  onChange={(e) =>
                    updateSettings({
                      defaultAssessmentLanguage: e.target.value as LanguageCode,
                    })
                  }
                  className="w-full rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-[#172033] dark:text-slate-200"
                >
                  {SUPPORTED_LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.name} ({l.nativeName})
                    </option>
                  ))}
                </select>
              </div>

              <nav
                className="flex-1 space-y-5 overflow-y-auto px-3 py-4"
                dir={t.rtl ? 'rtl' : 'ltr'}
              >
                {NAV_STRUCTURE.map((group) => (
                  <div key={group.groupKey}>
                    <div className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8] dark:text-slate-500">
                      {t.navGroups[group.groupKey]}
                    </div>
                    <div className="space-y-0.5">
                      {group.items.map((item) => {
                        const Icon = item.icon;
                        const isActive = activeSection === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => handleNavClick(item.id)}
                            className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium whitespace-nowrap cursor-pointer ${
                              isActive
                                ? 'bg-[#CCFBF1]/70 text-[#0F766E] font-semibold dark:bg-teal-950/70 dark:text-teal-300'
                                : 'text-[#64748B] dark:text-slate-300 hover:bg-[#F8FAFC] dark:hover:bg-slate-800 hover:text-[#172033]'
                            }`}
                          >
                            <Icon
                              className={`h-4 w-4 shrink-0 ${
                                isActive ? 'text-[#0D9488] dark:text-teal-400' : 'text-[#94A3B8]'
                              }`}
                              aria-hidden="true"
                            />
                            <span className="font-indic">{t.nav[item.id]}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </nav>

              <div className="border-t border-[#E8EDF2] dark:border-slate-800 p-4 flex items-center justify-between">
                <div className="text-xs font-medium text-[#172033] dark:text-slate-300 truncate">
                  {teacherUser?.name || settings.teacherName}
                </div>
                <button
                  type="button"
                  onClick={() => void signOutUser()}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#EF4444] dark:text-rose-400 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.topBar.signOut}</span>
                </button>
              </div>
            </aside>
          </div>
        )}

        {/* Route Guard Alert */}
        {routeGuardAlert && (
          <div className="no-print border-b border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-[#2A2215] px-4 sm:px-6 py-2 text-xs text-amber-900 dark:text-amber-200 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{routeGuardAlert.message}</span>
            </div>
            <button
              type="button"
              onClick={dismissRouteGuardAlert}
              className="rounded p-1 hover:bg-amber-100 cursor-pointer"
              aria-label="Dismiss route alert"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Offline / Local Sync Indicator */}
        {(!isOnline || pendingSyncCount > 0) && (
          <div className="no-print border-b border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/40 px-4 sm:px-6 py-2 text-xs text-amber-900 dark:text-amber-300 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {!isOnline
                  ? t.topBar.offlineMsg
                  : `${pendingSyncCount} local assessment(s) queued for sync.`}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActiveSection('settings')}
              className="font-semibold underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.topBar.manageSync}
            </button>
          </div>
        )}

        {/* Viewport Content */}
        <main className="flex-1 min-w-0">
          <motion.div
            key={activeSection}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="mx-auto max-w-[1240px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8 print:max-w-none print:p-0"
          >
            {children}
          </motion.div>
        </main>
      </div>
    </div>
  );
};
