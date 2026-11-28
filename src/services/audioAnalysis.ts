import { AcousticFluencyMetrics } from '../types';

const DEFAULT_ACCENT_NOTE =
  'Regional Hindi dialects and pronunciation variations are not penalized as reading errors. Flagged words are marked for teacher review.';

/**
 * Analyzes an actual recorded audio Blob using the Web Audio API (decodeAudioData).
 * Measures real RMS energy frames, silence gaps (> threshold), and speaking ratio.
 * Never fabricates acoustic values if audio cannot be decoded.
 */
export async function analyzeRecordedAudioBlob(
  blob: Blob | null,
  pauseThresholdMs = 850
): Promise<AcousticFluencyMetrics> {
  if (!blob || blob.size === 0) {
    return createUnavailableAcousticMetrics(
      pauseThresholdMs,
      'No microphone audio blob captured (Demonstration transcript or text-only input).'
    );
  }

  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) {
      return createUnavailableAcousticMetrics(
        pauseThresholdMs,
        'Web Audio API unavailable in this browser.'
      );
    }

    const ctx = new AudioCtx();
    const arrayBuffer = await blob.arrayBuffer();
    const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
    const channelData = audioBuffer.getChannelData(0);
    const sampleRate = audioBuffer.sampleRate;
    await ctx.close();

    // Frame size: 50ms windows
    const frameSize = Math.floor(sampleRate * 0.05);
    const totalFrames = Math.floor(channelData.length / frameSize);
    if (totalFrames < 4) {
      return createUnavailableAcousticMetrics(
        pauseThresholdMs,
        'Recording too short to measure acoustic rhythm.'
      );
    }

    const frameRms: number[] = [];
    for (let f = 0; f < totalFrames; f++) {
      let sumSq = 0;
      const start = f * frameSize;
      for (let i = 0; i < frameSize; i++) {
        const sample = channelData[start + i];
        sumSq += sample * sample;
      }
      frameRms.push(Math.sqrt(sumSq / frameSize));
    }

    // Dynamic noise floor estimation (15th percentile RMS)
    const sorted = [...frameRms].sort((a, b) => a - b);
    const noiseFloor = sorted[Math.floor(sorted.length * 0.15)] || 0.005;
    const speechThreshold = Math.max(noiseFloor * 2.4, 0.015);

    let activeSpeechFrames = 0;
    let currentSilenceFrames = 0;
    let pauseCount = 0;
    let longestPauseMs = 0;
    let hesitationCount = 0;
    let speechStarted = false;

    const pauseFramesThreshold = Math.ceil(pauseThresholdMs / 50);
    const hesitationFramesThreshold = Math.ceil(450 / 50);

    const segmentLengths: number[] = [];
    let currentSpeechRun = 0;

    for (let f = 0; f < totalFrames; f++) {
      const isSpeech = frameRms[f] >= speechThreshold;
      if (isSpeech) {
        speechStarted = true;
        activeSpeechFrames += 1;
        currentSpeechRun += 1;
        if (currentSilenceFrames >= pauseFramesThreshold) {
          pauseCount += 1;
          const pauseMs = currentSilenceFrames * 50;
          if (pauseMs > longestPauseMs) longestPauseMs = pauseMs;
        } else if (currentSilenceFrames >= hesitationFramesThreshold) {
          hesitationCount += 1;
        }
        currentSilenceFrames = 0;
      } else if (speechStarted) {
        currentSilenceFrames += 1;
        if (currentSpeechRun > 0) {
          segmentLengths.push(currentSpeechRun);
          currentSpeechRun = 0;
        }
      }
    }

    const speakingRatioPercent = Math.round((activeSpeechFrames / totalFrames) * 100);

    // Measure rhythm consistency from variance in speech burst lengths
    let rhythmConsistency: AcousticFluencyMetrics['rhythmConsistency'] = 'Steady';
    if (pauseCount >= 4 || speakingRatioPercent < 35) {
      rhythmConsistency = 'Fragmented';
    } else if (pauseCount >= 2 || hesitationCount >= 3) {
      rhythmConsistency = 'Variable';
    }

    // Measure energy variance across speech frames for prosody/intonation expression
    const speechEnergies = frameRms.filter((r) => r >= speechThreshold);
    const meanEnergy =
      speechEnergies.reduce((acc, v) => acc + v, 0) / Math.max(speechEnergies.length, 1);
    const energyStd = Math.sqrt(
      speechEnergies.reduce((acc, v) => acc + (v - meanEnergy) ** 2, 0) /
        Math.max(speechEnergies.length, 1)
    );
    const cv = meanEnergy > 0 ? energyStd / meanEnergy : 0;

    const prosodyNote =
      cv > 0.55
        ? 'Noticeable vocal energy modulation detected around phrases (expressive reading).'
        : cv > 0.3
          ? 'Moderate vocal inflection across sentences.'
          : 'Relatively flat vocal energy — encourage pausing at पूर्ण विराम (।) and sentence expression.';

    return {
      analysisMode: 'actual-audio',
      pauseCount,
      longPauseThresholdMs: pauseThresholdMs,
      longestPauseMs: longestPauseMs > 0 ? longestPauseMs : null,
      speakingRatioPercent,
      rhythmConsistency,
      hesitationCount,
      prosodyNote,
      accentFairnessNote: DEFAULT_ACCENT_NOTE,
    };
  } catch {
    return createUnavailableAcousticMetrics(
      pauseThresholdMs,
      'Could not decode audio container for acoustic waveform inspection.'
    );
  }
}

export function createUnavailableAcousticMetrics(
  pauseThresholdMs = 850,
  reason = 'Acoustic timing requires a live microphone recording.'
): AcousticFluencyMetrics {
  return {
    analysisMode: 'unavailable',
    pauseCount: null,
    longPauseThresholdMs: pauseThresholdMs,
    longestPauseMs: null,
    speakingRatioPercent: null,
    rhythmConsistency: 'Unavailable',
    hesitationCount: null,
    prosodyNote: reason,
    accentFairnessNote: DEFAULT_ACCENT_NOTE,
  };
}
