import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BookPlus,
  CheckCircle2,
  FileBarChart2,
  Loader2,
  Mic,
  Pause,
  Pencil,
  Play,
  RotateCcw,
  Sparkles,
  Square,
  Star,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SUPPORTED_LANGUAGES } from '../../data/seedData';
import { fetchServerHealth } from '../../services/apiAuth';
import {
  alignPassageAndTranscript,
  computeAssessmentMetrics,
} from '../../services/assessmentEngine';
import {
  analyzeRecordedAudioBlob,
  createUnavailableAcousticMetrics,
} from '../../services/audioAnalysis';
import { normalizeTextForLanguage, tokenizeWordsForLanguage } from '../../services/hindiNlp';
import { speakParentMessage } from '../../services/parentComm';
import {
  isSoundEffectsEnabled,
  playAssessmentCompleteChime,
  playCorrectWordChime,
  setSoundEffectsEnabled,
} from '../../services/soundEffects';
import { transcribeRecordedAudio } from '../../services/speechApi';
import { LanguageCode, ReadingAssessment, ReadingPassage } from '../../types';
import { AudioReadingPlayer } from '../shared/AudioReadingPlayer';
import { CompactLanguageSelector } from '../shared/CompactLanguageSelector';
import { CustomPassageModal } from '../shared/CustomPassageModal';
import { AnalyseMyWordsPanel } from './AnalyseMyWordsPanel';
import { StudentMascot } from './StudentMascot';

interface BrowserSpeechRec {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export const StudentReadingStudio: React.FC = () => {
  const {
    studentPortal,
    passages,
    studentTargetPassageId,
    submitStudentReading,
    openStudentReport,
    openStudentPracticeWords,
    setStudentSection,
    deleteCustomPassage,
    settings,
  } = useApp();

  const student = studentPortal?.student;
  const [selectedLang, setSelectedLang] = useState<LanguageCode>(
    student?.preferredLanguage || 'hi-IN'
  );
  const [selectedPassageId, setSelectedPassageId] = useState<string>(
    studentTargetPassageId || ''
  );
  const [showCustomModal, setShowCustomModal] = useState(false);
  const [editingCustomPassage, setEditingCustomPassage] = useState<ReadingPassage | null>(null);

  const [aiKeyConfigured, setAiKeyConfigured] = useState(false);

