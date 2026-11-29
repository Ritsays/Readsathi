import fs from 'node:fs';
import path from 'node:path';
import { hashSecret, verifySecret } from './auth.ts';

export interface StoredTeacherAccount {
  uid: string;
  username: string;
  email: string;
  name: string;
  schoolName: string;
  roleTitle: string;
  cityState?: string;
  passwordHash: string;
  createdAt: string;
}

export interface StoredTeacherWorkspace {
  classes: unknown[];
  students: unknown[];
  assessments: unknown[];
  practiceSessions: unknown[];
  parentMessages: unknown[];
  passages?: unknown[];
  settings: Record<string, unknown>;
  updatedAt: string;
}

export interface StudentDirectoryEntry {
  key: string; // `${teacherId}::${studentId}`
  teacherId: string;
  teacherName: string;
  schoolName: string;
  classId: string;
  className: string;
  classCode: string;
  studentId: string;
  studentCode: string;
  name: string;
  grade: number;
  preferredLanguage: string;
  pinHash: string;
  assignedPassageIds: string[];
  assessments: unknown[];
  practiceSessions: unknown[];
  customPassages?: unknown[];
  updatedAt: string;
}

export interface PendingStudentActivity {
  assessments: unknown[];
  practiceSessions: unknown[];
  customPassages?: unknown[];
}

export interface StoredAudioMeta {
  assessmentId: string;
  teacherId: string;
  studentId: string;
  classId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
}

export interface StoreSchema {
  teachers: StoredTeacherAccount[];
  workspaces: Record<string, StoredTeacherWorkspace>;
  studentDirectory: Record<string, StudentDirectoryEntry>;
  pendingTeacherMerges: Record<string, PendingStudentActivity>;
  audioRegistry: Record<string, StoredAudioMeta>;
}

const DATA_DIR = path.resolve(process.cwd(), '.readsaathi-data');
const AUDIO_DIR = path.join(DATA_DIR, 'audio');
const STORE_PATH = path.join(DATA_DIR, 'store.json');

function buildDemoStudentsSeed(): Record<string, StudentDirectoryEntry> {
  const now = new Date().toISOString();
  const demoEntries: Array<{
    id: string;
    code: string;
    name: string;
    grade: number;
    classId: string;
    className: string;
    classCode: string;
    lang: string;
    pin: string;
    passages: string[];
  }> = [
    {
      id: 'stu-01',
      code: 'RS-201',
      name: 'Ravi Kumar',
      grade: 2,
      classId: 'cls-2a',
      className: 'Class 2-A',
      classCode: 'DEMO-2A',
      lang: 'hi-IN',
      pin: '1234',
      passages: ['pas-g2-ravi', 'pas-en-g2-kite', 'pas-gu-g2-river', 'pas-mr-g2-garden', 'pas-or-g2-rain'],
    },
    {
      id: 'stu-02',
      code: 'RS-202',
      name: 'Asha Devi',
      grade: 2,
      classId: 'cls-2a',
      className: 'Class 2-A',
      classCode: 'DEMO-2A',
      lang: 'hi-IN',
      pin: '2022',
      passages: ['pas-g2-ravi', 'pas-en-g2-kite'],
    },
    {
      id: 'stu-05',
      code: 'RS-205',
      name: 'Rohan Gupta',
      grade: 2,
      classId: 'cls-2a',
      className: 'Class 2-A',
      classCode: 'DEMO-2A',
      lang: 'en-IN',
      pin: '2025',
      passages: ['pas-en-g2-kite', 'pas-g2-ravi'],
    },
    {
      id: 'stu-08',
      code: 'RS-208',
      name: 'Kavya Patel',
      grade: 2,
      classId: 'cls-2a',
      className: 'Class 2-A',
      classCode: 'DEMO-2A',
      lang: 'gu-IN',
      pin: '2028',
      passages: ['pas-gu-g2-river', 'pas-g2-ravi'],
    },
    {
      id: 'stu-13',
      code: 'RS-301',
      name: 'Pooja Kumari',
      grade: 3,
      classId: 'cls-3b',
      className: 'Class 3-B',
      classCode: 'DEMO-3B',
      lang: 'hi-IN',
      pin: '3031',
      passages: ['pas-g3-tree', 'pas-bn-g3-boat', 'pas-ta-g3-rain'],
    },
  ];

  const out: Record<string, StudentDirectoryEntry> = {};
  for (const s of demoEntries) {
    const key = `demo-teacher::${s.id}`;
    out[key] = {
      key,
      teacherId: 'demo-teacher',
      teacherName: 'Sunita Sharma',
      schoolName: 'Govt. Primary School Rampur',
      classId: s.classId,
      className: s.className,
      classCode: s.classCode,
      studentId: s.id,
      studentCode: s.code,
      name: s.name,
      grade: s.grade,
      preferredLanguage: s.lang,
      pinHash: hashSecret(s.pin),
      assignedPassageIds: s.passages,
      assessments: [],
      practiceSessions: [],
      customPassages: [],
      updatedAt: now,
    };
  }
  return out;
}

