import React, { useEffect, useRef, useState } from 'react';
import { Loader2, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { fetchAssessmentAudioBlob, getAuthToken } from '../../services/apiAuth';
import { getAudioRecording } from '../../services/storage';

interface AudioReadingPlayerProps {
  assessmentId: string;
  hasAudioRecording?: boolean;
  localBlob?: Blob | null;
  fallbackDurationSeconds?: number;
  title?: string;
  variant?: 'student' | 'teacher';
}

function formatClock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const whole = Math.floor(seconds);
  const mins = Math.floor(whole / 60);
  const secs = whole % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export const AudioReadingPlayer: React.FC<AudioReadingPlayerProps> = ({
  assessmentId,
  hasAudioRecording = false,
  localBlob = null,
  fallbackDurationSeconds = 0,
  title = 'Listen to My Reading',
  variant = 'student',
}) => {
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [unavailableMsg, setUnavailableMsg] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(fallbackDurationSeconds || 0);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [sourceLabel, setSourceLabel] = useState<string>('');

  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;

    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(fallbackDurationSeconds || 0);
    setAudioUrl(null);
    setUnavailableMsg(null);
    setSourceLabel('');

    const loadAudio = async () => {
      if (localBlob && localBlob.size > 0) {
        createdUrl = URL.createObjectURL(localBlob);
        if (active) {
          setAudioUrl(createdUrl);
          setSourceLabel('Recorded just now');
        } else {
          URL.revokeObjectURL(createdUrl);
        }
        return;
      }

      if (!hasAudioRecording) {
        if (active) {
          setUnavailableMsg('No voice recording was saved for this session (text or demo reading).');
        }
        return;
      }

      setLoading(true);
      try {
        // 1. Try local IndexedDB first for fast offline-ready playback
        const idbBlob = await getAudioRecording(assessmentId);
        if (active && idbBlob && idbBlob.size > 0) {
          createdUrl = URL.createObjectURL(idbBlob);
          setAudioUrl(createdUrl);
          setSourceLabel('Saved recording');
          setLoading(false);
          return;
        }

        // 2. Otherwise stream securely with Bearer token from authenticated server route
        if (getAuthToken()) {
          const remote = await fetchAssessmentAudioBlob(assessmentId);
          if (!active) return;
          if (remote.blob && remote.blob.size > 0) {
            createdUrl = URL.createObjectURL(remote.blob);
            setAudioUrl(createdUrl);
            setSourceLabel('Private classroom recording');
            setLoading(false);
            return;
          }
          if (remote.status === 403) {
            setUnavailableMsg(remote.error || 'Access restricted to authorized student or teacher.');
            setLoading(false);
            return;
          }
        }

        if (active) {
          setUnavailableMsg('Audio file unavailable on this device.');
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadAudio();

    return () => {
      active = false;
      if (audioRef.current) {
        audioRef.current.pause();
      }
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [assessmentId, hasAudioRecording, localBlob, fallbackDurationSeconds]);

  const togglePlay = async () => {
    const el = audioRef.current;
    if (!el || !audioUrl) return;
    if (isPlaying) {
      el.pause();
      setIsPlaying(false);
    } else {
      try {
        el.playbackRate = playbackRate;
        await el.play();
        setIsPlaying(true);
      } catch {
        setUnavailableMsg('Browser could not play this audio format.');
        setIsPlaying(false);
      }
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextTime = Number(e.target.value);
    setCurrentTime(nextTime);
    if (audioRef.current) {
      audioRef.current.currentTime = nextTime;
    }
  };

  const cycleRate = () => {
    const nextRate = playbackRate === 1 ? 0.85 : 1;
    setPlaybackRate(nextRate);
    if (audioRef.current) {
      audioRef.current.playbackRate = nextRate;
    }
  };

  const isStudent = variant === 'student';

  if (loading) {
    return (
      <div
        className={`flex items-center gap-3 rounded-2xl border p-4 ${
          isStudent
            ? 'border-[#C7D2FE] dark:border-[#2C3A47] bg-[#EEF2FF]/60 dark:bg-[#1C242C]'
            : 'border-[#E8EDF2] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800/60'
        }`}
      >
        <Loader2 className="h-5 w-5 animate-spin text-[#0D9488] dark:text-[#4DB6AC]" aria-hidden="true" />
        <span className="text-xs font-medium text-[#64748B] dark:text-[#CBCAC4]">
          Loading reading recording...
        </span>
      </div>
    );
  }

  if (!audioUrl) {
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-[#E8EDF2] dark:border-[#2C3036] bg-[#F8FAFC] dark:bg-[#23262A] p-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white border border-[#E8EDF2] dark:bg-[#2D3138] dark:border-slate-700 text-[#64748B] dark:text-[#9398A0]">
          <VolumeX className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <div className="text-xs font-semibold text-[#172033] dark:text-[#ECEBE6]">{title}</div>
          <p className="mt-0.5 text-xs text-[#64748B] dark:text-[#9398A0]">
            {unavailableMsg || 'No audio recording stored for this reading.'}
          </p>
        </div>
      </div>
    );
  }

  const effectiveDuration = duration > 0 ? duration : Math.max(currentTime, 1);

  return (
    <div
      className={`rounded-2xl border p-4 ${
        isStudent
          ? 'border-[#C7D2FE] dark:border-[#294540] bg-[#EEF2FF]/50 dark:bg-[#192826]'
          : 'border-[#E8EDF2] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800/60'
      }`}
    >
      <audio
        ref={audioRef}
        src={audioUrl}
        preload="metadata"
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) setDuration(d);
        }}
        onTimeUpdate={(e) => {
          setCurrentTime(e.currentTarget.currentTime);
        }}
        onEnded={() => {
          setIsPlaying(false);
          setCurrentTime(0);
        }}
      />

      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <Volume2
            className={`h-4 w-4 ${
              isStudent ? 'text-[#6366F1] dark:text-[#4DB6AC]' : 'text-[#0D9488] dark:text-teal-400'
            }`}
            aria-hidden="true"
          />
          <span className="text-xs font-semibold text-[#172033] dark:text-[#ECEBE6]">{title}</span>
        </div>
        <div className="flex items-center gap-2 text-[11px] text-[#64748B] dark:text-[#9398A0]">
          {sourceLabel && <span>{sourceLabel}</span>}
          <button
            type="button"
            onClick={cycleRate}
            aria-label="Toggle playback speed"
            className="min-h-[32px] rounded-lg border border-[#E8EDF2] dark:border-[#363B42] bg-white dark:bg-[#1B1D20] px-2.5 py-1 font-mono-num text-[11px] font-semibold text-[#172033] dark:text-[#ECEBE6] hover:bg-[#F8FAFC] cursor-pointer"
          >
            {playbackRate}x
          </button>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => void togglePlay()}
          aria-label={isPlaying ? 'Pause reading recording' : 'Play reading recording'}
          className={`btn-tactile flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white cursor-pointer transition-colors ${
            isStudent
              ? 'bg-[#6366F1] hover:bg-[#4F46E5] dark:bg-[#1E7A70]'
              : 'bg-[#0D9488] hover:bg-[#0F766E]'
          }`}
        >
          {isPlaying ? (
            <Pause className="h-5 w-5 fill-current" aria-hidden="true" />
          ) : (
            <Play className="h-5 w-5 fill-current ml-0.5" aria-hidden="true" />
          )}
        </button>

        <div className="flex-1 min-w-0">
          <input
            type="range"
            min={0}
            max={effectiveDuration}
            step={0.1}
            value={Math.min(currentTime, effectiveDuration)}
            onChange={handleSeek}
            aria-label="Seek reading audio"
            className={`w-full h-2 cursor-pointer ${
              isStudent ? 'accent-[#6366F1]' : 'accent-[#0D9488]'
            } dark:accent-[#4DB6AC]`}
          />
          <div className="mt-1 flex items-center justify-between font-mono-num text-[11px] text-[#64748B] dark:text-[#9CA1AA]">
            <span>{formatClock(currentTime)}</span>
            <span>{formatClock(duration)}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
