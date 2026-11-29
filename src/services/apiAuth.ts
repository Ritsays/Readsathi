import {
  AppSettings,
  Classroom,
  ParentMessage,
  PracticeSession,
  ReadingAssessment,
  ReadingPassage,
  Student,
  StudentPortalData,
  TeacherUser,
} from '../types';

// Stored strictly in JS memory (never localStorage or sessionStorage)
let inMemoryAuthToken: string | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryAuthToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryAuthToken;
}

export function getAuthHeaders(extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = { ...(extra || {}) };
  if (inMemoryAuthToken) {
    headers.Authorization = `Bearer ${inMemoryAuthToken}`;
  }
  return headers;
}

async function apiJson<T>(url: string, options?: RequestInit): Promise<T> {
  const resp = await fetch(url, {
    ...options,
    headers: getAuthHeaders({
      'Content-Type': 'application/json',
      ...(options?.headers as Record<string, string> | undefined),
    }),
  });
  const data = (await resp.json().catch(() => ({}))) as T & { error?: string };
  if (!resp.ok) {
    throw new Error(data.error || `Request failed with status ${resp.status}`);
  }
  return data;
}

export interface ServerTeacherWorkspace {
  classes: Classroom[];
  students: Student[];
  assessments: ReadingAssessment[];
  practiceSessions: PracticeSession[];
  parentMessages: ParentMessage[];
  passages?: ReadingPassage[];
  settings?: Partial<AppSettings>;
  updatedAt?: string;
}