function createEmptyStore(): StoreSchema {
  return {
    teachers: [],
    workspaces: {},
    studentDirectory: buildDemoStudentsSeed(),
    pendingTeacherMerges: {},
    audioRegistry: {},
  };
}

let memoryStore: StoreSchema | null = null;

export function loadStore(): StoreSchema {
  if (memoryStore) return memoryStore;
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.mkdirSync(AUDIO_DIR, { recursive: true });
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<StoreSchema>;
      const base = createEmptyStore();
      memoryStore = {
        teachers: Array.isArray(parsed.teachers) ? parsed.teachers : [],
        workspaces:
          parsed.workspaces && typeof parsed.workspaces === 'object'
            ? parsed.workspaces
            : {},
        studentDirectory:
          parsed.studentDirectory && typeof parsed.studentDirectory === 'object'
            ? { ...base.studentDirectory, ...parsed.studentDirectory }
            : base.studentDirectory,
        pendingTeacherMerges:
          parsed.pendingTeacherMerges && typeof parsed.pendingTeacherMerges === 'object'
            ? parsed.pendingTeacherMerges
            : {},
        audioRegistry:
          parsed.audioRegistry && typeof parsed.audioRegistry === 'object'
            ? parsed.audioRegistry
            : {},
      };
      return memoryStore;
    }
  } catch (err) {
    console.error('[store] Failed to read store.json, initializing fresh store:', err);
  }
  memoryStore = createEmptyStore();
  saveStore(memoryStore);
  return memoryStore;
}

export function saveStore(store: StoreSchema): void {
  memoryStore = store;
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmpPath = `${STORE_PATH}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf8');
    fs.renameSync(tmpPath, STORE_PATH);
  } catch (err) {
    console.error('[store] Failed to write store.json:', err);
  }
}

export function findTeacherByLogin(identifier: string): StoredTeacherAccount | undefined {
  const store = loadStore();
  const norm = identifier.trim().toLowerCase();
  return store.teachers.find(
    (t) => t.email.toLowerCase() === norm || t.username.toLowerCase() === norm
  );
}

export function registerTeacherAccount(params: {
  name: string;
  email: string;
  username: string;
  password: string;
  schoolName: string;
  roleTitle?: string;
  cityState?: string;
}): StoredTeacherAccount {
  const store = loadStore();
  const emailNorm = params.email.trim().toLowerCase();
  const usernameNorm = params.username.trim().toLowerCase();

  if (store.teachers.some((t) => t.email.toLowerCase() === emailNorm)) {
    throw new Error('An account with this email already exists.');
  }
  if (store.teachers.some((t) => t.username.toLowerCase() === usernameNorm)) {
    throw new Error('This username is already taken.');
  }

  const uid = `tch-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const account: StoredTeacherAccount = {
    uid,
    username: usernameNorm,
    email: emailNorm,
    name: params.name.trim(),
    schoolName: params.schoolName.trim(),
    roleTitle: params.roleTitle?.trim() || 'Primary Teacher (PRT)',
    cityState: params.cityState?.trim() || undefined,
    passwordHash: hashSecret(params.password),
    createdAt: new Date().toISOString(),
  };

  store.teachers.push(account);
  store.workspaces[uid] = {
    classes: [],
    students: [],
    assessments: [],
    practiceSessions: [],
    parentMessages: [],
    settings: {
      teacherName: account.name,
      schoolName: account.schoolName,
    },
    updatedAt: new Date().toISOString(),
  };
  saveStore(store);
  return account;
}

