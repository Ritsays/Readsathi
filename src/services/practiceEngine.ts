import {
  DifficultyLevel,
  PracticeSession,
  ReadingAssessment,
  ReadingPassage,
  Student,
} from '../types';
import { isComplexWordForLanguage } from './hindiNlp';

export interface PracticeRecommendation {
  studentId: string;
  focusTitle: string;
  focusReason: string;
  recommendedDifficulty: DifficultyLevel;
  estimatedMinutes: number;
  targetWords: {
    word: string;
    syllableHint: string;
    reason: string;
  }[];
  recommendedPassage: ReadingPassage | null;
  strategyTip: string;
}

function splitSyllableHint(word: string): string {
  if (word.length <= 3) return word;
  const mid = Math.ceil(word.length / 2);
  return `${word.slice(0, mid)} · ${word.slice(mid)}`;
}

export function generatePracticeRecommendation(
  student: Student,
  assessments: ReadingAssessment[],
  practiceSessions: PracticeSession[],
  passages: ReadingPassage[]
): PracticeRecommendation {
  const studentAssessments = assessments
    .filter((a) => a.studentId === student.id)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const latest = studentAssessments[0];
  const studentPractice = practiceSessions.filter((p) => p.studentId === student.id);
  const masteredWords = new Set(
    studentPractice.filter((p) => p.scorePercent >= 85).flatMap((p) => p.completedWords)
  );

  const skippedWords: string[] = [];
  const substitutedWords: string[] = [];
  const uncertainWords: string[] = [];

  studentAssessments.forEach((a) => {
    a.wordTokens.forEach((t) => {
      if (!t.expectedWord) return;
      if (masteredWords.has(t.expectedWord)) return;
      if (t.status === 'skipped') skippedWords.push(t.expectedWord);
      if (t.status === 'substituted') substitutedWords.push(t.expectedWord);
      if (t.status === 'uncertain' || t.pronunciationFlag) uncertainWords.push(t.expectedWord);
    });
  });

  const longSkipped = skippedWords.filter((w) =>
    isComplexWordForLanguage(w, latest?.language || student.preferredLanguage)
  );

  let focusTitle = 'Foundational Word & Fluency Practice';
  let focusReason =
    'No completed reading assessments yet — start with grade-level familiar words to build confidence.';
  let strategyTip =
    'Point beneath each word with a finger and read one short sentence aloud together before solo reading.';
  let recommendedDifficulty: DifficultyLevel = 'Easy';
  let estimatedMinutes = 8;

  if (latest) {
    if (longSkipped.length >= 2 || (latest.skippedWords >= 3 && longSkipped.length >= 1)) {
      focusTitle = 'Long & Conjunct Word Decoding';
      focusReason = `Frequently skips longer or multi-syllable words (e.g., ${Array.from(
        new Set(longSkipped)
      )
        .slice(0, 3)
        .join(', ')}).`;
      strategyTip =
        'Break long words into two smaller sound parts, listen to the model pronunciation, and clap each syllable.';
      recommendedDifficulty = latest.accuracy >= 70 ? 'Medium' : 'Easy';
      estimatedMinutes = 10;
    } else if (substitutedWords.length >= 2 || latest.substitutedWords >= 2) {
      focusTitle = 'Visual Word Recognition & Repeated Reading';
      focusReason = `Substitutes visually similar words (${Array.from(new Set(substitutedWords))
        .slice(0, 3)
        .join(', ')}).`;
      strategyTip =
        'Practise contrasting word pairs and re-read the same short passage twice at a calm pace.';
      recommendedDifficulty = 'Easy';
      estimatedMinutes = 10;
    } else if (latest.accuracy >= 80 && latest.cwpm < 36) {
      focusTitle = 'Timed Fluency & Pacing Drills';
      focusReason = `Reads accurately (${latest.accuracy}%), but reading speed is steady-slow (${latest.cwpm} CWPM).`;
      strategyTip =
        'Use short 30-second repeated reading sprints on familiar stories to build automatic word recognition.';
      recommendedDifficulty = 'Medium';
      estimatedMinutes = 7;
    } else if (uncertainWords.length >= 2) {
      focusTitle = 'Targeted Phonics & Vowel Sound Review';
      focusReason = `Pronunciation or vowel variations flagged for review on words like ${Array.from(
        new Set(uncertainWords)
      )
        .slice(0, 3)
        .join(', ')}.`;
      strategyTip =
        'Listen carefully to short vs. long vowel sounds without rushing.';
      recommendedDifficulty = 'Medium';
      estimatedMinutes = 8;
    } else {
      focusTitle = 'Expressive Reading & Next-Level Passage';
      focusReason = `Strong performance (${latest.accuracy}% accuracy, ${latest.cwpm} CWPM). Ready for expressive phrasing.`;
      strategyTip =
        'Practise pausing naturally at sentence boundaries and reading dialogue with expression.';
      recommendedDifficulty = latest.accuracy >= 90 ? 'Challenging' : 'Medium';
      estimatedMinutes = 8;
    }
  }

  const langPassages = passages.filter(
    (p) => p.language === student.preferredLanguage
  );
  const gradePassages = langPassages.filter((p) => p.grade === student.grade);
  const recommendedPassage =
    gradePassages.find((p) => p.difficulty === recommendedDifficulty) ||
    gradePassages[0] ||
    langPassages[0] ||
    passages[0] ||
    null;

  const candidateWords = Array.from(
    new Set([...longSkipped, ...substitutedWords, ...uncertainWords])
  );
  const passageSampleWords = recommendedPassage
    ? recommendedPassage.text
        .replace(/[।॥۔،؟.,!?]/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length >= 4)
        .slice(0, 6)
    : ['सुबह', 'पौधों', 'तैयार'];

  const finalWords = (candidateWords.length > 0 ? candidateWords : passageSampleWords).slice(
    0,
    6
  );

  const targetWords = finalWords.map((word) => ({
    word,
    syllableHint: splitSyllableHint(word),
    reason: longSkipped.includes(word)
      ? 'Skipped long/complex word'
      : substitutedWords.includes(word)
        ? 'Substituted during reading'
        : uncertainWords.includes(word)
          ? 'Pronunciation / vowel check'
          : 'Core passage vocabulary',
  }));

  return {
    studentId: student.id,
    focusTitle,
    focusReason,
    recommendedDifficulty,
    estimatedMinutes,
    targetWords,
    recommendedPassage,
    strategyTip,
  };
}
