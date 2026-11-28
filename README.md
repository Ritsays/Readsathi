# Read Saathi — Voice-First Primary School Reading Assessment Platform

**Listen. Assess. Improve.**

Read Saathi helps primary school teachers (Grades 1–5) assess student reading fluency across 13 Indian languages using live voice recording, word-level alignment, acoustic fluency analysis, comprehension checks, personalized practice, and multilingual parent updates.

## Quick Start with Docker (One Command)

No `.env` file or API keys are required to start the application:

```bash
docker compose up --build
```

Then open [http://localhost:3000](http://localhost:3000).

## Local Development (Without Docker)

```bash
npm install
npm run dev
```

Or build and run in production mode:

```bash
npm run build
npm start
```

## Environment Variables

See `.env.example` for optional environment variables:
- `PORT`: Server port (defaults to `3000`)
- `GEMINI_API_KEY`: Optional Gemini API key for server-side AI voice transcription (`/api/transcribe`) and TTS fallback (`/api/tts`). If unset, the app starts normally and shows a key-not-set notice for those optional AI voice endpoints while local workspace, demonstration mode, and browser speech features continue to work.
- `APP_URL`: Optional hosted application URL.
