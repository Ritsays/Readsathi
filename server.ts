import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import {
  requireAuth,
  requireRole,
  signSessionToken,
  verifyFirebaseIdToken,
} from './server/auth.ts';
import type { AuthenticatedRequest } from './server/auth.ts';
import {
  appendOrUpdateStudentPassage,
  appendStudentAssessment,
  appendStudentPracticeSession,
  authenticateStudent,
  deleteStudentPassage,
  findAssessmentScope,
  getAudioMetaForAssessment,
  getConfinedAudioFilePath,
  getStudentDirectoryEntry,
  getTeacherWorkspace,
  loadStore,
  registerTeacherAccount,
  sanitizeAudioAssessmentId,
  saveAudioFileForAssessment,
  saveTeacherWorkspace,
  syncTeacherRosterToDirectory,
  verifyTeacherPassword,
} from './server/store.ts';
import type { SyncRosterClass, SyncRosterStudent } from './server/store.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function getFirebaseProjectId(): string {
  try {
    const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { projectId?: string };
      if (cfg.projectId) return cfg.projectId;
    }
  } catch {
    // ignore
  }
  return process.env.FIREBASE_PROJECT_ID || 'peerless-byway-wdrm3';
}

const FIREBASE_PROJECT_ID = getFirebaseProjectId();

// Ensure initial demo store exists on boot
loadStore();

const app = express();
app.use(express.json({ limit: '18mb' }));

const LANGUAGE_LABELS: Record<string, string> = {
  'hi-IN': 'Hindi (hi-IN)',
  'en-IN': 'English (en-IN)',
  'bn-IN': 'Bengali (bn-IN)',
  'ta-IN': 'Tamil (ta-IN)',
  'te-IN': 'Telugu (te-IN)',
  'mr-IN': 'Marathi (mr-IN)',
  'gu-IN': 'Gujarati (gu-IN)',
  'kn-IN': 'Kannada (kn-IN)',
  'ml-IN': 'Malayalam (ml-IN)',
  'pa-IN': 'Punjabi (pa-IN)',
  'ur-IN': 'Urdu (ur-IN)',
  'or-IN': 'Odia (or-IN)',
  'as-IN': 'Assamese (as-IN)',
};

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function buildStudentPayload(entry: NonNullable<ReturnType<typeof getStudentDirectoryEntry>>) {
  const assessments = Array.isArray(entry.assessments) ? entry.assessments : [];
  const practiceSessions = Array.isArray(entry.practiceSessions) ? entry.practiceSessions : [];
  const difficultSet = new Set<string>();
  for (const raw of assessments) {
    const item = raw as { difficultWords?: unknown };
    if (Array.isArray(item.difficultWords)) {
      for (const w of item.difficultWords) {
        if (typeof w === 'string' && w.trim()) difficultSet.add(w.trim());
      }
    }
  }

  const completedReadings = assessments.length;
  const highAccuracyCount = assessments.filter(
    (a) => typeof (a as { accuracy?: number }).accuracy === 'number' && ((a as { accuracy: number }).accuracy >= 85)
  ).length;
  const completedPractices = practiceSessions.length;
  const stars = completedReadings * 3 + highAccuracyCount * 2 + completedPractices * 2;

  const badges = [
    {
      id: 'first-story',
      title: 'First Story Reader',
      description: 'Complete your first voice reading activity',
      earned: completedReadings >= 1,
    },
    {
      id: 'steady-voice',
      title: 'Clear & Steady Voice',
      description: 'Read a passage with 85% or higher accuracy',
      earned: highAccuracyCount >= 1,
    },
    {
      id: 'word-builder',
      title: 'Word Explorer',
      description: 'Finish a word practice set',
      earned: completedPractices >= 1,
    },
    {
      id: 'reading-star',
      title: 'Reading Champion',
      description: 'Complete 3 or more reading passages',
      earned: completedReadings >= 3,
    },
  ];

  return {
    student: {
      role: 'student' as const,
      studentId: entry.studentId,
      studentCode: entry.studentCode,
      name: entry.name,
      grade: entry.grade,
      classId: entry.classId,
      className: entry.className,
      classCode: entry.classCode,
      teacherId: entry.teacherId,
      teacherName: entry.teacherName,
      schoolName: entry.schoolName,
      preferredLanguage: entry.preferredLanguage,
      assignedPassageIds: entry.assignedPassageIds,
    },
    assessments,
    practiceSessions,
    recommendedWords: Array.from(difficultSet).slice(0, 12),
    stars,
    badges,
    customPassages: Array.isArray(entry.customPassages) ? entry.customPassages : [],
  };
}

