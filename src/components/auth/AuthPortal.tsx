import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Eye,
  EyeOff,
  GraduationCap,
  KeyRound,
  Lock,
  Moon,
  Square,
  Sun,
  UserCheck,
  Volume2,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SUPPORTED_LANGUAGES } from '../../data/seedData';
import { fetchServerHealth } from '../../services/apiAuth';
import { speakParentMessage } from '../../services/parentComm';
import { LanguageCode, UserRole } from '../../types';
import { BRAND_LOGO_SRC, BrandMark } from '../shared/BrandMark';
import { CompactLanguageSelector } from '../shared/CompactLanguageSelector';
import { StudentMascot } from '../student-portal/StudentMascot';

type LoginStep = 'role' | 'language' | 'auth';

export const AuthPortal: React.FC = () => {
  const {
    signInWithGoogle,
    signInTeacherPassword,
    registerTeacherPasswordAccount,
    signInDemoTeacher,
    signInStudent,
    authError,
    clearAuthError,
    routeGuardAlert,
    dismissRouteGuardAlert,
    settings,
    updateSettings,
    toggleTheme,
  } = useApp();

  // One-by-one 3-step login flow (zero scrolling)
  const [step, setStep] = useState<LoginStep>('role');
  const [selectedRole, setSelectedRole] = useState<UserRole | null>(null);

  // Teacher auth state
  const [teacherMode, setTeacherMode] = useState<'login' | 'register'>('login');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showTeacherPassword, setShowTeacherPassword] = useState(false);
  const [regName, setRegName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regSchool, setRegSchool] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [teacherFormError, setTeacherFormError] = useState<string | null>(null);
  const [teacherSubmitting, setTeacherSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [showSamplePanel, setShowSamplePanel] = useState(false);
  const [demoTeacherName, setDemoTeacherName] = useState('');
  const [demoSchoolName, setDemoSchoolName] = useState('');

  // Student auth state
  const [classCode, setClassCode] = useState('');
  const [studentCode, setStudentCode] = useState('');
  const [studentPin, setStudentPin] = useState('');
  const [showStudentPin, setShowStudentPin] = useState(false);
  const [studentFormError, setStudentFormError] = useState<string | null>(null);
  const [studentSubmitting, setStudentSubmitting] = useState(false);

  // Language preview state
  const [selectedPreviewLang, setSelectedPreviewLang] = useState<LanguageCode>(
    settings.defaultAssessmentLanguage || 'hi-IN'
  );
  const [aiKeyConfigured, setAiKeyConfigured] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [ttsError, setTtsError] = useState<string | null>(null);
  const stopAudioRef = useRef<(() => void) | null>(null);

  const activeLang =
    SUPPORTED_LANGUAGES.find((l) => l.code === selectedPreviewLang) ||
    SUPPORTED_LANGUAGES[0];

  useEffect(() => {
    fetchServerHealth().then((h) => setAiKeyConfigured(Boolean(h.aiKeyConfigured)));
    return () => {
      stopAudioRef.current?.();
    };
  }, []);

  const chooseRoleAndAdvance = (role: UserRole) => {
    clearAuthError();
    setTeacherFormError(null);
    setStudentFormError(null);
    setSelectedRole(role);
    setStep('language');
  };

  const resetToWelcome = () => {
    stopAudioRef.current?.();
    setIsSpeaking(false);
    clearAuthError();
    setTeacherFormError(null);
    setStudentFormError(null);
    setSelectedRole(null);
    setStep('role');
  };

  const handleSelectLanguage = (code: LanguageCode) => {
    stopAudioRef.current?.();
    setIsSpeaking(false);
    setTtsError(null);
    setSelectedPreviewLang(code);
    updateSettings({ defaultAssessmentLanguage: code });
  };

  const handleHearGreeting = () => {
    if (isSpeaking) {
      stopAudioRef.current?.();
      setIsSpeaking(false);
      return;
    }
    setTtsError(null);
    setIsSpeaking(true);
    stopAudioRef.current = speakParentMessage(
      activeLang.childGreeting,
      activeLang.code,
      settings.speechRate,
      () => setIsSpeaking(false),
      (err) => {
        setTtsError(err);
        setIsSpeaking(false);
      }
    );
  };

  const handleGoogleLogin = async () => {
    clearAuthError();
    setTeacherFormError(null);
    setGoogleLoading(true);
    await signInWithGoogle();
    setGoogleLoading(false);
  };

  const handleTeacherLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAuthError();
    setTeacherFormError(null);

    if (!identifier.trim()) {
      setTeacherFormError('Enter your email or username.');
      return;
    }
    if (!password) {
      setTeacherFormError('Enter your password.');
      return;
    }

    setTeacherSubmitting(true);
    await signInTeacherPassword(identifier.trim(), password);
    setTeacherSubmitting(false);
  };

  const handleTeacherRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAuthError();
    setTeacherFormError(null);

    if (!regName.trim() || !regEmail.trim() || !regSchool.trim()) {
      setTeacherFormError('Fill in name, email, and school.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(regEmail.trim())) {
      setTeacherFormError('Enter a valid email address.');
      return;
    }
    if (regPassword.length < 6) {
      setTeacherFormError('Password needs at least 6 characters.');
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setTeacherFormError('Passwords do not match.');
      return;
    }

    setTeacherSubmitting(true);
    await registerTeacherPasswordAccount({
      name: regName.trim(),
      email: regEmail.trim(),
      username: regUsername.trim() || regEmail.split('@')[0],
      password: regPassword,
      schoolName: regSchool.trim(),
    });
    setTeacherSubmitting(false);
  };

  const handleStudentLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAuthError();
    setStudentFormError(null);

    if (!classCode.trim()) {
      setStudentFormError('Enter your Class Code.');
      return;
    }
    if (!studentCode.trim()) {
      setStudentFormError('Enter your Student ID.');
      return;
    }
    if (!/^\d{4,8}$/.test(studentPin.trim())) {
      setStudentFormError('Enter your 4-digit PIN.');
      return;
    }

    setStudentSubmitting(true);
    await signInStudent(classCode.trim(), studentCode.trim(), studentPin.trim());
    setStudentSubmitting(false);
  };

  const fillSampleStudent = () => {
    clearAuthError();
    setStudentFormError(null);
    setClassCode('DEMO-2A');
    setStudentCode('RS-201');
    setStudentPin('1234');
  };

  return (
    <div className="min-h-dvh bg-[#F8FAFC] text-[#172033] dark:bg-[#16181A] dark:text-[#EFECE6] flex flex-col">
      {/* Minimal Header */}
      <header className="flex items-center justify-between gap-4 px-4 py-2.5 sm:px-8 border-b border-[#E8EDF2] dark:border-[#2A2E33] bg-white/95 dark:bg-[#1B1D20]/90 backdrop-blur-sm">
        <button
          type="button"
          onClick={resetToWelcome}
          className="cursor-pointer text-left focus-visible:outline-none"
          aria-label="Go to Read Saathi welcome"
        >
          <BrandMark />
        </button>

        <div className="flex items-center gap-2 shrink-0">
          {step !== 'role' && (
            <span className="text-xs font-medium text-[#64748B] dark:text-[#9CA3AF] mr-1">
              {step === 'language' ? '2/3' : '3/3'}
            </span>
          )}

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={settings.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#E8EDF2] dark:border-[#343941] bg-white dark:bg-[#23262A] px-2.5 py-1.5 text-xs font-semibold text-[#172033] dark:text-[#CBCAC4] hover:bg-[#F8FAFC] dark:hover:bg-[#2B2F35] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            {settings.theme === 'dark' ? (
              <>
                <Sun className="h-3.5 w-3.5 text-[#F59E0B]" aria-hidden="true" />
                <span>Light</span>
              </>
            ) : (
              <>
                <Moon className="h-3.5 w-3.5 text-[#64748B]" aria-hidden="true" />
                <span>Dark</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* Route Guard Warning Banner */}
      {routeGuardAlert && (
        <div className="border-b border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-[#2A2215] px-4 py-2 text-xs text-amber-900 dark:text-amber-200">
          <div className="mx-auto flex max-w-md items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-[#F59E0B] dark:text-amber-400" />
              <span>{routeGuardAlert.message}</span>
            </div>
            <button
              type="button"
              onClick={dismissRouteGuardAlert}
              className="rounded p-1 hover:bg-amber-100 dark:hover:bg-amber-900/40 cursor-pointer"
              aria-label="Dismiss alert"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Centered Single-Screen Step Card */}
      <main className="mx-auto flex w-full max-w-md flex-1 items-center justify-center px-4 py-4">
        <section className="w-full rounded-2xl border border-[#E8EDF2] dark:border-[#2E3238] bg-white dark:bg-[#1E2124] p-5 sm:p-6 shadow-[0_8px_24px_rgba(15,23,42,0.04)]">
          {/* ==================== STEP 1: WELCOME ==================== */}
          {step === 'role' && (
            <div>
              <div className="flex items-center gap-3.5">
                <img
                  src={BRAND_LOGO_SRC}
                  alt="Read Saathi"
                  className="h-12 w-12 rounded-xl border border-[#E8EDF2] dark:border-[#343941] bg-[#F8FAFC] object-contain p-1 shrink-0"
                />
                <div>
                  <h1 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-[#172033] dark:text-[#EFECE6]">
                    Welcome to Read Saathi
                  </h1>
                  <p className="text-xs text-[#64748B] dark:text-[#9CA3AF]">
                    Listen. Assess. Improve.
                  </p>
                </div>
              </div>

              <div className="mt-5 space-y-3">
                <button
                  type="button"
                  onClick={() => chooseRoleAndAdvance('student')}
                  className="btn-tactile group flex w-full items-center gap-3.5 rounded-2xl border border-[#E8EDF2] border-b-4 border-b-[#C7D2FE] dark:border-[#363B59] bg-[#F8FAFC] dark:bg-[#1E2233] p-4 text-left transition-colors hover:border-[#6366F1] hover:bg-[#EEF2FF]/60 cursor-pointer"
                >
                  <StudentMascot mood="happy" className="h-11 w-11 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-base sm:text-lg font-semibold text-[#172033] dark:text-[#EFECE6]">
                        I am a Student
                      </span>
                      <ArrowRight className="h-4 w-4 text-[#6366F1] dark:text-indigo-400 group-hover:translate-x-0.5 transition-transform shrink-0" />
                    </div>
                    <div className="text-xs text-[#64748B] dark:text-[#CBCAC4]">
                      Class Code &amp; PIN
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => chooseRoleAndAdvance('teacher')}
                  className="btn-tactile group flex w-full items-center gap-3.5 rounded-2xl border border-[#E8EDF2] border-b-4 border-b-[#99F6E4] dark:border-[#2C4441] bg-[#F8FAFC] dark:bg-[#1A2423] p-4 text-left transition-colors hover:border-[#0D9488] hover:bg-[#CCFBF1]/35 cursor-pointer"
                >
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#CCFBF1] text-[#0D9488] dark:bg-[#237A72] dark:text-white">
                    <GraduationCap className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-base sm:text-lg font-semibold text-[#172033] dark:text-[#EFECE6]">
                        I am a Teacher
                      </span>
                      <ArrowRight className="h-4 w-4 text-[#0D9488] dark:text-[#4DB6AC] group-hover:translate-x-0.5 transition-transform shrink-0" />
                    </div>
                    <div className="text-xs text-[#64748B] dark:text-[#CBCAC4]">
                      Classes &amp; Reports
                    </div>
                  </div>
                </button>
              </div>
            </div>
          )}

          {/* ==================== STEP 2: PICK A LANGUAGE ==================== */}
          {step === 'language' && (
            <div>
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setStep('role')}
                  className="inline-flex min-h-[34px] items-center gap-1 text-xs font-semibold text-[#64748B] dark:text-[#9CA3AF] hover:text-[#172033] dark:hover:text-[#EFECE6] cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Back</span>
                </button>
                <span
                  className={`rounded-lg px-2 py-0.5 text-xs font-semibold ${
                    selectedRole === 'student'
                      ? 'bg-[#EEF2FF] text-[#6366F1] dark:bg-indigo-950/60 dark:text-indigo-300'
                      : 'bg-[#CCFBF1]/70 text-[#0F766E] dark:bg-teal-950/60 dark:text-[#4DB6AC]'
                  }`}
                >
                  {selectedRole === 'student' ? 'Student' : 'Teacher'}
                </span>
              </div>

              <h1 className="mt-2 font-display text-xl font-semibold text-[#172033] dark:text-[#EFECE6]">
                Pick a language
              </h1>

              {/* Single-Language Selector + Scrollable 13-Language Dropdown */}
              <div className="mt-3">
                <CompactLanguageSelector
                  selectedLang={selectedPreviewLang}
                  onSelect={handleSelectLanguage}
                  aiKeyConfigured={aiKeyConfigured}
                />
              </div>

              {/* Interactive Tap-to-Hear Greeting Card */}
              <div
                dir={activeLang.rtl ? 'rtl' : 'ltr'}
                onClick={handleHearGreeting}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleHearGreeting();
                  }
                }}
                className="btn-tactile mt-4 flex items-center justify-between gap-3 rounded-xl border border-[#E8EDF2] dark:border-[#2E3238] bg-[#F8FAFC] dark:bg-[#24272B] p-3.5 cursor-pointer hover:border-[#0D9488]/60 transition-colors"
              >
                <p className="font-indic text-base font-semibold text-[#172033] dark:text-[#EFECE6] min-w-0">
                  {activeLang.childGreeting}
                </p>

                <span
                  dir="ltr"
                  className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors ${
                    isSpeaking
                      ? 'bg-[#EF4444] text-white'
                      : 'bg-white dark:bg-[#1E2124] border border-[#E8EDF2] dark:border-[#363B42] text-[#0D9488] dark:text-[#4DB6AC]'
                  }`}
                  aria-label={isSpeaking ? 'Stop audio' : 'Hear greeting'}
                >
                  {isSpeaking ? (
                    <Square className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Volume2 className="h-4.5 w-4.5" aria-hidden="true" />
                  )}
                </span>
              </div>

              {ttsError && (
                <p className="mt-1.5 text-[11px] text-[#F59E0B] dark:text-amber-300">
                  {ttsError}
                </p>
              )}

              <button
                type="button"
                onClick={() => setStep('auth')}
                className={`btn-tactile mt-4 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white cursor-pointer transition-colors ${
                  selectedRole === 'student'
                    ? 'bg-[#6366F1] hover:bg-[#4F46E5]'
                    : 'bg-[#0D9488] hover:bg-[#0F766E]'
                }`}
              >
                <span>Next</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* ==================== STEP 3A: STUDENT SIGN IN ==================== */}
          {step === 'auth' && selectedRole === 'student' && (
            <div>
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setStep('language')}
                  className="inline-flex min-h-[34px] items-center gap-1 text-xs font-semibold text-[#64748B] dark:text-[#9CA3AF] hover:text-[#172033] dark:hover:text-[#EFECE6] cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Back</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStep('language')}
                  className="font-indic text-xs font-semibold text-[#0D9488] dark:text-[#4DB6AC] hover:underline cursor-pointer"
                >
                  {activeLang.nativeName}
                </button>
              </div>

              <div className="mt-2.5 flex items-center gap-3">
                <StudentMascot mood="happy" className="h-11 w-11 shrink-0" />
                <h1 className="font-display text-xl font-semibold text-[#172033] dark:text-[#EFECE6]">
                  Student Sign In
                </h1>
              </div>

              <form onSubmit={handleStudentLoginSubmit} className="mt-4 space-y-3">
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-semibold text-[#172033] dark:text-[#CBCAC4]">
                      Class Code
                    </label>
                    <input
                      type="text"
                      value={classCode}
                      onChange={(e) => setClassCode(e.target.value.toUpperCase())}
                      placeholder="DEMO-2A"
                      className="mt-1 w-full rounded-xl border border-[#E8EDF2] dark:border-[#363B42] bg-[#F8FAFC] dark:bg-[#23262A] px-3 py-2.5 font-mono-num text-sm font-semibold tracking-wider text-[#172033] dark:text-[#EFECE6] uppercase focus:border-[#0D9488] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#172033] dark:text-[#CBCAC4]">
                      Student ID
                    </label>
                    <input
                      type="text"
                      value={studentCode}
                      onChange={(e) => setStudentCode(e.target.value.toUpperCase())}
                      placeholder="RS-201"
                      className="mt-1 w-full rounded-xl border border-[#E8EDF2] dark:border-[#363B42] bg-[#F8FAFC] dark:bg-[#23262A] px-3 py-2.5 font-mono-num text-sm font-semibold tracking-wider text-[#172033] dark:text-[#EFECE6] uppercase focus:border-[#0D9488] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#172033] dark:text-[#CBCAC4]">
                    4-Digit PIN
                  </label>
                  <div className="relative mt-1">
                    <input
                      type={showStudentPin ? 'text' : 'password'}
                      inputMode="numeric"
                      maxLength={8}
                      value={studentPin}
                      onChange={(e) => setStudentPin(e.target.value.replace(/\D/g, ''))}
                      placeholder="1234"
                      className="w-full rounded-xl border border-[#E8EDF2] dark:border-[#363B42] bg-[#F8FAFC] dark:bg-[#23262A] py-2.5 pl-3 pr-10 font-mono-num text-sm font-semibold tracking-widest text-[#172033] dark:text-[#EFECE6] focus:border-[#0D9488] focus:bg-white focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowStudentPin((v) => !v)}
                      aria-label={showStudentPin ? 'Hide PIN' : 'Show PIN'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[#64748B] hover:text-[#172033] dark:hover:text-[#EFECE6] cursor-pointer"
                    >
                      {showStudentPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                {(studentFormError || authError) && (
                  <div className="rounded-xl border border-red-200 dark:border-rose-900/60 bg-red-50 dark:bg-rose-950/40 px-3 py-2 text-xs font-medium text-[#EF4444] dark:text-rose-300">
                    {studentFormError || authError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={studentSubmitting}
                  className="btn-tactile flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] px-5 py-2.5 text-sm font-semibold text-white transition-colors cursor-pointer disabled:opacity-60"
                >
                  <BookOpen className="h-4.5 w-4.5" aria-hidden="true" />
                  <span>{studentSubmitting ? 'Opening...' : 'Start Reading'}</span>
                </button>
              </form>

              <button
                type="button"
                onClick={fillSampleStudent}
                className="mt-3 flex w-full items-center justify-between gap-2 rounded-xl border border-dashed border-[#E8EDF2] dark:border-[#363B42] bg-[#F8FAFC] dark:bg-[#23262A] px-3 py-2 text-xs hover:bg-[#EEF2FF]/60 dark:hover:bg-[#2A2D32] cursor-pointer transition-colors"
              >
                <span className="inline-flex items-center gap-1.5 font-mono-num text-[11px] text-[#64748B] dark:text-[#9CA3AF]">
                  <KeyRound className="h-3.5 w-3.5 text-[#6366F1] dark:text-[#4DB6AC]" />
                  <span>DEMO-2A · RS-201 · 1234</span>
                </span>
                <span className="font-semibold text-[#6366F1] dark:text-[#4DB6AC]">Tap to fill</span>
              </button>
            </div>
          )}

          {/* ==================== STEP 3B: TEACHER SIGN IN ==================== */}
          {step === 'auth' && selectedRole === 'teacher' && (
            <div>
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setStep('language')}
                  className="inline-flex min-h-[34px] items-center gap-1 text-xs font-semibold text-[#64748B] dark:text-[#9CA3AF] hover:text-[#172033] dark:hover:text-[#EFECE6] cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Back</span>
                </button>

                <div className="flex rounded-xl border border-[#E8EDF2] dark:border-[#343941] bg-[#F8FAFC] dark:bg-[#23262A] p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setTeacherMode('login');
                      setTeacherFormError(null);
                      clearAuthError();
                    }}
                    className={`rounded-lg px-2.5 py-1 font-semibold whitespace-nowrap cursor-pointer ${
                      teacherMode === 'login'
                        ? 'bg-white dark:bg-[#1E2124] text-[#172033] dark:text-[#EFECE6] shadow-xs'
                        : 'text-[#64748B] dark:text-[#9CA3AF]'
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTeacherMode('register');
                      setTeacherFormError(null);
                      clearAuthError();
                    }}
                    className={`rounded-lg px-2.5 py-1 font-semibold whitespace-nowrap cursor-pointer ${
                      teacherMode === 'register'
                        ? 'bg-white dark:bg-[#1E2124] text-[#172033] dark:text-[#EFECE6] shadow-xs'
                        : 'text-[#64748B] dark:text-[#9CA3AF]'
                    }`}
                  >
                    Register
                  </button>
                </div>
              </div>

              <div className="mt-2.5 flex items-baseline justify-between gap-2">
                <h1 className="font-display text-xl font-semibold text-[#172033] dark:text-[#EFECE6]">
                  {teacherMode === 'login' ? 'Teacher Sign In' : 'Create Account'}
                </h1>
                <button
                  type="button"
                  onClick={() => setStep('language')}
                  className="font-indic text-xs font-semibold text-[#0D9488] dark:text-[#4DB6AC] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {activeLang.nativeName}
                </button>
              </div>

              {teacherMode === 'login' ? (
                <form onSubmit={handleTeacherLoginSubmit} className="mt-3 space-y-2.5">
                  <div>
                    <label className="block text-xs font-semibold text-[#172033] dark:text-[#CBCAC4]">
                      Email or Username
                    </label>
                    <input
                      type="text"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="teacher@school.edu"
                      autoComplete="username"
                      className="mt-1 w-full rounded-xl border border-[#E8EDF2] dark:border-[#363B42] bg-[#F8FAFC] dark:bg-[#23262A] px-3 py-2 text-sm text-[#172033] dark:text-[#EFECE6] placeholder:text-[#94A3B8] focus:border-[#0D9488] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#172033] dark:text-[#CBCAC4]">
                      Password
                    </label>
                    <div className="relative mt-1">
                      <input
                        type={showTeacherPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Password"
                        autoComplete="current-password"
                        className="w-full rounded-xl border border-[#E8EDF2] dark:border-[#363B42] bg-[#F8FAFC] dark:bg-[#23262A] py-2 pl-3 pr-10 text-sm text-[#172033] dark:text-[#EFECE6] placeholder:text-[#94A3B8] focus:border-[#0D9488] focus:bg-white focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowTeacherPassword((v) => !v)}
                        aria-label={showTeacherPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[#64748B] hover:text-[#172033] dark:hover:text-[#EFECE6] cursor-pointer"
                      >
                        {showTeacherPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  {(teacherFormError || authError) && (
                    <div className="rounded-xl border border-red-200 dark:border-rose-900/60 bg-red-50 dark:bg-rose-950/40 px-3 py-2 text-xs text-[#EF4444] dark:text-rose-300">
                      {teacherFormError || authError}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={teacherSubmitting}
                    className="btn-tactile flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] px-4 py-2 text-sm font-semibold text-white transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <Lock className="h-4 w-4" aria-hidden="true" />
                    <span>{teacherSubmitting ? 'Signing in...' : 'Sign In'}</span>
                  </button>
                </form>
              ) : (
                <form onSubmit={handleTeacherRegisterSubmit} className="mt-2.5 space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-[#172033] dark:text-[#CBCAC4]">
                        Full Name
                      </label>
                      <input
                        type="text"
                        value={regName}
                        onChange={(e) => setRegName(e.target.value)}
                        placeholder="Ananya Verma"
                        className="mt-0.5 w-full rounded-xl border border-[#E8EDF2] dark:border-[#363B42] bg-[#F8FAFC] dark:bg-[#23262A] px-2.5 py-1.5 text-sm text-[#172033] dark:text-[#EFECE6] focus:border-[#0D9488] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#172033] dark:text-[#CBCAC4]">
                        Username
                      </label>
                      <input
                        type="text"
                        value={regUsername}
                        onChange={(e) => setRegUsername(e.target.value)}
                        placeholder="ananya.verma"
                        className="mt-0.5 w-full rounded-xl border border-[#E8EDF2] dark:border-[#363B42] bg-[#F8FAFC] dark:bg-[#23262A] px-2.5 py-1.5 text-sm text-[#172033] dark:text-[#EFECE6] focus:border-[#0D9488] focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-[#172033] dark:text-[#CBCAC4]">
                        Email
                      </label>
                      <input
                        type="email"
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        placeholder="ananya@school.edu"
                        className="mt-0.5 w-full rounded-xl border border-[#E8EDF2] dark:border-[#363B42] bg-[#F8FAFC] dark:bg-[#23262A] px-2.5 py-1.5 text-sm text-[#172033] dark:text-[#EFECE6] focus:border-[#0D9488] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#172033] dark:text-[#CBCAC4]">
                        School
                      </label>
                      <input
                        type="text"
                        value={regSchool}
                        onChange={(e) => setRegSchool(e.target.value)}
                        placeholder="Govt. Primary"
                        className="mt-0.5 w-full rounded-xl border border-[#E8EDF2] dark:border-[#363B42] bg-[#F8FAFC] dark:bg-[#23262A] px-2.5 py-1.5 text-sm text-[#172033] dark:text-[#EFECE6] focus:border-[#0D9488] focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-[#172033] dark:text-[#CBCAC4]">
                        Password
                      </label>
                      <div className="relative mt-0.5">
                        <input
                          type={showTeacherPassword ? 'text' : 'password'}
                          value={regPassword}
                          onChange={(e) => setRegPassword(e.target.value)}
                          placeholder="6+ chars"
                          className="w-full rounded-xl border border-[#E8EDF2] dark:border-[#363B42] bg-[#F8FAFC] dark:bg-[#23262A] py-1.5 pl-2.5 pr-8 text-sm text-[#172033] dark:text-[#EFECE6] focus:border-[#0D9488] focus:bg-white focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowTeacherPassword((v) => !v)}
                          aria-label={showTeacherPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-[#64748B] hover:text-[#172033] cursor-pointer"
                        >
                          {showTeacherPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#172033] dark:text-[#CBCAC4]">
                        Confirm
                      </label>
                      <input
                        type={showTeacherPassword ? 'text' : 'password'}
                        value={regConfirmPassword}
                        onChange={(e) => setRegConfirmPassword(e.target.value)}
                        placeholder="Repeat"
                        className="mt-0.5 w-full rounded-xl border border-[#E8EDF2] dark:border-[#363B42] bg-[#F8FAFC] dark:bg-[#23262A] px-2.5 py-1.5 text-sm text-[#172033] dark:text-[#EFECE6] focus:border-[#0D9488] focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>

                  {(teacherFormError || authError) && (
                    <div className="rounded-xl border border-red-200 dark:border-rose-900/60 bg-red-50 dark:bg-rose-950/40 px-3 py-1.5 text-xs text-[#EF4444] dark:text-rose-300">
                      {teacherFormError || authError}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={teacherSubmitting}
                    className="btn-tactile flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] px-4 py-2 text-sm font-semibold text-white transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <UserCheck className="h-4 w-4" aria-hidden="true" />
                    <span>{teacherSubmitting ? 'Creating...' : 'Create Account'}</span>
                  </button>
                </form>
              )}

              <div className="my-2.5 flex items-center gap-3">
                <div className="h-px flex-1 bg-[#E8EDF2] dark:bg-[#2C3036]" />
                <span className="text-[11px] text-[#64748B]">or</span>
                <div className="h-px flex-1 bg-[#E8EDF2] dark:bg-[#2C3036]" />
              </div>

              <button
                type="button"
                disabled={googleLoading}
                onClick={handleGoogleLogin}
                className="flex min-h-[42px] w-full items-center justify-center gap-2.5 rounded-xl border border-[#E8EDF2] dark:border-[#363B42] bg-white dark:bg-[#23262A] px-4 py-2 text-xs sm:text-sm font-semibold text-[#172033] dark:text-[#EFECE6] hover:bg-[#F8FAFC] dark:hover:bg-[#2B2F35] transition-colors cursor-pointer disabled:opacity-60"
              >
                <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
                  <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
                  <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
                  <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
                </svg>
                <span>{googleLoading ? 'Signing in...' : 'Continue with Google'}</span>
              </button>

              <div className="mt-2.5 pt-2 border-t border-[#E8EDF2] dark:border-[#2C3036]">
                <button
                  type="button"
                  onClick={() => setShowSamplePanel((v) => !v)}
                  className="text-xs font-semibold text-[#0D9488] dark:text-[#4DB6AC] hover:underline cursor-pointer"
                >
                  {showSamplePanel ? 'Hide demo options' : 'Try sample class →'}
                </button>

                {showSamplePanel && (
                  <div className="mt-2 rounded-xl border border-[#E8EDF2] dark:border-[#343941] bg-[#F8FAFC] dark:bg-[#23262A] p-2.5 space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={demoTeacherName}
                        onChange={(e) => setDemoTeacherName(e.target.value)}
                        placeholder="Teacher name"
                        className="rounded-lg border border-[#E8EDF2] dark:border-[#363B42] bg-white dark:bg-[#1B1D20] px-2.5 py-1.5 text-xs text-[#172033] dark:text-[#EFECE6]"
                      />
                      <input
                        type="text"
                        value={demoSchoolName}
                        onChange={(e) => setDemoSchoolName(e.target.value)}
                        placeholder="School name"
                        className="rounded-lg border border-[#E8EDF2] dark:border-[#363B42] bg-white dark:bg-[#1B1D20] px-2.5 py-1.5 text-xs text-[#172033] dark:text-[#EFECE6]"
                      />
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          void signInDemoTeacher(
                            demoTeacherName || 'Sunita Sharma',
                            demoSchoolName || 'Govt. Primary School Rampur',
                            true
                          )
                        }
                        className="rounded-lg bg-[#0D9488] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0F766E] cursor-pointer"
                      >
                        Sample School (20)
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void signInDemoTeacher(
                            demoTeacherName || 'Teacher',
                            demoSchoolName || 'My Primary School',
                            false
                          )
                        }
                        className="rounded-lg border border-[#E8EDF2] dark:border-[#363B42] bg-white dark:bg-[#1B1D20] px-3 py-1.5 text-xs font-semibold text-[#64748B] hover:text-[#172033] dark:text-[#CBCAC4] cursor-pointer"
                      >
                        Empty Class
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
};
