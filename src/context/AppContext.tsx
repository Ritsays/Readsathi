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
  deleteStudentCustomPassageOnServer,
  exchangeFirebaseTokenForSession,
  getAuthToken,
  loginStudentWithPin,
  loginTeacherWithPassword,
  logoutOnServer,
  registerTeacherWithPassword,
  saveStudentCustomPassageToServer,
  saveTeacherWorkspaceOnServer,
  setAuthToken,
  startDemoTeacherSessionOnServer,
  submitStudentAssessmentToServer,
  submitStudentPracticeToServer,
  syncTeacherRosterOnServer,
  uploadAssessmentAudio,
} from '../services/apiAuth';
import {
  clearTeacherWorkspaceInFirestore,
  createAssessmentInFirestore,
  createClassroomInFirestore,
  createCustomPassageInFirestore,
  createParentMessageInFirestore,
  createPracticeSessionInFirestore,
  createStudentInFirestore,
  createTeacherProfile,
  deleteCustomPassageInFirestore,
  fetchTeacherProfile,
  fetchTeacherWorkspace,
  TeacherProfileDoc,
  updateAssessmentInFirestore,
  updateClassroomInFirestore,
  updateCustomPassageInFirestore,
  updateParentMessageInFirestore,
  updateStudentInFirestore,
  updateTeacherSettingsInFirestore,
} from '../services/firestoreService';
import {
  normalizeTextForLanguage,
  tokenizeWordsForLanguage,
} from '../services/hindiNlp';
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
  DifficultyLevel,
  GradeLevel,
  LanguageCode,
  NavSection,
  ParentMessage,
  PracticeSession,
  ReadingAssessment,
  ReadingPassage,
  RouteGuardAlert,
  Student,
  StudentNavSection,
  StudentPortalData,
  TeacherSetupInput,
  TeacherUser,
  UserRole,
} from '../types';

export interface CustomPassageInput {
  title?: string;
  titleEn?: string;
  grade: GradeLevel;
  language: LanguageCode;
  difficulty: DifficultyLevel;
  text: string;
}

const VALID_TEACHER_SECTIONS: NavSection[] = [
  'dashboard',
  'classes',
  'students',
  'assess',
  'reports',
  'heatmap',
  'insights',
  'practice',
  'comprehension',
  'assistant',
  'parents',
  'history',
  'settings',
];

const VALID_STUDENT_SECTIONS: StudentNavSection[] = [
  'home',
  'read',
  'reports',
  'profile',
  'practice',
];

function generateClassCode(grade: number, section: string): string {
  const cleanSec = (section || 'A').replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 2) || 'A';
  const rand = Math.floor(100 + Math.random() * 900);
  return `RS-${grade}${cleanSec}${rand}`;
}