// Simple in-memory cache for short TTS phrases so repeated button clicks are instant
const ttsCache = new Map<string, string>();

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    service: 'read-saathi',
    aiKeyConfigured: Boolean(getGeminiClient()),
  });
});

// ==================== AUTHENTICATION ROUTES ====================

app.post('/api/auth/teacher/register', (req: Request, res: Response) => {
  try {
    const { name, email, username, password, schoolName, roleTitle, cityState } = req.body as {
      name?: string;
      email?: string;
      username?: string;
      password?: string;
      schoolName?: string;
      roleTitle?: string;
      cityState?: string;
    };

    if (!name?.trim() || !email?.trim() || !password || !schoolName?.trim()) {
      res.status(400).json({
        error: 'Name, email, school name, and password are required.',
      });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters long.' });
      return;
    }
    const cleanUsername = (username?.trim() || email.split('@')[0]).replace(/[^a-zA-Z0-9._-]/g, '');
    if (cleanUsername.length < 3) {
      res.status(400).json({ error: 'Username must be at least 3 characters long.' });
      return;
    }

    const account = registerTeacherAccount({
      name: name.trim(),
      email: email.trim(),
      username: cleanUsername,
      password,
      schoolName: schoolName.trim(),
      roleTitle,
      cityState,
    });

    const token = signSessionToken({
      sub: account.uid,
      role: 'teacher',
      authProvider: 'password',
      name: account.name,
      email: account.email,
    });

    res.status(201).json({
      token,
      teacher: {
        uid: account.uid,
        name: account.name,
        email: account.email,
        username: account.username,
        schoolName: account.schoolName,
        role: account.roleTitle,
        cityState: account.cityState,
        onboardingCompleted: true,
        authProvider: 'password',
      },
      workspace: getTeacherWorkspace(account.uid),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to register teacher account.';
    res.status(400).json({ error: msg });
  }
});

app.post('/api/auth/teacher/login', (req: Request, res: Response) => {
  const { identifier, password } = req.body as {
    identifier?: string;
    password?: string;
  };

  if (!identifier?.trim() || !password) {
    res.status(400).json({ error: 'Email or username and password are required.' });
    return;
  }

  const account = verifyTeacherPassword(identifier, password);
  if (!account) {
    res.status(401).json({ error: 'Invalid email/username or password.' });
    return;
  }

  const token = signSessionToken({
    sub: account.uid,
    role: 'teacher',
    authProvider: 'password',
    name: account.name,
    email: account.email,
  });

  res.json({
    token,
    teacher: {
      uid: account.uid,
      name: account.name,
      email: account.email,
      username: account.username,
      schoolName: account.schoolName,
      role: account.roleTitle,
      cityState: account.cityState,
      onboardingCompleted: true,
      authProvider: 'password',
    },
    workspace: getTeacherWorkspace(account.uid),
  });
});

app.post('/api/auth/teacher/firebase', async (req: Request, res: Response) => {
  try {
    const { idToken } = req.body as { idToken?: string };
    if (!idToken || typeof idToken !== 'string') {
      res.status(400).json({ error: 'Missing Firebase ID token.' });
      return;
    }

    const verified = await verifyFirebaseIdToken(idToken, FIREBASE_PROJECT_ID);
    const token = signSessionToken({
      sub: verified.uid,
      role: 'teacher',
      authProvider: 'google',
      name: verified.name || 'Teacher',
      email: verified.email,
    });

    res.json({
      token,
      uid: verified.uid,
      email: verified.email,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Firebase session verification failed.';
    res.status(401).json({ error: msg });
  }
});

app.post('/api/auth/teacher/demo', (req: Request, res: Response) => {
  const { name, schoolName, includeSampleData } = req.body as {
    name?: string;
    schoolName?: string;
    includeSampleData?: boolean;
  };

  const uid = includeSampleData ? 'demo-teacher' : 'local-teacher';
  const cleanName = (name || '').trim() || (includeSampleData ? 'Sunita Sharma' : 'Teacher');
  const cleanSchool =
    (schoolName || '').trim() ||
    (includeSampleData ? 'Govt. Primary School Rampur' : 'My Primary School');

  const token = signSessionToken({
    sub: uid,
    role: 'teacher',
    authProvider: 'school-demo',
    name: cleanName,
    email: includeSampleData ? 'demo@readsaathi.local' : 'local@readsaathi.local',
  });

  res.json({
    token,
    teacher: {
      uid,
      name: cleanName,
      email: includeSampleData ? 'demo@readsaathi.local' : 'local@readsaathi.local',
      schoolName: cleanSchool,
      onboardingCompleted: true,
      authProvider: 'school-demo',
    },
  });
});

app.post('/api/auth/student/login', (req: Request, res: Response) => {
  const { classCode, studentCode, pin } = req.body as {
    classCode?: string;
    studentCode?: string;
    pin?: string;
  };

  if (!classCode?.trim() || !studentCode?.trim() || !pin?.trim()) {
    res.status(400).json({
      error: 'Please enter your Class Code, Student ID, and 4-digit PIN.',
    });
    return;
  }

  const entry = authenticateStudent({
    classCode,
    studentCode,
    pin,
  });

  if (!entry) {
    res.status(401).json({
      error: 'Class Code, Student ID, or PIN did not match. Ask your teacher to check your card.',
    });
    return;
  }

  const token = signSessionToken({
    sub: entry.studentId,
    role: 'student',
    studentId: entry.studentId,
    studentCode: entry.studentCode,
    classId: entry.classId,
    teacherId: entry.teacherId,
    name: entry.name,
  });

  res.json({
    token,
    portal: buildStudentPayload(entry),
  });
});

app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  res.json({ session: req.auth });
});

app.post('/api/auth/logout', (_req: Request, res: Response) => {
  res.json({ ok: true });
});

// ==================== TEACHER RBAC ROUTES ====================

app.get(
  '/api/teacher/workspace',
  requireAuth,
  requireRole('teacher'),
  (req: AuthenticatedRequest, res: Response) => {
    const uid = req.auth!.sub;
    const workspace = getTeacherWorkspace(uid);
    res.json({ workspace });
  }
);

app.put(
  '/api/teacher/workspace',
  requireAuth,
  requireRole('teacher'),
  (req: AuthenticatedRequest, res: Response) => {
    const uid = req.auth!.sub;
    const body = req.body as {
      classes?: unknown[];
      students?: unknown[];
      assessments?: unknown[];
      practiceSessions?: unknown[];
      parentMessages?: unknown[];
      passages?: unknown[];
      settings?: Record<string, unknown>;
    };

    const saved = saveTeacherWorkspace(uid, {
      classes: Array.isArray(body.classes) ? body.classes : [],
      students: Array.isArray(body.students) ? body.students : [],
      assessments: Array.isArray(body.assessments) ? body.assessments : [],
      practiceSessions: Array.isArray(body.practiceSessions) ? body.practiceSessions : [],
      parentMessages: Array.isArray(body.parentMessages) ? body.parentMessages : [],
      passages: Array.isArray(body.passages) ? body.passages : undefined,
      settings: body.settings && typeof body.settings === 'object' ? body.settings : {},
    });

    res.json({ workspace: saved });
  }
);

app.post(
  '/api/teacher/roster/sync',
  requireAuth,
  requireRole('teacher'),
  (req: AuthenticatedRequest, res: Response) => {
    const teacherId = req.auth!.sub;
    const body = req.body as {
      teacherName?: string;
      schoolName?: string;
      classes?: SyncRosterClass[];
      students?: SyncRosterStudent[];
      assessments?: Array<{ id: string; studentId: string } & Record<string, unknown>>;
      practiceSessions?: Array<{ id: string; studentId: string } & Record<string, unknown>>;
      customPassages?: Array<{ id: string } & Record<string, unknown>>;
    };

    const pending = syncTeacherRosterToDirectory({
      teacherId,
      teacherName: body.teacherName || req.auth!.name || 'Teacher',
      schoolName: body.schoolName || 'Primary School',
      classes: Array.isArray(body.classes) ? body.classes : [],
      students: Array.isArray(body.students) ? body.students : [],
      assessments: Array.isArray(body.assessments) ? body.assessments : [],
      practiceSessions: Array.isArray(body.practiceSessions) ? body.practiceSessions : [],
      customPassages: Array.isArray(body.customPassages) ? body.customPassages : [],
    });

    res.json({ ok: true, pendingStudentActivity: pending });
  }
);

// ==================== STUDENT RBAC ROUTES ====================

app.get(
  '/api/student/dashboard',
  requireAuth,
  requireRole('student'),
  (req: AuthenticatedRequest, res: Response) => {
    const auth = req.auth!;
    if (auth.role !== 'student') {
      res.status(403).json({ error: 'Student role required.' });
      return;
    }

    const entry = getStudentDirectoryEntry(auth.teacherId, auth.studentId);
    if (!entry) {
      res.status(404).json({ error: 'Student profile not found in classroom directory.' });
      return;
    }

    res.json({ portal: buildStudentPayload(entry) });
  }
);

app.post(
  '/api/student/assessments',
  requireAuth,
  requireRole('student'),
  (req: AuthenticatedRequest, res: Response) => {
    const auth = req.auth!;
    if (auth.role !== 'student') {
      res.status(403).json({ error: 'Student role required.' });
      return;
    }

    const assessment = req.body as Record<string, unknown>;
    if (!assessment || typeof assessment.id !== 'string' || typeof assessment.passageId !== 'string') {
      res.status(400).json({ error: 'Invalid reading assessment payload.' });
      return;
    }

    const updated = appendStudentAssessment(auth.teacherId, auth.studentId, assessment);
    if (!updated) {
      res.status(404).json({ error: 'Student profile not found.' });
      return;
    }

    res.status(201).json({ portal: buildStudentPayload(updated) });
  }
);

app.post(
  '/api/student/practice',
  requireAuth,
  requireRole('student'),
  (req: AuthenticatedRequest, res: Response) => {
    const auth = req.auth!;
    if (auth.role !== 'student') {
      res.status(403).json({ error: 'Student role required.' });
      return;
    }

    const session = req.body as Record<string, unknown>;
    if (!session || typeof session.id !== 'string' || !Array.isArray(session.targetWords)) {
      res.status(400).json({ error: 'Invalid practice session payload.' });
      return;
    }

    const updated = appendStudentPracticeSession(auth.teacherId, auth.studentId, session);
    if (!updated) {
      res.status(404).json({ error: 'Student profile not found.' });
      return;
    }

    res.status(201).json({ portal: buildStudentPayload(updated) });
  }
);

function sanitizeCustomPassageInput(
  raw: Record<string, unknown>,
  overrideId?: string
): ({ id: string } & Record<string, unknown>) | null {
  const rawId = typeof overrideId === 'string' ? overrideId : raw?.id;
  if (typeof rawId !== 'string' || !/^[a-zA-Z0-9_-]{3,128}$/.test(rawId.trim())) {
    return null;
  }
  const text = typeof raw?.text === 'string' ? raw.text.trim().slice(0, 8000) : '';
  if (!text) return null;

  const title =
    (typeof raw?.title === 'string' ? raw.title.trim().slice(0, 200) : '') ||
    text.split(/\s+/).slice(0, 4).join(' ');
  const titleEn =
    (typeof raw?.titleEn === 'string' ? raw.titleEn.trim().slice(0, 200) : '') || title;
  const language =
    typeof raw?.language === 'string' && raw.language.trim().length >= 2
      ? raw.language.trim().slice(0, 16)
      : 'hi-IN';
  const gradeNum = Number(raw?.grade);
  const grade = Number.isFinite(gradeNum) ? Math.max(1, Math.min(5, Math.round(gradeNum))) : 2;
  const difficulty =
    raw?.difficulty === 'Challenging' || raw?.difficulty === 'Medium' ? raw.difficulty : 'Easy';
  const wordCountNum = Number(raw?.wordCount);
  const wordCount = Number.isFinite(wordCountNum)
    ? Math.max(1, Math.min(2000, Math.round(wordCountNum)))
    : Math.max(1, text.split(/\s+/).filter(Boolean).length);
  const estNum = Number(raw?.estimatedSeconds);
  const estimatedSeconds = Number.isFinite(estNum)
    ? Math.max(5, Math.min(3600, Math.round(estNum)))
    : Math.max(10, Math.round(wordCount * 1.4));

  return {
    id: rawId.trim(),
    title,
    titleEn,
    grade,
    language,
    difficulty,
    estimatedSeconds,
    text,
    wordCount,
    demoTranscripts: Array.isArray(raw?.demoTranscripts) ? raw.demoTranscripts.slice(0, 5) : [],
    comprehensionQuestions: Array.isArray(raw?.comprehensionQuestions)
      ? raw.comprehensionQuestions.slice(0, 10)
      : [],
    isCustom: true,
    createdByRole: 'student',
    createdAt:
      typeof raw?.createdAt === 'string' ? raw.createdAt.slice(0, 40) : new Date().toISOString(),
  };
}

app.post(
  '/api/student/passages',
  requireAuth,
  requireRole('student'),
  (req: AuthenticatedRequest, res: Response) => {
    const auth = req.auth!;
    if (auth.role !== 'student') {
      res.status(403).json({ error: 'Student role required.' });
      return;
    }
    const clean = sanitizeCustomPassageInput(req.body as Record<string, unknown>);
    if (!clean) {
      res.status(400).json({ error: 'Invalid custom phrase or passage payload.' });
      return;
    }
    try {
      const updated = appendOrUpdateStudentPassage(auth.teacherId, auth.studentId, clean);
      if (!updated) {
        res.status(404).json({ error: 'Student profile not found.' });
        return;
      }
      res.status(201).json({ portal: buildStudentPayload(updated) });
    } catch (err) {
      res.status(403).json({ error: err instanceof Error ? err.message : 'Forbidden.' });
    }
  }
);

app.put(
  '/api/student/passages/:passageId',
  requireAuth,
  requireRole('student'),
  (req: AuthenticatedRequest, res: Response) => {
    const auth = req.auth!;
    if (auth.role !== 'student') {
      res.status(403).json({ error: 'Student role required.' });
      return;
    }
    const clean = sanitizeCustomPassageInput(
      req.body as Record<string, unknown>,
      req.params.passageId
    );
    if (!clean) {
      res.status(400).json({ error: 'Invalid custom phrase or passage payload.' });
      return;
    }
    try {
      const updated = appendOrUpdateStudentPassage(auth.teacherId, auth.studentId, clean);
      if (!updated) {
        res.status(404).json({ error: 'Student profile not found.' });
        return;
      }
      res.json({ portal: buildStudentPayload(updated) });
    } catch (err) {
      res.status(403).json({ error: err instanceof Error ? err.message : 'Forbidden.' });
    }
  }
);

app.delete(
  '/api/student/passages/:passageId',
  requireAuth,
  requireRole('student'),
  (req: AuthenticatedRequest, res: Response) => {
    const auth = req.auth!;
    if (auth.role !== 'student') {
      res.status(403).json({ error: 'Student role required.' });
      return;
    }
    const passageId = (req.params.passageId || '').trim();
    if (!/^[a-zA-Z0-9_-]{3,128}$/.test(passageId)) {
      res.status(400).json({ error: 'Invalid passage ID.' });
      return;
    }
    try {
      const updated = deleteStudentPassage(auth.teacherId, auth.studentId, passageId);
      if (!updated) {
        res.status(404).json({ error: 'Student profile not found.' });
        return;
      }
      res.json({ portal: buildStudentPayload(updated) });
    } catch (err) {
      res.status(403).json({ error: err instanceof Error ? err.message : 'Forbidden.' });
    }
  }
);

// ==================== PROTECTED AUDIO RECORDING STORAGE ====================

const ALLOWED_AUDIO_MIMES = new Set([
  'audio/webm',
  'audio/mp4',
  'audio/ogg',
  'audio/wav',
  'audio/mpeg',
]);

app.post(
  '/api/assessments/:assessmentId/audio',
  requireAuth,
  (req: AuthenticatedRequest, res: Response) => {
    const auth = req.auth!;
    const safeId = sanitizeAudioAssessmentId(req.params.assessmentId || '');
    if (!safeId) {
      res.status(400).json({ error: 'Invalid assessment ID for audio upload.' });
      return;
    }

    const { audioBase64, mimeType, studentId, classId } = req.body as {
      audioBase64?: string;
      mimeType?: string;
      studentId?: string;
      classId?: string;
    };

    if (!audioBase64 || typeof audioBase64 !== 'string') {
      res.status(400).json({ error: 'Missing audio data.' });
      return;
    }

    const cleanMime = (mimeType || 'audio/webm').split(';')[0].trim().toLowerCase();
    if (!ALLOWED_AUDIO_MIMES.has(cleanMime)) {
      res.status(400).json({ error: 'Unsupported audio media type.' });
      return;
    }

    const buffer = Buffer.from(audioBase64, 'base64');
    if (buffer.byteLength === 0 || buffer.byteLength > 14 * 1024 * 1024) {
      res.status(400).json({ error: 'Audio recording must be between 1 byte and 14 MB.' });
      return;
    }

    // Verify role & ownership scope (never trust client teacherId/studentId blindly)
    let scopedTeacherId = '';
    let scopedStudentId = '';
    let scopedClassId = '';

    const existingMeta = getAudioMetaForAssessment(safeId);
    const existingScope = findAssessmentScope(safeId);

    if (auth.role === 'student') {
      if (existingMeta && (existingMeta.studentId !== auth.studentId || existingMeta.teacherId !== auth.teacherId)) {
        res.status(403).json({ error: 'You cannot overwrite another student’s recording.' });
        return;
      }
      if (existingScope && (existingScope.studentId !== auth.studentId || existingScope.teacherId !== auth.teacherId)) {
        res.status(403).json({ error: 'You cannot attach audio to another student’s assessment.' });
        return;
      }
      scopedTeacherId = auth.teacherId;
      scopedStudentId = auth.studentId;
      scopedClassId = auth.classId;
    } else {
      if (existingMeta && existingMeta.teacherId !== auth.sub) {
        res.status(403).json({ error: 'You do not have permission to modify this recording.' });
        return;
      }
      if (existingScope && existingScope.teacherId !== auth.sub) {
        res.status(403).json({ error: 'Assessment belongs to another teacher workspace.' });
        return;
      }
      scopedTeacherId = auth.sub;
      scopedStudentId = existingScope?.studentId || (typeof studentId === 'string' ? studentId.trim() : '');
      scopedClassId = existingScope?.classId || (typeof classId === 'string' ? classId.trim() : '');
      if (!scopedStudentId) {
        res.status(400).json({ error: 'Student ID is required when storing teacher assessment audio.' });
        return;
      }
    }

    try {
      const saved = saveAudioFileForAssessment({
        assessmentId: safeId,
        teacherId: scopedTeacherId,
        studentId: scopedStudentId,
        classId: scopedClassId,
        mimeType: cleanMime,
        buffer,
      });
      res.status(201).json({
        ok: true,
        assessmentId: saved.assessmentId,
        mimeType: saved.mimeType,
        sizeBytes: saved.sizeBytes,
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to store audio recording.',
      });
    }
  }
);

app.get(
  '/api/assessments/:assessmentId/audio',
  requireAuth,
  (req: AuthenticatedRequest, res: Response) => {
    const auth = req.auth!;
    const safeId = sanitizeAudioAssessmentId(req.params.assessmentId || '');
    if (!safeId) {
      res.status(400).json({ error: 'Invalid assessment ID.' });
      return;
    }

    const meta = getAudioMetaForAssessment(safeId);
    if (!meta) {
      res.status(404).json({ error: 'Audio recording not found for this assessment.' });
      return;
    }

    if (auth.role === 'student') {
      if (meta.studentId !== auth.studentId || meta.teacherId !== auth.teacherId) {
        res.status(403).json({ error: 'You can only listen to your own reading recordings.' });
        return;
      }
    } else if (auth.role === 'teacher') {
      if (meta.teacherId !== auth.sub) {
        res.status(403).json({ error: 'You do not have permission to access this classroom recording.' });
        return;
      }
    } else {
      res.status(403).json({ error: 'Unauthorized role.' });
      return;
    }

    const filePath = getConfinedAudioFilePath(meta.fileName);
    if (!filePath || !fs.existsSync(filePath)) {
      res.status(404).json({ error: 'Audio recording file is unavailable or was removed.' });
      return;
    }

    const stat = fs.statSync(filePath);
    const totalSize = stat.size;
    const range = req.headers.range;

    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Content-Type', meta.mimeType);

    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (!match) {
        res.status(416).setHeader('Content-Range', `bytes */${totalSize}`).end();
        return;
      }
      const start = match[1] ? Number(match[1]) : 0;
      const end = match[2] ? Math.min(Number(match[2]), totalSize - 1) : totalSize - 1;
      if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= totalSize) {
        res.status(416).setHeader('Content-Range', `bytes */${totalSize}`).end();
        return;
      }
      res.status(206);
      res.setHeader('Content-Range', `bytes ${start}-${end}/${totalSize}`);
      res.setHeader('Content-Length', end - start + 1);
      fs.createReadStream(filePath, { start, end }).pipe(res);
      return;
    }

    res.setHeader('Content-Length', totalSize);
    fs.createReadStream(filePath).pipe(res);
  }
);

