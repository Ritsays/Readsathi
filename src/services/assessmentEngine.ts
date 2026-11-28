import {
  AcousticFluencyMetrics,
  LanguageCode,
  ReadingAssessment,
  WordAnalysisToken,
  WordMatchStatus,
} from '../types';
import {
  areWordsCloseForLanguage,
  isComplexWordForLanguage,
  tokenizeWordsForLanguage,
} from './hindiNlp';

export interface AsrWordMeta {
  word: string;
  confidence?: number;
  startTimeMs?: number;
  endTimeMs?: number;
}

/**
 * Language-aware Needleman-Wunsch / Levenshtein word alignment between
 * the reference passage and recognized transcript.
 */
export function alignPassageAndTranscript(
  originalText: string,
  recognizedTranscript: string,
  wordConfidences?: AsrWordMeta[],
  language: LanguageCode = 'hi-IN'
): WordAnalysisToken[] {
  const refWords = tokenizeWordsForLanguage(originalText, language);
  const hypWords = tokenizeWordsForLanguage(recognizedTranscript, language);

  const m = refWords.length;
  const n = hypWords.length;

  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  const back: ('match' | 'sub' | 'del' | 'ins')[][] = Array.from({ length: m + 1 }, () =>
    Array(n + 1).fill('match')
  );

  for (let i = 1; i <= m; i++) {
    dp[i][0] = i * 2;
    back[i][0] = 'del';
  }
  for (let j = 1; j <= n; j++) {
    dp[0][j] = j * 2;
    back[0][j] = 'ins';
  }

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const ref = refWords[i - 1];
      const hyp = hypWords[j - 1];
      const isExact = ref === hyp;
      const closeCheck = !isExact
        ? areWordsCloseForLanguage(ref, hyp, language)
        : { isClose: false };

      const subCost = isExact ? 0 : closeCheck.isClose ? 1 : 2.2;
      const matchOrSub = dp[i - 1][j - 1] + subCost;
      const delCost = dp[i - 1][j] + 2;
      const insCost = dp[i][j - 1] + 2;

      if (matchOrSub <= delCost && matchOrSub <= insCost) {
        dp[i][j] = matchOrSub;
        back[i][j] = isExact ? 'match' : 'sub';
      } else if (delCost <= insCost) {
        dp[i][j] = delCost;
        back[i][j] = 'del';
      } else {
        dp[i][j] = insCost;
        back[i][j] = 'ins';
      }
    }
  }

  const tokens: WordAnalysisToken[] = [];
  let i = m;
  let j = n;
  let seq = 0;

  while (i > 0 || j > 0) {
    const step = back[i][j];
    seq += 1;

    if (step === 'match' && i > 0 && j > 0) {
      const meta = wordConfidences?.[j - 1];
      const lowConfidence = meta?.confidence !== undefined && meta.confidence < 0.62;
      tokens.push({
        id: `tok-${i}-${j}-${seq}`,
        expectedWord: refWords[i - 1],
        spokenWord: hypWords[j - 1],
        status: lowConfidence ? 'uncertain' : 'correct',
        confidence: meta?.confidence,
        pronunciationFlag: lowConfidence
          ? 'Low speech-recognition confidence — please verify by listening'
          : undefined,
        startTimeMs: meta?.startTimeMs,
        endTimeMs: meta?.endTimeMs,
      });
      i -= 1;
      j -= 1;
    } else if (step === 'sub' && i > 0 && j > 0) {
      const ref = refWords[i - 1];
      const hyp = hypWords[j - 1];
      const meta = wordConfidences?.[j - 1];
      const closeCheck = areWordsCloseForLanguage(ref, hyp, language);
      const status: WordMatchStatus = closeCheck.isClose ? 'uncertain' : 'substituted';

      tokens.push({
        id: `tok-${i}-${j}-${seq}`,
        expectedWord: ref,
        spokenWord: hyp,
        status,
        confidence: meta?.confidence,
        pronunciationFlag: closeCheck.isClose
          ? closeCheck.reason
          : isComplexWordForLanguage(ref, language)
            ? 'Complex/long word substituted — check syllable decoding'
            : undefined,
        startTimeMs: meta?.startTimeMs,
        endTimeMs: meta?.endTimeMs,
      });
      i -= 1;
      j -= 1;
    } else if (step === 'del' && i > 0) {
      tokens.push({
        id: `tok-${i}-0-${seq}`,
        expectedWord: refWords[i - 1],
        spokenWord: null,
        status: 'skipped',
        pronunciationFlag: isComplexWordForLanguage(refWords[i - 1], language)
          ? 'Long/conjunct word skipped'
          : undefined,
      });
      i -= 1;
    } else if (j > 0) {
      const meta = wordConfidences?.[j - 1];
      tokens.push({
        id: `tok-0-${j}-${seq}`,
        expectedWord: null,
        spokenWord: hypWords[j - 1],
        status: 'additional',
        confidence: meta?.confidence,
        startTimeMs: meta?.startTimeMs,
        endTimeMs: meta?.endTimeMs,
      });
      j -= 1;
    }
  }

  return tokens.reverse();
}

