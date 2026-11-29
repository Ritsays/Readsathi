import React, { useState } from 'react';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Globe2,
  GraduationCap,
  LogOut,
  MapPin,
  School,
  UserCheck,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SUPPORTED_LANGUAGES } from '../../data/seedData';
import { normalizeInterfaceLanguage } from '../../data/translations';
import { GradeLevel, LanguageCode } from '../../types';
import { BrandMark } from '../shared/BrandMark';

const ROLE_OPTIONS = [
  'Primary Teacher (PRT)',
  'Head Teacher / Principal',
  'Remedial Reading Coordinator',
  'Resource Teacher',
  'Academic Fellow / Educator',
];

export const TeacherSetupModal: React.FC = () => {
  const {
    pendingGoogleUser,
    settings,
    completeTeacherSetup,
    signOutTeacher,
  } = useApp();

  const initialLang = settings.defaultAssessmentLanguage || 'hi-IN';

  const [name, setName] = useState(pendingGoogleUser?.name || '');
  const [role, setRole] = useState(ROLE_OPTIONS[0]);
  const [schoolName, setSchoolName] = useState('');
  const [cityState, setCityState] = useState('');
  const [interfaceLanguage, setInterfaceLanguage] = useState<LanguageCode>(
    normalizeInterfaceLanguage(settings.interfaceLanguage)
  );
  const [defaultAssessmentLanguage, setDefaultAssessmentLanguage] =
    useState<LanguageCode>(initialLang);
  const [createInitialClass, setCreateInitialClass] = useState(true);
  const [initialClassGrade, setInitialClassGrade] = useState<GradeLevel>(3);
  const [initialClassSection, setInitialClassSection] = useState('A');
  const [initialClassName, setInitialClassName] = useState('Class 3 - Section A');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!pendingGoogleUser) return null;

  const handleGradeChange = (grade: GradeLevel) => {
    setInitialClassGrade(grade);
    setInitialClassName(`Class ${grade} - Section ${initialClassSection || 'A'}`);
  };

  const handleSectionChange = (sec: string) => {
    const clean = sec.slice(0, 10);
    setInitialClassSection(clean);
    setInitialClassName(`Class ${initialClassGrade} - Section ${clean || 'A'}`);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please enter your full name.');
      return;
    }
    if (!schoolName.trim()) {
      setError('Please enter your school or institution name.');
      return;
    }
    if (createInitialClass && !initialClassName.trim()) {
      setError('Please enter a name for your first classroom or uncheck the option.');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      await completeTeacherSetup({
        name: name.trim(),
        schoolName: schoolName.trim(),
        role,
        cityState: cityState.trim(),
        interfaceLanguage,
        defaultAssessmentLanguage,
        parentCommunicationLanguage: defaultAssessmentLanguage,
        createInitialClass,
        initialClassName: initialClassName.trim(),
        initialClassGrade,
        initialClassSection: initialClassSection.trim() || 'A',
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not save your teacher account. Please try again.'
      );
      setSubmitting(false);
    }
  };

  const initials = (name || pendingGoogleUser.email || 'T')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#172033] dark:bg-slate-950 dark:text-slate-100 flex flex-col">
      <header className="flex items-center justify-between gap-4 border-b border-[#E8EDF2] dark:border-slate-800 bg-white/95 dark:bg-slate-900/90 px-6 py-4 backdrop-blur-sm">
        <BrandMark />
        <button
          type="button"
          onClick={() => void signOutTeacher()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-[#172033] dark:text-slate-200 hover:bg-[#F8FAFC] dark:hover:bg-slate-700 cursor-pointer transition-colors"
        >
          <LogOut className="h-3.5 w-3.5 text-[#64748B]" aria-hidden="true" />
          <span>Switch Account</span>
        </button>
      </header>

      <main className="mx-auto flex w-full max-w-2xl flex-1 items-center px-4 py-8 sm:px-6">
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="teacher-setup-heading"
          className="w-full rounded-2xl border border-[#E8EDF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
        >
          {/* Verified Google Account Banner */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#99F6E4] dark:border-teal-900/60 bg-[#CCFBF1]/45 dark:bg-teal-950/30 px-4 py-3">
            <div className="flex items-center gap-3 min-w-0">
              {pendingGoogleUser.photoURL ? (
                <img
                  src={pendingGoogleUser.photoURL}
                  alt={pendingGoogleUser.name || 'Teacher'}
                  referrerPolicy="no-referrer"
                  className="h-10 w-10 rounded-full object-cover border border-[#0D9488]/30 dark:border-teal-700"
                />
              ) : (
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#0D9488] text-xs font-semibold text-white">
                  {initials}
                </div>
              )}
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0F766E] dark:text-teal-300">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Google Account Connected</span>
                </div>
                <div className="truncate text-xs text-[#64748B] dark:text-slate-300">
                  {pendingGoogleUser.email}
                </div>
              </div>
            </div>
            <span className="rounded-lg bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-[#64748B] dark:text-slate-300 border border-[#E8EDF2] dark:border-slate-700">
              New Workspace Setup
            </span>
          </div>

          <div className="mt-6">
            <h1
              id="teacher-setup-heading"
              className="font-display text-2xl font-semibold text-[#172033] dark:text-white"
            >
              Complete Your Teacher Account Setup
            </h1>
            <p className="mt-1 text-sm text-[#64748B] dark:text-slate-400">
              Personalize your school workspace. Your account starts completely clean with no sample or automated student records.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            {/* Teacher Identity */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="flex items-center gap-1.5 text-xs font-medium text-[#172033] dark:text-slate-300">
                  <UserCheck className="h-3.5 w-3.5 text-[#64748B]" aria-hidden="true" />
                  <span>Teacher Full Name *</span>
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your full name"
                  className="mt-1.5 w-full rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm text-[#172033] dark:text-white focus:border-[#0D9488] focus:outline-none"
                />
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-xs font-medium text-[#172033] dark:text-slate-300">
                  <GraduationCap className="h-3.5 w-3.5 text-[#64748B]" aria-hidden="true" />
                  <span>Role / Designation</span>
                </label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm text-[#172033] dark:text-white focus:border-[#0D9488] focus:outline-none"
                >
                  {ROLE_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* School Identity */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="flex items-center gap-1.5 text-xs font-medium text-[#172033] dark:text-slate-300">
                  <School className="h-3.5 w-3.5 text-[#64748B]" aria-hidden="true" />
                  <span>School / Institution Name *</span>
                </label>
                <input
                  type="text"
                  required
                  maxLength={180}
                  value={schoolName}
                  onChange={(e) => setSchoolName(e.target.value)}
                  placeholder="e.g. Kendriya Vidyalaya, Sector 8"
                  className="mt-1.5 w-full rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm text-[#172033] dark:text-white focus:border-[#0D9488] focus:outline-none"
                />
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-xs font-medium text-[#172033] dark:text-slate-300">
                  <MapPin className="h-3.5 w-3.5 text-[#64748B]" aria-hidden="true" />
                  <span>City / District &amp; State</span>
                </label>
                <input
                  type="text"
                  maxLength={140}
                  value={cityState}
                  onChange={(e) => setCityState(e.target.value)}
                  placeholder="e.g. Jaipur, Rajasthan"
                  className="mt-1.5 w-full rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm text-[#172033] dark:text-white focus:border-[#0D9488] focus:outline-none"
                />
              </div>
            </div>

            {/* Language Preferences */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="flex items-center gap-1.5 text-xs font-medium text-[#172033] dark:text-slate-300">
                  <Globe2 className="h-3.5 w-3.5 text-[#64748B]" aria-hidden="true" />
                  <span>Dashboard Interface Language</span>
                </label>
                <select
                  value={interfaceLanguage}
                  onChange={(e) => setInterfaceLanguage(e.target.value as LanguageCode)}
                  className="mt-1.5 w-full rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm text-[#172033] dark:text-white focus:border-[#0D9488] focus:outline-none"
                >
                  {SUPPORTED_LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.name} ({l.nativeName})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-xs font-medium text-[#172033] dark:text-slate-300">
                  <Building2 className="h-3.5 w-3.5 text-[#64748B]" aria-hidden="true" />
                  <span>Primary Reading Assessment Language</span>
                </label>
                <select
                  value={defaultAssessmentLanguage}
                  onChange={(e) =>
                    setDefaultAssessmentLanguage(e.target.value as LanguageCode)
                  }
                  className="mt-1.5 w-full rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm text-[#172033] dark:text-white focus:border-[#0D9488] focus:outline-none"
                >
                  {SUPPORTED_LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.name} ({l.nativeName})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Optional First Classroom */}
            <div className="rounded-xl border border-[#E8EDF2] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/40 p-4">
              <label className="flex items-center gap-2.5 text-sm font-medium text-[#172033] dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={createInitialClass}
                  onChange={(e) => setCreateInitialClass(e.target.checked)}
                  className="h-4 w-4 rounded border-[#E8EDF2] text-[#0D9488] focus:ring-[#0D9488]"
                />
                <span>Create my first classroom right now (with 0 students)</span>
              </label>

              {createInitialClass && (
                <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-12">
                  <div className="sm:col-span-3">
                    <label className="block text-[11px] font-medium text-[#64748B] dark:text-slate-400">
                      Grade
                    </label>
                    <select
                      value={initialClassGrade}
                      onChange={(e) =>
                        handleGradeChange(Number(e.target.value) as GradeLevel)
                      }
                      className="mt-1 w-full rounded-lg border border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2 text-xs text-[#172033] dark:text-white"
                    >
                      {[1, 2, 3, 4, 5].map((g) => (
                        <option key={g} value={g}>
                          Grade {g}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-3">
                    <label className="block text-[11px] font-medium text-[#64748B] dark:text-slate-400">
                      Section
                    </label>
                    <input
                      type="text"
                      maxLength={20}
                      value={initialClassSection}
                      onChange={(e) => handleSectionChange(e.target.value)}
                      placeholder="A"
                      className="mt-1 w-full rounded-lg border border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2 text-xs text-[#172033] dark:text-white"
                    />
                  </div>

                  <div className="sm:col-span-6">
                    <label className="block text-[11px] font-medium text-[#64748B] dark:text-slate-400">
                      Classroom Display Name
                    </label>
                    <input
                      type="text"
                      maxLength={100}
                      value={initialClassName}
                      onChange={(e) => setInitialClassName(e.target.value)}
                      placeholder="Class 3 - Section A"
                      className="mt-1 w-full rounded-lg border border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2 text-xs text-[#172033] dark:text-white"
                    />
                  </div>
                </div>
              )}
            </div>

            {error && (
              <div className="rounded-xl border border-red-200 dark:border-rose-900/60 bg-red-50 dark:bg-rose-950/50 px-3.5 py-2.5 text-xs text-[#EF4444] dark:text-rose-300">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0D9488] px-5 py-3 text-sm font-semibold text-white hover:bg-[#0F766E] disabled:opacity-60 cursor-pointer transition-colors"
            >
              <span>
                {submitting
                  ? 'Creating Your Teacher Workspace...'
                  : 'Create Teacher Account & Open Workspace'}
              </span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
        </div>
      </main>
    </div>
  );
};
