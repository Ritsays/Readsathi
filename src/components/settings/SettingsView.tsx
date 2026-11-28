import React, { useState } from 'react';
import {
  CheckCircle2,
  Database,
  LogOut,
  Moon,
  RefreshCw,
  ShieldCheck,
  Sun,
  Trash2,
  UserCheck,
  WifiOff,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SUPPORTED_LANGUAGES } from '../../data/seedData';
import { getLocalStorageUsageBytes } from '../../services/storage';
import { LanguageCode } from '../../types';

export const SettingsView: React.FC = () => {
  const {
    teacherUser,
    signOutTeacher,
    settings,
    updateSettings,
    toggleTheme,
    isOnline,
    pendingSyncCount,
    syncPendingAssessments,
    resetDemoData,
    clearAllData,
    assessments,
    students,
  } = useApp();

  const [savedNotice, setSavedNotice] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const storageKb = Math.round(getLocalStorageUsageBytes() / 1024);
  const recordedAudioCount = assessments.filter((a) => a.hasAudioRecording).length;

  const handleProfileSave = (e: React.FormEvent) => {
    e.preventDefault();
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Settings &amp; Preferences
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Manage your teacher account, separate interface/assessment/parent languages, theme, and device privacy controls.
        </p>
      </div>

      {/* Signed-In Teacher Account Card */}
      {teacherUser && (
        <div className="flex flex-col gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5">
            {teacherUser.photoURL ? (
              <img
                src={teacherUser.photoURL}
                alt={teacherUser.name}
                className="h-11 w-11 rounded-full border border-slate-200 dark:border-slate-700 object-cover"
              />
            ) : (
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400 font-semibold">
                <UserCheck className="h-5 w-5" aria-hidden="true" />
              </div>
            )}
            <div>
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {teacherUser.name}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {teacherUser.email} ·{' '}
                {teacherUser.authProvider === 'google'
                  ? 'Signed in with Google'
                  : 'School Demo Session'}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => signOutTeacher()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer self-start sm:self-auto"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Teacher, School & Separate Language Preferences */}
        <form
          onSubmit={handleProfileSave}
          className="space-y-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 lg:col-span-6"
        >
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Teacher Profile &amp; Language Preferences
          </h2>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Teacher Name
              </label>
              <input
                type="text"
                value={settings.teacherName}
                onChange={(e) => updateSettings({ teacherName: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                School Name
              </label>
              <input
                type="text"
                value={settings.schoolName}
                onChange={(e) => updateSettings({ schoolName: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-teal-600 focus:outline-none"
              />
            </div>
          </div>

          {/* Three clearly separated language preferences */}
          <div className="space-y-3 rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5">
            <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              Separate Language Controls
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                1. Interface Language (13 Languages)
              </label>
              <select
                value={
                  settings.interfaceLanguage === 'en'
                    ? 'en-IN'
                    : settings.interfaceLanguage === 'hi'
                      ? 'hi-IN'
                      : settings.interfaceLanguage
                }
                onChange={(e) =>
                  updateSettings({
                    interfaceLanguage: e.target.value as LanguageCode,
                  })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              >
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.name} ({l.nativeName})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                2. Default Reading Assessment Language (13 Indian Languages)
              </label>
              <select
                value={settings.defaultAssessmentLanguage}
                onChange={(e) =>
                  updateSettings({
                    defaultAssessmentLanguage: e.target.value as LanguageCode,
                  })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              >
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.name} ({l.nativeName}) — {l.code}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                3. Default Parent Communication Language
              </label>
              <select
                value={settings.parentCommunicationLanguage}
                onChange={(e) =>
                  updateSettings({
                    parentCommunicationLanguage: e.target.value as LanguageCode,
                  })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              >
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.name} ({l.nativeName}) — {l.code}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <button
              type="submit"
              className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
            >
              Save Preferences
            </button>
            {savedNotice && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Saved locally
              </span>
            )}
          </div>
        </form>

        {/* Theme, Audio & Offline Controls */}
        <div className="space-y-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 lg:col-span-6">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Appearance, Audio &amp; Offline Mode
          </h2>

          {/* Theme Toggle */}
          <div className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-3.5">
            <div>
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Interface Theme
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Switch between warm daylight paper and low-glare dark mode.
              </div>
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              {settings.theme === 'dark' ? (
                <>
                  <Sun className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                  <span>Light Mode</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5 text-slate-600" aria-hidden="true" />
                  <span>Dark Mode</span>
                </>
              )}
            </button>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-300">
              <span>Parent Speech Playback Speed</span>
              <span className="font-mono-num">{settings.speechRate}×</span>
            </div>
            <input
              type="range"
              min="0.6"
              max="1.2"
              step="0.1"
              value={settings.speechRate}
              onChange={(e) =>
                updateSettings({ speechRate: Number(e.target.value) })
              }
              aria-label="Speech playback speed"
              className="mt-2 w-full accent-teal-700"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-300">
              <span>Long Pause Detection Threshold</span>
              <span className="font-mono-num">{settings.pauseThresholdMs} ms</span>
            </div>
            <input
              type="range"
              min="500"
              max="1500"
              step="50"
              value={settings.pauseThresholdMs}
              onChange={(e) =>
                updateSettings({ pauseThresholdMs: Number(e.target.value) })
              }
              aria-label="Pause detection threshold milliseconds"
              className="mt-2 w-full accent-teal-700"
            />
          </div>

          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
                  <WifiOff
                    className="h-3.5 w-3.5 text-slate-600 dark:text-slate-400"
                    aria-hidden="true"
                  />
                  <span>Simulate Offline School Mode</span>
                </div>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  Test how assessments queue locally without internet and sync when reconnected.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  updateSettings({
                    offlineModeSimulated: !settings.offlineModeSimulated,
                  })
                }
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  settings.offlineModeSimulated
                    ? 'bg-amber-600 text-white'
                    : 'border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200'
                }`}
              >
                {settings.offlineModeSimulated ? 'Offline Active' : 'Go Offline'}
              </button>
            </div>

            <div className="mt-3 flex items-center justify-between border-t border-slate-200 dark:border-slate-700 pt-2.5 text-xs">
              <span className="text-slate-600 dark:text-slate-300">
                Status: <strong>{isOnline ? 'Online' : 'Offline'}</strong> · Pending Queue:{' '}
                <strong className="font-mono-num">{pendingSyncCount}</strong>
              </span>
              {pendingSyncCount > 0 && isOnline && (
                <button
                  type="button"
                  onClick={syncPendingAssessments}
                  className="font-semibold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                >
                  Mark Synced Now
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Data Privacy & Storage Transparency */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Student Privacy &amp; Local Storage
          </h2>
        </div>

        <p className="text-sm text-slate-600 dark:text-slate-400">
          Read Saathi stores all student profiles, reading assessments, and voice recordings{' '}
          <strong>locally on this device</strong> using browser LocalStorage and IndexedDB. Children&apos;s voice recordings are never uploaded to external servers without explicit school consent and an administrator-configured backend.
        </p>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-lg bg-slate-50 dark:bg-slate-800/70 p-3.5 text-xs">
            <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
              <Database className="h-3.5 w-3.5" aria-hidden="true" />
              <span>LocalStorage Used</span>
            </div>
            <div className="mt-1 font-mono-num text-lg font-bold text-slate-900 dark:text-slate-100">
              {storageKb} KB
            </div>
          </div>
          <div className="rounded-lg bg-slate-50 dark:bg-slate-800/70 p-3.5 text-xs">
            <div className="text-slate-500 dark:text-slate-400">
              Student &amp; Assessment Records
            </div>
            <div className="mt-1 font-mono-num text-lg font-bold text-slate-900 dark:text-slate-100">
              {students.length} students · {assessments.length} tests
            </div>
          </div>
          <div className="rounded-lg bg-slate-50 dark:bg-slate-800/70 p-3.5 text-xs">
            <div className="text-slate-500 dark:text-slate-400">
              Local Audio Clips (IndexedDB)
            </div>
            <div className="mt-1 font-mono-num text-lg font-bold text-slate-900 dark:text-slate-100">
              {recordedAudioCount} recordings
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 dark:border-slate-800 pt-4">
          {teacherUser?.authProvider !== 'google' && (
            <button
              type="button"
              onClick={() => resetDemoData()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset Demo Data</span>
            </button>
          )}

          {!confirmClear ? (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/50 px-4 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-950/80 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear All Data (Empty State)</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-xs text-rose-700 dark:text-rose-300 font-medium">
                Confirm clear all records?
              </span>
              <button
                type="button"
                onClick={async () => {
                  await clearAllData();
                  setConfirmClear(false);
                }}
                className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
              >
                Yes, Clear
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
