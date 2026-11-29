const SOUND_PREF_KEY = 'readsaathi_sound_effects_enabled';
const MIN_WORD_CHIME_GAP_MS = 320;

let sharedCtx: AudioContext | null = null;
let lastWordChimeAt = 0;

export function isSoundEffectsEnabled(): boolean {
  try {
    const raw = localStorage.getItem(SOUND_PREF_KEY);
    if (raw === null) return true;
    return raw === 'true';
  } catch {
    return true;
  }
}

export function setSoundEffectsEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(SOUND_PREF_KEY, enabled ? 'true' : 'false');
  } catch {
    // ignore storage errors
  }
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;

  if (!sharedCtx || sharedCtx.state === 'closed') {
    sharedCtx = new AudioCtx();
  }
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffsetSec: number,
  durationSec: number,
  peakGain: number,
  type: OscillatorType = 'sine',
  glideToFreq?: number
): void {
  const now = ctx.currentTime + startOffsetSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (glideToFreq && glideToFreq > 0) {
    osc.frequency.exponentialRampToValueAtTime(glideToFreq, now + durationSec * 0.65);
  }

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(peakGain, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

/**
 * Subtle, encouraging marimba-like ding when a student reads a word correctly.
 * Throttled so rapid live ASR recognition updates never overlap noisily.
 */
export function playCorrectWordChime(): void {
  if (!isSoundEffectsEnabled()) return;

  const nowMs = Date.now();
  if (nowMs - lastWordChimeAt < MIN_WORD_CHIME_GAP_MS) return;
  lastWordChimeAt = nowMs;

  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    // Soft ascending interval (D5 -> A5) with gentle volume
    playTone(ctx, 587.33, 0, 0.11, 0.042, 'sine', 880);
    playTone(ctx, 1174.66, 0.015, 0.09, 0.012, 'triangle');
  } catch {
    // Ignore audio synthesis restrictions safely
  }
}

/**
 * Warm ascending 4-note chime when a student completes an assessment or practice set.
 */
export function playAssessmentCompleteChime(): void {
  if (!isSoundEffectsEnabled()) return;

  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    // Gentle C major ascending bell arpeggio: C5 -> E5 -> G5 -> C6
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const offset = idx * 0.095;
      const duration = idx === notes.length - 1 ? 0.42 : 0.24;
      const gain = idx === notes.length - 1 ? 0.062 : 0.048;
      playTone(ctx, freq, offset, duration, gain, 'sine');
      playTone(ctx, freq * 2, offset, duration * 0.7, gain * 0.22, 'triangle');
    });
  } catch {
    // Ignore audio synthesis restrictions safely
  }
}