export function verifyTeacherPassword(
  identifier: string,
  password: string
): StoredTeacherAccount | null {
  const teacher = findTeacherByLogin(identifier);
  if (!teacher) return null;
  if (!verifySecret(password, teacher.passwordHash)) return null;
  return teacher;
}

export function getTeacherWorkspace(uid: string): StoredTeacherWorkspace | null {
  const store = loadStore();
  return store.workspaces[uid] || null;
}

export function saveTeacherWorkspace(
  uid: string,
  workspace: Omit<StoredTeacherWorkspace, 'updatedAt'>
): StoredTeacherWorkspace {
  const store = loadStore();
  const saved: StoredTeacherWorkspace = {
    ...workspace,
    updatedAt: new Date().toISOString(),
  };
  store.workspaces[uid] = saved;
  saveStore(store);
  return saved;
}

export interface SyncRosterClass {
  id: string;
  name: string;
  grade: number;
  classCode?: string;
  assignedPassageIds?: string[];
}

export interface SyncRosterStudent {
  id: string;
  studentCode: string;
  name: string;
  grade: number;
  classId: string;
  preferredLanguage: string;
  loginPin?: string;
  assignedPassageIds?: string[];
}

export function syncTeacherRosterToDirectory(params: {
  teacherId: string;
  teacherName: string;
  schoolName: string;
  classes: SyncRosterClass[];
  students: SyncRosterStudent[];
  assessments: Array<{ id: string; studentId: string } & Record<string, unknown>>;
  practiceSessions: Array<{ id: string; studentId: string } & Record<string, unknown>>;
  customPassages?: Array<{ id: string } & Record<string, unknown>>;
}): PendingStudentActivity {
  const store = loadStore();
  const now = new Date().toISOString();
  const classMap = new Map(params.classes.map((c) => [c.id, c]));
  const activeKeys = new Set<string>();
  const incomingCustom = Array.isArray(params.customPassages)
    ? params.customPassages.filter((p) => p && typeof p.id === 'string')
    : [];
  const incomingCustomIds = new Set(incomingCustom.map((p) => String(p.id)));

  for (const stu of params.students) {
    const cls = classMap.get(stu.classId);
    if (!cls) continue;
    const classCode = (cls.classCode || `RS-${cls.id.slice(-4)}`).trim().toUpperCase();
    const key = `${params.teacherId}::${stu.id}`;
    activeKeys.add(key);

    const existing = store.studentDirectory[key];
    const cleanPin = (stu.loginPin || '').trim();
    const pinHash = cleanPin
      ? hashSecret(cleanPin)
      : existing?.pinHash || hashSecret('1234');

    const stuAssessments = params.assessments.filter((a) => a.studentId === stu.id);
    const stuPractice = params.practiceSessions.filter((p) => p.studentId === stu.id);

    // Preserve any newly submitted student activities not yet in teacher payload
    const knownAssessmentIds = new Set(stuAssessments.map((a) => String(a.id)));
    const extraStudentAssessments = (existing?.assessments || []).filter(
      (a) => !knownAssessmentIds.has(String((a as { id?: string }).id || ''))
    );

    const knownPracticeIds = new Set(stuPractice.map((p) => String(p.id)));
    const extraStudentPractice = (existing?.practiceSessions || []).filter(
      (p) => !knownPracticeIds.has(String((p as { id?: string }).id || ''))
    );

    // Preserve student-created custom passages not yet synced into teacher workspace
    const extraStudentCustomPassages = (existing?.customPassages || []).filter((raw) => {
      const p = raw as { id?: string; createdByRole?: string };
      return p.createdByRole === 'student' && p.id && !incomingCustomIds.has(String(p.id));
    });

    const mergedPassages =
      stu.assignedPassageIds && stu.assignedPassageIds.length > 0
        ? stu.assignedPassageIds
        : cls.assignedPassageIds || [];

    store.studentDirectory[key] = {
      key,
      teacherId: params.teacherId,
      teacherName: params.teacherName || existing?.teacherName || 'Teacher',
      schoolName: params.schoolName || existing?.schoolName || 'Primary School',
      classId: cls.id,
      className: cls.name,
      classCode,
      studentId: stu.id,
      studentCode: stu.studentCode.trim().toUpperCase(),
      name: stu.name,
      grade: stu.grade,
      preferredLanguage: stu.preferredLanguage || 'hi-IN',
      pinHash,
      assignedPassageIds: mergedPassages,
      assessments: [...stuAssessments, ...extraStudentAssessments],
      practiceSessions: [...stuPractice, ...extraStudentPractice],
      customPassages: [...incomingCustom, ...extraStudentCustomPassages],
      updatedAt: now,
    };
  }

  // Remove students no longer in teacher's roster (except untouched demo entries if empty)
  for (const [key, entry] of Object.entries(store.studentDirectory)) {
    if (entry.teacherId === params.teacherId && !activeKeys.has(key)) {
      delete store.studentDirectory[key];
    }
  }

  const pending = store.pendingTeacherMerges[params.teacherId] || {
    assessments: [],
    practiceSessions: [],
    customPassages: [],
  };
  store.pendingTeacherMerges[params.teacherId] = {
    assessments: [],
    practiceSessions: [],
    customPassages: [],
  };

  saveStore(store);
  return pending;
}

