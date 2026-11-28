import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import {
  AppSettings,
  Classroom,
  LanguageCode,
  ParentMessage,
  PracticeSession,
  ReadingAssessment,
  Student,
} from '../types';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export interface TeacherProfileDoc {
  uid: string;
  name: string;
  email: string;
  schoolName: string;
  role: string;
  cityState?: string;
  photoURL?: string;
  interfaceLanguage: AppSettings['interfaceLanguage'];
  defaultAssessmentLanguage: LanguageCode;
  parentCommunicationLanguage: LanguageCode;
  theme: 'light' | 'dark';
  speechRate: number;
  pauseThresholdMs: number;
  onboardingCompleted: boolean;
}

function clampStr(value: string | undefined, maxLen: number): string {
  return (value ?? '').trim().slice(0, maxLen);
}

function clampNum(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

export async function fetchTeacherProfile(
  uid: string
): Promise<TeacherProfileDoc | null> {
  const docPath = `teachers/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'teachers', uid));
    if (!snap.exists()) return null;
    return snap.data() as TeacherProfileDoc;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, docPath);
  }
}

export async function createTeacherProfile(
  profile: TeacherProfileDoc
): Promise<void> {
  const docPath = `teachers/${profile.uid}`;
  try {
    const payload: Record<string, unknown> = {
      uid: clampStr(profile.uid, 128),
      name: clampStr(profile.name, 120) || 'Teacher',
      email: clampStr(profile.email, 200),
      schoolName: clampStr(profile.schoolName, 180) || 'My School',
      role: clampStr(profile.role, 80) || 'Primary Teacher (PRT)',
      interfaceLanguage: clampStr(profile.interfaceLanguage, 16) || 'en',
      defaultAssessmentLanguage: clampStr(profile.defaultAssessmentLanguage, 16) || 'hi-IN',
      parentCommunicationLanguage:
        clampStr(profile.parentCommunicationLanguage, 16) || 'hi-IN',
      theme: profile.theme === 'dark' ? 'dark' : 'light',
      speechRate: clampNum(profile.speechRate, 0.5, 1.5),
      pauseThresholdMs: clampNum(profile.pauseThresholdMs, 200, 5000),
      onboardingCompleted: Boolean(profile.onboardingCompleted),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (profile.cityState && profile.cityState.trim()) {
      payload.cityState = clampStr(profile.cityState, 140);
    }
    if (profile.photoURL && profile.photoURL.trim()) {
      payload.photoURL = clampStr(profile.photoURL, 500);
    }

    await setDoc(doc(db, 'teachers', profile.uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

export async function updateTeacherSettingsInFirestore(
  uid: string,
  settings: AppSettings,
  extra?: { name?: string; role?: string; cityState?: string }
): Promise<void> {
  const docPath = `teachers/${uid}`;
  try {
    const payload: Record<string, unknown> = {
      name: clampStr(extra?.name ?? settings.teacherName, 120) || 'Teacher',
      schoolName: clampStr(settings.schoolName, 180) || 'My School',
      interfaceLanguage: clampStr(settings.interfaceLanguage, 16) || 'en',
      defaultAssessmentLanguage: clampStr(settings.defaultAssessmentLanguage, 16) || 'hi-IN',
      parentCommunicationLanguage:
        clampStr(settings.parentCommunicationLanguage, 16) || 'hi-IN',
      theme: settings.theme === 'dark' ? 'dark' : 'light',
      speechRate: clampNum(settings.speechRate, 0.5, 1.5),
      pauseThresholdMs: clampNum(settings.pauseThresholdMs, 200, 5000),
      updatedAt: serverTimestamp(),
    };
    if (extra?.role) payload.role = clampStr(extra.role, 80);
    if (extra?.cityState !== undefined) payload.cityState = clampStr(extra.cityState, 140);

    await updateDoc(doc(db, 'teachers', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function fetchTeacherWorkspace(uid: string): Promise<{
  classes: Classroom[];
  students: Student[];
  assessments: ReadingAssessment[];
  practiceSessions: PracticeSession[];
  parentMessages: ParentMessage[];
}> {
  const base = `teachers/${uid}`;

  try {
    const [clsSnap, stuSnap, asmSnap, pracSnap, msgSnap] = await Promise.all([
      getDocs(query(collection(db, 'teachers', uid, 'classes'), where('teacherId', '==', uid))),
      getDocs(query(collection(db, 'teachers', uid, 'students'), where('teacherId', '==', uid))),
      getDocs(query(collection(db, 'teachers', uid, 'assessments'), where('teacherId', '==', uid))),
      getDocs(
        query(collection(db, 'teachers', uid, 'practiceSessions'), where('teacherId', '==', uid))
      ),
      getDocs(
        query(collection(db, 'teachers', uid, 'parentMessages'), where('teacherId', '==', uid))
      ),
    ]);

    const classes: Classroom[] = clsSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: data.id,
        name: data.name,
        grade: data.grade,
        section: data.section,
        teacherName: data.teacherName,
        academicYear: data.academicYear,
        createdAt: data.createdAtIso || new Date().toISOString(),
      };
    });

    const students: Student[] = stuSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: data.id,
        studentCode: data.studentCode,
        name: data.name,
        grade: data.grade,
        classId: data.classId,
        preferredLanguage: data.preferredLanguage,
        guardianName: data.guardianName,
        guardianPhone: data.guardianPhone,
        notes: data.notes,
        createdAt: data.createdAtIso || new Date().toISOString(),
      };
    });

    const assessments: ReadingAssessment[] = asmSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: data.id,
        studentId: data.studentId,
        classId: data.classId,
        passageId: data.passageId,
        passageTitle: data.passageTitle,
        grade: data.grade,
        language: data.language,
        date: data.date,
        durationSeconds: data.durationSeconds,
        originalText: data.originalText,
        recognizedTranscript: data.recognizedTranscript,
        isDemoMode: Boolean(data.isDemoMode),
        hasAudioRecording: Boolean(data.hasAudioRecording),
        wordTokens: Array.isArray(data.wordTokens) ? data.wordTokens : [],
        totalPassageWords: data.totalPassageWords ?? 0,
        correctWords: data.correctWords ?? 0,
        skippedWords: data.skippedWords ?? 0,
        substitutedWords: data.substitutedWords ?? 0,
        additionalWords: data.additionalWords ?? 0,
        uncertainWords: data.uncertainWords ?? 0,
        accuracy: data.accuracy ?? 0,
        cwpm: data.cwpm ?? 0,
        difficultWords: Array.isArray(data.difficultWords) ? data.difficultWords : [],
        pronunciationReviewWords: Array.isArray(data.pronunciationReviewWords)
          ? data.pronunciationReviewWords
          : [],
        acousticMetrics: data.acousticMetrics,
        comprehensionScore: data.comprehensionScore,
        comprehensionResponses: data.comprehensionResponses,
        teacherNotes: data.teacherNotes,
        syncStatus: data.syncStatus || 'Synced',
      };
    });

    const practiceSessions: PracticeSession[] = pracSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: data.id,
        studentId: data.studentId,
        date: data.date,
        focusArea: data.focusArea,
        targetWords: Array.isArray(data.targetWords) ? data.targetWords : [],
        completedWords: Array.isArray(data.completedWords) ? data.completedWords : [],
        durationSeconds: data.durationSeconds ?? 0,
        scorePercent: data.scorePercent ?? 0,
      };
    });

    const parentMessages: ParentMessage[] = msgSnap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: data.id,
          studentId: data.studentId,
          assessmentId: data.assessmentId,
          language: data.language,
          messageText: data.messageText,
          createdAt: data.createdAtIso || new Date().toISOString(),
          sharedDemo: Boolean(data.sharedDemo),
          sharedAt: data.sharedAt,
        };
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    return {
      classes,
      students,
      assessments,
      practiceSessions,
      parentMessages,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, base);
  }
}

export async function createClassroomInFirestore(
  uid: string,
  cls: Classroom
): Promise<void> {
  const path = `teachers/${uid}/classes/${cls.id}`;
  try {
    await setDoc(doc(db, 'teachers', uid, 'classes', cls.id), {
      id: cls.id,
      teacherId: uid,
      name: clampStr(cls.name, 100),
      grade: Math.max(1, Math.min(5, Math.round(cls.grade))),
      section: clampStr(cls.section, 20) || 'A',
      teacherName: clampStr(cls.teacherName, 120) || 'Teacher',
      academicYear: clampStr(cls.academicYear, 30) || '2026-27',
      createdAtIso: clampStr(cls.createdAt, 40),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateClassroomInFirestore(
  uid: string,
  cls: Classroom
): Promise<void> {
  const path = `teachers/${uid}/classes/${cls.id}`;
  try {
    await updateDoc(doc(db, 'teachers', uid, 'classes', cls.id), {
      name: clampStr(cls.name, 100),
      grade: Math.max(1, Math.min(5, Math.round(cls.grade))),
      section: clampStr(cls.section, 20) || 'A',
      teacherName: clampStr(cls.teacherName, 120) || 'Teacher',
      academicYear: clampStr(cls.academicYear, 30) || '2026-27',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createStudentInFirestore(
  uid: string,
  stu: Student
): Promise<void> {
  const path = `teachers/${uid}/students/${stu.id}`;
  try {
    const payload: Record<string, unknown> = {
      id: stu.id,
      teacherId: uid,
      studentCode: clampStr(stu.studentCode, 40),
      name: clampStr(stu.name, 120),
      grade: Math.max(1, Math.min(5, Math.round(stu.grade))),
      classId: clampStr(stu.classId, 128),
      preferredLanguage: clampStr(stu.preferredLanguage, 16) || 'hi-IN',
      guardianName: clampStr(stu.guardianName, 120),
      createdAtIso: clampStr(stu.createdAt, 40),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (stu.guardianPhone && stu.guardianPhone.trim()) {
      payload.guardianPhone = clampStr(stu.guardianPhone, 30);
    }
    if (stu.notes && stu.notes.trim()) {
      payload.notes = clampStr(stu.notes, 500);
    }
    await setDoc(doc(db, 'teachers', uid, 'students', stu.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateStudentInFirestore(
  uid: string,
  stu: Student
): Promise<void> {
  const path = `teachers/${uid}/students/${stu.id}`;
  try {
    const payload: Record<string, unknown> = {
      studentCode: clampStr(stu.studentCode, 40),
      name: clampStr(stu.name, 120),
      grade: Math.max(1, Math.min(5, Math.round(stu.grade))),
      classId: clampStr(stu.classId, 128),
      preferredLanguage: clampStr(stu.preferredLanguage, 16) || 'hi-IN',
      guardianName: clampStr(stu.guardianName, 120),
      updatedAt: serverTimestamp(),
    };
    if (stu.guardianPhone !== undefined) {
      payload.guardianPhone = clampStr(stu.guardianPhone, 30);
    }
    if (stu.notes !== undefined) {
      payload.notes = clampStr(stu.notes, 500);
    }
    await updateDoc(doc(db, 'teachers', uid, 'students', stu.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createAssessmentInFirestore(
  uid: string,
  asm: ReadingAssessment
): Promise<void> {
  const path = `teachers/${uid}/assessments/${asm.id}`;
  try {
    const cleanTokens = (asm.wordTokens || []).slice(0, 500).map((t) => {
      const tokenObj: Record<string, unknown> = {
        id: t.id,
        expectedWord: t.expectedWord ?? null,
        spokenWord: t.spokenWord ?? null,
        status: t.status,
      };
      if (t.confidence !== undefined) tokenObj.confidence = t.confidence;
      if (t.pronunciationFlag !== undefined) tokenObj.pronunciationFlag = t.pronunciationFlag;
      if (t.teacherReviewed !== undefined) tokenObj.teacherReviewed = t.teacherReviewed;
      return tokenObj;
    });

    const payload: Record<string, unknown> = {
      id: asm.id,
      teacherId: uid,
      studentId: asm.studentId,
      classId: asm.classId,
      passageId: clampStr(asm.passageId, 128),
      passageTitle: clampStr(asm.passageTitle, 200),
      grade: Math.max(1, Math.min(5, Math.round(asm.grade))),
      language: clampStr(asm.language, 16),
      date: clampStr(asm.date, 40),
      durationSeconds: clampNum(asm.durationSeconds, 0, 3600),
      originalText: clampStr(asm.originalText, 8000),
      recognizedTranscript: clampStr(asm.recognizedTranscript, 8000),
      isDemoMode: Boolean(asm.isDemoMode),
      hasAudioRecording: Boolean(asm.hasAudioRecording),
      wordTokens: cleanTokens,
      totalPassageWords: Math.max(0, Math.min(500, Math.round(asm.totalPassageWords))),
      correctWords: Math.max(0, Math.min(500, Math.round(asm.correctWords))),
      skippedWords: Math.max(0, Math.min(500, Math.round(asm.skippedWords))),
      substitutedWords: Math.max(0, Math.min(500, Math.round(asm.substitutedWords))),
      additionalWords: Math.max(0, Math.min(500, Math.round(asm.additionalWords))),
      uncertainWords: Math.max(0, Math.min(500, Math.round(asm.uncertainWords))),
      accuracy: clampNum(asm.accuracy, 0, 100),
      cwpm: clampNum(asm.cwpm, 0, 400),
      difficultWords: (asm.difficultWords || []).slice(0, 100).map((w) => clampStr(w, 80)),
      pronunciationReviewWords: (asm.pronunciationReviewWords || [])
        .slice(0, 100)
        .map((w) => clampStr(w, 80)),
      acousticMetrics: asm.acousticMetrics || {},
      syncStatus: 'Synced',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    if (asm.comprehensionScore !== undefined) {
      payload.comprehensionScore = clampNum(asm.comprehensionScore, 0, 100);
    }
    if (asm.comprehensionResponses !== undefined) {
      payload.comprehensionResponses = asm.comprehensionResponses.slice(0, 20);
    }
    if (asm.teacherNotes !== undefined) {
      payload.teacherNotes = clampStr(asm.teacherNotes, 2000);
    }

    await setDoc(doc(db, 'teachers', uid, 'assessments', asm.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateAssessmentInFirestore(
  uid: string,
  asm: ReadingAssessment
): Promise<void> {
  const path = `teachers/${uid}/assessments/${asm.id}`;
  try {
    const cleanTokens = (asm.wordTokens || []).slice(0, 500).map((t) => {
      const tokenObj: Record<string, unknown> = {
        id: t.id,
        expectedWord: t.expectedWord ?? null,
        spokenWord: t.spokenWord ?? null,
        status: t.status,
      };
      if (t.confidence !== undefined) tokenObj.confidence = t.confidence;
      if (t.pronunciationFlag !== undefined) tokenObj.pronunciationFlag = t.pronunciationFlag;
      if (t.teacherReviewed !== undefined) tokenObj.teacherReviewed = t.teacherReviewed;
      return tokenObj;
    });

    const payload: Record<string, unknown> = {
      wordTokens: cleanTokens,
      correctWords: Math.max(0, Math.min(500, Math.round(asm.correctWords))),
      skippedWords: Math.max(0, Math.min(500, Math.round(asm.skippedWords))),
      substitutedWords: Math.max(0, Math.min(500, Math.round(asm.substitutedWords))),
      additionalWords: Math.max(0, Math.min(500, Math.round(asm.additionalWords))),
      uncertainWords: Math.max(0, Math.min(500, Math.round(asm.uncertainWords))),
      accuracy: clampNum(asm.accuracy, 0, 100),
      cwpm: clampNum(asm.cwpm, 0, 400),
      difficultWords: (asm.difficultWords || []).slice(0, 100).map((w) => clampStr(w, 80)),
      pronunciationReviewWords: (asm.pronunciationReviewWords || [])
        .slice(0, 100)
        .map((w) => clampStr(w, 80)),
      syncStatus: 'Synced',
      updatedAt: serverTimestamp(),
    };
    if (asm.comprehensionScore !== undefined) {
      payload.comprehensionScore = clampNum(asm.comprehensionScore, 0, 100);
    }
    if (asm.comprehensionResponses !== undefined) {
      payload.comprehensionResponses = asm.comprehensionResponses.slice(0, 20);
    }
    if (asm.teacherNotes !== undefined) {
      payload.teacherNotes = clampStr(asm.teacherNotes, 2000);
    }

    await updateDoc(doc(db, 'teachers', uid, 'assessments', asm.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createPracticeSessionInFirestore(
  uid: string,
  session: PracticeSession
): Promise<void> {
  const path = `teachers/${uid}/practiceSessions/${session.id}`;
  try {
    await setDoc(doc(db, 'teachers', uid, 'practiceSessions', session.id), {
      id: session.id,
      teacherId: uid,
      studentId: session.studentId,
      date: clampStr(session.date, 40),
      focusArea: clampStr(session.focusArea, 200),
      targetWords: (session.targetWords || []).slice(0, 100).map((w) => clampStr(w, 80)),
      completedWords: (session.completedWords || [])
        .slice(0, 100)
        .map((w) => clampStr(w, 80)),
      durationSeconds: clampNum(session.durationSeconds, 0, 3600),
      scorePercent: clampNum(session.scorePercent, 0, 100),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function createParentMessageInFirestore(
  uid: string,
  msg: ParentMessage
): Promise<void> {
  const path = `teachers/${uid}/parentMessages/${msg.id}`;
  try {
    const payload: Record<string, unknown> = {
      id: msg.id,
      teacherId: uid,
      studentId: msg.studentId,
      language: clampStr(msg.language, 16),
      messageText: clampStr(msg.messageText, 2000),
      createdAtIso: clampStr(msg.createdAt, 40),
      sharedDemo: Boolean(msg.sharedDemo),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (msg.assessmentId) payload.assessmentId = clampStr(msg.assessmentId, 128);
    if (msg.sharedAt) payload.sharedAt = clampStr(msg.sharedAt, 40);

    await setDoc(doc(db, 'teachers', uid, 'parentMessages', msg.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateParentMessageInFirestore(
  uid: string,
  msg: ParentMessage
): Promise<void> {
  const path = `teachers/${uid}/parentMessages/${msg.id}`;
  try {
    const payload: Record<string, unknown> = {
      sharedDemo: Boolean(msg.sharedDemo),
      messageText: clampStr(msg.messageText, 2000),
      updatedAt: serverTimestamp(),
    };
    if (msg.sharedAt) payload.sharedAt = clampStr(msg.sharedAt, 40);

    await updateDoc(doc(db, 'teachers', uid, 'parentMessages', msg.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function clearTeacherWorkspaceInFirestore(uid: string): Promise<void> {
  const subcollections = [
    'parentMessages',
    'practiceSessions',
    'assessments',
    'students',
    'classes',
  ] as const;

  for (const sub of subcollections) {
    const path = `teachers/${uid}/${sub}`;
    try {
      const snap = await getDocs(
        query(collection(db, 'teachers', uid, sub), where('teacherId', '==', uid))
      );
      if (snap.empty) continue;
      const batch = writeBatch(db);
      snap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
    } catch (error) {
      // Fallback to individual deletes if batch fails
      try {
        const snap = await getDocs(
          query(collection(db, 'teachers', uid, sub), where('teacherId', '==', uid))
        );
        for (const d of snap.docs) {
          await deleteDoc(d.ref);
        }
      } catch (innerErr) {
        handleFirestoreError(innerErr ?? error, OperationType.DELETE, path);
      }
    }
  }
}
