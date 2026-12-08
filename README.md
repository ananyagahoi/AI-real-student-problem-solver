# SolveSphere AI — Student Problem Solver

A calm, high-craft EdTech AI workspace built for university students to resolve both **Academic Problems** (exam prep, concept breakdowns, checklists, flashcards, and quizzes) and **Campus / Main Issues** (hostel, Wi-Fi, mess, transport, and admin escalations with pre-filled email drafts and follow-up tracking).

## Architecture Overview

- **Frontend (`/src`)**: React 19, Vite, TypeScript, Tailwind CSS v4 (Light & Night-Study Dark Mode), Lucide icons, and jsPDF export.
- **Backend (`/server.ts` & `/server`)**: Node.js, Express, TypeScript, Zod validation, Multer image uploads (JPEG/PNG/WebP up to 5MB), JWT Bearer authentication, `bcryptjs` password hashing, IP/user rate limiting, and SSE streaming (`?stream=true`).
- **AI Engine (`/server/services/aiService.ts`)**: `@google/genai` (`gemini-4-hydrogen`) multimodal Vision + strict JSON Schema structured outputs with live field streaming and automatic **Demo Fallback Mode** when `GEMINI_API_KEY` / `LLM_API_KEY` is not configured.
- **Database Schema (`/prisma/schema.prisma`)**: Includes the PostgreSQL + Prisma schema blueprint alongside a zero-config persistent local JSON store (`.data/solvesphere-db.json`) so the workspace runs out of the box.

## Local Startup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy environment variables (optional — works immediately in Demo Fallback Mode without keys):
   ```bash
   cp .env.example .env
   ```
3. Start the full-stack server (Express API + Vite frontend on port 3000):
   ```bash
   npm run dev
   ```
4. Open `http://localhost:3000` in your browser.

## Optional PostgreSQL / Prisma Setup

If connecting to a dedicated PostgreSQL instance:

```bash
npx prisma generate
npx prisma migrate dev --name init
```

## Production Build

```bash
npm run build
npm start
```