export function authenticateStudent(params: {
  classCode: string;
  studentCode: string;
  pin: string;
}): StudentDirectoryEntry | null {
  const store = loadStore();
  const classCodeNorm = params.classCode.trim().toUpperCase();
  const studentCodeNorm = params.studentCode.trim().toUpperCase();
  const pinNorm = params.pin.trim();

  if (!classCodeNorm || !studentCodeNorm || !pinNorm) return null;

  const candidates = Object.values(store.studentDirectory).filter(
    (entry) =>
      entry.classCode.toUpperCase() === classCodeNorm &&
      entry.studentCode.toUpperCase() === studentCodeNorm
  );

  for (const candidate of candidates) {
    if (verifySecret(pinNorm, candidate.pinHash)) {
      return candidate;
    }
  }
  return null;
}

export function getStudentDirectoryEntry(
  teacherId: string,
  studentId: string
): StudentDirectoryEntry | null {
  const store = loadStore();
  return store.studentDirectory[`${teacherId}::${studentId}`] || null;
}

export function appendStudentAssessment(
  teacherId: string,
  studentId: string,
  assessment: Record<string, unknown>
): StudentDirectoryEntry | null {
  const store = loadStore();
  const key = `${teacherId}::${studentId}`;
  const entry = store.studentDirectory[key];
  if (!entry) return null;

  const sanitized = {
    ...assessment,
    studentId: entry.studentId,
    classId: entry.classId,
  };
  entry.assessments.push(sanitized);
  entry.updatedAt = new Date().toISOString();

  if (!store.pendingTeacherMerges[teacherId]) {
    store.pendingTeacherMerges[teacherId] = { assessments: [], practiceSessions: [] };
  }
  store.pendingTeacherMerges[teacherId].assessments.push(sanitized);

  // Also update password-teacher stored workspace immediately if present
  const ws = store.workspaces[teacherId];
  if (ws) {
    ws.assessments = [...(ws.assessments || []), sanitized];
    ws.updatedAt = entry.updatedAt;
  }

  saveStore(store);
  return entry;
}

export function appendStudentPracticeSession(
  teacherId: string,
  studentId: string,
  session: Record<string, unknown>
): StudentDirectoryEntry | null {
  const store = loadStore();
  const key = `${teacherId}::${studentId}`;
  const entry = store.studentDirectory[key];
  if (!entry) return null;

  const sanitized = {
    ...session,
    studentId: entry.studentId,
  };
  entry.practiceSessions.push(sanitized);
  entry.updatedAt = new Date().toISOString();

  if (!store.pendingTeacherMerges[teacherId]) {
    store.pendingTeacherMerges[teacherId] = { assessments: [], practiceSessions: [] };
  }
  store.pendingTeacherMerges[teacherId].practiceSessions.push(sanitized);

  const ws = store.workspaces[teacherId];
  if (ws) {
    ws.practiceSessions = [...(ws.practiceSessions || []), sanitized];
    ws.updatedAt = entry.updatedAt;
  }

  saveStore(store);
  return entry;
}

