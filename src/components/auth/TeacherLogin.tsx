import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Globe2, Mic, Moon, Square, Sun, Volume2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { INITIAL_PASSAGES, SUPPORTED_LANGUAGES } from '../../data/seedData';
import { speakParentMessage } from '../../services/parentComm';
import { LanguageCode } from '../../types';
import { BrandMark } from '../shared/BrandMark';

export const TeacherLogin: React.FC = () => {
  const {
    signInWithGoogle,
    signInDemoTeacher,
    authError,
    settings,
    updateSettings,
    toggleTheme,
  } = useApp();

  const [teacherName, setTeacherName] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [includeSampleStudents, setIncludeSampleStudents] = useState(false);
  const [selectedPreviewLang, setSelectedPreviewLang] = useState<LanguageCode>(
    settings.defaultAssessmentLanguage || 'hi-IN'
  );
  const [googleLoading, setGoogleLoading] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [ttsError, setTtsError] = useState<string | null>(null);
  const stopAudioRef = useRef<(() => void) | null>(null);

  const activeLang =
    SUPPORTED_LANGUAGES.find((l) => l.code === selectedPreviewLang) ||
    SUPPORTED_LANGUAGES[0];

  const samplePassage =
    INITIAL_PASSAGES.find((p) => p.language === activeLang.code) || null;

  useEffect(() => {
    return () => {
      stopAudioRef.current?.();
    };
  }, []);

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
      `${activeLang.childGreeting} ${activeLang.childInstruction}`,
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
    setGoogleLoading(true);
    await signInWithGoogle();
    setGoogleLoading(false);
  };

  const handleSchoolDemoSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    signInDemoTeacher(teacherName, schoolName, includeSampleStudents);
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-slate-900 dark:bg-slate-950 dark:text-slate-100 flex flex-col">
      {/* Top Bar */}
      <header className="flex items-center justify-between gap-8 px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 backdrop-blur-sm">
        <BrandMark />
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle dark mode"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer transition-colors"
          >
            {settings.theme === 'dark' ? (
              <>
                <Sun className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                <span>Light</span>
              </>
            ) : (
              <>
                <Moon className="h-3.5 w-3.5 text-slate-600" aria-hidden="true" />
                <span>Dark</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* Main Split Content */}
      <main className="mx-auto flex w-full max-w-6xl flex-1 items-center px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid w-full grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
          {/* Left Engaging Multilingual Preview Column */}
          <section className="flex flex-col justify-between rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-7 sm:p-9 lg:col-span-7">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-teal-700 dark:text-teal-400">
                <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Voice-First Primary School Reading Platform</span>
              </div>

              <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl text-balance">
                Listen. Assess. Improve across 13 Indian languages.
              </h1>

              <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400 max-w-xl">
                Help every child in Grades 1–5 build reading fluency and comprehension. Capture voice readings, inspect word-level alignment, and share respectful parent updates.
              </p>

              {/* Interactive Script Explorer */}
              <div className="mt-7">
                <div className="mb-2.5 flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1.5">
                    <Globe2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Tap any language to preview &amp; hear native script</span>
                  </span>
                  <span>13 Supported Languages</span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {SUPPORTED_LANGUAGES.map((lang) => {
                    const active = lang.code === selectedPreviewLang;
                    return (
                      <button
                        key={lang.code}
                        type="button"
                        onClick={() => handleSelectLanguage(lang.code)}
                        className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                          active
                            ? 'bg-slate-900 text-white dark:bg-teal-600 dark:text-white'
                            : 'border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:border-teal-400'
                        }`}
                      >
                        <span className="font-indic">{lang.nativeName}</span>
                        <span className="ml-1 opacity-70">· {lang.name}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Live Script Card */}
                <div
                  dir={activeLang.rtl ? 'rtl' : 'ltr'}
                  className="mt-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800/70 p-5"
                >
                  <div
                    className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400"
                    dir="ltr"
                  >
                    <span>
                      {activeLang.name} ({activeLang.scriptName}) · {activeLang.code}
                    </span>
                    <button
                      type="button"
                      onClick={handleHearGreeting}
                      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
                        isSpeaking
                          ? 'border-rose-300 dark:border-rose-700 bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-200'
                          : 'border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
                      }`}
                    >
                      {isSpeaking ? (
                        <>
                          <Square className="h-3 w-3" aria-hidden="true" />
                          <span>Stop</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" aria-hidden="true" />
                          <span>Hear Greeting</span>
                        </>
                      )}
                    </button>
                  </div>
                  <p className="mt-2.5 font-indic text-xl font-semibold text-slate-900 dark:text-white">
                    {activeLang.childGreeting}
                  </p>
                  <p className="mt-1 font-indic text-sm text-slate-600 dark:text-slate-300">
                    {activeLang.childInstruction}
                  </p>

                  {samplePassage && (
                    <div className="mt-3 border-t border-slate-200/70 dark:border-slate-700 pt-2.5">
                      <div className="text-[11px] font-medium text-slate-400 dark:text-slate-500" dir="ltr">
                        Sample Reading Passage ({samplePassage.titleEn}):
                      </div>
                      <p className="mt-1 font-indic text-sm text-slate-700 dark:text-slate-300 line-clamp-2">
                        {samplePassage.text}
                      </p>
                    </div>
                  )}

                  {ttsError && (
                    <p className="mt-2 text-[11px] text-amber-700 dark:text-amber-300" dir="ltr">
                      {ttsError}
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div className="mt-7 grid grid-cols-3 gap-4 border-t border-slate-100 dark:border-slate-800 pt-5 text-xs">
              <div>
                <div className="font-semibold text-slate-900 dark:text-white">Voice-First</div>
                <div className="mt-0.5 text-slate-500 dark:text-slate-400">Live mic + local audio</div>
              </div>
              <div>
                <div className="font-semibold text-slate-900 dark:text-white">Word Alignment</div>
                <div className="mt-0.5 text-slate-500 dark:text-slate-400">Skips, subs &amp; CWPM</div>
              </div>
              <div>
                <div className="font-semibold text-slate-900 dark:text-white">Isolated Accounts</div>
                <div className="mt-0.5 text-slate-500 dark:text-slate-400">Cloud synced per teacher</div>
              </div>
            </div>
          </section>

          {/* Right Teacher Login Form Column */}
          <section className="flex flex-col justify-center rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-7 sm:p-9 lg:col-span-5">
            <div>
              <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                Teacher Sign In
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Sign in with Google to set up your own school workspace or open your saved classrooms.
              </p>
            </div>

            {/* Google Sign-In Button */}
            <div className="mt-6">
              <button
                type="button"
                disabled={googleLoading}
                onClick={handleGoogleLogin}
                className="flex w-full items-center justify-center gap-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-3 text-sm font-semibold text-slate-900 dark:text-white hover:bg-slate-50 dark:hover:bg-slate-700/80 transition-colors cursor-pointer disabled:opacity-60"
              >
                <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
                <span>
                  {googleLoading ? 'Signing in with Google...' : 'Continue with Google'}
                </span>
              </button>
              <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                First-time Google users complete a quick Teacher &amp; School setup with a clean empty classroom list.
              </p>

              {authError && (
                <p className="mt-2.5 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/50 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                  {authError}
                </p>
              )}
            </div>

            <div className="my-6 flex items-center gap-3">
              <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
              <span className="text-xs text-slate-400">or local school workspace</span>
              <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
            </div>

            {/* Local Teacher Sign-In */}
            <form onSubmit={handleSchoolDemoSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Teacher Name
                </label>
                <input
                  type="text"
                  required
                  value={teacherName}
                  onChange={(e) => setTeacherName(e.target.value)}
                  placeholder="Enter your name (e.g. Ananya Verma)"
                  className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-teal-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  School Name
                </label>
                <input
                  type="text"
                  required
                  value={schoolName}
                  onChange={(e) => setSchoolName(e.target.value)}
                  placeholder="Enter your school name"
                  className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-teal-600 focus:outline-none"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeSampleStudents}
                  onChange={(e) => setIncludeSampleStudents(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                />
                <span>Load sample demo students to explore</span>
              </label>

              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-3 text-sm font-semibold text-white hover:bg-teal-800 transition-colors cursor-pointer"
              >
                <span>
                  {includeSampleStudents
                    ? 'Open Sample Demo Workspace'
                    : 'Start Clean Local Workspace'}
                </span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>

            <p className="mt-5 text-[11px] leading-relaxed text-slate-400 dark:text-slate-500">
              Each teacher account is isolated so student records and voice assessments stay private to your classroom.
            </p>
          </section>
        </div>
      </main>
    </div>
  );
};
