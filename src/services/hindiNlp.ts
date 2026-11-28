import { LanguageCode } from '../types';

/**
 * Multilingual Text Normalization, Tokenization, and Phonetic/Orthographic Similarity
 * Supports all 13 Indian assessment languages:
 * hi-IN, en-IN, bn-IN, ta-IN, te-IN, mr-IN, gu-IN, kn-IN, ml-IN, pa-IN, ur-IN, or-IN, as-IN
 */

export function normalizeTextForLanguage(input: string, language: LanguageCode = 'hi-IN'): string {
  if (!input) return '';
  let text = input
    .normalize('NFC')
    // Strip Devanagari/Indic dandas, Urdu punctuation (۔ ، ؟), and standard punctuation
    .replace(/[।॥۔،؟.,!?;:"'()\[\]{}\-–—/\\@#$%^&*_+=~`|<>‘’“”]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (language === 'en-IN') {
    text = text.toLowerCase();
  }
  return text;
}

export function tokenizeWordsForLanguage(input: string, language: LanguageCode = 'hi-IN'): string[] {
  const normalized = normalizeTextForLanguage(input, language);
  if (!normalized) return [];
  return normalized.split(' ').filter((w) => w.length > 0);
}

// Backward-compatible exports
export function normalizeHindiText(input: string): string {
  return normalizeTextForLanguage(input, 'hi-IN');
}

export function tokenizeHindiWords(input: string): string[] {
  return tokenizeWordsForLanguage(input, 'hi-IN');
}

/**
 * Produces a loose phonetic skeleton for Indic/Latin/Urdu words so minor ASR quirks
 * (vowel length, nasalization, sibilant variation, or 1-char edit) are flagged for
 * teacher review rather than harshly penalized.
 */
export function phoneticSkeletonForLanguage(word: string, language: LanguageCode = 'hi-IN'): string {
  const norm = normalizeTextForLanguage(word, language);

  if (language === 'hi-IN' || language === 'mr-IN') {
    return norm
      .replace(/[\u0901\u0902\u0903]/g, '')
      .replace(/\u093C/g, '')
      .replace(/\u0940/g, '\u093F')
      .replace(/\u0942/g, '\u0941')
      .replace(/\u0948/g, '\u0947')
      .replace(/\u094C/g, '\u094B')
      .replace(/ई/g, 'इ')
      .replace(/ऊ/g, 'उ')
      .replace(/श|ष/g, 'स')
      .replace(/व/g, 'ब')
      .replace(/ड़|ढ़/g, 'ड')
      .replace(/फ़/g, 'फ')
      .replace(/ज़/g, 'ज');
  }

  if (language === 'bn-IN' || language === 'as-IN') {
    return norm
      .replace(/[\u0981\u0982\u0983\u09BC]/g, '')
      .replace(/\u09C0/g, '\u09BF') // ী -> ি
      .replace(/\u09C2/g, '\u09C1') // ূ -> ু
      .replace(/শ|ষ/g, 'স');
  }

  if (language === 'en-IN') {
    return norm
      .replace(/ph/g, 'f')
      .replace(/ck/g, 'k')
      .replace(/(.)\1+/g, '$1');
  }

  if (language === 'ur-IN') {
    // Strip Urdu diacritics (zabar, zer, pesh, tashdid)
    return norm.replace(/[\u064B-\u065F\u0670]/g, '');
  }

  // General Indic normalization (ta, te, gu, kn, ml, pa, or): strip anusvara/visarga/nukta
  return norm.replace(/[\u0981-\u0983\u0A01-\u0A03\u0A81-\u0A83\u0B01-\u0B03\u0B82\u0C01-\u0C03\u0C82\u0C83\u0D02\u0D03]/g, '');
}

export function hindiPhoneticSkeleton(word: string): string {
  return phoneticSkeletonForLanguage(word, 'hi-IN');
}

export function levenshteinChars(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }
  return dp[m][n];
}

export function areWordsCloseForLanguage(
  expected: string,
  spoken: string,
  language: LanguageCode = 'hi-IN'
): { isClose: boolean; reason?: string } {
  const expNorm = normalizeTextForLanguage(expected, language);
  const spkNorm = normalizeTextForLanguage(spoken, language);
  if (!expNorm || !spkNorm || expNorm === spkNorm) {
    return { isClose: false };
  }

  const expSkel = phoneticSkeletonForLanguage(expNorm, language);
  const spkSkel = phoneticSkeletonForLanguage(spkNorm, language);

  if (expSkel === spkSkel) {
    return {
      isClose: true,
      reason: 'Vowel/matra or phonetic variation — verify if ASR quirk or pronunciation cue',
    };
  }

  const maxLen = Math.max(expSkel.length, spkSkel.length);
  const dist = levenshteinChars(expSkel, spkSkel);
  if (maxLen >= 3 && dist <= 1) {
    return {
      isClose: true,
      reason: 'Close phonetic/orthographic match — recommended for teacher review',
    };
  }

  return { isClose: false };
}

export function areWordsPhoneticallyClose(expected: string, spoken: string) {
  return areWordsCloseForLanguage(expected, spoken, 'hi-IN');
}

/**
 * Detects structurally complex or multi-syllable words across scripts
 * (virama/halant conjuncts across Indic scripts, or length >= 6 in English/Urdu).
 */
export function isComplexWordForLanguage(word: string, language: LanguageCode = 'hi-IN'): boolean {
  const clean = normalizeTextForLanguage(word, language);
  if (language === 'en-IN') {
    return clean.length >= 7;
  }
  if (language === 'ur-IN') {
    return clean.length >= 6;
  }
  // Virama / halant codepoints across Indic scripts
  const hasIndicConjunct = /[\u094D\u09CD\u0A4D\u0ACD\u0B4D\u0BCD\u0C4D\u0CCD\u0D4D]/.test(clean);
  return clean.length >= 5 || hasIndicConjunct;
}

export function isComplexHindiWord(word: string): boolean {
  return isComplexWordForLanguage(word, 'hi-IN');
}
