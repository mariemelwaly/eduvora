# EDUVORA

**Learning beyond boundaries.** · Built by **THRYNX** for **Ryze Hacks 2026**

EDUVORA turns PDF courses into interactive, visual and adaptive learning experiences:
upload a course → concepts are extracted and mapped → each concept becomes the activity that suits it →
the path adapts to the learner's results.

## Status

| Phase | State |
|---|---|
| 1 · Setup, design system, i18n (EN / FR / AR + RTL), landing page with 3D hero | ✅ Done |
| 2a · Personal learning space (frontend, demo mode) | ✅ Done — see below |
| 2b · PDF upload & AI analysis with real data (backend: Express + Gemini + Supabase) | ✅ Done — see "Real data" below |
| 2b · Real user accounts (Supabase auth) | ⏳ Not started |
| 3 · Learning World (3D) and lessons with quizzes in focus mode | ✅ First version — see "Real data" below |

### Real data (backend connected)

With `NEXT_PUBLIC_API_URL` set in `.env.local`, the space uses **real data** from the backend:

- **Upload → Analyze** sends the PDF (and the chosen learning language) to the backend. A live status with
  the elapsed time is shown while Gemini works (10–30 s; up to ~90 s if the AI is busy, and the page says so), with friendly translated
  errors for every backend error code. When it's done, the course's Learning World opens.
