import {
  AppSettings,
  Classroom,
  ParentMessage,
  PracticeSession,
  ReadingAssessment,
  ReadingPassage,
  Student,
  TeacherUser,
} from '../types';

const LEGACY_KEYS = [
  'read_saathi_classes_v1',
  'read_saathi_students_v1',
  'read_saathi_assessments_v1',
  'read_saathi_passages_v1',
  'read_saathi_practice_v1',
  'read_saathi_parent_messages_v1',
  'read_saathi_settings_v1',
  'read_saathi_initialized_v1',
];

const DEMO_AUTH_KEY = 'read_saathi_demo_teacher_v1';
const AUDIO_DB_NAME = 'ReadSaathiAudioDB';
const AUDIO_STORE_NAME = 'recordings';

export interface PersistedState {
  classes: Classroom[];
  students: Student[];
  assessments: ReadingAssessment[];
  passages: ReadingPassage[];
  practiceSessions: PracticeSession[];
  parentMessages: ParentMessage[];
  settings: AppSettings;
}

export const DEFAULT_SETTINGS: AppSettings = {
  teacherName: '',
  schoolName: '',
  interfaceLanguage: 'en',
  defaultAssessmentLanguage: 'hi-IN',
  parentCommunicationLanguage: 'hi-IN',
  theme: 'light',
  offlineModeSimulated: false,
  speechRate: 0.9,
  pauseThresholdMs: 850,
  externalAsrEndpoint: '',
};

export const DEMO_DEFAULT_SETTINGS: AppSettings = {
  ...DEFAULT_SETTINGS,
  teacherName: 'Sunita Sharma',
  schoolName: 'Rajkiya Prathmik Vidyalaya, Sector 4',
};

function getScopedKeys(uid: string) {
  const safeUid = uid.replace(/[^a-zA-Z0-9_-]/g, '_');
  const prefix = `read_saathi_v2_${safeUid}`;
  return {
    classes: `${prefix}_classes`,
    students: `${prefix}_students`,
    assessments: `${prefix}_assessments`,
    passages: `${prefix}_passages`,
    practice: `${prefix}_practice`,
    parentMessages: `${prefix}_parent_messages`,
    settings: `${prefix}_settings`,
    initialized: `${prefix}_initialized`,
  };
}

function mergePassages(
  storedPassages: ReadingPassage[],
  seedPassages: ReadingPassage[]
): ReadingPassage[] {
  const existingIds = new Set(storedPassages.map((p) => p.id));
  return [
    ...storedPassages,
    ...seedPassages.filter((sp) => !existingIds.has(sp.id)),
  ];
}

/**
 * Loads existing workspace data for a specific teacher UID from LocalStorage.
 * Never returns data from another user or legacy unscoped keys.
 */
export function loadFromLocalStorage(
  uid: string,
  seedPassages: ReadingPassage[] = []
): PersistedState | null {
  try {
    if (!uid) return null;
    const keys = getScopedKeys(uid);
    const initialized = localStorage.getItem(keys.initialized);
    if (!initialized) return null;

    const classes = JSON.parse(localStorage.getItem(keys.classes) || '[]');
    const students = JSON.parse(localStorage.getItem(keys.students) || '[]');
    const assessments = JSON.parse(localStorage.getItem(keys.assessments) || '[]');
    const storedPassages: ReadingPassage[] = JSON.parse(
      localStorage.getItem(keys.passages) || '[]'
    );
    const practiceSessions = JSON.parse(localStorage.getItem(keys.practice) || '[]');
    const parentMessages = JSON.parse(localStorage.getItem(keys.parentMessages) || '[]');
    const settings = {
      ...DEFAULT_SETTINGS,
      ...JSON.parse(localStorage.getItem(keys.settings) || '{}'),
    };

    return {
      classes,
      students,
      assessments,
      passages: mergePassages(storedPassages, seedPassages),
      practiceSessions,
      parentMessages,
      settings,
    };
  } catch {
    return null;
  }
}

export function saveToLocalStorage(uid: string, state: PersistedState): void {
  try {
    if (!uid) return;
    const keys = getScopedKeys(uid);
    localStorage.setItem(keys.classes, JSON.stringify(state.classes));
    localStorage.setItem(keys.students, JSON.stringify(state.students));
    localStorage.setItem(keys.assessments, JSON.stringify(state.assessments));
    localStorage.setItem(keys.passages, JSON.stringify(state.passages));
    localStorage.setItem(keys.practice, JSON.stringify(state.practiceSessions));
    localStorage.setItem(keys.parentMessages, JSON.stringify(state.parentMessages));
    localStorage.setItem(keys.settings, JSON.stringify(state.settings));
    localStorage.setItem(keys.initialized, 'true');
  } catch (err) {
    console.error('Failed to persist Read Saathi data locally:', err);
  }
}

export function loadDemoTeacherSession(): TeacherUser | null {
  try {
    const raw = localStorage.getItem(DEMO_AUTH_KEY);
    return raw ? (JSON.parse(raw) as TeacherUser) : null;
  } catch {
    return null;
  }
}

export function saveDemoTeacherSession(user: TeacherUser | null): void {
  try {
    if (user) {
      localStorage.setItem(DEMO_AUTH_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(DEMO_AUTH_KEY);
    }
  } catch {
    // ignore
  }
}

export function clearAllLocalStorage(uid?: string): void {
  LEGACY_KEYS.forEach((key) => localStorage.removeItem(key));
  if (uid) {
    const keys = getScopedKeys(uid);
    Object.values(keys).forEach((key) => localStorage.removeItem(key));
  }
}

export function getLocalStorageUsageBytes(): number {
  let total = 0;
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && key.startsWith('read_saathi_')) {
      const val = localStorage.getItem(key);
      if (val) total += val.length * 2;
    }
  }
  return total;
}

function openAudioDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('IndexedDB not supported'));
      return;
    }
    const request = indexedDB.open(AUDIO_DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(AUDIO_STORE_NAME)) {
        db.createObjectStore(AUDIO_STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveAudioRecording(assessmentId: string, blob: Blob): Promise<void> {
  try {
    const db = await openAudioDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(AUDIO_STORE_NAME, 'readwrite');
      const store = tx.objectStore(AUDIO_STORE_NAME);
      const req = store.put(blob, assessmentId);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
    db.close();
  } catch (err) {
    console.warn('Could not save audio to IndexedDB:', err);
  }
}

export async function getAudioRecording(assessmentId: string): Promise<Blob | null> {
  try {
    const db = await openAudioDb();
    const result = await new Promise<Blob | null>((resolve, reject) => {
      const tx = db.transaction(AUDIO_STORE_NAME, 'readonly');
      const store = tx.objectStore(AUDIO_STORE_NAME);
      const req = store.get(assessmentId);
      req.onsuccess = () => resolve((req.result as Blob) || null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return result;
  } catch {
    return null;
  }
}

export async function clearAudioRecordings(): Promise<void> {
  try {
    const db = await openAudioDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(AUDIO_STORE_NAME, 'readwrite');
      const store = tx.objectStore(AUDIO_STORE_NAME);
      const req = store.clear();
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
    db.close();
  } catch {
    // ignore
  }
}