export async function registerTeacherWithPassword(params: {
  name: string;
  email: string;
  username: string;
  password: string;
  schoolName: string;
  roleTitle?: string;
  cityState?: string;
}): Promise<{
  token: string;
  teacher: TeacherUser;
  workspace: ServerTeacherWorkspace | null;
}> {
  return apiJson('/api/auth/teacher/register', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function loginTeacherWithPassword(params: {
  identifier: string;
  password: string;
}): Promise<{
  token: string;
  teacher: TeacherUser;
  workspace: ServerTeacherWorkspace | null;
}> {
  return apiJson('/api/auth/teacher/login', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function exchangeFirebaseTokenForSession(
  idToken: string
): Promise<{ token: string; uid: string; email: string }> {
  return apiJson('/api/auth/teacher/firebase', {
    method: 'POST',
    body: JSON.stringify({ idToken }),
  });
}

export async function startDemoTeacherSessionOnServer(params: {
  name: string;
  schoolName?: string;
  includeSampleData: boolean;
}): Promise<{ token: string; teacher: TeacherUser }> {
  return apiJson('/api/auth/teacher/demo', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function saveTeacherWorkspaceOnServer(
  workspace: ServerTeacherWorkspace
): Promise<{ workspace: ServerTeacherWorkspace }> {
  return apiJson('/api/teacher/workspace', {
    method: 'PUT',
    body: JSON.stringify(workspace),
  });
}

export async function syncTeacherRosterOnServer(params: {
  teacherName: string;
  schoolName: string;
  classes: Classroom[];
  students: Student[];
  assessments: ReadingAssessment[];
  practiceSessions: PracticeSession[];
  customPassages?: ReadingPassage[];
}): Promise<{
  ok: boolean;
  pendingStudentActivity: {
    assessments: ReadingAssessment[];
    practiceSessions: PracticeSession[];
    customPassages?: ReadingPassage[];
  };
}> {
  return apiJson('/api/teacher/roster/sync', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function loginStudentWithPin(params: {
  classCode: string;
  studentCode: string;
  pin: string;
}): Promise<{ token: string; portal: StudentPortalData }> {
  return apiJson('/api/auth/student/login', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function fetchStudentDashboardFromServer(): Promise<{
  portal: StudentPortalData;
}> {
  return apiJson('/api/student/dashboard', {
    method: 'GET',
  });
}

export async function submitStudentAssessmentToServer(
  assessment: ReadingAssessment
): Promise<{ portal: StudentPortalData }> {
  return apiJson('/api/student/assessments', {
    method: 'POST',
    body: JSON.stringify(assessment),
  });
}

export async function submitStudentPracticeToServer(
  session: PracticeSession
): Promise<{ portal: StudentPortalData }> {
  return apiJson('/api/student/practice', {
    method: 'POST',
    body: JSON.stringify(session),
  });
}

export async function saveStudentCustomPassageToServer(
  passage: ReadingPassage,
  isUpdate = false
): Promise<{ portal: StudentPortalData }> {
  if (isUpdate) {
    return apiJson(`/api/student/passages/${encodeURIComponent(passage.id)}`, {
      method: 'PUT',
      body: JSON.stringify(passage),
    });
  }
  return apiJson('/api/student/passages', {
    method: 'POST',
    body: JSON.stringify(passage),
  });
}

export async function deleteStudentCustomPassageOnServer(
  passageId: string
): Promise<{ portal: StudentPortalData }> {
  return apiJson(`/api/student/passages/${encodeURIComponent(passageId)}`, {
    method: 'DELETE',
  });
}

export async function logoutOnServer(): Promise<void> {
  try {
    await fetch('/api/auth/logout', {
      method: 'POST',
      headers: getAuthHeaders(),
    });
  } catch {
    // ignore network failure on sign out
  } finally {
    inMemoryAuthToken = null;
  }
}

async function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const res = reader.result;
      if (typeof res === 'string') {
        const commaIdx = res.indexOf(',');
        resolve(commaIdx >= 0 ? res.slice(commaIdx + 1) : res);
      } else {
        reject(new Error('Could not read audio blob'));
      }
    };
    reader.onerror = () => reject(reader.error || new Error('FileReader error'));
    reader.readAsDataURL(blob);
  });
}

export async function uploadAssessmentAudio(
  assessmentId: string,
  blob: Blob,
  meta?: { studentId?: string; classId?: string }
): Promise<{ ok: boolean; sizeBytes?: number }> {
  if (!inMemoryAuthToken || !blob || blob.size === 0) {
    return { ok: false };
  }
  const audioBase64 = await blobToBase64(blob);
  return apiJson(`/api/assessments/${encodeURIComponent(assessmentId)}/audio`, {
    method: 'POST',
    body: JSON.stringify({
      audioBase64,
      mimeType: blob.type || 'audio/webm',
      studentId: meta?.studentId,
      classId: meta?.classId,
    }),
  });
}

export async function fetchAssessmentAudioBlob(
  assessmentId: string
): Promise<{ blob: Blob | null; status: number; error?: string }> {
  if (!inMemoryAuthToken) {
    return { blob: null, status: 401, error: 'Sign in required to stream audio.' };
  }
  try {
    const resp = await fetch(`/api/assessments/${encodeURIComponent(assessmentId)}/audio`, {
      method: 'GET',
      headers: getAuthHeaders(),
    });
    if (resp.status === 404) {
      return { blob: null, status: 404 };
    }
    if (resp.status === 403) {
      const errJson = (await resp.json().catch(() => ({}))) as { error?: string };
      return {
        blob: null,
        status: 403,
        error: errJson.error || 'You do not have permission to access this recording.',
      };
    }
    if (!resp.ok) {
      return { blob: null, status: resp.status, error: 'Recording could not be loaded.' };
    }
    const blob = await resp.blob();
    return { blob: blob.size > 0 ? blob : null, status: 200 };
  } catch {
    return { blob: null, status: 0, error: 'Network error loading audio recording.' };
  }
}

export async function fetchServerHealth(): Promise<{ ok: boolean; aiKeyConfigured: boolean }> {
  try {
    const resp = await fetch('/api/health');
    if (!resp.ok) return { ok: false, aiKeyConfigured: false };
    return (await resp.json()) as { ok: boolean; aiKeyConfigured: boolean };
  } catch {
    return { ok: false, aiKeyConfigured: false };
  }
}

