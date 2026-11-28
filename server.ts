import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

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

// Simple in-memory cache for short TTS phrases so repeated button clicks are instant
const ttsCache = new Map<string, string>();

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    service: 'read-saathi',
    aiKeyConfigured: Boolean(getGeminiClient()),
  });
});

app.post('/api/transcribe', async (req: Request, res: Response) => {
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

app.post('/api/tts', async (req: Request, res: Response) => {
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