function generateStudentPin(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

interface AppContextValue {
  userRole: UserRole | null;
  teacherUser: TeacherUser | null;
  studentPortal: StudentPortalData | null;
  pendingGoogleUser: TeacherUser | null;
  authReady: boolean;
  authError: string | null;
  routeGuardAlert: RouteGuardAlert | null;
  dismissRouteGuardAlert: () => void;
  clearAuthError: () => void;
  signInWithGoogle: () => Promise<void>;
  completeTeacherSetup: (input: TeacherSetupInput) => Promise<void>;
  signInTeacherPassword: (identifier: string, password: string) => Promise<boolean>;
  registerTeacherPasswordAccount: (params: {
    name: string;
    email: string;
    username: string;
    password: string;
    schoolName: string;
    roleTitle?: string;
  }) => Promise<boolean>;
  signInDemoTeacher: (
    name: string,
    schoolName?: string,
    includeSampleData?: boolean
  ) => Promise<void>;
  signInStudent: (
    classCode: string,
    studentCode: string,
    pin: string
  ) => Promise<boolean>;
  signOutUser: () => Promise<void>;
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
  studentSection: StudentNavSection;
  studentPracticeWords: string[];
  selectedClassId: string | null;
  selectedStudentId: string | null;
  assessmentTargetStudentId: string | null;
  selectedAssessmentId: string | null;
  studentTargetPassageId: string | null;
  studentSelectedReportId: string | null;
  setActiveSection: (section: NavSection) => void;
  setStudentSection: (section: StudentNavSection) => void;
  openStudentReadingPassage: (passageId?: string) => void;
  openStudentPracticeWords: (words?: string[]) => void;
  openStudentReport: (assessmentId?: string) => void;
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
  submitStudentReading: (assessment: ReadingAssessment, audioBlob?: Blob | null) => Promise<void>;
  submitStudentPractice: (session: PracticeSession) => Promise<void>;
  updateStudentPreferredLangLocal: (lang: LanguageCode) => void;
  addCustomPassage: (input: CustomPassageInput) => Promise<ReadingPassage>;
  updateCustomPassage: (passage: ReadingPassage) => Promise<ReadingPassage>;
  deleteCustomPassage: (passageId: string) => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [teacherUser, setTeacherUser] = useState<TeacherUser | null>(null);
  const [studentPortal, setStudentPortal] = useState<StudentPortalData | null>(null);
  const [pendingGoogleUser, setPendingGoogleUser] = useState<TeacherUser | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [routeGuardAlert, setRouteGuardAlert] = useState<RouteGuardAlert | null>(null);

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
  const [studentSection, setStudentSection] = useState<StudentNavSection>('home');
  const [studentTargetPassageId, setStudentTargetPassageId] = useState<string | null>(null);
  const [studentSelectedReportId, setStudentSelectedReportId] = useState<string | null>(null);
  const [studentPracticeWords, setStudentPracticeWords] = useState<string[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<string | null>(null);
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [assessmentTargetStudentId, setAssessmentTargetStudentId] = useState<string | null>(null);
  const [selectedAssessmentId, setSelectedAssessmentId] = useState<string | null>(null);

  const loadedUidRef = useRef<string | null>(null);
  const preLoginLangRef = useRef<LanguageCode>('hi-IN');

  const userRole: UserRole | null = studentPortal
    ? 'student'
    : teacherUser
      ? 'teacher'
      : null;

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
    setSettings((prev) => ({
      ...DEFAULT_SETTINGS,
      theme: prev.theme,
      defaultAssessmentLanguage: preserveLang || 'hi-IN',
      parentCommunicationLanguage: preserveLang || 'hi-IN',
    }));
  };

  useEffect(() => {
    if (!teacherUser && !studentPortal) {
      preLoginLangRef.current = settings.defaultAssessmentLanguage;
    }
  }, [teacherUser, studentPortal, settings.defaultAssessmentLanguage]);

  // Sync Tailwind v4 .dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings.theme]);

  // Keep URL hash synchronized with active role & section, and block cross-role hash tampering
  useEffect(() => {
    if (!authReady) return;

    const expectedHash = studentPortal
      ? `#/student/${studentSection}`
      : teacherUser
        ? `#/teacher/${activeSection}`
        : '#/login';

    if (window.location.hash !== expectedHash) {
      window.history.replaceState(null, '', expectedHash);
    }
  }, [authReady, teacherUser, studentPortal, activeSection, studentSection]);

  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash || '';
      if (!hash || hash === '#/' || hash === '#/login') return;

      if (hash.startsWith('#/teacher/')) {
        const target = hash.replace('#/teacher/', '') as NavSection;
        if (studentPortal) {
          setRouteGuardAlert({
            attemptedPath: hash,
            message:
              'Teacher workspace is restricted to Teacher accounts. Returned to your Student Reading Zone.',
          });
          window.history.replaceState(null, '', `#/student/${studentSection}`);
          return;
        }
        if (!teacherUser) {
          setRouteGuardAlert({
            attemptedPath: hash,
            message: 'Please sign in as a Teacher to open the Teacher Dashboard.',
          });
          window.history.replaceState(null, '', '#/login');
          return;
        }
        if (VALID_TEACHER_SECTIONS.includes(target)) {
          setActiveSection(target);
        }
      } else if (hash.startsWith('#/student/')) {
        const target = hash.replace('#/student/', '') as StudentNavSection;
        if (teacherUser) {
          setRouteGuardAlert({
            attemptedPath: hash,
            message:
              'Student Reading Zone routes are separate from Teacher sessions. Sign out first to sign in as a student.',
          });
          window.history.replaceState(null, '', `#/teacher/${activeSection}`);
          return;
        }
        if (!studentPortal) {
          setRouteGuardAlert({
            attemptedPath: hash,
            message: 'Please sign in with your Class Code, Student ID, and PIN to open the Student Portal.',
          });
          window.history.replaceState(null, '', '#/login');
          return;
        }
        if (target === ('progress' as unknown as StudentNavSection)) {
          setStudentSection('reports');
        } else if (VALID_STUDENT_SECTIONS.includes(target)) {
          setStudentSection(target);
        }
      }
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [teacherUser, studentPortal, activeSection, studentSection]);

  // Listen to Firebase Auth state for Google teacher sessions
  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!active) return;

      if (fbUser) {
        setAuthReady(false);
        setAuthError(null);
        setStudentPortal(null);
        saveDemoTeacherSession(null);
        resetInMemoryWorkspace(preLoginLangRef.current);

        try {
          const idToken = await fbUser.getIdToken();
          const exchanged = await exchangeFirebaseTokenForSession(idToken).catch(() => null);
          if (!active) return;
          if (exchanged?.token) {
            setAuthToken(exchanged.token);
          }

          const profile = await fetchTeacherProfile(fbUser.uid);
          if (!active) return;

          if (!profile || !profile.onboardingCompleted) {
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

          const ensuredClasses = workspace.classes.map((c) => ({
            ...c,
            classCode: c.classCode || generateClassCode(c.grade, c.section),
          }));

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
          setClasses(ensuredClasses);
          setStudents(workspace.students);
          setAssessments(workspace.assessments);
          setPracticeSessions(workspace.practiceSessions);
          setParentMessages(workspace.parentMessages);
          const remoteCustom = workspace.customPassages || [];
          const remoteIds = new Set(remoteCustom.map((p) => p.id));
          const localExtraCustom = (cached?.passages || []).filter(
            (p) => p.isCustom && !remoteIds.has(p.id)
          );
          const seedIds = new Set([...remoteCustom, ...localExtraCustom].map((p) => p.id));
          setPassages([
            ...remoteCustom,
            ...localExtraCustom,
            ...INITIAL_PASSAGES.filter((p) => !seedIds.has(p.id)),
          ]);
          setSelectedClassId(ensuredClasses[0]?.id ?? null);
          setSelectedStudentId(workspace.students[0]?.id ?? null);
          setSelectedAssessmentId(
            workspace.assessments[workspace.assessments.length - 1]?.id ?? null
          );
        } catch (err) {
          if (!active) return;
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
          // Ensure server Bearer token is minted for restored local demo session
          const serverDemo = await startDemoTeacherSessionOnServer({
            name: demo.name,
            schoolName: demo.schoolName,
            includeSampleData: demo.uid === 'demo-teacher',
          }).catch(() => null);
          if (!active) return;
          if (serverDemo?.token) {
            setAuthToken(serverDemo.token);
          }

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

  // Persist workspace locally & sync to backend for password teachers + student directory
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

    const timer = window.setTimeout(() => {
      if (teacherUser.authProvider === 'password') {
        void saveTeacherWorkspaceOnServer({
          classes,
          students,
          assessments,
          practiceSessions,
          parentMessages,
          passages,
          settings,
        }).catch(() => {});
      }

      void syncTeacherRosterOnServer({
        teacherName: teacherUser.name,
        schoolName: settings.schoolName || teacherUser.schoolName || 'Primary School',
        classes,
        students,
        assessments,
        practiceSessions,
        customPassages: passages.filter((p) => p.isCustom),
      })
        .then((res) => {
          const pendingA = res.pendingStudentActivity?.assessments || [];
          const pendingP = res.pendingStudentActivity?.practiceSessions || [];
          const pendingC = res.pendingStudentActivity?.customPassages || [];
          if (pendingA.length > 0) {
            setAssessments((prev) => {
              const ids = new Set(prev.map((a) => a.id));
              const additions = pendingA.filter((a) => !ids.has(a.id));
              if (additions.length === 0) return prev;
              if (teacherUser.authProvider === 'google') {
                additions.forEach((a) => {
                  void createAssessmentInFirestore(teacherUser.uid, a).catch(() => {});
                });
              }
              return [...prev, ...additions];
            });
          }
          if (pendingP.length > 0) {
            setPracticeSessions((prev) => {
              const ids = new Set(prev.map((p) => p.id));
              const additions = pendingP.filter((p) => !ids.has(p.id));
              if (additions.length === 0) return prev;
              if (teacherUser.authProvider === 'google') {
                additions.forEach((p) => {
                  void createPracticeSessionInFirestore(teacherUser.uid, p).catch(() => {});
                });
              }
              return [...prev, ...additions];
            });
          }
          if (pendingC.length > 0) {
            setPassages((prev) => {
              const map = new Map(prev.map((p) => [p.id, p]));
              let changed = false;
              for (const cp of pendingC) {
                const existing = map.get(cp.id);
                if (!existing || existing.text !== cp.text || existing.title !== cp.title) {
                  map.set(cp.id, cp);
                  changed = true;
                  if (teacherUser.authProvider === 'google') {
                    const fn = existing
                      ? updateCustomPassageInFirestore
                      : createCustomPassageInFirestore;
                    void fn(teacherUser.uid, cp).catch(() => {});
                  }
                }
              }
              if (!changed) return prev;
              const incomingIds = new Set(pendingC.map((p) => p.id));
              return [
                ...pendingC,
                ...prev.filter((p) => !incomingIds.has(p.id)),
              ];
            });
          }
        })
        .catch(() => {});
    }, 350);

    return () => window.clearTimeout(timer);
  }, [
    teacherUser,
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
    setRouteGuardAlert(null);
    try {
      await signInWithPopup(auth, googleProvider);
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
        classCode: generateClassCode(
          input.initialClassGrade,
          input.initialClassSection.trim() || 'A'
        ),
        assignedPassageIds: [],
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
    setStudentPortal(null);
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

  const applyTeacherWorkspace = (
    user: TeacherUser,
    ws: {
      classes?: Classroom[];
      students?: Student[];
      assessments?: ReadingAssessment[];
      practiceSessions?: PracticeSession[];
      parentMessages?: ParentMessage[];
      passages?: ReadingPassage[];
      settings?: Partial<AppSettings>;
    } | null
  ) => {
    const cached = loadFromLocalStorage(user.uid, INITIAL_PASSAGES);
    const source = ws && ((ws.classes?.length ?? 0) > 0 || (ws.students?.length ?? 0) > 0 || (ws.assessments?.length ?? 0) > 0)
      ? ws
      : cached;

    loadedUidRef.current = user.uid;
    setStudentPortal(null);
    setPendingGoogleUser(null);
    setTeacherUser(user);

    const nextClasses = (source?.classes || []).map((c) => ({
      ...c,
      classCode: c.classCode || generateClassCode(c.grade, c.section),
    }));
    const nextStudents = source?.students || [];
    const nextAssessments = source?.assessments || [];

    setClasses(nextClasses);
    setStudents(nextStudents);
    setAssessments(nextAssessments);
    setPracticeSessions(source?.practiceSessions || []);
    setParentMessages(source?.parentMessages || []);
    setPassages(source?.passages || INITIAL_PASSAGES);
    setSettings((prev) => ({
      ...DEFAULT_SETTINGS,
      ...(source?.settings || {}),
      theme: prev.theme,
      teacherName: user.name,
      schoolName: user.schoolName || (source?.settings?.schoolName as string) || 'My School',
      defaultAssessmentLanguage:
        (source?.settings?.defaultAssessmentLanguage as LanguageCode) || preLoginLangRef.current,
    }));
    setSelectedClassId(nextClasses[0]?.id ?? null);
    setSelectedStudentId(nextStudents[0]?.id ?? null);
    setSelectedAssessmentId(nextAssessments[nextAssessments.length - 1]?.id ?? null);
    setActiveSection('dashboard');
  };

  const signInTeacherPassword = async (
    identifier: string,
    password: string
  ): Promise<boolean> => {
    setAuthError(null);
    setRouteGuardAlert(null);
    try {
      const res = await loginTeacherWithPassword({ identifier, password });
      setAuthToken(res.token);
      saveDemoTeacherSession(null);
      applyTeacherWorkspace(res.teacher, res.workspace);
      return true;
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to sign in.');
      return false;
    }
  };

  const registerTeacherPasswordAccount = async (params: {
    name: string;
    email: string;
    username: string;
    password: string;
    schoolName: string;
    roleTitle?: string;
  }): Promise<boolean> => {
    setAuthError(null);
    setRouteGuardAlert(null);
    try {
      const res = await registerTeacherWithPassword(params);
      setAuthToken(res.token);
      saveDemoTeacherSession(null);
      applyTeacherWorkspace(res.teacher, res.workspace);
      return true;
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to create teacher account.');
      return false;
    }
  };

  const signInDemoTeacher = async (
    name: string,
    schoolName?: string,
    includeSampleData = false
  ) => {
    setAuthError(null);
    setRouteGuardAlert(null);
    const cleanName = name.trim() || (includeSampleData ? 'Sunita Sharma' : 'Teacher');
    const cleanSchool =
      schoolName?.trim() ||
      (includeSampleData ? DEMO_DEFAULT_SETTINGS.schoolName : 'My Primary School');
    const uid = includeSampleData ? 'demo-teacher' : 'local-teacher';

    let user: TeacherUser = {
      uid,
      name: cleanName,
      email: includeSampleData ? 'demo@readsaathi.local' : 'local@readsaathi.local',
      schoolName: cleanSchool,
      onboardingCompleted: true,
      authProvider: 'school-demo',
    };

    try {
      const srv = await startDemoTeacherSessionOnServer({
        name: cleanName,
        schoolName: cleanSchool,
        includeSampleData,
      });
      setAuthToken(srv.token);
      user = srv.teacher;
    } catch {
      // Offline fallback still permitted for local demo exploration
    }

    const existing = loadFromLocalStorage(uid, INITIAL_PASSAGES);
    saveDemoTeacherSession(user);
    loadedUidRef.current = uid;
    setStudentPortal(null);
    setPendingGoogleUser(null);
    setTeacherUser(user);

    if (existing) {
      setClasses(existing.classes);
      setStudents(existing.students);
      setAssessments(existing.assessments);
      setPassages(existing.passages);
      setPracticeSessions(existing.practiceSessions);
      setParentMessages(existing.parentMessages);
      setSettings((prev) => ({
        ...existing.settings,
        theme: prev.theme,
        teacherName: cleanName,
        schoolName: cleanSchool,
      }));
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
      setSettings((prev) => ({
        ...DEMO_DEFAULT_SETTINGS,
        theme: prev.theme,
        teacherName: cleanName,
        schoolName: cleanSchool,
        defaultAssessmentLanguage: preLoginLangRef.current,
      }));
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
      setSettings((prev) => ({
        ...DEFAULT_SETTINGS,
        theme: prev.theme,
        teacherName: cleanName,
        schoolName: cleanSchool,
        defaultAssessmentLanguage: preLoginLangRef.current,
        parentCommunicationLanguage: preLoginLangRef.current,
      }));
      setSelectedClassId(null);
      setSelectedStudentId(null);
      setSelectedAssessmentId(null);
    }
    setActiveSection('dashboard');
  };

  const signInStudent = async (
    classCode: string,
    studentCode: string,
    pin: string
  ): Promise<boolean> => {
    setAuthError(null);
    setRouteGuardAlert(null);
    try {
      const res = await loginStudentWithPin({ classCode, studentCode, pin });
      // Strictly isolate student session: clear any teacher state before activating student portal
      saveDemoTeacherSession(null);
      setPendingGoogleUser(null);
      setTeacherUser(null);
      resetInMemoryWorkspace(res.portal.student.preferredLanguage);
      setAuthToken(res.token);
      setStudentPortal(res.portal);
      setStudentSection('home');
      setStudentTargetPassageId(null);
      setStudentPracticeWords(res.portal.recommendedWords || []);
      return true;
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Could not log in. Check your Class Code, Student ID, and PIN.'
      );
      return false;
    }
  };

  const signOutUser = async () => {
    saveDemoTeacherSession(null);
    setPendingGoogleUser(null);
    setTeacherUser(null);
    setStudentPortal(null);
    setRouteGuardAlert(null);
    setAuthError(null);
    await logoutOnServer();
    resetInMemoryWorkspace(preLoginLangRef.current);
    try {
      await signOut(auth);
    } catch {
      // ignore if not Firebase signed in
    }
  };

  const toggleTheme = () => {
    setSettings((prev) => {
      const nextTheme: 'dark' | 'light' = prev.theme === 'dark' ? 'light' : 'dark';
      const next: AppSettings = { ...prev, theme: nextTheme };
      if (teacherUser?.authProvider === 'google') {
        void updateTeacherSettingsInFirestore(teacherUser.uid, next).catch(() => {});
      }
      return next;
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

  const openStudentReadingPassage = (passageId?: string) => {
    setStudentTargetPassageId(passageId || null);
    setStudentSection('read');
  };

  const openStudentPracticeWords = (words?: string[]) => {
    if (words && words.length > 0) {
      setStudentPracticeWords(words);
    }
    setStudentSection('practice');
  };

  const openStudentReport = (assessmentId?: string) => {
    if (assessmentId) {
      setStudentSelectedReportId(assessmentId);
    }
    setStudentSection('reports');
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
      classCode: cls.classCode?.trim().toUpperCase() || generateClassCode(cls.grade, cls.section),
      assignedPassageIds: cls.assignedPassageIds || [],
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
    const normalized: Classroom = {
      ...cls,
      classCode: cls.classCode?.trim().toUpperCase() || generateClassCode(cls.grade, cls.section),
    };
    setClasses((prev) => prev.map((c) => (c.id === normalized.id ? normalized : c)));
    if (teacherUser?.authProvider === 'google') {
      void updateClassroomInFirestore(teacherUser.uid, normalized).catch((e) =>
        console.error('Failed to update classroom in Firestore:', e)
      );
    }
  };

  const addStudent = (student: Omit<Student, 'id' | 'createdAt'>): Student => {
    const newStu: Student = {
      ...student,
      id: `stu-${Date.now()}`,
      loginPin: student.loginPin?.trim() || generateStudentPin(),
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
    const isCloud =
      teacherUser?.authProvider === 'google' || teacherUser?.authProvider === 'password';
    const finalAssessment: ReadingAssessment = {
      ...assessment,
      syncStatus: !isOnline ? 'Pending Sync' : isCloud ? 'Synced' : 'Saved Locally',
    };
    if (audioBlob && audioBlob.size > 0) {
      await saveAudioRecording(finalAssessment.id, audioBlob);
      if (getAuthToken()) {
        await uploadAssessmentAudio(finalAssessment.id, audioBlob, {
          studentId: finalAssessment.studentId,
          classId: finalAssessment.classId,
        }).catch((e) => console.warn('Could not upload assessment audio to server:', e));
      }
    }
    setAssessments((prev) => [...prev, finalAssessment]);
    setSelectedAssessmentId(finalAssessment.id);
    setSelectedStudentId(finalAssessment.studentId);

    if (teacherUser?.authProvider === 'google' && teacherUser) {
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
      theme: prev.theme,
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

  const submitStudentReading = async (
    assessment: ReadingAssessment,
    audioBlob?: Blob | null
  ) => {
    if (audioBlob && audioBlob.size > 0) {
      await saveAudioRecording(assessment.id, audioBlob);
    }
    const res = await submitStudentAssessmentToServer(assessment);
    if (audioBlob && audioBlob.size > 0 && getAuthToken()) {
      await uploadAssessmentAudio(assessment.id, audioBlob, {
        studentId: assessment.studentId,
        classId: assessment.classId,
      }).catch((e) => console.warn('Could not upload student audio to server:', e));
    }
    setStudentPortal(res.portal);
    setStudentSelectedReportId(assessment.id);
    if (res.portal.recommendedWords.length > 0) {
      setStudentPracticeWords(res.portal.recommendedWords);
    }
  };

  const submitStudentPractice = async (session: PracticeSession) => {
    const res = await submitStudentPracticeToServer(session);
    setStudentPortal(res.portal);
  };

  const updateStudentPreferredLangLocal = (lang: LanguageCode) => {
    setStudentPortal((prev) =>
      prev ? { ...prev, student: { ...prev.student, preferredLanguage: lang } } : prev
    );
  };

  const buildPassageObject = (
    input: CustomPassageInput,
    existing?: ReadingPassage
  ): ReadingPassage => {
    const cleanText = input.text.trim();
    const tokens = tokenizeWordsForLanguage(cleanText, input.language);
    const wordCount = Math.max(1, tokens.length || cleanText.split(/\s+/).filter(Boolean).length);
    const estimatedSeconds = Math.max(10, Math.round(wordCount * 1.4));
    const derivedTitle =
      (input.title || '').trim() || cleanText.split(/\s+/).slice(0, 4).join(' ');
    const derivedTitleEn = (input.titleEn || '').trim() || derivedTitle;
    const sampleTranscript = normalizeTextForLanguage(cleanText, input.language) || cleanText;

    return {
      id:
        existing?.id ||
        `pas-custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      title: derivedTitle,
      titleEn: derivedTitleEn,
      grade: input.grade,
      language: input.language,
      difficulty: input.difficulty,
      estimatedSeconds,
      text: cleanText,
      wordCount,
      demoTranscripts: [
        {
          label: 'Practice Check',
          description: 'Sample clear reading for quick check',
          transcript: sampleTranscript,
          durationSeconds: estimatedSeconds,
        },
      ],
      comprehensionQuestions: existing?.comprehensionQuestions || [],
      isCustom: true,
      createdByRole: existing?.createdByRole || (userRole === 'student' ? 'student' : 'teacher'),
      createdAt: existing?.createdAt || new Date().toISOString(),
    };
  };

  const addCustomPassage = async (input: CustomPassageInput): Promise<ReadingPassage> => {
    const created = buildPassageObject(input);
    if (userRole === 'student' && studentPortal) {
      setStudentPortal((prev) =>
        prev
          ? {
              ...prev,
              customPassages: [created, ...(prev.customPassages || [])],
            }
          : prev
      );
      const res = await saveStudentCustomPassageToServer(created, false);
      setStudentPortal(res.portal);
      return created;
    }

    setPassages((prev) => [created, ...prev]);
    if (teacherUser?.authProvider === 'google') {
      void createCustomPassageInFirestore(teacherUser.uid, created).catch((e) =>
        console.error('Failed to save custom passage to Firestore:', e)
      );
    }
    return created;
  };

  const updateCustomPassage = async (passage: ReadingPassage): Promise<ReadingPassage> => {
    const updated = buildPassageObject(
      {
        title: passage.title,
        titleEn: passage.titleEn,
        grade: passage.grade,
        language: passage.language,
        difficulty: passage.difficulty,
        text: passage.text,
      },
      passage
    );

    if (userRole === 'student' && studentPortal) {
      setStudentPortal((prev) =>
        prev
          ? {
              ...prev,
              customPassages: (prev.customPassages || []).map((p) =>
                p.id === updated.id ? updated : p
              ),
            }
          : prev
      );
      const res = await saveStudentCustomPassageToServer(updated, true);
      setStudentPortal(res.portal);
      return updated;
    }

    setPassages((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    if (teacherUser?.authProvider === 'google') {
      void updateCustomPassageInFirestore(teacherUser.uid, updated).catch((e) =>
        console.error('Failed to update custom passage in Firestore:', e)
      );
    }
    return updated;
  };

  const deleteCustomPassage = async (passageId: string): Promise<void> => {
    if (userRole === 'student' && studentPortal) {
      setStudentPortal((prev) =>
        prev
          ? {
              ...prev,
              customPassages: (prev.customPassages || []).filter((p) => p.id !== passageId),
            }
          : prev
      );
      const res = await deleteStudentCustomPassageOnServer(passageId);
      setStudentPortal(res.portal);
      return;
    }

    setPassages((prev) => prev.filter((p) => p.id !== passageId));
    setClasses((prev) =>
      prev.map((c) =>
        c.assignedPassageIds?.includes(passageId)
          ? {
              ...c,
              assignedPassageIds: c.assignedPassageIds.filter((id) => id !== passageId),
            }
          : c
      )
    );
    if (teacherUser?.authProvider === 'google') {
      void deleteCustomPassageInFirestore(teacherUser.uid, passageId).catch((e) =>
        console.error('Failed to delete custom passage from Firestore:', e)
      );
    }
  };

  const exposedPassages = useMemo(() => {
    if (!studentPortal) return passages;
    const custom = studentPortal.customPassages || [];
    const customIds = new Set(custom.map((p) => p.id));
    return [...custom, ...INITIAL_PASSAGES.filter((p) => !customIds.has(p.id))];
  }, [studentPortal, passages]);

  return (
    <AppContext.Provider
      value={{
        userRole,
        teacherUser,
        studentPortal,
        pendingGoogleUser,
        authReady,
        authError,
        routeGuardAlert,
        dismissRouteGuardAlert: () => setRouteGuardAlert(null),
        clearAuthError: () => setAuthError(null),
        signInWithGoogle,
        completeTeacherSetup,
        signInTeacherPassword,
        registerTeacherPasswordAccount,
        signInDemoTeacher,
        signInStudent,
        signOutUser,
        signOutTeacher: signOutUser,
        classes,
        students,
        assessments,
        passages: exposedPassages,
        practiceSessions,
        parentMessages,
        settings,
        isOnline,
        activeSection,
        studentSection,
        studentPracticeWords,
        selectedClassId,
        selectedStudentId,
        assessmentTargetStudentId,
        selectedAssessmentId,
        studentTargetPassageId,
        studentSelectedReportId,
        setActiveSection: navigateToSection,
        setStudentSection,
        openStudentReadingPassage,
        openStudentPracticeWords,
        openStudentReport,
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
        submitStudentReading,
        submitStudentPractice,
        updateStudentPreferredLangLocal,
        addCustomPassage,
        updateCustomPassage,
        deleteCustomPassage,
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