export function appendOrUpdateStudentPassage(
  teacherId: string,
  studentId: string,
  passage: { id: string } & Record<string, unknown>
): StudentDirectoryEntry | null {
  const store = loadStore();
  const key = `${teacherId}::${studentId}`;
  const entry = store.studentDirectory[key];
  if (!entry) return null;

  const existingList = Array.isArray(entry.customPassages) ? entry.customPassages : [];
  const existingItem = existingList.find(
    (p) => String((p as { id?: string }).id || '') === passage.id
  ) as { createdByRole?: string } | undefined;

  if (existingItem && existingItem.createdByRole !== 'student') {
    throw new Error('Teacher-provided passages cannot be modified by students.');
  }

  const sanitized = {
    ...passage,
    id: passage.id,
    isCustom: true,
    createdByRole: 'student',
  };

  entry.customPassages = existingItem
    ? existingList.map((p) =>
        String((p as { id?: string }).id || '') === passage.id ? sanitized : p
      )
    : [...existingList, sanitized];
  entry.updatedAt = new Date().toISOString();

  if (!store.pendingTeacherMerges[teacherId]) {
    store.pendingTeacherMerges[teacherId] = {
      assessments: [],
      practiceSessions: [],
      customPassages: [],
    };
  }
  const pendingCustom = store.pendingTeacherMerges[teacherId].customPassages || [];
  store.pendingTeacherMerges[teacherId].customPassages = pendingCustom.some(
    (p) => String((p as { id?: string }).id || '') === passage.id
  )
    ? pendingCustom.map((p) =>
        String((p as { id?: string }).id || '') === passage.id ? sanitized : p
      )
    : [...pendingCustom, sanitized];

  const ws = store.workspaces[teacherId];
  if (ws) {
    const wsPassages = Array.isArray(ws.passages) ? ws.passages : [];
    const existsInWs = wsPassages.some(
      (p) => String((p as { id?: string }).id || '') === passage.id
    );
    ws.passages = existsInWs
      ? wsPassages.map((p) =>
          String((p as { id?: string }).id || '') === passage.id ? sanitized : p
        )
      : [...wsPassages, sanitized];
    ws.updatedAt = entry.updatedAt;
  }

  saveStore(store);
  return entry;
}

export function deleteStudentPassage(
  teacherId: string,
  studentId: string,
  passageId: string
): StudentDirectoryEntry | null {
  const store = loadStore();
  const key = `${teacherId}::${studentId}`;
  const entry = store.studentDirectory[key];
  if (!entry) return null;

  const existingList = Array.isArray(entry.customPassages) ? entry.customPassages : [];
  const target = existingList.find(
    (p) => String((p as { id?: string }).id || '') === passageId
  ) as { createdByRole?: string } | undefined;

  if (!target) {
    return entry;
  }
  if (target.createdByRole !== 'student') {
    throw new Error('Teacher-provided passages cannot be deleted by students.');
  }

  entry.customPassages = existingList.filter(
    (p) => String((p as { id?: string }).id || '') !== passageId
  );
  entry.updatedAt = new Date().toISOString();

  if (store.pendingTeacherMerges[teacherId]?.customPassages) {
    store.pendingTeacherMerges[teacherId].customPassages = store.pendingTeacherMerges[
      teacherId
    ].customPassages!.filter(
      (p) => String((p as { id?: string }).id || '') !== passageId
    );
  }

  const ws = store.workspaces[teacherId];
  if (ws && Array.isArray(ws.passages)) {
    ws.passages = ws.passages.filter(
      (p) => String((p as { id?: string }).id || '') !== passageId
    );
    ws.updatedAt = entry.updatedAt;
  }

  saveStore(store);
  return entry;
}

const MIME_TO_EXT: Record<string, string> = {
  'audio/webm': 'webm',
  'audio/mp4': 'm4a',
  'audio/ogg': 'ogg',
  'audio/wav': 'wav',
  'audio/mpeg': 'mp3',
};