export function computeAssessmentMetrics(
  wordTokens: WordAnalysisToken[],
  durationSeconds: number
) {
  const passageTokens = wordTokens.filter((t) => t.expectedWord !== null);
  const totalPassageWords = passageTokens.length;

  const correctWords = wordTokens.filter((t) => t.status === 'correct').length;
  const skippedWords = wordTokens.filter((t) => t.status === 'skipped').length;
  const substitutedWords = wordTokens.filter((t) => t.status === 'substituted').length;
  const additionalWords = wordTokens.filter((t) => t.status === 'additional').length;
  const uncertainWords = wordTokens.filter((t) => t.status === 'uncertain').length;

  const accuracy =
    totalPassageWords > 0
      ? Math.round((correctWords / totalPassageWords) * 100)
      : 0;

  const durationMinutes = Math.max(durationSeconds / 60, 5 / 60);
  const cwpm = Math.round(correctWords / durationMinutes);

  const difficultWords = Array.from(
    new Set(
      wordTokens
        .filter(
          (t) =>
            t.expectedWord &&
            (t.status === 'skipped' || t.status === 'substituted')
        )
        .map((t) => t.expectedWord as string)
    )
  );

  const pronunciationReviewWords = Array.from(
    new Set(
      wordTokens
        .filter((t) => t.expectedWord && (t.status === 'uncertain' || t.pronunciationFlag))
        .map((t) => t.expectedWord as string)
    )
  );

  return {
    totalPassageWords,
    correctWords,
    skippedWords,
    substitutedWords,
    additionalWords,
    uncertainWords,
    accuracy,
    cwpm,
    difficultWords,
    pronunciationReviewWords,
  };
}

export function buildReadingAssessment(params: {
  id: string;
  studentId: string;
  classId: string;
  passageId: string;
  passageTitle: string;
  grade: ReadingAssessment['grade'];
  language: ReadingAssessment['language'];
  durationSeconds: number;
  originalText: string;
  recognizedTranscript: string;
  isDemoMode: boolean;
  hasAudioRecording: boolean;
  acousticMetrics: AcousticFluencyMetrics;
  wordConfidences?: AsrWordMeta[];
  syncStatus?: ReadingAssessment['syncStatus'];
}): ReadingAssessment {
  const wordTokens = alignPassageAndTranscript(
    params.originalText,
    params.recognizedTranscript,
    params.wordConfidences,
    params.language
  );

  const metrics = computeAssessmentMetrics(wordTokens, params.durationSeconds);

  return {
    id: params.id,
    studentId: params.studentId,
    classId: params.classId,
    passageId: params.passageId,
    passageTitle: params.passageTitle,
    grade: params.grade,
    language: params.language,
    date: new Date().toISOString(),
    durationSeconds: params.durationSeconds,
    originalText: params.originalText,
    recognizedTranscript: params.recognizedTranscript,
    isDemoMode: params.isDemoMode,
    hasAudioRecording: params.hasAudioRecording,
    wordTokens,
    ...metrics,
    acousticMetrics: params.acousticMetrics,
    syncStatus: params.syncStatus ?? 'Saved Locally',
  };
}

export function getReadingStatusFromAccuracy(
  accuracy: number | null
): 'On Track' | 'Needs Practice' | 'Needs Attention' | 'Not Yet Assessed' {
  if (accuracy === null || Number.isNaN(accuracy)) return 'Not Yet Assessed';
  if (accuracy >= 80) return 'On Track';
  if (accuracy >= 65) return 'Needs Practice';
  return 'Needs Attention';
}
