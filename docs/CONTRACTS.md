# EDUVORA shared contracts: draft v0

These are the agreements between the frontend (Member 1), the 3D world (Member 2) and the backend/AI (Member 3).
Each section has a **status**. Anything marked *Draft* can still change, but the person who owns it must agree to the change.

| Section | Source of truth | Owner | Status |
|---|---|---|---|
| Domain types | `src/types/domain.ts` | All | 🟡 Draft: review by Members 2 & 3 |
| Data source interface | `src/data/LearningDataSource.ts` | Member 1 ↔ Member 3 | 🟡 Draft: review by Member 3 |
| Processing pipeline states | `processingSteps` in `domain.ts` | Member 3 | 🟡 Draft: review by Member 3 |
| Upload limits | `src/config/upload.ts` | Member 3 | 🔴 **Awaiting confirmation by Member 3** |
| Concept types & station ids | `ConceptType` in `domain.ts`, `components/landing/preview/stations.ts` | Member 2 | 🟡 Draft: review by Member 2 |
| Sessions & demo mode | `src/features/session/` | Member 1 ↔ Member 3 | 🟡 Changed for the MVP (demo workspace, §6) — re-approve |
| Lessons, quiz, mastery rules | `Lesson`/`QuizQuestion` in `domain.ts`, `src/features/learning/mastery.ts` | All | 🟡 Draft (MVP, Dec 15) |
| Suggested activity per concept (labels only) | `src/features/progress/suggestedActivity.ts` | Members 2 & 3 | 🟡 **Draft: not confirmed by the team** |

---

## 1. Domain types (`src/types/domain.ts`)
- Ids are opaque strings. Dates are ISO-8601 in UTC.
- Pages are **1-based and refer to the original PDF**. Every concept carries `sourcePages`, so all generated content can link back to the page it came from.
- `Course` = `CourseSummary` + `chapters[]`, and each chapter holds its `concepts[]`.
- Progress is stored **per user, per concept**: `ConceptProgress.status` is `not_started | in_progress | mastered | needs_review`, with `masteryPercent` from 0 to 100.

**Open questions for Member 3:**
- Should `Concept.summary` be stored in the learning language only? (We assume yes.)
- Do we need `Course.description`?
- Is the `ActivityEventType` list complete?

## 2. Data source interface (`src/data/LearningDataSource.ts`)
- Pages never touch a data source directly. They call `src/features/*` queries, which call `getDataSource()` in `src/data/index.ts`.
- A data source is created **for one session** and never takes a user id from the caller.
- `getCourse(id)` returns `null` for a course that doesn't exist or isn't the user's. The page then shows a 404, so it never reveals whether the course exists.
- **Member 3** implements `SupabaseDataSource` in `src/data/supabase/` and wires it into `getDataSource()` for `session.kind === "user"`. No page code needs to change.

## 3. Processing pipeline
`uploading → extracting → identifying_chapters → analyzing_concepts → generating_activities → completed`, or `failed` with `failedStep` and `errorCode` (`unreadable_pdf | no_text_found | file_too_large | analysis_failed`).

The processing screen (Phase 2b) shows **only** these real states. It never shows invented percentages.

**MVP (Dec 15):** polling. `GET /api/courses/:id` returns `{ status, step, failure, engine }`; the course page polls it every 2 s
(`ProcessingWatcher`). `engine` is the analyzer that produced the course (`gemini | local`), `null` until it is ready. A job that doesn't move for 10 minutes is reported as `failed / analysis_failed`.

## 4. Upload limits: ⚠️ provisional
- PDF only (`application/pdf`, `.pdf`).
- **25 MB is a provisional UI limit.** Member 3 must confirm the real backend and Supabase Storage limit before Phase 2b.
- Change it **only** in `src/config/upload.ts`. The interface text and validation read it from there.
- `analysisAvailable` in that file stays `false` until the real upload and processing backend exists. The UI never fakes analysis.

## 5. Concept types & stations: for Member 2
- `ConceptType`: `definition | relationship | calculation | procedure | application`.
- `ActivityKind`: `visual_cards | concept_map | step_exercise | simulation | scenario | challenge`.
- Station ids: `discovery | visual | experiment | challenge | mastery` (in `stations.ts`).
- **Question:** which station hosts which `ActivityKind`? We'd like one shared mapping file before Phase 3.
- **Draft in use (Phase 2a, labels only):** `src/features/progress/suggestedActivity.ts` maps concept type → activity (definition → visual_cards, relationship → concept_map, calculation → step_exercise, procedure → simulation, application → scenario; `in_progress` → challenge). Please confirm or replace it.

## 6. Sessions & demo mode: approved
- `getSession()` returns `anonymous | demo | user`. Server code calls `requireSession()` inside `/space`.
- **Demo mode** is entered only through "Continue with Demo Account":
  - a cookie `eduvora_demo=1` (HttpOnly, SameSite=Lax, valid for 2 hours);
  - **it is a mode flag, not authentication.** It holds no identity and no secret;
  - it only ever selects the **read-only** `DemoDataSource`;
  - it must **never** be accepted in place of a real session or grant access to real data.
- **Route guard:**
  - the proxy redirects `/[locale]/space/*` to `/[locale]/sign-in` when there's neither a real nor a demo session;
  - the space pages check the session again on the server.
- **Real authentication (Member 3, Phase 2b):**
  - implement `getRealSession()` in `session.ts` and `hasRealSession()` in `src/proxy.ts` with `@supabase/ssr`;
  - real data security comes from **Supabase Row-Level Security**: every table has a `user_id`, and every policy is `user_id = auth.uid()`;
  - Storage paths start with the user id.

**MVP change (Dec 15) — demo workspace:**
- entering the demo also sets `eduvora_ws` (HttpOnly, 2 h): a random UUID that scopes the PDFs a visitor
  uploads and the progress they make. It is a **storage key, not an identity**;
- a demo session with a workspace gets `WorkspaceDataSource`: the visitor's own courses (read/write through the
  upload API and the quiz server action only) plus the read-only sample courses;
- "Leave demo" deletes the workspace. Real accounts still go through Supabase as described above.

## Lessons: content model v2 (Dec 15, draft)
- `Lesson` (`domain.ts`): `bigIdea`, `activity` (`LessonActivity`: cards | chain | worked | steps | scenario),
  `keyPoints`, `explanation` (shown on demand), `source` (verbatim PDF passage + pages, extracted by us, never
  model-written), `quiz`. Activity kind per concept type: `ACTIVITY_FOR_TYPE` in `src/lib/ai/types.ts`.
- Lessons stored before v2 (no `version: 2`) are upgraded when read (`toPublic` in `features/learning/queries.ts`);
  files are never rewritten.
- AI output is validated per kind; an invalid or wrong-kind activity is rebuilt from the PDF text
  (`src/lib/ai/textActivities.ts`). Activities are ungraded practice (their answers reach the browser);
  only the quiz is graded on the server and drives mastery.

## 7. Demo data
- It lives only in `src/data/demo/`, with its translated text in `src/data/demo/content/{en,fr,ar}.json`.
- It's read-only, and every demo screen carries a visible demo label.
- When real data arrives, the folder can be removed in one go. Only `src/data/index.ts` imports it.
