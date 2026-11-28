export type LanguageCode =
  | 'hi-IN'
  | 'en-IN'
  | 'bn-IN'
  | 'ta-IN'
  | 'te-IN'
  | 'mr-IN'
  | 'gu-IN'
  | 'kn-IN'
  | 'ml-IN'
  | 'pa-IN'
  | 'ur-IN'
  | 'or-IN'
  | 'as-IN';

export interface LanguageOption {
  code: LanguageCode;
  name: string;
  nativeName: string;
  scriptName: string;
  rtl?: boolean;
  supported: boolean;
  asrSupportNote: string;
  childGreeting: string;
  childInstruction: string;
}

export type GradeLevel = 1 | 2 | 3 | 4 | 5;

export type ReadingLevelStatus = 'On Track' | 'Needs Practice' | 'Needs Attention' | 'Not Yet Assessed';

export type DifficultyLevel = 'Easy' | 'Medium' | 'Challenging';

export type WordMatchStatus = 'correct' | 'skipped' | 'substituted' | 'additional' | 'uncertain';

export interface WordAnalysisToken {
  id: string;
  expectedWord: string | null;
  spokenWord: string | null;
  status: WordMatchStatus;
  confidence?: number;
  pronunciationFlag?: string;
  teacherReviewed?: boolean;
  startTimeMs?: number;
  endTimeMs?: number;
}

export interface AcousticFluencyMetrics {
  analysisMode: 'actual-audio' | 'transcript-estimated' | 'unavailable';
  pauseCount: number | null;
  longPauseThresholdMs: number;
  longestPauseMs: number | null;
  speakingRatioPercent: number | null;
  rhythmConsistency: 'Steady' | 'Variable' | 'Fragmented' | 'Unavailable';
  hesitationCount: number | null;
  prosodyNote: string;
  accentFairnessNote: string;
}

export interface ComprehensionQuestion {
  id: string;
  questionNative: string;
  questionHi?: string;
  questionEn: string;
  expectedKeywords: string[];
  sampleAnswerNative: string;
}

export interface ComprehensionResponse {
  questionId: string;
  questionHi: string;
  studentAnswer: string;
  inputMethod: 'voice' | 'text';
  autoScore: number;
  teacherStatus: 'Approved' | 'Partial' | 'Needs Support' | 'Pending Review';
}

export interface ReadingPassage {
  id: string;
  title: string;
  titleEn: string;
  grade: GradeLevel;
  language: LanguageCode;
  difficulty: DifficultyLevel;
  estimatedSeconds: number;
  text: string;
  wordCount: number;
  demoTranscripts: {
    label: string;
    description: string;
    transcript: string;
    durationSeconds: number;
  }[];
  comprehensionQuestions: ComprehensionQuestion[];
}

export interface Classroom {
  id: string;
  name: string;
  grade: GradeLevel;
  section: string;
  teacherName: string;
  academicYear: string;
  createdAt: string;
}

export interface Student {
  id: string;
  studentCode: string;
  name: string;
  grade: GradeLevel;
  classId: string;
  preferredLanguage: LanguageCode;
  guardianName: string;
  guardianPhone?: string;
  notes?: string;
  createdAt: string;
}

export interface ReadingAssessment {
  id: string;
  studentId: string;
  classId: string;
  passageId: string;
  passageTitle: string;
  grade: GradeLevel;
  language: LanguageCode;
  date: string;
  durationSeconds: number;
  originalText: string;
  recognizedTranscript: string;
  isDemoMode: boolean;
  hasAudioRecording: boolean;
  wordTokens: WordAnalysisToken[];
  totalPassageWords: number;
  correctWords: number;
  skippedWords: number;
  substitutedWords: number;
  additionalWords: number;
  uncertainWords: number;
  accuracy: number;
  cwpm: number;
  difficultWords: string[];
  pronunciationReviewWords: string[];
  acousticMetrics: AcousticFluencyMetrics;
  comprehensionScore?: number;
  comprehensionResponses?: ComprehensionResponse[];
  teacherNotes?: string;
  syncStatus: 'Synced' | 'Saved Locally' | 'Pending Sync';
}

export interface PracticeSession {
  id: string;
  studentId: string;
  date: string;
  focusArea: string;
  targetWords: string[];
  completedWords: string[];
  durationSeconds: number;
  scorePercent: number;
}

export interface ParentMessage {
  id: string;
  studentId: string;
  assessmentId?: string;
  language: LanguageCode;
  messageText: string;
  createdAt: string;
  sharedDemo: boolean;
  sharedAt?: string;
}

export interface TeacherUser {
  uid: string;
  name: string;
  email: string;
  photoURL?: string;
  schoolName?: string;
  role?: string;
  cityState?: string;
  onboardingCompleted?: boolean;
  authProvider: 'google' | 'school-demo';
}

export interface TeacherSetupInput {
  name: string;
  schoolName: string;
  role: string;
  cityState: string;
  interfaceLanguage: 'en' | 'hi' | LanguageCode;
  defaultAssessmentLanguage: LanguageCode;
  parentCommunicationLanguage: LanguageCode;
  createInitialClass: boolean;
  initialClassName: string;
  initialClassGrade: GradeLevel;
  initialClassSection: string;
}

export interface AppSettings {
  teacherName: string;
  schoolName: string;
  interfaceLanguage: 'en' | 'hi' | LanguageCode;
  defaultAssessmentLanguage: LanguageCode;
  parentCommunicationLanguage: LanguageCode;
  theme: 'light' | 'dark';
  offlineModeSimulated: boolean;
  speechRate: number;
  pauseThresholdMs: number;
  externalAsrEndpoint: string;
}

export type NavSection =
  | 'dashboard'
  | 'classes'
  | 'students'
  | 'assess'
  | 'reports'
  | 'heatmap'
  | 'insights'
  | 'practice'
  | 'comprehension'
  | 'assistant'
  | 'parents'
  | 'history'
  | 'settings';
