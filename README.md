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
| 2b-MVP · PDF upload, analysis (Gemini + offline fallback), lessons, real progress, 3D world | ✅ Done (demo workspaces) — see below |
| 2b · Real accounts (Supabase) | ⏳ Not started |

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

### MVP (Dec 15): the end-to-end loop

**Upload a PDF → analysis → course → lessons → progress → 3D world**, inside a demo session:

1. **Upload** (`/space/upload`): the browser checks the file, `POST /api/courses` checks it again
   (type, size, `%PDF-` signature) and stores it in the visitor's **demo workspace**.
2. **Analysis** runs in the background (`after()`), and the course page follows the real steps:
   - text extraction per page (`unpdf`, positions-based so Arabic reads correctly); scans fail with "no text found";
   - **Gemini** (`gemini-4-hydrogen`, Interactions API, structured JSON) builds the outline (chapters, concepts, types, source pages),
     then a lesson per concept (explanation, key points, 3-question quiz) — chapters in parallel;
   - **offline analyzer** when there's no `GEMINI_API_KEY` or Gemini fails (one retry, 75 s limit per request): headings → chapters,
     definitions → concepts, quizzes made only of sentences from the PDF. The course says which engine ran.
3. **Lessons** (`/space/courses/:id/learn/:conceptId`, focus mode) are a short sequence, one screen at a time:
   **Big idea** (one sentence) → **Explore** (an activity that fits the concept type: flip cards for definitions,
   cause → effect chain for relationships, worked example for calculations, step player + ordering challenge for
   procedures, scenario for applications) → **Check** (quiz) → **Remember**. The full explanation and the verbatim
   PDF passage are one tap away ("Explain more", "See it in your PDF"). Quizzes are graded **on the server**
   (answers never reach the browser) and update mastery: ≥ 80 % → mastered, < 50 % → needs review.
   Activities are practice with instant feedback and don't change mastery.
4. **Progress**, **Overview** recommendations, "continue learning" and recent activity use the real attempts,
   next to the sample courses.
5. **3D Learning World** (`/space/courses/:id/world`): one station per concept (shape = concept type,
   color = mastery, the suggested next one pulses); select a station to open its lesson. Static 2D twin
   without WebGL or with reduced motion.

Demo workspaces are JSON files under `.data/` (git-ignored), deleted when the visitor leaves the demo.
Check the whole loop while the server runs (EN, FR and AR fixture PDFs in `scripts/fixtures/`):

- `npm run smoke` expects **Gemini** and fails if any course fell back to the offline analyzer;
- `npm run smoke -- --engine=local` checks the **offline** loop only and says nothing about Gemini.

### Known limitations

- **No real accounts.** Uploaded courses and progress live in a temporary demo workspace (a random-id cookie, not authentication) on the server's disk. Fine for a single self-hosted server; **not for serverless hosting** (ephemeral disk) — that needs Supabase behind the same functions (`src/lib/store/workspaceStore.ts`).
- **Analysis runs in the server process** (`after()`): a restart during analysis loses that job; it is shown as failed after 10 minutes. The **25 MB limit is provisional**. Very long PDFs are analyzed up to 120 pages / 400 k characters, and the course says so.
- **Offline analyzer quality is basic** (heuristics). Use Gemini for the demo whenever there is internet.
- **Gemini free tier:** Google may use free-tier content to improve its products; use a paid key for real students' PDFs. Free-tier rate limits are per Google Cloud project and shown in AI Studio.
- **Sample courses have no lessons** (their concepts link to the course page); their progress is fixed sample data.
- **Production build needs internet** for Google Fonts (`next/font/google`). Build before going offline.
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
npm run dev        # http://localhost:3000
```

Requires Node 20+. Copy `.env.example` to `.env.local` and set `GEMINI_API_KEY` for AI analysis
(without it, the offline analyzer is used). Restart the dev server after changing `.env.local`.
To explore the personal space, open **Log in → Continue with Demo Account**, then **Upload PDF**.

## Stack

Next.js 16 (App Router, Cache Components) · React 19 · TypeScript · Tailwind CSS v4 · next-intl ·
three.js + React Three Fiber + Drei · unpdf (PDF.js) · Google Gemini API (`@google/genai`). Planned: Supabase.

## Docs

- [`docs/TEAM.md`](docs/TEAM.md): ownership, routes, architecture, conventions, i18n/RTL, accessibility
- [`docs/CONTRACTS.md`](docs/CONTRACTS.md): shared types and decisions between members, with review status
- [`src/three/README.md`](src/three/README.md): 3D architecture and the hero scene handover
- `src/styles/tokens.css`: design tokens and contrast rules