- **Learning World** (`/space/courses/[id]/world`, Member 2's immersive world): each chapter is a floating
  district, each concept a station (shape = concept type, colour = mastery). Chapter navigator, details panel,
  "suggested next", locked/open/completed chapters, and a 2D map view (also the fallback without WebGL).
- **Lesson** (`/space/courses/[id]/learn/[conceptId]`): step by step — Big idea → Explore (an activity that fits
  the concept type: flip cards, cause→effect chain, worked example, put steps in order, scenario) → Check
  (3-question quiz) → Remember. "Explain more" and "See it in your PDF" (a passage the backend found in the PDF).
  Mastery: ≥ 80 % correct = mastered, < 50 % = needs review. Saved in this browser only (no progress API yet),
  and shown everywhere: Learning World, Overview, My Courses, the course page and My Progress.
  Courses made before lessons v2 show their summary and quiz only.
- **My Courses, course pages, Overview, My Progress** read the backend on every request, so a refresh reloads
  everything with `GET /api/documents/:id`.
- Without `NEXT_PUBLIC_API_URL`, the app falls back to the read-only **sample data** (labelled "Sample data").

### Phase 2a: what works

- **Landing:** "Log in" link, "Start Exploring" → sign-up.
- **Sign-in and sign-up screens:** design only. The forms are disabled with a clear "accounts are coming soon" notice, and no credentials are collected.
- **Demo account:**
  - "Continue with Demo Account" explains what a demo is, then starts a 2-hour demo session.
  - "Leave demo" is available from the banner, the account menu and Settings.
  - `/space` without a session redirects to sign-in.
- **Personal space shell:**
  - Desktop sidebar.
  - Mobile top bar and bottom tab bar.
  - Language switcher on every page; switching keeps you on the same page.
  - Demo banner.
- **Overview:**
  - continue learning
  - quick actions
  - progress snapshot
  - recommended next
  - recent activity
- **My Courses:**
  - search and sort;
  - the course detail page shows chapters, concepts, concept types, source page references and sample progress;
  - a processing course shows the analysis steps;
  - a failed course explains what went wrong.
- **Upload:**
  - choosing or dropping a PDF, with checks for file type, empty file and size;
  - a suggested title and a learning-language choice;
  - **Analyze stays disabled.** The file never leaves the device.
- **My Progress:**
  - status summary
  - average per course
  - concepts grouped by status
  - recent attempts
  - recommended next activity
- **Settings:**
  - the interface language works;
  - the other settings are shown disabled with "Available with your account".
- Every page is translated (EN/FR/AR), works right-to-left in Arabic, and is responsive.
- Verified against WCAG 2.1 AA with automated checks (axe-core) at phone, tablet and desktop widths.

### Known limitations

- **No real accounts yet.** Visitors enter as a **guest** (the same 2-hour cookie as the demo; not authentication). Every guest sees **all** courses on the backend, and anyone who knows a course id can open it.
- **Progress is stored in the browser only.** Quiz results live in `localStorage`: every page reads them
  (Overview, My Courses, course page, My Progress, Learning World), but they don't follow you to another
  browser or device until the backend stores progress.
- **No concept types or page numbers for real courses.** The backend doesn't generate them yet, so those labels are hidden (they still show in sample data). The course title comes from the file name.
- **Upload limit:** 10 MB, matching the backend.
- **Suggested activities are a draft.** The "Suggested activity" label uses a concept-type → activity mapping that the team hasn't confirmed (see `docs/CONTRACTS.md`).
- **Unknown course URLs return HTTP 200.** They show the "course not found" page, but Next.js has already started sending the page, so the status is 200 rather than 404. A `noindex` tag is added automatically.
- **The demo "processing" course never advances.** It's a fixed example of that state.
- **No committed test suite yet.** The browser and accessibility checks for Phase 2a were run from a temporary folder.

### Pending

- **Member 3:**
  - Supabase authentication and the real data source;
  - ~~the upload and analysis API (then enable Analyze)~~ done;
  - store progress, course titles, concept types and page numbers in the backend;
  - ~~confirm the upload limit~~ done: 10 MB;
  - answer the open questions in `docs/CONTRACTS.md`.
- **Member 2:** review concept types, station ids and the draft activity mapping before Phase 3.
- **Member 1:**
  - review the new focus-mode pages (Learning World, lesson, quiz);
  - make Settings editable once accounts exist;
  - add the browser and accessibility checks to the repository as an automated test suite.

## Getting started

```bash
npm install
npm run dev        # http://localhost:3000  (frontend)
```

Requires Node 20+. Copy `.env.example` to `.env.local` (it sets `NEXT_PUBLIC_API_URL=http://localhost:4000`)
and start the backend too (see below) to use real data. Restart `npm run dev` after changing `.env.local`.
To explore the personal space, open **Log in → Continue as a guest** (or **Continue with Demo Account**
when no backend is configured).

## Backend (`backend/`)

A separate Node.js API (Express + TypeScript) lives in [`backend/`](backend/). It has its own
`package.json` and is **not** part of the Next.js build.

**Flow:** upload PDF → extract text → Gemini builds chapters → concepts → quizzes → saved in Supabase → JSON.

| Endpoint | What it does |
|---|---|
| `GET /api/health` | `{ "ok": true }` |
| `POST /api/documents` | multipart `file` = PDF (max **10 MB**, selectable text), optional `language`. Returns the lessons (10–30 s, up to ~90 s if Gemini is busy) |
| `GET /api/documents` | Lists all documents (for My Courses) |
| `GET /api/documents/:id` | Returns saved lessons again |

```bash
cd backend
npm install
cp .env.example .env   # fill in Gemini + Supabase keys (never commit .env)
npm run dev            # http://localhost:4000
```

Full setup, the JSON shape, a `fetch` example and error codes: [`backend/README.md`](backend/README.md).
Database schema: [`backend/supabase/schema.sql`](backend/supabase/schema.sql).

## Stack

Next.js 16 (App Router, Cache Components) · React 19 · TypeScript · Tailwind CSS v4 · next-intl ·
three.js + React Three Fiber + Drei. Backend: Express, Google Gemini, Supabase (database + Storage).

## Docs

- [`docs/TEAM.md`](docs/TEAM.md): ownership, routes, architecture, conventions, i18n/RTL, accessibility
- [`docs/CONTRACTS.md`](docs/CONTRACTS.md): shared types and decisions between members, with review status
- [`src/three/README.md`](src/three/README.md): 3D architecture and the hero scene handover
- `src/styles/tokens.css`: design tokens and contrast rules
