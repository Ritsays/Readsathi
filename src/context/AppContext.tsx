import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
  INITIAL_ASSESSMENTS,
  INITIAL_CLASSES,
  INITIAL_PARENT_MESSAGES,
  INITIAL_PASSAGES,
  INITIAL_PRACTICE_SESSIONS,
  INITIAL_STUDENTS,
} from '../data/seedData';
import { auth, googleProvider } from '../firebase';
import {
  clearTeacherWorkspaceInFirestore,
  createAssessmentInFirestore,
  createClassroomInFirestore,
  createParentMessageInFirestore,
  createPracticeSessionInFirestore,
  createStudentInFirestore,
  createTeacherProfile,
  fetchTeacherProfile,
  fetchTeacherWorkspace,
  TeacherProfileDoc,
  updateAssessmentInFirestore,
  updateClassroomInFirestore,
  updateParentMessageInFirestore,
  updateStudentInFirestore,
  updateTeacherSettingsInFirestore,
} from '../services/firestoreService';
import {
  clearAllLocalStorage,
  clearAudioRecordings,
  DEFAULT_SETTINGS,
  DEMO_DEFAULT_SETTINGS,
  loadDemoTeacherSession,
  loadFromLocalStorage,
  saveAudioRecording,
  saveDemoTeacherSession,
  saveToLocalStorage,
} from '../services/storage';
import {
  AppSettings,
  Classroom,
  ComprehensionResponse,
  LanguageCode,
  NavSection,
  ParentMessage,
  PracticeSession,
  ReadingAssessment,
  ReadingPassage,
  Student,
  TeacherSetupInput,
  TeacherUser,
} from '../types';

