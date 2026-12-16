# EDUVORA Backend

Turns a student's PDF into step-by-step lessons (chapters → concepts → big idea, activity, quiz)
using Google Gemini, saves them in Supabase, and serves them as JSON to the 3D frontend.

**Flow:** upload PDF → read text page by page → Gemini builds chapters/concepts/lessons/quizzes →
clean + check quotes against the PDF → save in Supabase → return JSON

Stack: Node.js, Express 5, TypeScript, Supabase (database + Storage), Google Gemini.

---

## 1. Setup

```bash
cd backend
npm install
cp .env.example .env      # then fill in the values (never commit .env)
```

| Variable | What it is |
|---|---|
| `PORT` | API port (default `4000`) |
| `FRONTEND_URL` | Frontend URL(s) allowed by CORS, comma-separated (e.g. `http://localhost:3000`) |
| `GEMINI_API_KEY` | Key from https://aistudio.google.com/apikey |
| `GEMINI_MODEL` | Main model (default `gemini-flash-latest`) |
| `GEMINI_FALLBACK_MODEL` | Used automatically when the main model is overloaded (default `gemini-flash-lite-latest`) |
| `SUPABASE_URL` | Supabase → Project Settings → API |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase **secret** key (`sb_secret_...`). Backend only! |
| `SUPABASE_BUCKET` | Storage bucket for PDFs (default `pdfs`) |

### Supabase (one time)
1. Open your project at https://supabase.com/dashboard
2. Left menu → **SQL Editor** → **New query**
3. Paste all of `supabase/schema.sql` → click **Run**
4. Check it worked: `npm run check:supabase`

This creates the tables `documents`, `chapters`, `concepts` and a private Storage bucket `pdfs`.

**Already set up before lessons v2?** Run `supabase/migrations/002_lessons_v2.sql` the same way
(SQL Editor → paste → Run). It adds the page numbers and step-by-step lesson columns. Until you run it,
uploads still work but only save titles, summaries and quizzes (the log prints a warning).

## 2. Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the API with auto-restart on save |
| `npm run build` / `npm start` | Build to `dist/` and run it (production) |
| `npm run typecheck` | Check TypeScript types |
| `npm run test:gemini` | Send a tiny request to check the Gemini key and model |
| `npm run check:supabase` | Check the tables and bucket exist |
| `npm run test:lessons -- file.pdf [en\|fr\|ar]` | Try PDF → Gemini → cleaning, without the database |
| `npm run test:retry` | Check the retry/fallback rules with fake errors (no Gemini call) |

---

## 3. API (for the frontend)

Base URL: `http://localhost:4000`

### `GET /api/health`
```json
{ "ok": true }
```

