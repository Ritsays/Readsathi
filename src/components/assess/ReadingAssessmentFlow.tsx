import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookPlus,
  Check,
  CheckCircle2,
  Eye,
  Info,
  Loader2,
  Mic,
  Pause,
  Pencil,
  Play,
  RotateCcw,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SUPPORTED_LANGUAGES } from '../../data/seedData';
import {
  alignPassageAndTranscript,
  AsrWordMeta,
  computeAssessmentMetrics,
} from '../../services/assessmentEngine';
import {
  analyzeRecordedAudioBlob,
  createUnavailableAcousticMetrics,
} from '../../services/audioAnalysis';
import { speakParentMessage } from '../../services/parentComm';
import { transcribeRecordedAudio } from '../../services/speechApi';
import {
  AcousticFluencyMetrics,
  GradeLevel,
  LanguageCode,
  ReadingAssessment,
  ReadingPassage,
  WordAnalysisToken,
  WordMatchStatus,
} from '../../types';
import { CustomPassageModal } from '../shared/CustomPassageModal';

interface SpeechRecognitionAlternative {
  transcript: string;
  confidence: number;
}
interface SpeechRecognitionResult {
  isFinal: boolean;
  0: SpeechRecognitionAlternative;
}
interface SpeechRecognitionEvent {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResult>;
}
interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: SpeechRecognitionEvent) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type Step = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export const ReadingAssessmentFlow: React.FC = () => {
  const {
    classes,
    students,
    passages,
    selectedClassId,
    assessmentTargetStudentId,
    settings,
    saveNewAssessment,
    openAssessmentReport,
    deleteCustomPassage,
  } = useApp();

  const targetedStudent = assessmentTargetStudentId
    ? students.find((s) => s.id === assessmentTargetStudentId)
    : undefined;

  const [step, setStep] = useState<Step>(1);
  const [chosenClassId, setChosenClassId] = useState<string>(
    targetedStudent?.classId || selectedClassId || classes[0]?.id || ''
  );
  const [chosenStudentId, setChosenStudentId] = useState<string>(
    targetedStudent?.id || ''
  );
  const [chosenLanguage, setChosenLanguage] = useState<LanguageCode>(
    targetedStudent?.preferredLanguage || settings.defaultAssessmentLanguage || 'hi-IN'
  );
  const [passageGradeFilter, setPassageGradeFilter] = useState<string>('all');
  const [chosenPassageId, setChosenPassageId] = useState<string>('');
  const [previewPassage, setPreviewPassage] = useState<ReadingPassage | null>(null);
  const [showCustomModal, setShowCustomModal] = useState<boolean>(false);
  const [editingCustomPassage, setEditingCustomPassage] = useState<ReadingPassage | null>(null);

  // Step 5 child instructions audio playback state
  const [isPlayingGuide, setIsPlayingGuide] = useState<boolean>(false);
  const [guideAudioError, setGuideAudioError] = useState<string | null>(null);

  // Recording & Speech Recognition state
  const [recordingState, setRecordingState] = useState<'idle' | 'recording' | 'paused' | 'stopped'>('idle');
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [micPermissionError, setMicPermissionError] = useState<string | null>(null);
  const [asrStatusNote, setAsrStatusNote] = useState<string | null>(null);
  const [asrUnsupportedForLang, setAsrUnsupportedForLang] = useState<boolean>(false);
  const [recognizedText, setRecognizedText] = useState<string>('');
  const [interimText, setInterimText] = useState<string>('');
  const [wordConfidences, setWordConfidences] = useState<AsrWordMeta[]>([]);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioPreviewUrl, setAudioPreviewUrl] = useState<string | null>(null);
  const [isDemoTranscript, setIsDemoTranscript] = useState<boolean>(false);
  const [isTranscribing, setIsTranscribing] = useState<boolean>(false);
  const [waveformLevels, setWaveformLevels] = useState<number[]>(Array(28).fill(8));

  // Step 7: Review & Edit state
  const [editableTranscript, setEditableTranscript] = useState<string>('');
  const [reviewTokens, setReviewTokens] = useState<WordAnalysisToken[]>([]);
  const [acousticMetrics, setAcousticMetrics] = useState<AcousticFluencyMetrics>(
    createUnavailableAcousticMetrics()
  );
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const timerRef = useRef<number | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const recordingStateRef = useRef<'idle' | 'recording' | 'paused' | 'stopped'>('idle');
  const recognizedTextRef = useRef<string>('');
  const interimTextRef = useRef<string>('');
  const asrUnsupportedRef = useRef<boolean>(false);
  const recorderStopResolverRef = useRef<((blob: Blob | null) => void) | null>(null);
  const audioPreviewUrlRef = useRef<string | null>(null);
  const stopGuideTtsRef = useRef<(() => void) | null>(null);

  const chosenClass = classes.find((c) => c.id === chosenClassId) || null;
  const classStudents = useMemo(
    () => students.filter((s) => s.classId === chosenClassId),
    [students, chosenClassId]
  );
  const chosenStudent = students.find((s) => s.id === chosenStudentId) || null;

  const activeLanguageObj =
    SUPPORTED_LANGUAGES.find((l) => l.code === chosenLanguage) || SUPPORTED_LANGUAGES[0];

  // Strictly filter passages by selected assessment language so passage & language always match
  const languageMatchedPassages = useMemo(
    () => passages.filter((p) => p.language === chosenLanguage),
    [passages, chosenLanguage]
  );

  const filteredPassages = useMemo(() => {
    return languageMatchedPassages.filter(
      (p) => passageGradeFilter === 'all' || p.grade === Number(passageGradeFilter)
    );
  }, [languageMatchedPassages, passageGradeFilter]);

  const chosenPassage =
    languageMatchedPassages.find((p) => p.id === chosenPassageId) ||
    filteredPassages[0] ||
    languageMatchedPassages[0] ||
    null;

  // Keep chosenPassageId synced whenever language changes
  useEffect(() => {
    if (languageMatchedPassages.length > 0) {
      const stillValid = languageMatchedPassages.some((p) => p.id === chosenPassageId);
      if (!stillValid) {
        setChosenPassageId(languageMatchedPassages[0].id);
      }
    }
  }, [languageMatchedPassages, chosenPassageId]);

  useEffect(() => {
    recordingStateRef.current = recordingState;
  }, [recordingState]);

  useEffect(() => {
    audioPreviewUrlRef.current = audioPreviewUrl;
  }, [audioPreviewUrl]);

  // Sync assessment target student if initiated from a student card
  useEffect(() => {
    if (!assessmentTargetStudentId) return;
    const stu = students.find((s) => s.id === assessmentTargetStudentId);
    if (stu) {
      setChosenClassId(stu.classId);
      setChosenStudentId(stu.id);
      setChosenLanguage(stu.preferredLanguage);
    }
  }, [assessmentTargetStudentId, students]);

  // Keep chosenLanguage synced with top-bar Assessment Language selector before Step 4
  useEffect(() => {
    if (!assessmentTargetStudentId && step <= 3) {
      setChosenLanguage(settings.defaultAssessmentLanguage);
    }
  }, [settings.defaultAssessmentLanguage, assessmentTargetStudentId, step]);

  useEffect(() => {
    return () => {
      stopGuideTtsRef.current?.();
      stopAllMediaImmediate();
      if (audioPreviewUrlRef.current) URL.revokeObjectURL(audioPreviewUrlRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stopSpeechAndTimers = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    analyserRef.current = null;
    setWaveformLevels(Array(28).fill(8));
  };

  const stopAllMediaImmediate = () => {
    stopSpeechAndTimers();
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
  };

  const stopMediaAndGetBlob = (): Promise<Blob | null> => {
    stopSpeechAndTimers();
    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== 'inactive') {
      return new Promise<Blob | null>((resolve) => {
        let settled = false;
        const finish = (b: Blob | null) => {
          if (settled) return;
          settled = true;
          recorderStopResolverRef.current = null;
          if (mediaStreamRef.current) {
            mediaStreamRef.current.getTracks().forEach((t) => t.stop());
            mediaStreamRef.current = null;
          }
          resolve(b);
        };
        recorderStopResolverRef.current = finish;
        window.setTimeout(() => {
          if (!settled) {
            const fallbackBlob =
              audioChunksRef.current.length > 0
                ? new Blob(audioChunksRef.current, {
                    type: rec.mimeType || 'audio/webm',
                  })
                : null;
            if (fallbackBlob) setAudioBlob(fallbackBlob);
            finish(fallbackBlob);
          }
        }, 1500);
        try {
          if (typeof rec.requestData === 'function') {
            rec.requestData();
          }
        } catch {
          // ignore
        }
        try {
          rec.stop();
        } catch {
          finish(null);
        }
      });
    }

    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    return Promise.resolve(audioBlob);
  };

  const commitInterimTranscript = (): string => {
    const pending = interimTextRef.current.trim();
    if (!pending) return recognizedTextRef.current.trim();
    const merged = `${recognizedTextRef.current} ${pending}`.trim();
    recognizedTextRef.current = merged;
    interimTextRef.current = '';
    setRecognizedText(merged);
    setInterimText('');
    return merged;
  };

  const runAiTranscription = async (blob: Blob): Promise<string> => {
    if (!blob || blob.size === 0) return '';
    setIsTranscribing(true);
    setAnalysisError(null);
    setAsrStatusNote(
      `Transcribing recorded ${activeLanguageObj.name} (${chosenLanguage}) audio with AI voice engine...`
    );

    const res = await transcribeRecordedAudio(blob, chosenLanguage, activeLanguageObj.name);
    setIsTranscribing(false);

    if (res.error) {
      setAsrStatusNote(
        `AI voice transcription note: ${res.error}. You can still edit the transcript manually or retry.`
      );
      return '';
    }

    if (!res.transcript) {
      setAsrStatusNote(
        `No clear ${activeLanguageObj.name} speech was detected in the recording. Please retry closer to the microphone or enter the transcript manually.`
      );
      return '';
    }

    recognizedTextRef.current = res.transcript;
    interimTextRef.current = '';
    setRecognizedText(res.transcript);
    setInterimText('');
    setAsrUnsupportedForLang(false);
    setAsrStatusNote(
      `Captured ${activeLanguageObj.name} (${chosenLanguage}) speech from recorded audio.`
    );
    return res.transcript;
  };

  const startWaveformLoop = () => {
    const analyser = analyserRef.current;
    if (!analyser) return;
    const dataArray = new Uint8Array(analyser.frequencyBinCount);

    const tick = () => {
      if (recordingStateRef.current === 'recording') {
        analyser.getByteFrequencyData(dataArray);
        const bars: number[] = [];
        const stepSize = Math.max(1, Math.floor(dataArray.length / 28));
        for (let i = 0; i < 28; i++) {
          const val = dataArray[i * stepSize] || 0;
          bars.push(Math.max(8, Math.min(100, Math.round((val / 255) * 100))));
        }
        setWaveformLevels(bars);
      } else {
        setWaveformLevels(Array(28).fill(8));
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  const startSpeechRecognition = () => {
    asrUnsupportedRef.current = false;
    setAsrUnsupportedForLang(false);
    const w = window as unknown as Record<string, new () => BrowserSpeechRecognition>;
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechRec) {
      asrUnsupportedRef.current = true;
      setAsrUnsupportedForLang(true);
      setAsrStatusNote(
        `Live browser speech preview is unavailable for ${activeLanguageObj.name} (${chosenLanguage}). Recording your microphone audio — AI transcription will run automatically when you stop.`
      );
      return;
    }

    try {
      const rec = new SpeechRec();
      // Strictly use the selected language code; never silently switch to Hindi or another language
      rec.lang = chosenLanguage;
      rec.continuous = true;
      rec.interimResults = true;

      rec.onresult = (event: SpeechRecognitionEvent) => {
        let finalChunk = '';
        let interimChunk = '';
        const newMetas: AsrWordMeta[] = [];

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          const alt = res[0];
          if (res.isFinal) {
            finalChunk += ` ${alt.transcript}`;
            alt.transcript
              .trim()
              .split(/\s+/)
              .forEach((word) => {
                if (word) newMetas.push({ word, confidence: alt.confidence || 0.85 });
              });
          } else {
            interimChunk += ` ${alt.transcript}`;
          }
        }

        if (finalChunk.trim()) {
          const updated = `${recognizedTextRef.current} ${finalChunk}`.trim();
          recognizedTextRef.current = updated;
          setRecognizedText(updated);
          setWordConfidences((prev) => [...prev, ...newMetas]);
        }
        const trimmedInterim = interimChunk.trim();
        interimTextRef.current = trimmedInterim;
        setInterimText(trimmedInterim);
      };

      rec.onerror = (ev: { error: string }) => {
        if (ev.error === 'language-not-supported' || ev.error === 'service-not-allowed') {
          asrUnsupportedRef.current = true;
          setAsrUnsupportedForLang(true);
          setAsrStatusNote(
            `${activeLanguageObj.name} (${chosenLanguage}) live browser preview is unsupported here. Audio recording continues — AI transcription will run automatically when you stop.`
          );
          try {
            rec.onend = null;
            rec.stop();
          } catch {
            // ignore
          }
        } else if (ev.error === 'not-allowed') {
          asrUnsupportedRef.current = true;
          setAsrStatusNote(
            'Browser live speech permission was blocked. Microphone audio continues recording — AI transcription will run when you stop.'
          );
        } else if (ev.error === 'network') {
          asrUnsupportedRef.current = true;
          setAsrStatusNote(
            'Browser live speech service unreachable. Microphone audio continues recording — AI transcription will run when you stop.'
          );
        } else if (ev.error !== 'no-speech' && ev.error !== 'aborted') {
          setAsrStatusNote(
            `Live preview reported "${ev.error}" for ${chosenLanguage}. Audio recording continues and AI transcription will capture speech on stop.`
          );
        }
      };

      rec.onend = () => {
        // Commit any lingering interim words before restarting speech recognition
        commitInterimTranscript();
        if (recordingStateRef.current === 'recording' && !asrUnsupportedRef.current) {
          try {
            rec.start();
          } catch {
            // ignore restart race
          }
        }
      };

      rec.start();
      recognitionRef.current = rec;
      setAsrStatusNote(
        `Recording ${activeLanguageObj.name} (${chosenLanguage}) voice & listening...`
      );
    } catch {
      asrUnsupportedRef.current = true;
      setAsrUnsupportedForLang(true);
      setAsrStatusNote(
        `Recording ${activeLanguageObj.name} (${chosenLanguage}) microphone audio — AI transcription will run automatically when you stop.`
      );
    }
  };

  const handleStartRecording = async () => {
    stopGuideTtsRef.current?.();
    setMicPermissionError(null);
    setAsrStatusNote(null);
    setAsrUnsupportedForLang(false);
    asrUnsupportedRef.current = false;
    setAnalysisError(null);
    setIsDemoTranscript(false);
    setIsTranscribing(false);
    recognizedTextRef.current = '';
    interimTextRef.current = '';
    setRecognizedText('');
    setInterimText('');
    setWordConfidences([]);
    setAudioBlob(null);
    if (audioPreviewUrlRef.current) {
      URL.revokeObjectURL(audioPreviewUrlRef.current);
      setAudioPreviewUrl(null);
    }
    setElapsedSeconds(0);
    audioChunksRef.current = [];

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setMicPermissionError(
        'Your browser does not support microphone capture (MediaRecorder API). Please use Chrome/Edge over HTTPS or test the workflow using Demonstration Mode below.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      mediaStreamRef.current = stream;

      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioCtx();
        if (ctx.state === 'suspended') {
          await ctx.resume();
        }
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 128;
        source.connect(analyser);
        audioCtxRef.current = ctx;
        analyserRef.current = analyser;
      } catch {
        // waveform fallback
      }

      const preferredTypes = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/ogg;codecs=opus',
      ];
      const supportedMime =
        typeof MediaRecorder.isTypeSupported === 'function'
          ? preferredTypes.find((t) => MediaRecorder.isTypeSupported(t))
          : undefined;
      const recorder = supportedMime
        ? new MediaRecorder(stream, { mimeType: supportedMime })
        : new MediaRecorder(stream);

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          audioChunksRef.current.push(e.data);
        }
      };
      recorder.onstop = () => {
        const blob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || supportedMime || 'audio/webm',
        });
        setAudioBlob(blob);
        if (blob.size > 0) {
          const url = URL.createObjectURL(blob);
          setAudioPreviewUrl((prev) => {
            if (prev) URL.revokeObjectURL(prev);
            return url;
          });
        }
        recorderStopResolverRef.current?.(blob);
      };

      recorder.start(250);
      mediaRecorderRef.current = recorder;
      setRecordingState('recording');
      recordingStateRef.current = 'recording';

      timerRef.current = window.setInterval(() => {
        setElapsedSeconds((s) => s + 1);
      }, 1000);

      startWaveformLoop();
      startSpeechRecognition();
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setMicPermissionError(
          'Microphone permission was denied. Please allow microphone access in your browser address bar, or use Demonstration Mode below.'
        );
      } else {
        setMicPermissionError(
          'No active microphone detected or permission could not be granted. You can retry or use Demonstration Mode below.'
        );
      }
    }
  };

  const handlePauseRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.pause();
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
    }
    commitInterimTranscript();
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setRecordingState('paused');
    recordingStateRef.current = 'paused';
  };

  const handleResumeRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'paused') {
      mediaRecorderRef.current.resume();
    }
    setRecordingState('recording');
    recordingStateRef.current = 'recording';
    timerRef.current = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    startSpeechRecognition();
  };

  const handleStopRecording = async () => {
    const capturedLive = commitInterimTranscript();
    setRecordingState('stopped');
    recordingStateRef.current = 'stopped';

    const finalizedBlob = await stopMediaAndGetBlob();
    if (!capturedLive && finalizedBlob && finalizedBlob.size > 0) {
      await runAiTranscription(finalizedBlob);
    }
  };

  const handleRetryRecording = () => {
    stopAllMediaImmediate();
    setRecordingState('idle');
    recordingStateRef.current = 'idle';
    setElapsedSeconds(0);
    recognizedTextRef.current = '';
    interimTextRef.current = '';
    asrUnsupportedRef.current = false;
    setRecognizedText('');
    setInterimText('');
    setWordConfidences([]);
    setAudioBlob(null);
    if (audioPreviewUrlRef.current) {
      URL.revokeObjectURL(audioPreviewUrlRef.current);
      setAudioPreviewUrl(null);
    }
    setIsDemoTranscript(false);
    setIsTranscribing(false);
    setAsrUnsupportedForLang(false);
    setAsrStatusNote(null);
    setAnalysisError(null);
  };

  const handleUseDemoTranscript = (demoIndex: number) => {
    if (!chosenPassage) return;
    stopAllMediaImmediate();
    const demo = chosenPassage.demoTranscripts[demoIndex] || chosenPassage.demoTranscripts[0];
    if (!demo) return;
    setIsDemoTranscript(true);
    setIsTranscribing(false);
    recognizedTextRef.current = demo.transcript;
    interimTextRef.current = '';
    setRecognizedText(demo.transcript);
    setInterimText('');
    setElapsedSeconds(demo.durationSeconds);
    setAudioBlob(null);
    if (audioPreviewUrlRef.current) {
      URL.revokeObjectURL(audioPreviewUrlRef.current);
      setAudioPreviewUrl(null);
    }
    setRecordingState('stopped');
    recordingStateRef.current = 'stopped';
    setAsrStatusNote(`Loaded Demonstration Transcript (${activeLanguageObj.name}): "${demo.label}"`);
  };

  const handleProceedToAnalysis = async () => {
    if (!chosenPassage) return;
    let finalTranscript = commitInterimTranscript();
    if (!finalTranscript && audioBlob && audioBlob.size > 0) {
      finalTranscript = await runAiTranscription(audioBlob);
    }
    if (!finalTranscript && (!audioBlob || audioBlob.size === 0)) {
      setAnalysisError(
        'No speech or recording was captured. Please record the student reading aloud or select a Demonstration Transcript.'
      );
      return;
    }

    setIsAnalyzing(true);
    setAnalysisError(null);

    const tokens = alignPassageAndTranscript(
      chosenPassage.text,
      finalTranscript,
      isDemoTranscript ? undefined : wordConfidences,
      chosenLanguage
    );
    setEditableTranscript(finalTranscript);
    setReviewTokens(tokens);

    const acoustics = isDemoTranscript
      ? createUnavailableAcousticMetrics(
          settings.pauseThresholdMs,
          'Demonstration transcript mode — live microphone audio was not recorded.'
        )
      : await analyzeRecordedAudioBlob(audioBlob, settings.pauseThresholdMs);

    setAcousticMetrics(acoustics);
    setIsAnalyzing(false);
    setStep(7);
  };

  const handleRealignEditedTranscript = () => {
    if (!chosenPassage) return;
    const tokens = alignPassageAndTranscript(
      chosenPassage.text,
      editableTranscript,
      undefined,
      chosenLanguage
    );
    setReviewTokens(tokens);
  };

  const handleTeacherTokenOverride = (tokenId: string, newStatus: WordMatchStatus) => {
    setReviewTokens((prev) =>
      prev.map((t) =>
        t.id === tokenId
          ? {
              ...t,
              status: newStatus,
              teacherReviewed: true,
              pronunciationFlag:
                newStatus === 'correct' ? undefined : t.pronunciationFlag,
            }
          : t
      )
    );
  };

  const liveReviewMetrics = useMemo(() => {
    return computeAssessmentMetrics(reviewTokens, Math.max(elapsedSeconds, 10));
  }, [reviewTokens, elapsedSeconds]);

  const handleFinalizeAndSave = async () => {
    if (!chosenStudent || !chosenClass || !chosenPassage) return;
    setIsSaving(true);

    const assessment: ReadingAssessment = {
      id: `asm-${Date.now()}`,
      studentId: chosenStudent.id,
      classId: chosenClass.id,
      passageId: chosenPassage.id,
      passageTitle: chosenPassage.title,
      grade: chosenPassage.grade,
      language: chosenLanguage,
      date: new Date().toISOString(),
      durationSeconds: Math.max(elapsedSeconds, 10),
      originalText: chosenPassage.text,
      recognizedTranscript: editableTranscript.trim(),
      isDemoMode: isDemoTranscript,
      hasAudioRecording: Boolean(audioBlob && audioBlob.size > 0),
      wordTokens: reviewTokens,
      ...liveReviewMetrics,
      acousticMetrics,
      syncStatus: 'Saved Locally',
    };

    await saveNewAssessment(assessment, audioBlob);
    setIsSaving(false);
    openAssessmentReport(assessment.id);
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60)
      .toString()
      .padStart(2, '0');
    const s = (sec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const stepLabels = [
    '1. Class',
    '2. Student',
    '3. Language',
    '4. Passage',
    '5. Child Guide',
    '6. Record',
    '7. AI Review',
  ];

  const getTokenStyle = (status: WordMatchStatus) => {
    switch (status) {
      case 'correct':
        return 'bg-[#DCFCE7]/70 dark:bg-emerald-950/50 text-[#15803D] dark:text-emerald-300 border-[#86EFAC] dark:border-emerald-800';
      case 'skipped':
        return 'bg-[#FEE2E2]/80 dark:bg-rose-950/50 text-[#B91C1C] dark:text-rose-300 border-[#FCA5A5] dark:border-rose-800 line-through';
      case 'substituted':
        return 'bg-[#FEF3C7]/85 dark:bg-orange-950/50 text-[#B45309] dark:text-orange-300 border-[#FCD34D] dark:border-orange-800';
      case 'additional':
        return 'bg-[#EEF2FF] dark:bg-indigo-950/50 text-[#4338CA] dark:text-indigo-300 border-[#C7D2FE] dark:border-indigo-800';
      case 'uncertain':
        return 'bg-[#FEF3C7]/60 dark:bg-amber-950/50 text-[#92400E] dark:text-amber-300 border-[#FDE68A] dark:border-amber-800';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#172033] dark:text-white">
            Voice Reading Assessment
          </h1>
          <p className="mt-1 text-sm text-[#64748B] dark:text-slate-400">
            Select language &amp; passage, guide the child to read aloud, and review AI word alignment.
          </p>
        </div>
      </div>

      {/* Stepper Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto rounded-2xl border border-[#E8EDF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-2 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        {stepLabels.map((label, idx) => {
          const stepNum = (idx + 1) as Step;
          const isActive = step === stepNum;
          const isCompleted = step > stepNum;
          return (
            <button
              key={label}
              type="button"
              disabled={stepNum > step && stepNum !== 7}
              onClick={() => {
                if (stepNum < step) setStep(stepNum);
              }}
              className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                isActive
                  ? 'bg-[#0D9488] text-white'
                  : isCompleted
                    ? 'bg-[#CCFBF1]/70 dark:bg-teal-950/60 text-[#0F766E] dark:text-teal-300 hover:bg-[#CCFBF1] cursor-pointer'
                    : 'text-[#64748B]/70 dark:text-slate-600'
              }`}
            >
              {isCompleted && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* STEP 1: Select Class */}
      {step === 1 && (
        <section className="rounded-2xl border border-[#E8EDF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <h2 className="font-display text-lg font-semibold text-[#172033] dark:text-white">
            Step 1: Select Class
          </h2>
          <p className="mt-1 text-sm text-[#64748B] dark:text-slate-400">
            Choose the classroom for this reading assessment session.
          </p>

          {classes.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-[#E8EDF2] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800/40 p-8 text-center text-sm text-[#64748B] dark:text-slate-400">
              No classes found. Please create a class first.
            </div>
          ) : (
            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {classes.map((cls) => {
                const count = students.filter((s) => s.classId === cls.id).length;
                const isSelected = chosenClassId === cls.id;
                return (
                  <button
                    key={cls.id}
                    type="button"
                    onClick={() => {
                      setChosenClassId(cls.id);
                      const firstStu = students.find((s) => s.classId === cls.id);
                      setChosenStudentId(firstStu?.id ?? '');
                    }}
                    className={`rounded-xl border p-5 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-[#0D9488] bg-[#CCFBF1]/35 dark:bg-teal-950/30 ring-1 ring-[#0D9488]'
                        : 'border-[#E8EDF2] dark:border-slate-800 bg-[#F8FAFC]/60 dark:bg-slate-800/30 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-white'
                    }`}
                  >
                    <div className="text-xs text-[#64748B] dark:text-slate-400">
                      Grade {cls.grade} · Section {cls.section}
                    </div>
                    <div className="mt-1 font-display text-lg font-semibold text-[#172033] dark:text-white">
                      {cls.name}
                    </div>
                    <div className="mt-2 text-xs text-[#64748B] dark:text-slate-400">
                      {count} students · {cls.teacherName}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          <div className="mt-6 flex justify-end">
            <button
              type="button"
              disabled={!chosenClassId}
              onClick={() => setStep(2)}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0D9488] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0F766E] disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>Continue to Student</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </section>
      )}

      {/* STEP 2: Select Student */}
      {step === 2 && (
        <section className="rounded-2xl border border-[#E8EDF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <h2 className="font-display text-lg font-semibold text-[#172033] dark:text-white">
            Step 2: Select Student ({chosenClass?.name})
          </h2>
          <p className="mt-1 text-sm text-[#64748B] dark:text-slate-400">
            Pick the child who will read aloud. Their preferred reading language will be pre-selected.
          </p>

          {classStudents.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-[#E8EDF2] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800/40 p-8 text-center text-sm text-[#64748B] dark:text-slate-400">
              No students registered in this class yet.
            </div>
          ) : (
            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {classStudents.map((stu) => {
                const isSelected = chosenStudentId === stu.id;
                const stuLang = SUPPORTED_LANGUAGES.find(
                  (l) => l.code === stu.preferredLanguage
                );
                return (
                  <button
                    key={stu.id}
                    type="button"
                    onClick={() => {
                      setChosenStudentId(stu.id);
                      setChosenLanguage(stu.preferredLanguage);
                    }}
                    className={`rounded-xl border p-4 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-[#0D9488] bg-[#CCFBF1]/35 dark:bg-teal-950/30 ring-1 ring-[#0D9488]'
                        : 'border-[#E8EDF2] dark:border-slate-800 bg-[#F8FAFC]/60 dark:bg-slate-800/30 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#172033] dark:text-white">
                        {stu.name}
                      </span>
                      <span className="font-mono-num text-xs text-[#64748B] dark:text-slate-500">
                        {stu.studentCode}
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-[#64748B] dark:text-slate-400">
                      Grade {stu.grade} · {stuLang?.name ?? stu.preferredLanguage} (
                      <span className="font-indic">{stuLang?.nativeName}</span>)
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          <div className="mt-6 flex justify-between">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="inline-flex items-center gap-2 rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-sm font-medium text-[#172033] dark:text-slate-200 hover:bg-[#F8FAFC] dark:hover:bg-slate-700 cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back</span>
            </button>
            <button
              type="button"
              disabled={!chosenStudentId}
              onClick={() => setStep(3)}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0D9488] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0F766E] disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>Continue to Language</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </section>
      )}

      {/* STEP 3: Select Assessment Language (13 Indian Languages) */}
      {step === 3 && (
        <section className="rounded-2xl border border-[#E8EDF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#172033] dark:text-white">
                Step 3: Select Assessment Language
              </h2>
              <p className="mt-1 text-sm text-[#64748B] dark:text-slate-400">
                Choose the reading language for {chosenStudent?.name}. Passages and speech recognition will match this selection.
              </p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {SUPPORTED_LANGUAGES.map((lang) => {
              const isSelected = chosenLanguage === lang.code;
              const passageCount = passages.filter((p) => p.language === lang.code).length;
              return (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => {
                    setChosenLanguage(lang.code);
                    setPassageGradeFilter('all');
                  }}
                  className={`rounded-xl border p-4 text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-[#0D9488] bg-[#CCFBF1]/35 dark:bg-teal-950/30 ring-1 ring-[#0D9488]'
                      : 'border-[#E8EDF2] dark:border-slate-800 bg-[#F8FAFC]/60 dark:bg-slate-800/30 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#172033] dark:text-white">
                      {lang.name}{' '}
                      <span className="font-indic font-normal text-[#64748B] dark:text-slate-300">
                        ({lang.nativeName})
                      </span>
                    </span>
                    <span className="font-mono-num text-[11px] text-[#64748B] dark:text-slate-400">
                      {lang.code}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-[#64748B] dark:text-slate-400">
                    Script: {lang.scriptName} · {passageCount}{' '}
                    {passageCount === 1 ? 'passage' : 'passages'}
                  </div>
                  <p className="mt-1.5 text-[11px] text-[#64748B] dark:text-slate-400">
                    {lang.asrSupportNote}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="mt-6 flex justify-between">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="inline-flex items-center gap-2 rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-sm font-medium text-[#172033] dark:text-slate-200 hover:bg-[#F8FAFC] dark:hover:bg-slate-700 cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back</span>
            </button>
            <button
              type="button"
              onClick={() => setStep(4)}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0D9488] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0F766E] cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>Continue to Select Passage</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </section>
      )}

      {/* STEP 4: Select Reading Passage (Strictly Filtered by Language) */}
      {step === 4 && (
        <section className="rounded-2xl border border-[#E8EDF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#172033] dark:text-white">
                Step 4: Select {activeLanguageObj.name} Reading Passage
              </h2>
              <p className="mt-1 text-sm text-[#64748B] dark:text-slate-400">
                Showing passages in <span className="font-indic font-medium">{activeLanguageObj.nativeName}</span> ({activeLanguageObj.code}) for {chosenStudent?.name}.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setEditingCustomPassage(null);
                  setShowCustomModal(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] px-3.5 py-2 text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <BookPlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add Custom Phrase / Passage</span>
              </button>

              <div className="flex items-center gap-1 rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 p-1">
                {['all', '1', '2', '3', '4', '5'].map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setPassageGradeFilter(g)}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-medium cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                      passageGradeFilter === g
                        ? 'bg-white dark:bg-slate-700 text-[#0F766E] dark:text-white shadow-[0_1px_2px_rgba(15,23,42,0.06)]'
                        : 'text-[#64748B] dark:text-slate-400 hover:text-[#172033] dark:hover:text-white'
                    }`}
                  >
                    {g === 'all' ? 'All' : `Gr ${g}`}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {filteredPassages.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-[#E8EDF2] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800/40 p-8 text-center text-sm text-[#64748B] dark:text-slate-400">
              No passages for Grade {passageGradeFilter} in {activeLanguageObj.name} — switch grade filter to &quot;All&quot; or add your own custom phrase above.
            </div>
          ) : (
            <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
              {filteredPassages.map((p) => {
                const isSelected = chosenPassage?.id === p.id;
                return (
                  <div
                    key={p.id}
                    onClick={() => setChosenPassageId(p.id)}
                    dir={activeLanguageObj.rtl ? 'rtl' : 'ltr'}
                    className={`rounded-xl border p-5 transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-[#0D9488] bg-[#CCFBF1]/35 dark:bg-teal-950/30 ring-1 ring-[#0D9488]'
                        : 'border-[#E8EDF2] dark:border-slate-800 bg-[#F8FAFC]/60 dark:bg-slate-800/30 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-white'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2" dir="ltr">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#64748B] dark:text-slate-400">
                          {p.isCustom && (
                            <span className="rounded-md bg-[#CCFBF1] dark:bg-teal-950/70 px-1.5 py-0.5 text-[10px] font-semibold text-[#0F766E] dark:text-teal-300">
                              Custom{p.createdByRole === 'student' ? ' (Student)' : ''}
                            </span>
                          )}
                          <span>
                            Grade {p.grade} · {p.difficulty} · {p.wordCount} words · ~{p.estimatedSeconds}s
                          </span>
                        </div>
                        <h3 className="mt-1 font-indic text-lg font-semibold text-[#172033] dark:text-white">
                          {p.title}
                        </h3>
                        <div className="text-xs text-[#64748B] dark:text-slate-400">
                          {p.titleEn}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {p.isCustom && (
                          <>
                            <button
                              type="button"
                              aria-label={`Edit ${p.title}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingCustomPassage(p);
                                setShowCustomModal(true);
                              }}
                              className="rounded-lg border border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-800 p-1.5 text-[#64748B] hover:text-[#0D9488] hover:border-[#0D9488]/40 cursor-pointer"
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
                              className="rounded-lg border border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-800 p-1.5 text-[#64748B] hover:text-[#EF4444] hover:border-red-200 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPreviewPassage(p);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-[#172033] dark:text-slate-200 hover:bg-[#F8FAFC] dark:hover:bg-slate-700 cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Preview</span>
                        </button>
                      </div>
                    </div>

                    <p className="mt-3 line-clamp-2 font-indic text-sm leading-relaxed text-[#172033]/85 dark:text-slate-300">
                      {p.text}
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          <div className="mt-6 flex justify-between">
            <button
              type="button"
              onClick={() => setStep(3)}
              className="inline-flex items-center gap-2 rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-sm font-medium text-[#172033] dark:text-slate-200 hover:bg-[#F8FAFC] dark:hover:bg-slate-700 cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back</span>
            </button>
            <button
              type="button"
              disabled={!chosenPassage}
              onClick={() => setStep(5)}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0D9488] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0F766E] disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>Ready for Child Mode</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </section>
      )}

      {/* STEP 5: Distraction-Free Language-Aware Child Instructions */}
      {step === 5 && (
        <section className="mx-auto max-w-2xl rounded-2xl border border-[#E8EDF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center shadow-[0_1px_2px_rgba(15,23,42,0.04)] sm:p-12">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#CCFBF1]/75 dark:bg-teal-950/60 text-[#0D9488] dark:text-teal-400">
            <Volume2 className="h-8 w-8" aria-hidden="true" />
          </div>

          <div className="mt-4 text-xs font-medium text-[#64748B] dark:text-slate-400">
            {chosenStudent?.name} · {activeLanguageObj.name} ({activeLanguageObj.nativeName}) ·{' '}
            <span className="font-indic">{chosenPassage?.title}</span>
          </div>

          <div dir={activeLanguageObj.rtl ? 'rtl' : 'ltr'}>
            <h2 className="mt-4 font-indic text-2xl font-semibold leading-snug text-[#172033] dark:text-white sm:text-3xl">
              {activeLanguageObj.childGreeting}
            </h2>
            <p className="mt-3 font-indic text-lg text-[#64748B] dark:text-slate-300 sm:text-xl">
              {activeLanguageObj.childInstruction}
            </p>
          </div>

          <div className="mt-4 flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (isPlayingGuide) {
                  stopGuideTtsRef.current?.();
                  setIsPlayingGuide(false);
                  return;
                }
                setGuideAudioError(null);
                setIsPlayingGuide(true);
                stopGuideTtsRef.current = speakParentMessage(
                  `${activeLanguageObj.childGreeting} ${activeLanguageObj.childInstruction}`,
                  chosenLanguage,
                  settings.speechRate,
                  () => setIsPlayingGuide(false),
                  (msg) => {
                    setGuideAudioError(msg);
                    setIsPlayingGuide(false);
                  }
                );
              }}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                isPlayingGuide
                  ? 'border-[#FCA5A5] bg-[#FEE2E2]/80 text-[#B91C1C] dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300'
                  : 'border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-800 text-[#172033] dark:text-slate-300 hover:bg-[#F8FAFC] dark:hover:bg-slate-700'
              }`}
            >
              {isPlayingGuide ? (
                <>
                  <Square className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Stop Instructions Audio</span>
                </>
              ) : (
                <>
                  <Volume2 className="h-3.5 w-3.5 text-[#0D9488] dark:text-teal-400" aria-hidden="true" />
                  <span>Play Instructions Aloud</span>
                </>
              )}
            </button>
            {guideAudioError && (
              <p className="text-xs text-[#B45309] dark:text-amber-300">{guideAudioError}</p>
            )}
          </div>

          <div className="mx-auto mt-6 max-w-md rounded-xl border border-[#E8EDF2] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/50 p-4 text-left text-xs text-[#64748B] dark:text-slate-300">
            <div className="font-semibold text-[#172033] dark:text-white">
              Simple Microphone Guide:
            </div>
            <ul className="mt-1.5 list-disc space-y-1 pl-5">
              <li>Sit in a quiet spot ~25 cm from the microphone.</li>
              <li>Read comfortably at your natural pace.</li>
              <li>Tap Start Reading when ready.</li>
            </ul>
          </div>

          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <button
              type="button"
              onClick={() => setStep(4)}
              className="rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-800 px-5 py-3 text-sm font-medium text-[#172033] dark:text-slate-200 hover:bg-[#F8FAFC] dark:hover:bg-slate-700 cursor-pointer"
            >
              Change Passage
            </button>
            <button
              type="button"
              onClick={() => {
                handleRetryRecording();
                setStep(6);
              }}
              className="inline-flex items-center gap-2.5 rounded-xl bg-[#0D9488] px-8 py-4 text-base font-semibold text-white shadow-sm transition-colors hover:bg-[#0F766E] cursor-pointer"
            >
              <Mic className="h-5 w-5" aria-hidden="true" />
              <span>Start Reading</span>
            </button>
          </div>
        </section>
      )}

      {/* STEP 6: Distraction-Free Student Voice Recording Screen */}
      {step === 6 && chosenPassage && (
        <section className="space-y-6">
          <div className="rounded-2xl border border-[#E8EDF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)] sm:p-10">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8EDF2] dark:border-slate-800 pb-4">
              <div>
                <span className="text-xs text-[#64748B] dark:text-slate-400">
                  {activeLanguageObj.name} ({chosenLanguage}) · Reading Aloud
                </span>
                <h2 className="font-display text-lg font-semibold text-[#172033] dark:text-white">
                  {chosenStudent?.name} ·{' '}
                  <span className="font-indic">{chosenPassage.title}</span>
                </h2>
              </div>

              <div className="flex items-center gap-2 rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 px-3 py-1.5 font-mono-num text-sm font-semibold text-[#172033] dark:text-white">
                {recordingState === 'recording' && (
                  <span className="h-2.5 w-2.5 rounded-full bg-[#EF4444]" aria-label="Recording active" />
                )}
                <span>{formatTimer(elapsedSeconds)}</span>
              </div>
            </div>

            {/* Clean, Large, Distraction-Free Passage Typography */}
            <div
              dir={activeLanguageObj.rtl ? 'rtl' : 'ltr'}
              className="my-8 rounded-2xl border border-[#E8EDF2] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950/60 p-6 sm:p-8"
            >
              <p className="font-indic text-2xl leading-[2.1] tracking-wide text-[#172033] dark:text-slate-100 sm:text-3xl sm:leading-[2.2]">
                {chosenPassage.text}
              </p>
            </div>

            {/* Waveform Bars */}
            <div className="mb-6 flex h-14 items-center justify-center gap-1 rounded-xl border border-[#E8EDF2] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/40 px-4">
              {waveformLevels.map((lvl, i) => (
                <div
                  key={i}
                  className={`w-1.5 rounded-full transition-all duration-75 ${
                    recordingState === 'recording'
                      ? 'bg-[#0D9488] dark:bg-teal-400'
                      : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                  style={{ height: `${Math.max(12, lvl * 0.44)}px` }}
                />
              ))}
            </div>

            {micPermissionError && (
              <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-[#FCA5A5] dark:border-rose-900/60 bg-[#FEE2E2]/70 dark:bg-rose-950/40 p-3.5 text-xs text-[#B91C1C] dark:text-rose-300">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                <div>{micPermissionError}</div>
              </div>
            )}

            {asrStatusNote && (
              <div
                className={`mb-4 flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
                  asrUnsupportedForLang
                    ? 'border-[#FDE68A] dark:border-amber-900/60 bg-[#FEF3C7]/70 dark:bg-amber-950/40 text-[#92400E] dark:text-amber-300'
                    : 'border-[#E8EDF2] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800/60 text-[#64748B] dark:text-slate-300'
                }`}
              >
                <Info className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{asrStatusNote}</span>
              </div>
            )}

            {/* Prominent Microphone Controls */}
            <div className="flex flex-wrap items-center justify-center gap-3">
              {recordingState === 'idle' && (
                <button
                  type="button"
                  onClick={handleStartRecording}
                  className="inline-flex items-center gap-2.5 rounded-xl bg-[#0D9488] px-7 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-[#0F766E] cursor-pointer"
                >
                  <Mic className="h-5 w-5" aria-hidden="true" />
                  <span>Start Microphone Recording</span>
                </button>
              )}

              {recordingState === 'recording' && (
                <>
                  <button
                    type="button"
                    onClick={handlePauseRecording}
                    className="inline-flex items-center gap-2 rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-800 px-5 py-3 text-sm font-semibold text-[#172033] dark:text-slate-100 hover:bg-[#F8FAFC] dark:hover:bg-slate-700 cursor-pointer"
                  >
                    <Pause className="h-4 w-4 text-[#F59E0B]" aria-hidden="true" />
                    <span>Pause</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleStopRecording}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#EF4444] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-red-600 cursor-pointer"
                  >
                    <Square className="h-4 w-4" aria-hidden="true" />
                    <span>Stop Reading</span>
                  </button>
                </>
              )}

              {recordingState === 'paused' && (
                <>
                  <button
                    type="button"
                    onClick={handleResumeRecording}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#0D9488] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#0F766E] cursor-pointer"
                  >
                    <Play className="h-4 w-4" aria-hidden="true" />
                    <span>Resume</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleStopRecording}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#EF4444] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-red-600 cursor-pointer"
                  >
                    <Square className="h-4 w-4" aria-hidden="true" />
                    <span>Stop</span>
                  </button>
                </>
              )}

              {recordingState === 'stopped' && (
                <button
                  type="button"
                  onClick={handleRetryRecording}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2.5 text-sm font-medium text-[#172033] dark:text-slate-200 hover:bg-[#F8FAFC] dark:hover:bg-slate-700 cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  <span>Retry Recording</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  stopAllMediaImmediate();
                  setStep(5);
                }}
                className="rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2.5 text-sm font-medium text-[#64748B] dark:text-slate-300 hover:bg-[#F8FAFC] dark:hover:bg-slate-700 cursor-pointer"
              >
                Cancel
              </button>
            </div>

            {(audioPreviewUrl || recognizedText || interimText || isTranscribing || recordingState === 'stopped') && (
              <div className="mt-6 space-y-4 border-t border-[#E8EDF2] dark:border-slate-800 pt-5">
                {audioPreviewUrl && (
                  <div>
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[#64748B] dark:text-slate-400">
                        Recorded Audio (Stored Locally)
                      </span>
                      {audioBlob && audioBlob.size > 0 && !isDemoTranscript && (
                        <button
                          type="button"
                          disabled={isTranscribing}
                          onClick={() => void runAiTranscription(audioBlob)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#C7D2FE] dark:border-indigo-800 bg-[#EEF2FF] dark:bg-indigo-950/50 px-2.5 py-1 text-xs font-medium text-[#4338CA] dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 disabled:opacity-50 cursor-pointer"
                        >
                          {isTranscribing ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          <span>
                            {isTranscribing
                              ? 'Transcribing...'
                              : recognizedText.trim()
                                ? 'Re-transcribe Audio (AI)'
                                : 'Transcribe Recorded Voice (AI)'}
                          </span>
                        </button>
                      )}
                    </div>
                    <audio controls src={audioPreviewUrl} className="w-full" />
                  </div>
                )}

                {isTranscribing && (
                  <div className="flex items-center gap-2 rounded-xl border border-[#C7D2FE] dark:border-indigo-900 bg-[#EEF2FF]/70 dark:bg-indigo-950/40 px-3.5 py-2.5 text-xs text-[#4338CA] dark:text-indigo-200">
                    <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
                    <span>
                      Capturing spoken {activeLanguageObj.name} ({chosenLanguage}) words from recorded audio...
                    </span>
                  </div>
                )}

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#64748B] dark:text-slate-400">
                    {isDemoTranscript
                      ? `Demonstration Transcript (${activeLanguageObj.name})`
                      : `Recognized ${activeLanguageObj.name} Transcript (Editable before alignment)`}
                  </label>
                  <textarea
                    rows={3}
                    dir={activeLanguageObj.rtl ? 'rtl' : 'ltr'}
                    value={recognizedText + (interimText ? ` ${interimText}` : '')}
                    onChange={(e) => {
                      recognizedTextRef.current = e.target.value;
                      interimTextRef.current = '';
                      setRecognizedText(e.target.value);
                      setInterimText('');
                    }}
                    placeholder={`Recognized ${activeLanguageObj.name} words will appear here during or right after recording...`}
                    className="w-full rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-800 p-3 font-indic text-base text-[#172033] dark:text-white focus:border-[#0D9488] focus:outline-none"
                  />
                </div>

                {analysisError && (
                  <p className="text-xs text-[#EF4444] dark:text-rose-400">{analysisError}</p>
                )}

                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={isAnalyzing || isTranscribing}
                    onClick={handleProceedToAnalysis}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#0D9488] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0F766E] disabled:opacity-50 cursor-pointer"
                  >
                    <span>
                      {isTranscribing
                        ? 'Transcribing Audio...'
                        : isAnalyzing
                          ? 'Analysing Speech & Audio...'
                          : 'Analyse Reading Performance'}
                    </span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Demonstration Mode Box */}
          <div className="rounded-2xl border border-[#E8EDF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-sm font-semibold text-[#172033] dark:text-white">
                  Demonstration Mode ({activeLanguageObj.name} Sample Transcripts)
                </h3>
                <p className="text-xs text-[#64748B] dark:text-slate-400">
                  Test word-level alignment in {activeLanguageObj.name} without microphone hardware. Labeled as simulated input in reports.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {chosenPassage.demoTranscripts.map((demo, idx) => (
                  <button
                    key={demo.label}
                    type="button"
                    onClick={() => handleUseDemoTranscript(idx)}
                    className="rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-[#172033] dark:text-slate-200 hover:border-[#0D9488] hover:bg-[#CCFBF1]/45 dark:hover:bg-teal-950/50 cursor-pointer transition-colors"
                  >
                    {demo.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* STEP 7: AI Word-Level Analysis & Teacher Review */}
      {step === 7 && chosenPassage && (
        <section className="space-y-6">
          <div className="rounded-2xl border border-[#E8EDF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
            <div className="flex flex-col gap-4 border-b border-[#E8EDF2] dark:border-slate-800 pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="text-xs text-[#64748B] dark:text-slate-400">
                  {chosenStudent?.name} · {activeLanguageObj.name} ({chosenLanguage}) · Grade{' '}
                  {chosenPassage.grade} ·{' '}
                  {isDemoTranscript ? 'Demonstration Transcript' : 'Live Microphone Recording'}
                </div>
                <h2 className="mt-0.5 font-display text-xl font-semibold text-[#172033] dark:text-white">
                  AI Word-Level Analysis &amp; Teacher Review
                </h2>
              </div>

              <button
                type="button"
                disabled={isSaving}
                onClick={handleFinalizeAndSave}
                className="inline-flex items-center gap-2 rounded-xl bg-[#0D9488] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0F766E] cursor-pointer whitespace-nowrap shrink-0"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>{isSaving ? 'Saving...' : 'Save Assessment & Open Report'}</span>
              </button>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              <div className="rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800/60 p-3.5">
                <div className="text-xs text-[#64748B] dark:text-slate-400">Accuracy</div>
                <div className="mt-1 font-mono-num text-2xl font-semibold text-[#0D9488] dark:text-teal-400">
                  {liveReviewMetrics.accuracy}%
                </div>
              </div>
              <div className="rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800/60 p-3.5">
                <div className="text-xs text-[#64748B] dark:text-slate-400">Speed</div>
                <div className="mt-1 font-mono-num text-2xl font-semibold text-[#172033] dark:text-white">
                  {liveReviewMetrics.cwpm}{' '}
                  <span className="text-xs font-normal text-[#64748B] dark:text-slate-400">CWPM</span>
                </div>
              </div>
              <div className="rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800/60 p-3.5">
                <div className="text-xs text-[#64748B] dark:text-slate-400">Skipped</div>
                <div className="mt-1 font-mono-num text-2xl font-semibold text-[#EF4444] dark:text-rose-400">
                  {liveReviewMetrics.skippedWords}
                </div>
              </div>
              <div className="rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800/60 p-3.5">
                <div className="text-xs text-[#64748B] dark:text-slate-400">Substituted</div>
                <div className="mt-1 font-mono-num text-2xl font-semibold text-[#F59E0B] dark:text-orange-400">
                  {liveReviewMetrics.substitutedWords}
                </div>
              </div>
              <div className="col-span-2 sm:col-span-1 rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800/60 p-3.5">
                <div className="text-xs text-[#64748B] dark:text-slate-400">Uncertain / Extra</div>
                <div className="mt-1 font-mono-num text-2xl font-semibold text-[#6366F1] dark:text-indigo-400">
                  {liveReviewMetrics.uncertainWords} / {liveReviewMetrics.additionalWords}
                </div>
              </div>
            </div>

            <div className="mt-6">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#172033] dark:text-white">
                  Word-Level Alignment (Click uncertain words to confirm)
                </h3>
                <div className="flex flex-wrap items-center gap-3 text-xs text-[#64748B] dark:text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-xs bg-[#16A34A]" /> Correct
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-xs bg-[#EF4444]" /> Skipped
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-xs bg-[#F59E0B]" /> Substituted
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-xs bg-[#6366F1]" /> Additional
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-xs bg-amber-400" /> Uncertain
                  </span>
                </div>
              </div>

              <div
                dir={activeLanguageObj.rtl ? 'rtl' : 'ltr'}
                className="flex flex-wrap gap-2 rounded-xl border border-[#E8EDF2] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950/60 p-5"
              >
                {reviewTokens.map((tok) => (
                  <div
                    key={tok.id}
                    className={`rounded-xl border px-2.5 py-1.5 font-indic text-lg ${getTokenStyle(
                      tok.status
                    )}`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span>{tok.expectedWord || tok.spokenWord}</span>
                      {tok.status === 'substituted' && tok.spokenWord && (
                        <span className="text-xs opacity-80">
                          ({tok.spokenWord})
                        </span>
                      )}
                      {tok.status === 'additional' && (
                        <span className="text-xs opacity-80">(extra)</span>
                      )}
                    </div>
                    {tok.status === 'uncertain' && (
                      <div className="mt-1 flex items-center gap-1 text-[11px] font-sans" dir="ltr">
                        <button
                          type="button"
                          onClick={() => handleTeacherTokenOverride(tok.id, 'correct')}
                          className="rounded bg-[#16A34A] px-1.5 py-0.5 text-white hover:bg-green-700 cursor-pointer"
                        >
                          Mark Correct
                        </button>
                        <button
                          type="button"
                          onClick={() => handleTeacherTokenOverride(tok.id, 'substituted')}
                          className="rounded bg-[#F59E0B] px-1.5 py-0.5 text-white hover:bg-amber-600 cursor-pointer"
                        >
                          Substituted
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-6 rounded-xl border border-[#E8EDF2] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/50 p-4">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-[#172033] dark:text-slate-300">
                  Edit Recognized Transcript Before Finalising
                </label>
                <button
                  type="button"
                  onClick={handleRealignEditedTranscript}
                  className="rounded-lg border border-[#E8EDF2] dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-1 text-xs font-medium text-[#172033] dark:text-slate-200 hover:bg-[#F8FAFC] dark:hover:bg-slate-800 cursor-pointer"
                >
                  Re-run Alignment
                </button>
              </div>
              <textarea
                rows={2}
                dir={activeLanguageObj.rtl ? 'rtl' : 'ltr'}
                value={editableTranscript}
                onChange={(e) => setEditableTranscript(e.target.value)}
                className="mt-2 w-full rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 font-indic text-sm text-[#172033] dark:text-white focus:border-[#0D9488] focus:outline-none"
              />
            </div>

            <div className="mt-6 rounded-xl border border-[#E8EDF2] dark:border-slate-800 bg-[#F8FAFC]/60 dark:bg-slate-800/30 p-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#172033] dark:text-white">
                  Acoustic &amp; Fluency Layer
                </h3>
                <span className="text-xs text-[#64748B] dark:text-slate-400">
                  {acousticMetrics.analysisMode === 'actual-audio'
                    ? 'Measured from recorded audio'
                    : 'Unavailable (Demonstration / Text Input)'}
                </span>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                <div className="text-[#64748B] dark:text-slate-400">
                  Long Pauses:{' '}
                  <span className="font-mono-num font-semibold text-[#172033] dark:text-white">
                    {acousticMetrics.pauseCount !== null
                      ? acousticMetrics.pauseCount
                      : 'Unavailable'}
                  </span>
                </div>
                <div className="text-[#64748B] dark:text-slate-400">
                  Speaking Ratio:{' '}
                  <span className="font-mono-num font-semibold text-[#172033] dark:text-white">
                    {acousticMetrics.speakingRatioPercent !== null
                      ? `${acousticMetrics.speakingRatioPercent}%`
                      : 'Unavailable'}
                  </span>
                </div>
                <div className="text-[#64748B] dark:text-slate-400">
                  Rhythm:{' '}
                  <span className="font-semibold text-[#172033] dark:text-white">
                    {acousticMetrics.rhythmConsistency}
                  </span>
                </div>
                <div className="text-[#64748B] dark:text-slate-400">
                  Hesitations:{' '}
                  <span className="font-mono-num font-semibold text-[#172033] dark:text-white">
                    {acousticMetrics.hesitationCount !== null
                      ? acousticMetrics.hesitationCount
                      : 'Unavailable'}
                  </span>
                </div>
              </div>
              <p className="mt-2 text-xs text-[#64748B] dark:text-slate-400">
                {acousticMetrics.prosodyNote}
              </p>
              <p className="mt-1 text-xs text-[#0F766E] dark:text-teal-400">
                {acousticMetrics.accentFairnessNote}
              </p>
            </div>
          </div>
        </section>
      )}

      {previewPassage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[1px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-2xl border border-[#E8EDF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-lg">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-xs text-[#64748B] dark:text-slate-400">
                  Grade {previewPassage.grade} · {previewPassage.difficulty} ·{' '}
                  {previewPassage.wordCount} words
                </div>
                <h3 className="mt-1 font-indic text-xl font-semibold text-[#172033] dark:text-white">
                  {previewPassage.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewPassage(null)}
                className="rounded-lg p-1 text-[#64748B] hover:bg-[#F8FAFC] dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <p
              dir={activeLanguageObj.rtl ? 'rtl' : 'ltr'}
              className="mt-4 rounded-xl border border-[#E8EDF2] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950 p-4 font-indic text-lg leading-loose text-[#172033] dark:text-slate-100"
            >
              {previewPassage.text}
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPreviewPassage(null)}
                className="rounded-xl border border-[#E8EDF2] dark:border-slate-700 px-4 py-2 text-xs font-medium text-[#172033] dark:text-slate-200 hover:bg-[#F8FAFC] dark:hover:bg-slate-800 cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  setChosenPassageId(previewPassage.id);
                  setPreviewPassage(null);
                }}
                className="rounded-xl bg-[#0D9488] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0F766E] cursor-pointer"
              >
                Select This Passage
              </button>
            </div>
          </div>
        </div>
      )}
      <CustomPassageModal
        isOpen={showCustomModal}
        initialLanguage={chosenLanguage}
        initialGrade={((chosenStudent?.grade || chosenClass?.grade || 2) as GradeLevel)}
        editingPassage={editingCustomPassage}
        roleMode="teacher"
        onClose={() => {
          setShowCustomModal(false);
          setEditingCustomPassage(null);
        }}
        onSaved={(saved) => {
          setChosenLanguage(saved.language);
          setPassageGradeFilter('all');
          setChosenPassageId(saved.id);
        }}
      />
    </div>
  );
};
