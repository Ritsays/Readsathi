import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  RefreshCw,
  Share2,
  Square,
  Volume2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SUPPORTED_LANGUAGES } from '../../data/seedData';
import {
  generateParentUpdateText,
  speakParentMessage,
} from '../../services/parentComm';
import { LanguageCode } from '../../types';

export const ParentCommunication: React.FC = () => {
  const {
    students,
    assessments,
    parentMessages,
    selectedStudentId,
    settings,
    updateSettings,
    addParentMessage,
    markParentMessageShared,
  } = useApp();

  const [studentId, setStudentId] = useState<string>(
    selectedStudentId || students[0]?.id || ''
  );
  const [language, setLanguage] = useState<LanguageCode>(
    settings.parentCommunicationLanguage || 'hi-IN'
  );
  const [messageText, setMessageText] = useState<string>('');
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [sharedFeedback, setSharedFeedback] = useState<string | null>(null);

  const stopSpeechRef = useRef<(() => void) | null>(null);

  const student = students.find((s) => s.id === studentId) || students[0] || null;
  const langInfo = SUPPORTED_LANGUAGES.find((l) => l.code === language);
  const isRtl = Boolean(langInfo?.rtl);

  const latestAssessment = useMemo(() => {
    if (!student) return undefined;
    return [...assessments]
      .filter((a) => a.studentId === student.id)
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())[0];
  }, [student, assessments]);

  useEffect(() => {
    if (student) {
      setMessageText(generateParentUpdateText(student, latestAssessment, language));
      setVoiceError(null);
    }
  }, [student, latestAssessment, language]);

  useEffect(() => {
    return () => {
      stopSpeechRef.current?.();
    };
  }, []);

  const handleLanguageChange = (nextLang: LanguageCode) => {
    setLanguage(nextLang);
    updateSettings({ parentCommunicationLanguage: nextLang });
  };

  const handlePlayVoice = () => {
    if (isSpeaking) {
      stopSpeechRef.current?.();
      setIsSpeaking(false);
      return;
    }
    setVoiceError(null);
    setIsSpeaking(true);
    stopSpeechRef.current = speakParentMessage(
      messageText,
      language,
      settings.speechRate,
      () => setIsSpeaking(false),
      (err) => {
        setVoiceError(err);
        setIsSpeaking(false);
      }
    );
  };

  const handleDownloadScript = () => {
    if (!student) return;
    const content = `Read Saathi Parent Update\nStudent: ${student.name} (Grade ${student.grade})\nGuardian: ${student.guardianName}\nLanguage: ${langInfo ? `${langInfo.name} (${language})` : language}\nDate: ${new Date().toLocaleDateString('en-IN')}\n\nMessage:\n${messageText}\n`;
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `parent-update-${student.name.toLowerCase().replace(/\s+/g, '-')}-${language}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleMarkSharedDemo = () => {
    if (!student) return;
    const saved = addParentMessage({
      studentId: student.id,
      assessmentId: latestAssessment?.id,
      language,
      messageText,
      sharedDemo: true,
      sharedAt: new Date().toISOString(),
    });
    setSharedFeedback(
      `Demo Share Logged (${saved.id.slice(-4)}): Recorded locally for ${student.guardianName}. Note: Real WhatsApp/SMS delivery requires an external messaging gateway.`
    );
    setTimeout(() => setSharedFeedback(null), 5000);
  };

  if (!student) {
    return (
      <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center text-sm text-slate-500 dark:text-slate-400">
        Add students first to generate parent voice updates.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Parent Voice Communication
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Create respectful, easy-to-understand updates in the parent&apos;s preferred language (independent of classroom assessment language).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={student.id}
            onChange={(e) => setStudentId(e.target.value)}
            aria-label="Select student for parent update"
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-medium text-slate-800 dark:text-slate-200"
          >
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} (Guardian: {s.guardianName})
              </option>
            ))}
          </select>

          <select
            value={language}
            onChange={(e) => handleLanguageChange(e.target.value as LanguageCode)}
            aria-label="Select parent communication language"
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-medium text-slate-800 dark:text-slate-200"
          >
            {SUPPORTED_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.name} ({l.nativeName})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Compose & SpeechSynthesis Card */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-4">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              To: {student.guardianName} · Student: {student.name} (Grade {student.grade}) · Language:{' '}
              <span className="font-medium text-teal-700 dark:text-teal-400">
                {langInfo ? `${langInfo.name} (${langInfo.nativeName})` : language}
              </span>
            </div>
            <div className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
              {latestAssessment
                ? `Based on "${latestAssessment.passageTitle}" (${latestAssessment.accuracy}% accuracy)`
                : 'General Encouragement Message (No recent assessment)'}
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              setMessageText(
                generateParentUpdateText(student, latestAssessment, language)
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Regenerate from Report</span>
          </button>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400">
            Preview &amp; Edit Parent Message
          </label>
          <textarea
            rows={4}
            dir={isRtl ? 'rtl' : 'ltr'}
            value={messageText}
            onChange={(e) => setMessageText(e.target.value)}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-950 p-4 font-hindi text-base leading-relaxed text-slate-900 dark:text-slate-100 focus:border-teal-600 focus:outline-none"
          />
        </div>

        {voiceError && (
          <p className="rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-3.5 py-2 text-xs text-amber-800 dark:text-amber-200">
            {voiceError}
          </p>
        )}

        {sharedFeedback && (
          <div className="flex items-center gap-2 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 px-3.5 py-2.5 text-xs text-emerald-900 dark:text-emerald-200">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{sharedFeedback}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handlePlayVoice}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold text-white cursor-pointer ${
              isSpeaking
                ? 'bg-rose-600 hover:bg-rose-700'
                : 'bg-teal-700 hover:bg-teal-800'
            }`}
          >
            {isSpeaking ? (
              <>
                <Square className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Stop Voice Playback</span>
              </>
            ) : (
              <>
                <Volume2 className="h-4 w-4" aria-hidden="true" />
                <span>Listen Voice Message</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleDownloadScript}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Download Message Text</span>
          </button>

          <button
            type="button"
            onClick={handleMarkSharedDemo}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-teal-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-teal-500 cursor-pointer"
          >
            <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Mark as Shared (Demo)</span>
          </button>
        </div>

        <p className="text-[11px] text-slate-400 dark:text-slate-500">
          Voice playback uses browser SpeechSynthesis API ({language}). Browser SpeechSynthesis plays audio locally and does not expose raw MP3 streams; marking as shared logs a demonstration record only and does not send an external SMS or WhatsApp message.
        </p>
      </div>

      {/* Parent Message Log */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Parent Communication History ({parentMessages.length})
        </h2>
        <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
          {parentMessages.map((m) => {
            const stu = students.find((s) => s.id === m.studentId);
            const msgLang = SUPPORTED_LANGUAGES.find((l) => l.code === m.language);
            return (
              <div
                key={m.id}
                className="flex flex-col gap-2 py-3.5 sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="space-y-1">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {stu?.name ?? 'Student'} ({stu?.guardianName}) ·{' '}
                    {msgLang?.name || m.language} ·{' '}
                    {new Date(m.createdAt).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                    })}{' '}
                    · {m.sharedDemo ? 'Marked Shared (Demo)' : 'Draft'}
                  </div>
                  <p
                    dir={msgLang?.rtl ? 'rtl' : 'ltr'}
                    className="font-hindi text-sm text-slate-800 dark:text-slate-200"
                  >
                    {m.messageText}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setVoiceError(null);
                      speakParentMessage(
                        m.messageText,
                        m.language,
                        settings.speechRate,
                        undefined,
                        (err) => setVoiceError(err)
                      );
                    }}
                    className="rounded-md border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Play
                  </button>
                  {!m.sharedDemo && (
                    <button
                      type="button"
                      onClick={() => markParentMessageShared(m.id)}
                      className="rounded-md border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-medium text-teal-700 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950/40 cursor-pointer"
                    >
                      Mark Shared
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