// ==================== PROTECTED SPEECH & AI ROUTES ====================

app.post('/api/transcribe', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { audioBase64, mimeType, language, languageName } = req.body as {
      audioBase64?: string;
      mimeType?: string;
      language?: string;
      languageName?: string;
    };

    if (!audioBase64 || typeof audioBase64 !== 'string') {
      res.status(400).json({ error: 'Missing recorded audio payload.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not set. Add GEMINI_API_KEY to enable AI voice transcription, or type/use Demonstration Mode.',
      });
      return;
    }

    const cleanMime = (mimeType || 'audio/webm').split(';')[0].trim();
    const langLabel = languageName
      ? `${languageName} (${language || 'hi-IN'})`
      : LANGUAGE_LABELS[language || 'hi-IN'] || language || 'hi-IN';

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-transcribe',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: cleanMime,
              data: audioBase64,
            },
          },
          {
            text: `Transcribe ONLY the words actually spoken in this student reading recording.
Language: ${langLabel}.
Rules:
- Output the verbatim spoken words in the native script of ${langLabel}.
- Do NOT translate, explain, or add commentary or punctuation beyond natural sentence breaks.
- If the audio is silent or contains no intelligible speech, return an empty string "".`,
          },
        ],
      },
    });

    const transcript = (response.text ?? '').replace(/^["'\s]+|["'\s]+$/g, '').trim();
    res.json({ transcript });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Audio transcription failed.';
    console.error('[/api/transcribe] Error:', message);
    res.status(500).json({ error: message });
  }
});