export function sanitizeAudioAssessmentId(rawId: string): string | null {
  const clean = rawId.trim().replace(/[^a-zA-Z0-9_-]/g, '');
  if (!clean || clean.length < 3 || clean.length > 80) return null;
  return clean;
}

export function getConfinedAudioFilePath(fileName: string): string | null {
  const safeName = path.basename(fileName);
  if (!safeName || safeName !== fileName) return null;
  const resolved = path.resolve(AUDIO_DIR, safeName);
  if (!resolved.startsWith(AUDIO_DIR + path.sep)) {
    return null;
  }
  return resolved;
}

export function saveAudioFileForAssessment(params: {
  assessmentId: string;
  teacherId: string;
  studentId: string;
  classId: string;
  mimeType: string;
  buffer: Buffer;
}): StoredAudioMeta {
  const store = loadStore();
  const safeId = sanitizeAudioAssessmentId(params.assessmentId);
  if (!safeId) {
    throw new Error('Invalid assessment identifier.');
  }

  const baseMime = params.mimeType.split(';')[0].trim().toLowerCase();
  const ext = MIME_TO_EXT[baseMime] || 'webm';
  const fileName = `${safeId}.${ext}`;
  const targetPath = getConfinedAudioFilePath(fileName);
  if (!targetPath) {
    throw new Error('Invalid audio file path.');
  }

  fs.mkdirSync(AUDIO_DIR, { recursive: true });
  const tmpPath = `${targetPath}.tmp`;
  fs.writeFileSync(tmpPath, params.buffer);
  fs.renameSync(tmpPath, targetPath);

  const meta: StoredAudioMeta = {
    assessmentId: safeId,
    teacherId: params.teacherId,
    studentId: params.studentId,
    classId: params.classId,
    fileName,
    mimeType: MIME_TO_EXT[baseMime] ? baseMime : 'audio/webm',
    sizeBytes: params.buffer.byteLength,
    createdAt: new Date().toISOString(),
  };

  store.audioRegistry[safeId] = meta;

  // Mark hasAudioRecording on matching directory / workspace entries if present
  const dirKey = `${params.teacherId}::${params.studentId}`;
  const dirEntry = store.studentDirectory[dirKey];
  if (dirEntry) {
    dirEntry.assessments = dirEntry.assessments.map((raw) => {
      const item = raw as { id?: string };
      return item.id === safeId ? { ...item, hasAudioRecording: true } : raw;
    });
  }

  const ws = store.workspaces[params.teacherId];
  if (ws && Array.isArray(ws.assessments)) {
    ws.assessments = ws.assessments.map((raw) => {
      const item = raw as { id?: string };
      return item.id === safeId ? { ...item, hasAudioRecording: true } : raw;
    });
  }

  saveStore(store);
  return meta;
}

export function getAudioMetaForAssessment(assessmentId: string): StoredAudioMeta | null {
  const safeId = sanitizeAudioAssessmentId(assessmentId);
  if (!safeId) return null;
  const store = loadStore();
  return store.audioRegistry[safeId] || null;
}

export function findAssessmentScope(assessmentId: string): {
  teacherId: string;
  studentId: string;
  classId: string;
} | null {
  const store = loadStore();
  for (const entry of Object.values(store.studentDirectory)) {
    const found = entry.assessments.find(
      (a) => (a as { id?: string }).id === assessmentId
    ) as { studentId?: string; classId?: string } | undefined;
    if (found) {
      return {
        teacherId: entry.teacherId,
        studentId: found.studentId || entry.studentId,
        classId: found.classId || entry.classId,
      };
    }
  }
  for (const [teacherId, ws] of Object.entries(store.workspaces)) {
    if (!Array.isArray(ws.assessments)) continue;
    const found = ws.assessments.find(
      (a) => (a as { id?: string }).id === assessmentId
    ) as { studentId?: string; classId?: string } | undefined;
    if (found && found.studentId) {
      return {
        teacherId,
        studentId: found.studentId,
        classId: found.classId || '',
      };
    }
  }
  return null;
}

