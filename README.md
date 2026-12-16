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
| 2b · Real accounts (Supabase), PDF upload & analysis (Member 3) | ⏳ Not started |
| 3 · Learning World and lessons in focus mode (Members 1 & 2) | ⏳ Not started |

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

- **No real accounts or saved data.** Everything in the space is fixed, read-only **sample data**, labelled "Sample data". The demo cookie is not authentication.
- **No PDF analysis.** Upload only checks the file locally. The **25 MB limit is provisional** until Member 3 confirms the backend limit.
- **Lessons aren't built yet.** "Open in course" and "Go to concept" link to the concept on its course page. The interactive lessons come in Phase 3.
- **Suggested activities are a draft.** The "Suggested activity" label uses a concept-type → activity mapping that the team hasn't confirmed (see `docs/CONTRACTS.md`).
- **Unknown course URLs return HTTP 200.** They show the "course not found" page, but Next.js has already started sending the page, so the status is 200 rather than 404. A `noindex` tag is added automatically.
- **The demo "processing" course never advances.** It's a fixed example of that state.
- **No committed test suite yet.** The browser and accessibility checks for Phase 2a were run from a temporary folder.

### Pending

- **Member 3:**
  - Supabase authentication and the real data source;
  - the upload and analysis API (then enable Analyze);
  - confirm the upload limit;
  - answer the open questions in `docs/CONTRACTS.md`.
- **Member 2:** review concept types, station ids and the draft activity mapping before Phase 3.
- **Member 1:**
  - focus-mode lessons (Phase 3);
  - make Settings editable once accounts exist;
  - add the browser and accessibility checks to the repository as an automated test suite.

## Getting started

```bash
npm install
npm run dev        # http://localhost:3000  (frontend)
```

Requires Node 20+. Copy `.env.example` to `.env.local` when backend phases begin.
To explore the personal space, open **Log in → Continue with Demo Account**.

## Backend (`backend/`)

A separate Node.js API (Express + TypeScript) lives in [`backend/`](backend/). It has its own
`package.json` and is **not** part of the Next.js build.

**Flow:** upload PDF → extract text → Gemini builds chapters → concepts → quizzes → saved in Supabase → JSON.

| Endpoint | What it does |
|---|---|
| `GET /api/health` | `{ "ok": true }` |
| `POST /api/documents` | multipart field `file` = PDF (max **10 MB**, selectable text). Returns the lessons (10–60 s, up to ~5 min if Gemini is busy) |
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
three.js + React Three Fiber + Drei. Planned: Supabase, PDF.js, Claude / OpenAI.

## Docs

- [`docs/TEAM.md`](docs/TEAM.md): ownership, routes, architecture, conventions, i18n/RTL, accessibility
- [`docs/CONTRACTS.md`](docs/CONTRACTS.md): shared types and decisions between members, with review status
- [`src/three/README.md`](src/three/README.md): 3D architecture and the hero scene handover
- `src/styles/tokens.css`: design tokens and contrast rules
