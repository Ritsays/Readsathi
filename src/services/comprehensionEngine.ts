import { ComprehensionQuestion, ComprehensionResponse, LanguageCode } from '../types';
import {
  normalizeTextForLanguage,
  phoneticSkeletonForLanguage,
  tokenizeWordsForLanguage,
} from './hindiNlp';

export function evaluateComprehensionAnswer(
  question: ComprehensionQuestion,
  studentAnswer: string,
  inputMethod: 'voice' | 'text',
  language: LanguageCode = 'hi-IN'
): ComprehensionResponse {
  const questionLabel = question.questionNative || question.questionHi || question.questionEn;
  const cleanAnswer = normalizeTextForLanguage(studentAnswer, language).toLowerCase();
  if (!cleanAnswer) {
    return {
      questionId: question.id,
      questionHi: questionLabel,
      studentAnswer: '',
      inputMethod,
      autoScore: 0,
      teacherStatus: 'Needs Support',
    };
  }

  const answerTokens = tokenizeWordsForLanguage(cleanAnswer, language);
  const answerSkeletons = answerTokens.map((t) => phoneticSkeletonForLanguage(t, language));

  let matchedKeywords = 0;
  question.expectedKeywords.forEach((kw) => {
    const kwNorm = normalizeTextForLanguage(kw, language).toLowerCase();
    const kwSkel = phoneticSkeletonForLanguage(kwNorm, language);
    const directMatch = cleanAnswer.includes(kwNorm);
    const phoneticMatch = answerSkeletons.some(
      (s) => s === kwSkel || (kwSkel.length >= 3 && s.includes(kwSkel))
    );
    if (directMatch || phoneticMatch) {
      matchedKeywords += 1;
    }
  });

  const targetThreshold = Math.min(2, question.expectedKeywords.length);
  const autoScore = Math.min(
    100,
    Math.round((matchedKeywords / Math.max(targetThreshold, 1)) * 100)
  );

  const teacherStatus: ComprehensionResponse['teacherStatus'] =
    autoScore >= 80
      ? 'Approved'
      : autoScore >= 40
        ? 'Partial'
        : 'Pending Review';

  return {
    questionId: question.id,
    questionHi: questionLabel,
    studentAnswer,
    inputMethod,
    autoScore,
    teacherStatus,
  };
}

export function isFluentDecoderWithLowComprehension(
  fluencyAccuracy: number,
  comprehensionScore?: number
): boolean {
  if (comprehensionScore === undefined) return false;
  return fluencyAccuracy >= 80 && comprehensionScore < 65;
}