app.post('/api/tts', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { text, language, languageName } = req.body as {
      text?: string;
      language?: string;
      languageName?: string;
    };

    if (!text || typeof text !== 'string' || !text.trim()) {
      res.status(400).json({ error: 'Missing text for voice playback.' });
      return;
    }

    const trimmed = text.trim().slice(0, 1200);
    const cacheKey = `${language || 'hi-IN'}::${trimmed}`;
    const cached = ttsCache.get(cacheKey);
    if (cached) {
      res.json({ audioBase64: cached, mimeType: 'audio/wav' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not set. Voice synthesis fallback requires GEMINI_API_KEY.',
      });
      return;
    }

    const langLabel = languageName
      ? `${languageName} (${language || 'hi-IN'})`
      : LANGUAGE_LABELS[language || 'hi-IN'] || language || 'hi-IN';

    const generateTts = async (includeSpeechMetadata: boolean) => {
      return ai.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              includeSpeechMetadata
                ? {
                    text: trimmed,
                    speechMetadata: {
                      style: `Warm, clear, natural primary-school teacher speaking in ${langLabel}`,
                    },
                  }
                : {
                    text: trimmed,
                  },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Kore' },
            },
          },
        },
      });
    };

    let response;
    try {
      response = await generateTts(true);
    } catch (firstErr) {
      const msg = firstErr instanceof Error ? firstErr.message : '';
      if (msg.includes('speechMetadata')) {
        response = await generateTts(false);
      } else {
        throw firstErr;
      }
    }

    const audioBase64 =
      response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

    if (!audioBase64) {
      res.status(502).json({ error: 'No audio returned by speech model.' });
      return;
    }

    if (ttsCache.size > 60) {
      const firstKey = ttsCache.keys().next().value;
      if (firstKey) ttsCache.delete(firstKey);
    }
    ttsCache.set(cacheKey, audioBase64);

    res.json({ audioBase64, mimeType: 'audio/wav' });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Speech generation failed.';
    console.error('[/api/tts] Error:', message);
    res.status(500).json({ error: message });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Read Saathi server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