### `POST /api/documents` — upload a PDF and get lessons
- Body: `multipart/form-data` with field **`file`** = the PDF (max 10 MB, must contain selectable text)
- Optional field **`language`** = `en` | `fr` | `ar`: Gemini writes all lessons in that language
  (without it, lessons use the PDF's own language)
- ⏱ Usually takes **10–30 seconds** (Gemini is working). When Gemini's free tier is overloaded we
  retry automatically (see "AI retries" below), so it can take **up to ~90 seconds**. Show a loading screen
  and don't set a fetch timeout shorter than 2 minutes!
- Returns **201** with the lessons:

```json
{
  "documentId": "4f1c...-uuid",
  "fileName": "biology.pdf",
  "status": "ready",
  "createdAt": "2026-12-16T12:00:00.000Z",
  "pageCount": 12,
  "chapters": [
    {
      "id": "uuid",
      "title": "Photosynthesis",
      "pages": { "from": 1, "to": 4 },
      "concepts": [
        {
          "id": "uuid",
          "title": "How Plants Make Food",
          "summary": "Photosynthesis is the process plants use to make food from light. ...",
          "type": "definition",
          "pages": { "from": 2, "to": 2 },
          "lesson": {
            "bigIdea": "Plants turn light into food inside their leaves.",
            "activity": { "kind": "cards", "cards": [{ "term": "Photosynthesis", "meaning": "...", "example": "..." }] },
            "keyPoints": ["It happens in the chloroplasts.", "It releases oxygen."],
            "explanation": "A longer explanation, 3 to 6 sentences ...",
            "source": { "pages": { "from": 2, "to": 2 }, "excerpt": "A sentence copied from the PDF." }
          },
          "quiz": [
            {
              "question": "Where does photosynthesis take place?",
              "options": ["In the roots", "In the chloroplasts", "In the xylem", "In the stomata"],
              "correctIndex": 1,
              "explanation": "The text states that photosynthesis happens in the chloroplasts."
            }
          ]
        }
      ]
    }
  ]
}
```

Chapters and concepts are already in reading order. Each concept has 3 quiz questions with 4 options;
`correctIndex` (0–3) is the right option.

**Lessons v2** (`type`, `pages`, `lesson`, `pageCount`) are `null` on courses made before v2:
- `type` → the activity `kind`: definition → `cards`, relationship → `chain`, calculation → `worked`,
  procedure → `steps`, application → `scenario` (shapes in `src/types/lesson.ts` → `LessonActivity`).
- `lesson.activity` is `null` when Gemini's activity wasn't usable (the frontend skips that step).
- `lesson.source` is only set when Gemini's quote was really **found in the PDF text** (never invented).

Frontend example:
```ts
const form = new FormData();
form.append("file", pdfFile); // a File from <input type="file" accept="application/pdf">

const res = await fetch("http://localhost:4000/api/documents", { method: "POST", body: form });
const data = await res.json();
if (!res.ok) throw new Error(data.error);   // show data.error to the user
// data.chapters -> build the 3D world
```

### `GET /api/documents/:id` — load lessons again later
Same JSON as above. Use the `documentId` from the upload (e.g. save it in the URL: `/world/<documentId>`).

### `GET /api/documents` — list all documents (newest first)
```json
{ "documents": [ { "documentId": "uuid", "fileName": "biology.pdf", "status": "ready",
                   "createdAt": "2026-12-16T12:00:00.000Z", "chapterCount": 3, "conceptCount": 9 } ] }
```

### Errors
Every error returns `{ "error": "English message", "code": "..." }`.
Use **`code`** to show a translated message (the frontend does this in `src/components/upload/UploadForm.tsx`).

| Status | `code` | When |
|---|---|---|
| 400 | `no_file` | No file in the form field `file` |
| 400 | `not_pdf` | The file isn't a PDF |
| 400 | `invalid_pdf` | Broken or password-protected PDF |
| 400 | `file_too_large` | File over 10 MB |
| 404 | `not_found` | Document (or route) not found |
| 422 | `no_text_found` | PDF has no readable text (scanned images) |
| 503 | `ai_busy` | Gemini is busy (we already retried) — try again in a minute |
| 500 | `internal` | Unexpected server problem |

---

## 4. AI retries (Gemini free tier is often busy)

Order of models: `GEMINI_MODEL` → `GEMINI_FALLBACK_MODEL` → `gemini-flash-lite-latest` (duplicates are skipped).

| Gemini answers | What we do |
|---|---|
| 503 / 429 / 500 / 502 (busy) | Retry the **same** model after 2 s, 4 s, 8 s, 16 s (max 4 retries) |
| Timeout / 504 (too slow), 404 (model not available), 429 **daily** quota used up | Switch to the **next** model right away |
| Invalid JSON | Retry the same model after 2 s |
| Other 4xx (our request is wrong) | Stop and return `ai_busy` |

Everything stays inside a **90 s budget** (max 45 s per call). If a long wait would eat the time the next
models need, we switch model instead. The log shows which model won, e.g.
`Gemini: SUCCESS with gemini-flash-latest after 3 tries in 21.4s`. Check the rules offline with
`npm run test:retry` (fake errors, instant).

## 5. Project structure

```
src/
  index.ts                 start the server
  app.ts                   Express setup: CORS, routes, errors
  config/env.ts            read + validate .env
  routes/                  URL → controller
  controllers/             runs the upload flow step by step
  services/
    pdf.service.ts         PDF → text, page by page (uses lib/pdf/)
    lessonCleaner.ts       checks Gemini's lessons: pages, activities, quotes found in the PDF
    gemini.service.ts      text → lessons (calls Gemini through retry.ts)
    retry.ts               retries, backoff and model fallback, all within ~90 s
    storage.service.ts     save PDF in Supabase Storage
    lessons.service.ts     save/read chapters and concepts
  prompts/lessonPrompt.ts  instructions for Gemini
  types/lesson.ts          lesson shapes (zod + TypeScript)
  lib/                     shared Gemini and Supabase clients
  lib/pdf/                 PDF reader from the frontend team: Arabic in the right order,
                           headers/footers removed, table-of-contents pages detected
  middleware/              file upload + error handling
supabase/schema.sql        database tables + storage bucket (new projects)
supabase/migrations/       changes for projects created earlier (002 = lessons v2)
scripts/                   small test/check scripts
```
