import { LanguageCode } from '../types';
import { getAuthHeaders } from './apiAuth';

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(reader.error || new Error('Failed to read audio blob'));
    reader.readAsDataURL(blob);
  });
}

export async function transcribeRecordedAudio(
  audioBlob: Blob,
  language: LanguageCode,
  languageName: string
): Promise<{ transcript: string; error?: string }> {
  try {
    const audioBase64 = await blobToBase64(audioBlob);
    const resp = await fetch('/api/transcribe', {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        audioBase64,
        mimeType: audioBlob.type || 'audio/webm',
        language,
        languageName,
      }),
    });

    const data = (await resp.json().catch(() => ({}))) as {
      transcript?: string;
      error?: string;
    };

    if (!resp.ok) {
      return {
        transcript: '',
        error: data.error || `Transcription service returned ${resp.status}`,
      };
    }

    return { transcript: (data.transcript || '').trim() };
  } catch (err) {
    return {
      transcript: '',
      error:
        err instanceof Error
          ? err.message
          : 'Could not reach server transcription service.',
    };
  }
}