  // Reading & Recording State
  const [phase, setPhase] = useState<'pick' | 'reading' | 'result'>('pick');
  const [recordingStatus, setRecordingStatus] = useState<'idle' | 'recording' | 'paused'>('idle');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [manualText, setManualText] = useState('');
  const [statusError, setStatusError] = useState<string | null>(null);
  const [asrNotice, setAsrNotice] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [savedResult, setSavedResult] = useState<ReadingAssessment | null>(null);
  const [lastRecordedBlob, setLastRecordedBlob] = useState<Blob | null>(null);
  const [isSpeakingGuide, setIsSpeakingGuide] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(() => isSoundEffectsEnabled());
  const [bars, setBars] = useState<number[]>(Array(18).fill(8));

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const speechRecRef = useRef<BrowserSpeechRec | null>(null);
  const timerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const committedTranscriptRef = useRef('');
  const activeSessionTranscriptRef = useRef('');
  const statusRef = useRef<'idle' | 'recording' | 'paused'>('idle');
  const prevMatchedCountRef = useRef(0);
  const stopTtsRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    fetchServerHealth().then((h) => setAiKeyConfigured(Boolean(h.aiKeyConfigured)));
  }, []);

  useEffect(() => {
    statusRef.current = recordingStatus;
  }, [recordingStatus]);

  const langObj =
    SUPPORTED_LANGUAGES.find((l) => l.code === selectedLang) || SUPPORTED_LANGUAGES[0];

  const matchingPassages = useMemo(() => {
    const byLang = passages.filter((p) => p.language === selectedLang);
    return byLang.length > 0 ? byLang : passages;
  }, [passages, selectedLang]);

  const activePassage =
    matchingPassages.find((p) => p.id === selectedPassageId) || matchingPassages[0];

  useEffect(() => {
    if (studentTargetPassageId) {
      const target = passages.find((p) => p.id === studentTargetPassageId);
      if (target) {
        setSelectedLang(target.language);
        setSelectedPassageId(target.id);
        setSavedResult(null);
        setLastRecordedBlob(null);
        setLiveTranscript('');
        committedTranscriptRef.current = '';
        activeSessionTranscriptRef.current = '';
        prevMatchedCountRef.current = 0;
        setStatusError(null);
        setAsrNotice(null);
        setPhase('reading');
      }
    }
  }, [studentTargetPassageId, passages]);

  useEffect(() => {
    return () => {
      stopTtsRef.current?.();
      cleanupAllMedia();
    };
  }, []);

  const stopSpeechAndVisuals = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (speechRecRef.current) {
      try {
        speechRecRef.current.onend = null;
        speechRecRef.current.stop();
      } catch {
        // ignore
      }
      speechRecRef.current = null;
    }
    setBars(Array(18).fill(8));
  };

  const cleanupAllMedia = () => {
    stopSpeechAndVisuals();
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    mediaRecorderRef.current = null;
  };

  const handleHearInstruction = () => {
    if (isSpeakingGuide) {
      stopTtsRef.current?.();
      setIsSpeakingGuide(false);
      return;
    }
    setIsSpeakingGuide(true);
    stopTtsRef.current = speakParentMessage(
      `${langObj.childGreeting} ${langObj.childInstruction}`,
      langObj.code,
      settings.speechRate,
      () => setIsSpeakingGuide(false),
      () => setIsSpeakingGuide(false)
    );
  };

  const startBrowserSpeechRecognition = () => {
    const SpeechCtor =
      (window as unknown as { SpeechRecognition?: new () => BrowserSpeechRec }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => BrowserSpeechRec }).webkitSpeechRecognition;

    if (!SpeechCtor) {
      setAsrNotice(
        aiKeyConfigured
          ? 'Live captions unavailable in this browser — your voice recording will be transcribed when you finish.'
          : 'Live speech recognition is unavailable in this browser. Your voice audio is still being recorded for replay, or you can type words / try Sample Check.'
      );
      return;
    }

    const rec = new SpeechCtor();
    rec.lang = activePassage?.language || selectedLang;
    rec.continuous = true;
    rec.interimResults = true;

    rec.onresult = (ev) => {
      let finalized = '';
      let interim = '';
      for (let i = 0; i < ev.results.length; i++) {
        const chunk = ev.results[i][0]?.transcript || '';
        if (ev.results[i].isFinal) finalized += ` ${chunk}`;
        else interim += ` ${chunk}`;
      }
      const sessionChunk = `${finalized} ${interim}`.trim();
      activeSessionTranscriptRef.current = sessionChunk;
      const merged = `${committedTranscriptRef.current} ${sessionChunk}`.trim();
      setLiveTranscript(merged);
    };

    rec.onerror = (ev) => {
      if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
        setAsrNotice('Speech recognition permission was blocked; audio recorder remains active.');
      } else if (ev.error === 'language-not-supported') {
        setAsrNotice(
          `Browser live captions are not available for ${langObj.name}. Audio recording is still active.`
        );
      }
    };

    rec.onend = () => {
      committedTranscriptRef.current = `${committedTranscriptRef.current} ${activeSessionTranscriptRef.current}`.trim();
      activeSessionTranscriptRef.current = '';
      if (statusRef.current === 'recording') {
        try {
          rec.start();
        } catch {
          // ignore restart failure
        }
      }
    };

    try {
      rec.start();
      speechRecRef.current = rec;
    } catch {
      // ignore
    }
  };

  const startVisualWaveform = (analyser: AnalyserNode) => {
    const dataArray = new Uint8Array(analyser.frequencyBinCount);
    const tickWave = () => {
      if (statusRef.current !== 'recording') return;
      analyser.getByteFrequencyData(dataArray);
      const nextBars = Array.from({ length: 18 }, (_, i) => {
        const val = dataArray[i % dataArray.length] || 0;
        return Math.max(8, Math.min(40, Math.round((val / 255) * 40) + 6));
      });
      setBars(nextBars);
      rafRef.current = requestAnimationFrame(tickWave);
    };
    tickWave();
  };

  const startRecording = async () => {
    setStatusError(null);
    setAsrNotice(null);
    setLiveTranscript('');
    setLastRecordedBlob(null);
    committedTranscriptRef.current = '';
    activeSessionTranscriptRef.current = '';
    prevMatchedCountRef.current = 0;
    setElapsedSeconds(0);
    chunksRef.current = [];

    if (!navigator.mediaDevices?.getUserMedia) {
      setStatusError(
        'Microphone recording is not supported in this browser. Please type what you read or tap "Try Practice Check".'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.start(250);

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      source.connect(analyser);

      statusRef.current = 'recording';
      setRecordingStatus('recording');
      startVisualWaveform(analyser);
      startBrowserSpeechRecognition();

      timerRef.current = window.setInterval(() => {
        setElapsedSeconds((s) => s + 1);
      }, 1000);
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setStatusError(
          'Microphone permission was denied. Allow mic access in browser settings or use "Try Practice Check".'
        );
      } else if (name === 'NotFoundError') {
        setStatusError(
          'No microphone detected on this device. Connect a mic or use typed input / Practice Check.'
        );
      } else {
        setStatusError(
          'Could not open microphone. Please allow mic access or use "Try Practice Check" below.'
        );
      }
    }
  };

  const pauseRecording = () => {
    if (recordingStatus !== 'recording') return;
    committedTranscriptRef.current = `${committedTranscriptRef.current} ${activeSessionTranscriptRef.current}`.trim();
    activeSessionTranscriptRef.current = '';

    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      try {
        mediaRecorderRef.current.pause();
      } catch {
        // ignore if unsupported
      }
    }
    statusRef.current = 'paused';
    setRecordingStatus('paused');
    stopSpeechAndVisuals();
  };

  const resumeRecording = () => {
    if (recordingStatus !== 'paused') return;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'paused') {
      try {
        mediaRecorderRef.current.resume();
      } catch {
        // ignore
      }
    }
    statusRef.current = 'recording';
    setRecordingStatus('recording');
    startBrowserSpeechRecognition();
    timerRef.current = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);

    if (audioCtxRef.current && streamRef.current) {
      try {
        const source = audioCtxRef.current.createMediaStreamSource(streamRef.current);
        const analyser = audioCtxRef.current.createAnalyser();
        analyser.fftSize = 64;
        source.connect(analyser);
        startVisualWaveform(analyser);
      } catch {
        // ignore
      }
    }
  };

  const finishAndScoreReading = async (overrideTranscript?: string, isDemo = false) => {
    if (!student || !activePassage) return;
    setIsProcessing(true);
    setStatusError(null);

    try {
      let recordedBlob: Blob | null = null;
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        const stoppedPromise = new Promise<Blob | null>((resolve) => {
          mediaRecorderRef.current!.onstop = () => {
            if (chunksRef.current.length > 0) {
              resolve(new Blob(chunksRef.current, { type: 'audio/webm' }));
            } else {
              resolve(null);
            }
          };
        });
        mediaRecorderRef.current.stop();
        recordedBlob = await stoppedPromise;
      }
      statusRef.current = 'idle';
      setRecordingStatus('idle');
      cleanupAllMedia();
      setLastRecordedBlob(recordedBlob);

      let finalTranscript = (
        overrideTranscript ||
        `${committedTranscriptRef.current} ${activeSessionTranscriptRef.current}`.trim() ||
        liveTranscript ||
        manualText
      ).trim();

      if (!finalTranscript && recordedBlob && recordedBlob.size > 0) {
        const serverRes = await transcribeRecordedAudio(
          recordedBlob,
          activePassage.language,
          langObj.name
        );
        if (serverRes.transcript) {
          finalTranscript = serverRes.transcript;
        } else if (serverRes.error) {
          setAsrNotice(serverRes.error);
        }
      }

      if (!finalTranscript) {
        setIsProcessing(false);
        setStatusError(
          'No words were captured yet. Speak a little closer to the mic, type what you read below, or tap "Try Practice Check".'
        );
        return;
      }

      const tokens = alignPassageAndTranscript(
        activePassage.text,
        finalTranscript,
        undefined,
        activePassage.language
      );
      const duration = Math.max(8, elapsedSeconds || activePassage.estimatedSeconds);
      const metrics = computeAssessmentMetrics(tokens, duration);
      const acoustic =
        recordedBlob && recordedBlob.size > 0
          ? await analyzeRecordedAudioBlob(recordedBlob, settings.pauseThresholdMs)
          : createUnavailableAcousticMetrics(settings.pauseThresholdMs, 'Student self-reading activity');

      const assessment: ReadingAssessment = {
        id: `stu-asm-${Date.now()}`,
        studentId: student.studentId,
        classId: student.classId,
        passageId: activePassage.id,
        passageTitle: activePassage.title,
        grade: activePassage.grade,
        language: activePassage.language,
        date: new Date().toISOString(),
        durationSeconds: duration,
        originalText: activePassage.text,
        recognizedTranscript: finalTranscript,
        isDemoMode: isDemo,
        hasAudioRecording: Boolean(recordedBlob && recordedBlob.size > 0),
        wordTokens: tokens,
        totalPassageWords: metrics.totalPassageWords,
        correctWords: metrics.correctWords,
        skippedWords: metrics.skippedWords,
        substitutedWords: metrics.substitutedWords,
        additionalWords: metrics.additionalWords,
        uncertainWords: metrics.uncertainWords,
        accuracy: metrics.accuracy,
        cwpm: metrics.cwpm,
        difficultWords: metrics.difficultWords,
        pronunciationReviewWords: metrics.pronunciationReviewWords,
        acousticMetrics: acoustic,
        syncStatus: 'Synced',
      };

      await submitStudentReading(assessment, recordedBlob);
      if (soundEnabled) {
        playAssessmentCompleteChime();
      }
      setSavedResult(assessment);
      setPhase('result');
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Could not save reading.');
    } finally {
      setIsProcessing(false);
    }
  };

  // Real-time word progress highlight ONLY when live SpeechRecognition actually produced words
  const passageDisplayWords = useMemo(
    () => (activePassage ? activePassage.text.trim().split(/\s+/).filter(Boolean) : []),
    [activePassage]
  );

  const liveMatchedCount = useMemo(() => {
    if (!activePassage || !liveTranscript.trim()) return 0;
    const hypWords = tokenizeWordsForLanguage(liveTranscript, activePassage.language);
    let idx = 0;
    for (const rawWord of passageDisplayWords) {
      if (idx >= hypWords.length) break;
      const normExpected = normalizeTextForLanguage(rawWord, activePassage.language);
      if (!normExpected) continue;
      // Scan ahead slightly in hypWords for sequential prefix match
      const lookWindow = hypWords.slice(idx, idx + 3);
      const foundOffset = lookWindow.findIndex((h) => h === normExpected);
      if (foundOffset >= 0) {
        idx += foundOffset + 1;
      } else {
        break;
      }
    }
    return idx > 0
      ? passageDisplayWords.findIndex((_, pIdx) => {
          const sliceNorm = tokenizeWordsForLanguage(
            passageDisplayWords.slice(0, pIdx + 1).join(' '),
            activePassage.language
          );
          return sliceNorm.length >= idx;
        }) + 1
      : 0;
  }, [activePassage, liveTranscript, passageDisplayWords]);

  useEffect(() => {
    if (recordingStatus !== 'recording') {
      if (liveMatchedCount === 0) {
        prevMatchedCountRef.current = 0;
      }
      return;
    }
    if (liveMatchedCount > prevMatchedCountRef.current) {
      if (soundEnabled) {
        playCorrectWordChime();
      }
      prevMatchedCountRef.current = liveMatchedCount;
    }
  }, [liveMatchedCount, recordingStatus, soundEnabled]);

  const toggleSoundEffects = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    setSoundEffectsEnabled(next);
  };

  if (!student || !activePassage) return null;

  if (phase === 'pick') {
    const startReadingPassage = (passageId: string) => {
      setSelectedPassageId(passageId);
      setSavedResult(null);
      setLastRecordedBlob(null);
      setLiveTranscript('');
      committedTranscriptRef.current = '';
      activeSessionTranscriptRef.current = '';
      prevMatchedCountRef.current = 0;
      setManualText('');
      setStatusError(null);
      setAsrNotice(null);
      setPhase('reading');
    };

    return (
      <div className="space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[#172033] dark:text-[#ECEBE6]">
              Pick a Story or Phrases to Read
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-[#64748B] dark:text-[#9CA1AA]">
              Choose your reading language, pick any story card, or add your own phrases to practice.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingCustomPassage(null);
              setShowCustomModal(true);
            }}
            className="btn-tactile inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] dark:bg-[#1E7A70] px-4 py-2.5 text-xs sm:text-sm font-semibold text-white cursor-pointer whitespace-nowrap shrink-0 shadow-[0_2px_6px_rgba(13,148,136,0.2)] transition-colors"
          >
            <BookPlus className="h-4 w-4" aria-hidden="true" />
            <span>Add My Own Phrase / Story</span>
          </button>
        </div>

        <div className="rounded-2xl border border-[#E8EDF2] dark:border-[#2C3036] bg-white dark:bg-[#1B1D20] p-4 sm:p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <CompactLanguageSelector
            compact
            selectedLang={selectedLang}
            aiKeyConfigured={aiKeyConfigured}
            onSelect={(code) => {
              setSelectedLang(code);
              const first = passages.find((p) => p.language === code);
              if (first) setSelectedPassageId(first.id);
            }}
          />
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          {matchingPassages.map((p) => (
            <div
              key={p.id}
              role="button"
              tabIndex={0}
              onClick={() => startReadingPassage(p.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  startReadingPassage(p.id);
                }
              }}
              className="btn-tactile rounded-2xl border border-[#E8EDF2] dark:border-[#2C3036] bg-white dark:bg-[#1B1D20] p-5 text-left shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-all hover:border-[#0D9488] dark:hover:border-[#4DB6AC] cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#64748B] dark:text-[#9398A0]">
                <div className="flex flex-wrap items-center gap-1.5">
                  {p.isCustom && (
                    <span className="rounded-md bg-[#CCFBF1] dark:bg-[#1C2A28] px-1.5 py-0.5 text-[10px] font-semibold text-[#0F766E] dark:text-[#4DB6AC]">
                      {p.createdByRole === 'student' ? 'My Phrase' : 'Teacher Custom'}
                    </span>
                  )}
                  <span>Grade {p.grade} · {p.difficulty}</span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span>{p.wordCount} words</span>
                  {p.isCustom && p.createdByRole === 'student' && (
                    <>
                      <button
                        type="button"
                        aria-label={`Edit ${p.title}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingCustomPassage(p);
                          setShowCustomModal(true);
                        }}
                        className="rounded-lg border border-[#E8EDF2] dark:border-[#343941] bg-[#F8FAFC] dark:bg-[#23262A] p-1 text-[#64748B] hover:text-[#0D9488] cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${p.title}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          void deleteCustomPassage(p.id);
                        }}
                        className="rounded-lg border border-[#E8EDF2] dark:border-[#343941] bg-[#F8FAFC] dark:bg-[#23262A] p-1 text-[#64748B] hover:text-[#EF4444] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </>
                  )}
                </div>
              </div>
              <h2
                dir={langObj.rtl ? 'rtl' : 'ltr'}
                className="mt-2 font-indic text-lg font-semibold text-[#172033] dark:text-[#ECEBE6]"
              >
                {p.title}
              </h2>
              <p className="text-xs text-[#64748B] dark:text-[#9398A0]">{p.titleEn}</p>
              <p
                dir={langObj.rtl ? 'rtl' : 'ltr'}
                className="mt-2.5 font-indic text-sm text-[#64748B] dark:text-[#CBCAC4] line-clamp-2"
              >
                {p.text}
              </p>
            </div>
          ))}
        </div>

        <CustomPassageModal
          isOpen={showCustomModal}
          initialLanguage={selectedLang}
          initialGrade={student.grade}
          editingPassage={editingCustomPassage}
          roleMode="student"
          onClose={() => {
            setShowCustomModal(false);
            setEditingCustomPassage(null);
          }}
          onSaved={(saved) => {
            setSelectedLang(saved.language);
            setSelectedPassageId(saved.id);
          }}
        />
      </div>
    );
  }

  if (phase === 'result' && savedResult) {
    const starsAwarded = savedResult.accuracy >= 85 ? 5 : 3;
    const hasValidCwpm =
      savedResult.durationSeconds >= 5 &&
      (savedResult.correctWords > 0 || savedResult.recognizedTranscript.trim().length > 0);

    return (
      <div className="space-y-5">
        <div className="rounded-2xl border border-[#E8EDF2] dark:border-[#4B3F24] bg-white dark:bg-[#1B1D20] p-5 sm:p-7 text-center shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="mx-auto flex justify-center">
            <StudentMascot mood="cheering" className="h-20 w-20 sm:h-24 sm:w-24" />
          </div>
          <div className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-[#FEF3C7] dark:bg-amber-950/40 px-3 py-1 text-sm font-semibold text-[#B45309] dark:text-amber-300">
            <Star className="h-4.5 w-4.5 fill-[#F59E0B] text-[#F59E0B]" />
            <span>+{starsAwarded} Reading Stars Earned!</span>
          </div>
          <h1 className="mt-2 font-display text-xl sm:text-2xl font-bold text-[#172033] dark:text-[#ECEBE6]">
            Great effort, {student.name.split(' ')[0]}!
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-[#64748B] dark:text-[#9CA1AA]">
            You completed <strong className="font-indic text-[#172033] dark:text-white">{savedResult.passageTitle}</strong>.
          </p>

          <div className="mx-auto mt-5 grid max-w-lg grid-cols-3 gap-2.5">
            <div className="rounded-xl border border-[#E8EDF2] dark:border-[#2C3036] bg-[#F8FAFC] dark:bg-[#23262A] p-3">
              <div className="text-[11px] font-medium text-[#64748B] dark:text-[#9398A0]">
                Accuracy
              </div>
              <div className="mt-1 font-mono-num text-xl sm:text-2xl font-bold text-[#0D9488] dark:text-[#4DB6AC]">
                {savedResult.accuracy}%
              </div>
            </div>
            <div className="rounded-xl border border-[#E8EDF2] dark:border-[#2C3036] bg-[#F8FAFC] dark:bg-[#23262A] p-3">
              <div className="text-[11px] font-medium text-[#64748B] dark:text-[#9398A0]">
                Speed
              </div>
              <div className="mt-1 font-mono-num text-xl sm:text-2xl font-bold text-[#172033] dark:text-[#ECEBE6]">
                {hasValidCwpm ? (
                  <>
                    {savedResult.cwpm}
                    <span className="ml-0.5 text-[11px] font-normal text-[#64748B]">WPM</span>
                  </>
                ) : (
                  '—'
                )}
              </div>
            </div>
            <div className="rounded-xl border border-[#E8EDF2] dark:border-[#2C3036] bg-[#F8FAFC] dark:bg-[#23262A] p-3">
              <div className="text-[11px] font-medium text-[#64748B] dark:text-[#9398A0]">
                Clear Words
              </div>
              <div className="mt-1 font-mono-num text-xl sm:text-2xl font-bold text-[#16A34A] dark:text-emerald-400">
                {savedResult.correctWords}/{savedResult.totalPassageWords}
              </div>
            </div>
          </div>

          <div className="mt-5 text-left">
            <AudioReadingPlayer
              assessmentId={savedResult.id}
              hasAudioRecording={savedResult.hasAudioRecording}
              localBlob={lastRecordedBlob}
              fallbackDurationSeconds={savedResult.durationSeconds}
              title="Listen to My Reading"
              variant="student"
            />
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            {savedResult.difficultWords.length > 0 && (
              <button
                type="button"
                onClick={() => openStudentPracticeWords(savedResult.difficultWords)}
                className="btn-tactile inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#6366F1] hover:bg-[#4F46E5] px-4 py-2.5 text-xs sm:text-sm font-semibold text-white cursor-pointer transition-colors"
              >
                <Sparkles className="h-4 w-4" />
                <span>Practise {savedResult.difficultWords.length} Words</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => openStudentReport(savedResult.id)}
              className="btn-tactile inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] dark:bg-[#1E7A70] px-4 py-2.5 text-xs sm:text-sm font-semibold text-white cursor-pointer transition-colors"
            >
              <FileBarChart2 className="h-4 w-4" />
              <span>Open in My Reports</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSavedResult(null);
                setLastRecordedBlob(null);
                setPhase('pick');
              }}
              className="btn-tactile inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#E8EDF2] dark:border-[#343941] bg-white dark:bg-[#23262A] px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#172033] dark:text-[#ECEBE6] hover:bg-[#F8FAFC] cursor-pointer"
            >
              <RotateCcw className="h-4 w-4 text-[#64748B]" />
              <span>Read Another</span>
            </button>
            <button
              type="button"
              onClick={() => setStudentSection('home')}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#64748B] dark:text-[#CBCAC4] hover:text-[#172033] hover:underline cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4 text-[#0D9488] dark:text-[#4DB6AC]" />
              <span>My Home</span>
            </button>
          </div>
        </div>

        {/* Interactive Word-Level Analysis */}
        <AnalyseMyWordsPanel assessment={savedResult} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            statusRef.current = 'idle';
            cleanupAllMedia();
            setRecordingStatus('idle');
            setPhase('pick');
          }}
          className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-semibold text-[#64748B] dark:text-[#9CA1AA] hover:text-[#172033] dark:hover:text-[#ECEBE6] cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Choose a different story</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleSoundEffects}
            aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E8EDF2] dark:border-[#343941] bg-white dark:bg-[#1B1D20] px-3 py-1.5 text-xs font-semibold text-[#172033] dark:text-[#ECEBE6] hover:bg-[#F8FAFC] cursor-pointer"
          >
            {soundEnabled ? (
              <Volume2 className="h-4 w-4 text-[#16A34A] dark:text-emerald-400" />
            ) : (
              <VolumeX className="h-4 w-4 text-[#94A3B8]" />
            )}
            <span className="hidden sm:inline">{soundEnabled ? 'Sounds On' : 'Muted'}</span>
          </button>

          <button
            type="button"
            onClick={handleHearInstruction}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E8EDF2] dark:border-[#343941] bg-white dark:bg-[#1B1D20] px-3 py-1.5 text-xs font-semibold text-[#172033] dark:text-[#ECEBE6] hover:bg-[#F8FAFC] cursor-pointer"
          >
            <Volume2 className="h-4 w-4 text-[#0D9488] dark:text-[#4DB6AC]" />
            <span>{isSpeakingGuide ? 'Stop Guide' : 'Hear Instructions'}</span>
          </button>
        </div>
      </div>

      {/* Distraction-Free Story Card */}
      <section className="rounded-2xl border border-[#E8EDF2] dark:border-[#2C3036] bg-white dark:bg-[#1B1D20] p-5 sm:p-7 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-[#64748B] dark:text-[#9398A0]">
          <span>
            {langObj.nativeName} · Grade {activePassage.grade}
          </span>
          <span>{activePassage.wordCount} words</span>
        </div>

        <h1
          dir={langObj.rtl ? 'rtl' : 'ltr'}
          className="mt-1.5 font-indic text-xl sm:text-2xl font-bold text-[#172033] dark:text-[#ECEBE6]"
        >
          {activePassage.title}
        </h1>

        {/* Large Readable Passage (Highlights matched words ONLY from real live speech data) */}
        <div
          dir={langObj.rtl ? 'rtl' : 'ltr'}
          className="mt-4 rounded-xl border border-[#E8EDF2] dark:border-[#2C3036] bg-[#F8FAFC] dark:bg-[#222529] p-4 sm:p-6 font-indic text-xl sm:text-2xl leading-loose text-[#172033] dark:text-[#ECEBE6]"
        >
          {passageDisplayWords.map((word, idx) => {
            const isMatchedLive = liveMatchedCount > 0 && idx < liveMatchedCount;
            const isCurrentNext = liveMatchedCount > 0 && idx === liveMatchedCount;
            return (
              <span
                key={`${idx}-${word}`}
                className={`inline-block rounded-lg px-1 transition-colors ${
                  isMatchedLive
                    ? 'bg-[#DCFCE7] dark:bg-emerald-950/60 text-[#15803D] dark:text-emerald-200'
                    : isCurrentNext
                      ? 'bg-[#CCFBF1] dark:bg-[#4B3F24] underline decoration-[#0D9488] decoration-2 underline-offset-4'
                      : ''
                }`}
              >
                {word}{' '}
              </span>
            );
          })}
        </div>

        {/* Recording Controls */}
        <div className="mt-5 flex flex-col items-center gap-4 rounded-xl border border-[#E8EDF2] dark:border-[#2C3036] bg-[#F8FAFC] dark:bg-[#1F2226] p-4 sm:p-5">
          <div className="flex items-center gap-3 w-full max-w-md justify-center">
            <StudentMascot
              mood={recordingStatus === 'recording' ? 'listening' : 'happy'}
              className="h-12 w-12 sm:h-14 sm:w-14 shrink-0"
            />
            <div className="text-left min-w-0">
              <div className="text-sm font-semibold text-[#172033] dark:text-[#ECEBE6] font-mono-num">
                {recordingStatus === 'recording'
                  ? `Listening... ${elapsedSeconds}s`
                  : recordingStatus === 'paused'
                    ? `Paused (${elapsedSeconds}s)`
                    : 'Tap the button below and read aloud'}
              </div>
              <div className="font-indic text-xs text-[#64748B] dark:text-[#9CA1AA]">
                {langObj.childInstruction}
              </div>
            </div>
          </div>

          {recordingStatus === 'recording' && (
            <div className="flex h-10 items-center gap-1" aria-hidden="true">
              {bars.map((h, i) => (
                <div
                  key={i}
                  style={{ height: `${h}px` }}
                  className="w-1.5 rounded-full bg-[#0D9488] dark:bg-[#4DB6AC] transition-all duration-75"
                />
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-2.5 w-full">
            {recordingStatus === 'idle' && (
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => void startRecording()}
                className="btn-tactile inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] dark:bg-[#1E7A70] px-6 py-3 text-sm sm:text-base font-semibold text-white cursor-pointer disabled:opacity-60 shadow-[0_2px_6px_rgba(13,148,136,0.2)] transition-colors"
              >
                <Mic className="h-5 w-5" />
                <span>Tap Mic &amp; Read</span>
              </button>
            )}

            {recordingStatus === 'recording' && (
              <>
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={pauseRecording}
                  className="btn-tactile inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] px-5 py-3 text-sm font-semibold text-white cursor-pointer transition-colors"
                >
                  <Pause className="h-4.5 w-4.5" />
                  <span>Pause</span>
                </button>
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => void finishAndScoreReading()}
                  className="btn-tactile inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#EF4444] hover:bg-[#DC2626] px-6 py-3 text-sm font-semibold text-white cursor-pointer disabled:opacity-60 transition-colors"
                >
                  {isProcessing ? (
                    <Loader2 className="h-4.5 w-4.5 animate-spin" />
                  ) : (
                    <Square className="h-4 w-4 fill-white" />
                  )}
                  <span>{isProcessing ? 'Checking...' : 'Finish Reading'}</span>
                </button>
              </>
            )}

            {recordingStatus === 'paused' && (
              <>
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={resumeRecording}
                  className="btn-tactile inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] dark:bg-[#1E7A70] px-5 py-3 text-sm font-semibold text-white cursor-pointer transition-colors"
                >
                  <Play className="h-4.5 w-4.5 fill-current" />
                  <span>Resume</span>
                </button>
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => void finishAndScoreReading()}
                  className="btn-tactile inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#EF4444] hover:bg-[#DC2626] px-6 py-3 text-sm font-semibold text-white cursor-pointer disabled:opacity-60 transition-colors"
                >
                  {isProcessing ? (
                    <Loader2 className="h-4.5 w-4.5 animate-spin" />
                  ) : (
                    <Square className="h-4 w-4 fill-white" />
                  )}
                  <span>{isProcessing ? 'Checking...' : 'Finish Reading'}</span>
                </button>
              </>
            )}

            {recordingStatus === 'idle' && activePassage.demoTranscripts?.[0] && (
              <button
                type="button"
                disabled={isProcessing}
                onClick={() =>
                  void finishAndScoreReading(
                    activePassage.demoTranscripts[0].transcript,
                    true
                  )
                }
                className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl border border-[#E8EDF2] dark:border-[#363B42] bg-white dark:bg-[#23262A] px-4 py-2.5 text-xs font-semibold text-[#172033] dark:text-[#CBCAC4] hover:bg-[#EEF2FF]/60 hover:border-[#6366F1]/40 cursor-pointer transition-colors"
              >
                <Sparkles className="h-4 w-4 text-[#6366F1]" />
                <span>Try Practice Check (No Mic)</span>
              </button>
            )}
          </div>

          {liveTranscript && (
            <div className="w-full rounded-xl border border-[#E8EDF2] dark:border-[#343941] bg-white dark:bg-[#1B1D20] p-3 text-left">
              <div className="text-[11px] font-semibold text-[#64748B]">Heard so far:</div>
              <p
                dir={langObj.rtl ? 'rtl' : 'ltr'}
                className="mt-1 font-indic text-sm text-[#172033] dark:text-[#ECEBE6]"
              >
                {liveTranscript}
              </p>
            </div>
          )}

          {asrNotice && (
            <div className="flex w-full items-start gap-2 rounded-xl border border-amber-200 dark:border-[#4B3F24] bg-amber-50 dark:bg-[#272116] px-3 py-2 text-left text-xs text-amber-900 dark:text-amber-200">
              <AlertCircle className="h-4 w-4 mt-0.5 shrink-0 text-[#F59E0B]" aria-hidden="true" />
              <span>{asrNotice}</span>
            </div>
          )}

          {recordingStatus === 'idle' && (
            <div className="w-full max-w-xl pt-2 border-t border-[#E8EDF2] dark:border-[#2C3036]">
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={manualText}
                  onChange={(e) => setManualText(e.target.value)}
                  placeholder="Or type the words you read if microphone is unavailable..."
                  className="min-h-[44px] flex-1 rounded-xl border border-[#E8EDF2] dark:border-[#363B42] bg-white dark:bg-[#1B1D20] px-3.5 py-2 text-xs text-[#172033] dark:text-[#ECEBE6] focus:border-[#0D9488] focus:outline-none"
                />
                {manualText.trim() && (
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={() => void finishAndScoreReading(manualText, false)}
                    className="btn-tactile min-h-[44px] rounded-xl bg-[#0D9488] hover:bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                  >
                    Submit Words
                  </button>
                )}
              </div>
            </div>
          )}

          {statusError && (
            <div className="flex w-full items-start gap-2 rounded-xl border border-red-200 dark:border-rose-900/60 bg-red-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-left text-xs font-medium text-[#EF4444] dark:text-rose-300">
              <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" aria-hidden="true" />
              <span>{statusError}</span>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
