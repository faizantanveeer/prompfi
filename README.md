# Prompfi

Prompfi is a voice-friendly prompt refinement app that turns rough requests into polished, model-ready prompts. The stack pairs a Next.js App Router frontend with a FastAPI backend and streams clarification/finalization events over WebSockets.

## Overview

- Frontend: Next.js, TypeScript, Tailwind CSS, Zustand
- Backend: FastAPI, Pydantic, Azure OpenAI
- Voice: Web Speech API for speech-to-text plus browser speech synthesis for readback
- Transport: REST for session creation and recovery, WebSockets for live streaming

## Features

- Single-session prompt workflow with a clean, dark editorial UI
- One-question-at-a-time clarification loop
- Voice input with finalize keyword detection
- Streamed AI questions and streamed final prompt output
- Session TTL with in-memory storage and Redis-ready seams
- Restricted CORS and server-only Azure credentials

## Project Structure

```text
PrompFi/
|-- backend/
|   |-- app/
|   |   |-- config.py
|   |   |-- main.py
|   |   |-- models/
|   |   |-- routers/
|   |   |-- services/
|   |   `-- utils/
|   |-- .env.example
|   `-- requirements.txt
|-- frontend/
|   |-- app/
|   |-- components/
|   |-- hooks/
|   |-- lib/
|   |-- types/
|   |-- .env.local.example
|   `-- package.json
`-- README.md
```

## Architecture

```text
Browser UI
  |-- POST /session/start ------------------------> FastAPI session router
  |                                                |
  |<-- session_id ---------------------------------|
  |
  |-- WebSocket /ws/session/{session_id} ---------> WebSocket router
                                                   |
                                                   |-- SessionManager
                                                   |     |-- session state
                                                   |     `-- TTL cleanup
                                                   |
                                                   |-- PromptEngine
                                                   |     |-- clarification mode
                                                   |     `-- finalization mode
                                                   |
                                                   `-- Azure OpenAI streaming client
```

## Local Setup

### Backend

```bash
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
uvicorn app.main:app --reload --port 8000
```

Fill in these values in `backend/.env`:

```env
AZURE_OPENAI_ENDPOINT=https://your-resource.openai.azure.com/
AZURE_OPENAI_API_KEY=your-key-here
AZURE_OPENAI_DEPLOYMENT_NAME=gpt-4o
AZURE_OPENAI_API_VERSION=2024-02-01
ALLOWED_ORIGINS=http://localhost:3000
```

### Frontend

```bash
cd frontend
npm install
copy .env.local.example .env.local
npm run dev
```

Set the frontend env vars to:

```env
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_WS_URL=ws://localhost:8000
```

## Session Flow

1. User enters or dictates an initial prompt.
2. Frontend creates a session with `POST /session/start`.
3. Frontend opens a WebSocket connection for streaming.
4. Backend asks one clarifying question at a time.
5. User replies by text or voice.
6. Backend auto-finalizes when the model emits `[READY_TO_FINALIZE]` or the user requests it.
7. Frontend renders the final refined prompt with copy/restart actions.

## Backend Notes

- `backend/app/services/session_manager.py` uses an in-memory dictionary with a 30-minute inactivity TTL.
- Redis integration is marked with TODO comments so multi-worker deployment can swap storage later.
- Azure config is validated lazily so the server can boot before secrets are added.
- `slowapi` and auth middleware insertion points are noted in `backend/app/main.py`.

## Frontend Notes

- `frontend/hooks/useSession.ts` owns the live stream lifecycle and reconnect logic.
- `frontend/hooks/useVoice.ts` keeps listening active across pauses and detects finalize keywords.
- `frontend/hooks/usePromptStore.ts` centralizes session/chat state with Zustand.
- The final prompt is rendered in a dedicated monospace output panel for quick copying.

## Future Roadmap

- Persist sessions in Redis and add resumable multi-device reconnects
- Add Azure TTS for richer spoken feedback
- Introduce JWT auth and usage plans for paid tiers
- Add prompt history, export formats, and shareable sessions
- Support model presets and tone/style templates