interface AppContextValue {
  teacherUser: TeacherUser | null;
  pendingGoogleUser: TeacherUser | null;
  authReady: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  completeTeacherSetup: (input: TeacherSetupInput) => Promise<void>;
  signInDemoTeacher: (
    name: string,
    schoolName?: string,
    includeSampleData?: boolean
  ) => void;
  signOutTeacher: () => Promise<void>;
  classes: Classroom[];
  students: Student[];
  assessments: ReadingAssessment[];
  passages: ReadingPassage[];
  practiceSessions: PracticeSession[];
  parentMessages: ParentMessage[];
  settings: AppSettings;
  isOnline: boolean;
  activeSection: NavSection;
  selectedClassId: string | null;
  selectedStudentId: string | null;
  assessmentTargetStudentId: string | null;
  selectedAssessmentId: string | null;
  setActiveSection: (section: NavSection) => void;
  toggleTheme: () => void;
  openClassDetail: (classId: string) => void;
  openStudentProfile: (studentId: string) => void;
  openAssessmentReport: (assessmentId: string) => void;
  startAssessmentForStudent: (studentId: string) => void;
  openParentUpdateForStudent: (studentId: string, assessmentId?: string) => void;
  addClassroom: (cls: Omit<Classroom, 'id' | 'createdAt'>) => Classroom;
  updateClassroom: (cls: Classroom) => void;
  addStudent: (student: Omit<Student, 'id' | 'createdAt'>) => Student;
  updateStudent: (student: Student) => void;
  updateStudentLanguage: (studentId: string, language: LanguageCode) => void;
  saveNewAssessment: (assessment: ReadingAssessment, audioBlob?: Blob | null) => Promise<void>;
  updateAssessment: (assessment: ReadingAssessment) => void;
  saveComprehensionResult: (
    assessmentId: string,
    score: number,
    responses: ComprehensionResponse[]
  ) => void;
  addPracticeSession: (session: Omit<PracticeSession, 'id'>) => void;
  addParentMessage: (msg: Omit<ParentMessage, 'id' | 'createdAt'>) => ParentMessage;
  markParentMessageShared: (msgId: string) => void;
  updateSettings: (partial: Partial<AppSettings>) => void;
  syncPendingAssessments: () => void;
  resetDemoData: () => Promise<void>;
  clearAllData: () => Promise<void>;
  pendingSyncCount: number;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [teacherUser, setTeacherUser] = useState<TeacherUser | null>(null);
  const [pendingGoogleUser, setPendingGoogleUser] = useState<TeacherUser | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [classes, setClasses] = useState<Classroom[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [assessments, setAssessments] = useState<ReadingAssessment[]>([]);
  const [passages, setPassages] = useState<ReadingPassage[]>(INITIAL_PASSAGES);
  const [practiceSessions, setPracticeSessions] = useState<PracticeSession[]>([]);
  const [parentMessages, setParentMessages] = useState<ParentMessage[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);

  const [browserOnline, setBrowserOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [selectedClassId, setSelectedClassId] = useState<string | null>(null);
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [assessmentTargetStudentId, setAssessmentTargetStudentId] = useState<string | null>(null);
  const [selectedAssessmentId, setSelectedAssessmentId] = useState<string | null>(null);

  const loadedUidRef = useRef<string | null>(null);
  const preLoginLangRef = useRef<LanguageCode>('hi-IN');

  const isOnline = browserOnline && !settings.offlineModeSimulated;

  const resetInMemoryWorkspace = (preserveLang?: LanguageCode) => {
    loadedUidRef.current = null;
    setClasses([]);
    setStudents([]);
    setAssessments([]);
    setPassages(INITIAL_PASSAGES);
    setPracticeSessions([]);
    setParentMessages([]);
    setSelectedClassId(null);
    setSelectedStudentId(null);
    setAssessmentTargetStudentId(null);
    setSelectedAssessmentId(null);
    setActiveSection('dashboard');
    setSettings({
      ...DEFAULT_SETTINGS,
      defaultAssessmentLanguage: preserveLang || 'hi-IN',
      parentCommunicationLanguage: preserveLang || 'hi-IN',
    });
  };

  // Keep track of pre-login language selection for onboarding defaults
  useEffect(() => {
    if (!teacherUser) {
      preLoginLangRef.current = settings.defaultAssessmentLanguage;
    }
  }, [teacherUser, settings.defaultAssessmentLanguage]);

  // Sync Tailwind v4 .dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings.theme]);

  // Listen to Firebase Auth state and load strictly isolated per-account data
  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!active) return;

      if (fbUser) {
        setAuthReady(false);
        setAuthError(null);
        saveDemoTeacherSession(null);
        resetInMemoryWorkspace(preLoginLangRef.current);

        try {
          const profile = await fetchTeacherProfile(fbUser.uid);
          if (!active) return;

          if (!profile || !profile.onboardingCompleted) {
            // New Google account (or incomplete setup): show Teacher Account Setup modal
            setTeacherUser(null);
            setPendingGoogleUser({
              uid: fbUser.uid,
              name: fbUser.displayName || '',
              email: fbUser.email || '',
              photoURL: fbUser.photoURL || undefined,
              authProvider: 'google',
              onboardingCompleted: false,
            });
            setAuthReady(true);
            return;
          }

          // Existing verified teacher profile in Firestore — load ONLY this account's workspace
          const workspace = await fetchTeacherWorkspace(fbUser.uid);
          if (!active) return;

          const cached = loadFromLocalStorage(fbUser.uid, INITIAL_PASSAGES);
          const loadedSettings: AppSettings = {
            ...DEFAULT_SETTINGS,
            teacherName: profile.name,
            schoolName: profile.schoolName,
            interfaceLanguage: profile.interfaceLanguage || 'en',
            defaultAssessmentLanguage: profile.defaultAssessmentLanguage || 'hi-IN',
            parentCommunicationLanguage: profile.parentCommunicationLanguage || 'hi-IN',
            theme: profile.theme || 'light',
            speechRate: profile.speechRate ?? 0.9,
            pauseThresholdMs: profile.pauseThresholdMs ?? 850,
            offlineModeSimulated: cached?.settings.offlineModeSimulated ?? false,
            externalAsrEndpoint: cached?.settings.externalAsrEndpoint ?? '',
          };

          loadedUidRef.current = fbUser.uid;
          setPendingGoogleUser(null);
          setTeacherUser({
            uid: fbUser.uid,
            name: profile.name,
            email: profile.email || fbUser.email || '',
            photoURL: profile.photoURL || fbUser.photoURL || undefined,
            schoolName: profile.schoolName,
            role: profile.role,
            cityState: profile.cityState,
            onboardingCompleted: true,
            authProvider: 'google',
          });
          setSettings(loadedSettings);
          setClasses(workspace.classes);
          setStudents(workspace.students);
          setAssessments(workspace.assessments);
          setPracticeSessions(workspace.practiceSessions);
          setParentMessages(workspace.parentMessages);
          setPassages(cached?.passages ?? INITIAL_PASSAGES);
          setSelectedClassId(workspace.classes[0]?.id ?? null);
          setSelectedStudentId(workspace.students[0]?.id ?? null);
          setSelectedAssessmentId(
            workspace.assessments[workspace.assessments.length - 1]?.id ?? null
          );
        } catch (err) {
          if (!active) return;
          // Offline fallback ONLY from this specific user's scoped cache (never demo/other account)
          const cached = loadFromLocalStorage(fbUser.uid, INITIAL_PASSAGES);
          if (cached && cached.settings.teacherName && cached.settings.schoolName) {
            loadedUidRef.current = fbUser.uid;
            setPendingGoogleUser(null);
            setTeacherUser({
              uid: fbUser.uid,
              name: cached.settings.teacherName,
              email: fbUser.email || '',
              photoURL: fbUser.photoURL || undefined,
              schoolName: cached.settings.schoolName,
              onboardingCompleted: true,
              authProvider: 'google',
            });
            setSettings(cached.settings);
            setClasses(cached.classes);
            setStudents(cached.students);
            setAssessments(cached.assessments);
            setPracticeSessions(cached.practiceSessions);
            setParentMessages(cached.parentMessages);
            setPassages(cached.passages);
            setSelectedClassId(cached.classes[0]?.id ?? null);
            setSelectedStudentId(cached.students[0]?.id ?? null);
            setSelectedAssessmentId(
              cached.assessments[cached.assessments.length - 1]?.id ?? null
            );
          } else {
            const message =
              err instanceof Error
                ? 'Could not verify your teacher profile from the cloud. Please complete setup or check your connection.'
                : 'Could not load your teacher workspace.';
            setAuthError(message);
            setTeacherUser(null);
            setPendingGoogleUser({
              uid: fbUser.uid,
              name: fbUser.displayName || '',
              email: fbUser.email || '',
              photoURL: fbUser.photoURL || undefined,
              authProvider: 'google',
              onboardingCompleted: false,
            });
          }
        }
      } else {
        setPendingGoogleUser(null);
        const demo = loadDemoTeacherSession();
        if (demo) {
          const cached = loadFromLocalStorage(demo.uid, INITIAL_PASSAGES);
          loadedUidRef.current = demo.uid;
          setTeacherUser(demo);
          if (cached) {
            setClasses(cached.classes);
            setStudents(cached.students);
            setAssessments(cached.assessments);
            setPassages(cached.passages);
            setPracticeSessions(cached.practiceSessions);
            setParentMessages(cached.parentMessages);
            setSettings(cached.settings);
            setSelectedClassId(cached.classes[0]?.id ?? null);
            setSelectedStudentId(cached.students[0]?.id ?? null);
            setSelectedAssessmentId(
              cached.assessments[cached.assessments.length - 1]?.id ?? null
            );
          } else if (demo.uid === 'demo-teacher') {
            setClasses(INITIAL_CLASSES);
            setStudents(INITIAL_STUDENTS);
            setAssessments(INITIAL_ASSESSMENTS);
            setPassages(INITIAL_PASSAGES);
            setPracticeSessions(INITIAL_PRACTICE_SESSIONS);
            setParentMessages(INITIAL_PARENT_MESSAGES);
            setSettings({
              ...DEMO_DEFAULT_SETTINGS,
              teacherName: demo.name,
              schoolName: demo.schoolName || DEMO_DEFAULT_SETTINGS.schoolName,
            });
            setSelectedClassId(INITIAL_CLASSES[0]?.id ?? null);
            setSelectedStudentId(INITIAL_STUDENTS[0]?.id ?? null);
            setSelectedAssessmentId(
              INITIAL_ASSESSMENTS[INITIAL_ASSESSMENTS.length - 1]?.id ?? null
            );
          } else {
            resetInMemoryWorkspace(preLoginLangRef.current);
            loadedUidRef.current = demo.uid;
            setSettings({
              ...DEFAULT_SETTINGS,
              teacherName: demo.name,
              schoolName: demo.schoolName || '',
              defaultAssessmentLanguage: preLoginLangRef.current,
            });
          }
        } else {
          setTeacherUser(null);
          resetInMemoryWorkspace(preLoginLangRef.current);
        }
      }

      setAuthReady(true);
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  // Persist workspace locally ONLY under the currently loaded account's UID
  useEffect(() => {
    if (!teacherUser?.uid || loadedUidRef.current !== teacherUser.uid) return;
    saveToLocalStorage(teacherUser.uid, {
      classes,
      students,
      assessments,
      passages,
      practiceSessions,
      parentMessages,
      settings,
    });
  }, [
    teacherUser?.uid,
    classes,
    students,
    assessments,
    passages,
    practiceSessions,
    parentMessages,
    settings,
  ]);

  useEffect(() => {
    const handleOnline = () => setBrowserOnline(true);
    const handleOffline = () => setBrowserOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const signInWithGoogle = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      // onAuthStateChanged handles profile lookup, setup modal, or workspace loading
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Google sign-in could not complete. Please allow popups and try again.';
      setAuthError(msg);
    }
  };

  const completeTeacherSetup = async (input: TeacherSetupInput) => {
    const pending = pendingGoogleUser;
    if (!pending) {
      throw new Error('No authenticated Google session found. Please sign in again.');
    }

    const profileDoc: TeacherProfileDoc = {
      uid: pending.uid,
      name: input.name.trim(),
      email: pending.email,
      schoolName: input.schoolName.trim(),
      role: input.role,
      cityState: input.cityState.trim() || undefined,
      photoURL: pending.photoURL,
      interfaceLanguage: input.interfaceLanguage,
      defaultAssessmentLanguage: input.defaultAssessmentLanguage,
      parentCommunicationLanguage: input.parentCommunicationLanguage,
      theme: settings.theme,
      speechRate: settings.speechRate,
      pauseThresholdMs: settings.pauseThresholdMs,
      onboardingCompleted: true,
    };

    await createTeacherProfile(profileDoc);

    const createdClasses: Classroom[] = [];
    if (input.createInitialClass && input.initialClassName.trim()) {
      const firstClass: Classroom = {
        id: `cls-${Date.now()}`,
        name: input.initialClassName.trim(),
        grade: input.initialClassGrade,
        section: input.initialClassSection.trim() || 'A',
        teacherName: profileDoc.name,
        academicYear: '2026-27',
        createdAt: new Date().toISOString(),
      };
      await createClassroomInFirestore(pending.uid, firstClass);
      createdClasses.push(firstClass);
    }

    const nextSettings: AppSettings = {
      ...DEFAULT_SETTINGS,
      teacherName: profileDoc.name,
      schoolName: profileDoc.schoolName,
      interfaceLanguage: profileDoc.interfaceLanguage,
      defaultAssessmentLanguage: profileDoc.defaultAssessmentLanguage,
      parentCommunicationLanguage: profileDoc.parentCommunicationLanguage,
      theme: profileDoc.theme,
      speechRate: profileDoc.speechRate,
      pauseThresholdMs: profileDoc.pauseThresholdMs,
    };

    loadedUidRef.current = pending.uid;
    setPendingGoogleUser(null);
    setClasses(createdClasses);
    setStudents([]);
    setAssessments([]);
    setPracticeSessions([]);
    setParentMessages([]);
    setPassages(INITIAL_PASSAGES);
    setSelectedClassId(createdClasses[0]?.id ?? null);
    setSelectedStudentId(null);
    setSelectedAssessmentId(null);
    setAssessmentTargetStudentId(null);
    setActiveSection('dashboard');
    setSettings(nextSettings);
    setTeacherUser({
      uid: pending.uid,
      name: profileDoc.name,
      email: profileDoc.email,
      photoURL: profileDoc.photoURL,
      schoolName: profileDoc.schoolName,
      role: profileDoc.role,
      cityState: profileDoc.cityState,
      onboardingCompleted: true,
      authProvider: 'google',
    });
  };

  const signInDemoTeacher = (
    name: string,
    schoolName?: string,
    includeSampleData = false
  ) => {
    setAuthError(null);
    const cleanName = name.trim() || (includeSampleData ? 'Sunita Sharma' : 'Teacher');
    const cleanSchool =
      schoolName?.trim() ||
      (includeSampleData ? DEMO_DEFAULT_SETTINGS.schoolName : 'My Primary School');
    const uid = includeSampleData ? 'demo-teacher' : 'local-teacher';

    const user: TeacherUser = {
      uid,
      name: cleanName,
      email: includeSampleData ? 'demo@readsaathi.local' : 'local@readsaathi.local',
      schoolName: cleanSchool,
      onboardingCompleted: true,
      authProvider: 'school-demo',
    };

    const existing = loadFromLocalStorage(uid, INITIAL_PASSAGES);
    saveDemoTeacherSession(user);
    loadedUidRef.current = uid;
    setPendingGoogleUser(null);
    setTeacherUser(user);

    if (existing) {
      setClasses(existing.classes);
      setStudents(existing.students);
      setAssessments(existing.assessments);
      setPassages(existing.passages);
      setPracticeSessions(existing.practiceSessions);
      setParentMessages(existing.parentMessages);
      setSettings({
        ...existing.settings,
        teacherName: cleanName,
        schoolName: cleanSchool,
      });
      setSelectedClassId(existing.classes[0]?.id ?? null);
      setSelectedStudentId(existing.students[0]?.id ?? null);
      setSelectedAssessmentId(
        existing.assessments[existing.assessments.length - 1]?.id ?? null
      );
    } else if (includeSampleData) {
      setClasses(INITIAL_CLASSES);
      setStudents(INITIAL_STUDENTS);
      setAssessments(INITIAL_ASSESSMENTS);
      setPassages(INITIAL_PASSAGES);
      setPracticeSessions(INITIAL_PRACTICE_SESSIONS);
      setParentMessages(INITIAL_PARENT_MESSAGES);
      setSettings({
        ...DEMO_DEFAULT_SETTINGS,
        teacherName: cleanName,
        schoolName: cleanSchool,
        defaultAssessmentLanguage: preLoginLangRef.current,
      });
      setSelectedClassId(INITIAL_CLASSES[0]?.id ?? null);
      setSelectedStudentId(INITIAL_STUDENTS[0]?.id ?? null);
      setSelectedAssessmentId(
        INITIAL_ASSESSMENTS[INITIAL_ASSESSMENTS.length - 1]?.id ?? null
      );
    } else {
      setClasses([]);
      setStudents([]);
      setAssessments([]);
      setPassages(INITIAL_PASSAGES);
      setPracticeSessions([]);
      setParentMessages([]);
      setSettings({
        ...DEFAULT_SETTINGS,
        teacherName: cleanName,
        schoolName: cleanSchool,
        defaultAssessmentLanguage: preLoginLangRef.current,
        parentCommunicationLanguage: preLoginLangRef.current,
      });
      setSelectedClassId(null);
      setSelectedStudentId(null);
      setSelectedAssessmentId(null);
    }
    setActiveSection('dashboard');
  };

  const signOutTeacher = async () => {
    saveDemoTeacherSession(null);
    setPendingGoogleUser(null);
    setTeacherUser(null);
    resetInMemoryWorkspace(preLoginLangRef.current);
    try {
      await signOut(auth);
    } catch {
      // ignore if not firebase signed in
    }
  };

  const toggleTheme = () => {
    updateSettings({
      theme: settings.theme === 'dark' ? 'light' : 'dark',
    });
  };

  const pendingSyncCount = useMemo(
    () => assessments.filter((a) => a.syncStatus !== 'Synced').length,
    [assessments]
  );

  useEffect(() => {
    if (isOnline && settings.externalAsrEndpoint && pendingSyncCount > 0) {
      setAssessments((prev) =>
        prev.map((a) =>
          a.syncStatus === 'Pending Sync' ? { ...a, syncStatus: 'Synced' } : a
        )
      );
    }
  }, [isOnline, settings.externalAsrEndpoint, pendingSyncCount]);

  const navigateToSection = (section: NavSection) => {
    if (section === 'assess') {
      setAssessmentTargetStudentId(null);
    }
    setActiveSection(section);
  };

  const openClassDetail = (classId: string) => {
    setSelectedClassId(classId);
    setActiveSection('classes');
  };

  const openStudentProfile = (studentId: string) => {
    setSelectedStudentId(studentId);
    setActiveSection('students');
  };

  const openAssessmentReport = (assessmentId: string) => {
    setSelectedAssessmentId(assessmentId);
    setActiveSection('reports');
  };

  const startAssessmentForStudent = (studentId: string) => {
    const stu = students.find((s) => s.id === studentId);
    if (stu) setSelectedClassId(stu.classId);
    setSelectedStudentId(studentId);
    setAssessmentTargetStudentId(studentId);
    setActiveSection('assess');
  };

  const openParentUpdateForStudent = (studentId: string, assessmentId?: string) => {
    setSelectedStudentId(studentId);
    if (assessmentId) setSelectedAssessmentId(assessmentId);
    setActiveSection('parents');
  };

  const addClassroom = (cls: Omit<Classroom, 'id' | 'createdAt'>): Classroom => {
    const newCls: Classroom = {
      ...cls,
      id: `cls-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    setClasses((prev) => [...prev, newCls]);
    if (!selectedClassId) setSelectedClassId(newCls.id);
    if (teacherUser?.authProvider === 'google') {
      void createClassroomInFirestore(teacherUser.uid, newCls).catch((e) =>
        console.error('Failed to sync classroom to Firestore:', e)
      );
    }
    return newCls;
  };

  const updateClassroom = (cls: Classroom) => {
    setClasses((prev) => prev.map((c) => (c.id === cls.id ? cls : c)));
    if (teacherUser?.authProvider === 'google') {
      void updateClassroomInFirestore(teacherUser.uid, cls).catch((e) =>
        console.error('Failed to update classroom in Firestore:', e)
      );
    }
  };

  const addStudent = (student: Omit<Student, 'id' | 'createdAt'>): Student => {
    const newStu: Student = {
      ...student,
      id: `stu-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    setStudents((prev) => [...prev, newStu]);
    if (!selectedStudentId) setSelectedStudentId(newStu.id);
    if (teacherUser?.authProvider === 'google') {
      void createStudentInFirestore(teacherUser.uid, newStu).catch((e) =>
        console.error('Failed to sync student to Firestore:', e)
      );
    }
    return newStu;
  };

  const updateStudent = (student: Student) => {
    setStudents((prev) => prev.map((s) => (s.id === student.id ? student : s)));
    if (teacherUser?.authProvider === 'google') {
      void updateStudentInFirestore(teacherUser.uid, student).catch((e) =>
        console.error('Failed to update student in Firestore:', e)
      );
    }
  };

  const updateStudentLanguage = (studentId: string, language: LanguageCode) => {
    const target = students.find((s) => s.id === studentId);
    setStudents((prev) =>
      prev.map((s) => (s.id === studentId ? { ...s, preferredLanguage: language } : s))
    );
    if (target && teacherUser?.authProvider === 'google') {
      void updateStudentInFirestore(teacherUser.uid, {
        ...target,
        preferredLanguage: language,
      }).catch((e) => console.error('Failed to update student language in Firestore:', e));
    }
  };

  const saveNewAssessment = async (
    assessment: ReadingAssessment,
    audioBlob?: Blob | null
  ) => {
    const isGoogle = teacherUser?.authProvider === 'google';
    const finalAssessment: ReadingAssessment = {
      ...assessment,
      syncStatus: !isOnline ? 'Pending Sync' : isGoogle ? 'Synced' : 'Saved Locally',
    };
    if (audioBlob && audioBlob.size > 0) {
      await saveAudioRecording(finalAssessment.id, audioBlob);
    }
    setAssessments((prev) => [...prev, finalAssessment]);
    setSelectedAssessmentId(finalAssessment.id);
    setSelectedStudentId(finalAssessment.studentId);

    if (isGoogle && teacherUser) {
      try {
        await createAssessmentInFirestore(teacherUser.uid, finalAssessment);
      } catch (e) {
        console.error('Failed to save assessment to Firestore:', e);
        setAssessments((prev) =>
          prev.map((a) =>
            a.id === finalAssessment.id ? { ...a, syncStatus: 'Saved Locally' } : a
          )
        );
      }
    }
  };

  const updateAssessment = (assessment: ReadingAssessment) => {
    setAssessments((prev) => prev.map((a) => (a.id === assessment.id ? assessment : a)));
    if (teacherUser?.authProvider === 'google') {
      void updateAssessmentInFirestore(teacherUser.uid, assessment).catch((e) =>
        console.error('Failed to update assessment in Firestore:', e)
      );
    }
  };

  const saveComprehensionResult = (
    assessmentId: string,
    score: number,
    responses: ComprehensionResponse[]
  ) => {
    const target = assessments.find((a) => a.id === assessmentId);
    setAssessments((prev) =>
      prev.map((a) =>
        a.id === assessmentId
          ? { ...a, comprehensionScore: score, comprehensionResponses: responses }
          : a
      )
    );
    if (target && teacherUser?.authProvider === 'google') {
      void updateAssessmentInFirestore(teacherUser.uid, {
        ...target,
        comprehensionScore: score,
        comprehensionResponses: responses,
      }).catch((e) => console.error('Failed to save comprehension result:', e));
    }
  };

  const addPracticeSession = (session: Omit<PracticeSession, 'id'>) => {
    const created: PracticeSession = {
      ...session,
      id: `prac-${Date.now()}`,
    };
    setPracticeSessions((prev) => [...prev, created]);
    if (teacherUser?.authProvider === 'google') {
      void createPracticeSessionInFirestore(teacherUser.uid, created).catch((e) =>
        console.error('Failed to sync practice session:', e)
      );
    }
  };

  const addParentMessage = (
    msg: Omit<ParentMessage, 'id' | 'createdAt'>
  ): ParentMessage => {
    const created: ParentMessage = {
      ...msg,
      id: `pmsg-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    setParentMessages((prev) => [created, ...prev]);
    if (teacherUser?.authProvider === 'google') {
      void createParentMessageInFirestore(teacherUser.uid, created).catch((e) =>
        console.error('Failed to sync parent message:', e)
      );
    }
    return created;
  };

  const markParentMessageShared = (msgId: string) => {
    const sharedAt = new Date().toISOString();
    const target = parentMessages.find((m) => m.id === msgId);
    setParentMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, sharedDemo: true, sharedAt } : m))
    );
    if (target && teacherUser?.authProvider === 'google') {
      void updateParentMessageInFirestore(teacherUser.uid, {
        ...target,
        sharedDemo: true,
        sharedAt,
      }).catch((e) => console.error('Failed to update parent message:', e));
    }
  };

  const updateSettings = (partial: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...partial };
      if (teacherUser?.authProvider === 'google') {
        void updateTeacherSettingsInFirestore(teacherUser.uid, next).catch((e) =>
          console.error('Failed to sync teacher settings:', e)
        );
      }
      return next;
    });
    if (partial.teacherName && teacherUser) {
      setTeacherUser((prev) =>
        prev ? { ...prev, name: partial.teacherName || prev.name } : prev
      );
    }
  };

  const syncPendingAssessments = () => {
    if (!isOnline) return;
    if (teacherUser?.authProvider === 'google') {
      assessments
        .filter((a) => a.syncStatus !== 'Synced')
        .forEach((a) => {
          void createAssessmentInFirestore(teacherUser.uid, a).then(() => {
            setAssessments((prev) =>
              prev.map((item) =>
                item.id === a.id ? { ...item, syncStatus: 'Synced' } : item
              )
            );
          });
        });
      return;
    }
    setAssessments((prev) =>
      prev.map((a) =>
        a.syncStatus === 'Pending Sync' ? { ...a, syncStatus: 'Saved Locally' } : a
      )
    );
  };

  const resetDemoData = async () => {
    const uid = teacherUser?.uid || 'demo-teacher';
    clearAllLocalStorage(uid);
    await clearAudioRecordings();
    setClasses(INITIAL_CLASSES);
    setStudents(INITIAL_STUDENTS);
    setAssessments(INITIAL_ASSESSMENTS);
    setPassages(INITIAL_PASSAGES);
    setPracticeSessions(INITIAL_PRACTICE_SESSIONS);
    setParentMessages(INITIAL_PARENT_MESSAGES);
    setSettings((prev) => ({
      ...DEMO_DEFAULT_SETTINGS,
      teacherName: teacherUser?.name || DEMO_DEFAULT_SETTINGS.teacherName,
      schoolName: prev.schoolName || DEMO_DEFAULT_SETTINGS.schoolName,
    }));
    setSelectedClassId(INITIAL_CLASSES[0]?.id ?? null);
    setSelectedStudentId(INITIAL_STUDENTS[0]?.id ?? null);
    setSelectedAssessmentId(
      INITIAL_ASSESSMENTS[INITIAL_ASSESSMENTS.length - 1]?.id ?? null
    );
  };

  const clearAllData = async () => {
    const uid = teacherUser?.uid;
    clearAllLocalStorage(uid);
    await clearAudioRecordings();
    if (teacherUser?.authProvider === 'google') {
      await clearTeacherWorkspaceInFirestore(teacherUser.uid);
    }
    setClasses([]);
    setStudents([]);
    setAssessments([]);
    setPracticeSessions([]);
    setParentMessages([]);
    setPassages(INITIAL_PASSAGES);
    setSelectedClassId(null);
    setSelectedStudentId(null);
    setSelectedAssessmentId(null);
  };

  return (
    <AppContext.Provider
      value={{
        teacherUser,
        pendingGoogleUser,
        authReady,
        authError,
        signInWithGoogle,
        completeTeacherSetup,
        signInDemoTeacher,
        signOutTeacher,
        classes,
        students,
        assessments,
        passages,
        practiceSessions,
        parentMessages,
        settings,
        isOnline,
        activeSection,
        selectedClassId,
        selectedStudentId,
        assessmentTargetStudentId,
        selectedAssessmentId,
        setActiveSection: navigateToSection,
        toggleTheme,
        openClassDetail,
        openStudentProfile,
        openAssessmentReport,
        startAssessmentForStudent,
        openParentUpdateForStudent,
        addClassroom,
        updateClassroom,
        addStudent,
        updateStudent,
        updateStudentLanguage,
        saveNewAssessment,
        updateAssessment,
        saveComprehensionResult,
        addPracticeSession,
        addParentMessage,
        markParentMessageShared,
        updateSettings,
        syncPendingAssessments,
        resetDemoData,
        clearAllData,
        pendingSyncCount,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
