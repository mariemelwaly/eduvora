# EDUVORA — team guide (THRYNX · Ryze Hacks 2026)

## Ownership

| Area | Owner | Paths |
|---|---|---|
| UI/UX, design system, pages | Member 1 | `src/styles/`, `src/components/` (except shared contracts below), `src/app/[locale]/**/page.tsx` and layouts, `messages/` |
| 3D Learning World & interactions | Member 2 | `src/three/` (see `src/three/README.md`) |
| Backend, PDF processing, AI | Member 3 | `src/app/api/`, `src/lib/ai/`, `src/lib/pdf/`, `src/lib/supabase/` *(to be created)* |
| Shared — agree before changing | All | `src/types/`, `src/data/`, `src/features/`, `src/config/`, `src/i18n/`, `src/proxy.ts`, `docs/CONTRACTS.md`, `next.config.ts`, `package.json` |

**Don't edit another member's area without checking with them first.**
Shared contracts and their review status are tracked in [`docs/CONTRACTS.md`](CONTRACTS.md).

## Commands

```bash
npm run dev          # http://localhost:3000 → redirects to /en
npm run build        # production build (also type-checks)
npm run lint
npm run typecheck
npm run i18n:check   # every locale must have exactly the English keys (messages + demo content)
```

## Routes

| Route | What it is | Access |
|---|---|---|
| `/[locale]` | Public landing page (static) | Everyone |
| `/[locale]/sign-in`, `/[locale]/sign-up` | **Design-only** account screens + "Continue with Demo Account" | Everyone |
| `/[locale]/space` | Overview | Session required |
| `/[locale]/space/courses` | My Courses (search, sort) | Session required |
| `/[locale]/space/courses/[courseId]` | Course detail (ready / processing / failed views) | Session required; unknown or foreign id → in-space 404 |
| `/[locale]/space/upload` | Upload PDF → `POST /api/courses` → analysis | Session required |
| `/[locale]/space/courses/[courseId]/learn/[conceptId]` | Lesson + quiz (focus mode), uploaded courses only | Session required |
| `/[locale]/space/courses/[courseId]/world` | 3D Learning World of a course (focus mode) | Session required |
| `/api/courses` (POST), `/api/courses/[courseId]` (GET status) | Upload API / processing status | Demo workspace required |
| `/[locale]/space/progress` | My Progress | Session required |
| `/[locale]/space/settings` | Settings (mostly disabled in demo) | Session required |
| `/[locale]/dashboard` | Redirects to `/space` (old link) | — |

Paths are built from `routes` in `src/config/brand.ts`; don't type them by hand.

## Architecture (Phase 2a)

```
page / component  →  src/features/*  (queries)  →  src/data/index.ts getDataSource(session, locale)
                                                     ├─ "demo"  → WorkspaceDataSource (uploaded courses + progress,
                                                     │            JSON files in .data/) wrapping DemoDataSource (samples)
                                                     └─ "user"  → throws until Supabase exists (Member 3)
```

- **Pages never read data directly.** They call `src/features/*`, which go through the
  `LearningDataSource` interface (`src/data/LearningDataSource.ts`). The data source is created per
  session and never takes a user id from the caller.
- **Sessions** (`src/features/session/`): `anonymous | demo | user`. `requireSession()` redirects to
  sign-in. The proxy (`src/proxy.ts`) does an *optimistic* redirect only; it is not security.
- **Demo mode** is a short-lived (2 h) httpOnly cookie set by a server action after a confirmation step.
  It is **not authentication and not data security**: demo data is fixed, read-only sample data, and
  every progress element shows a "Sample data" label.
- **Client messages are scoped per layout**: `<ClientMessages namespaces={[…]}>` in each layout sends
  only the namespaces its client components need. The root layout has **no** client provider, so any
  layout or not-found page that renders a client component using next-intl (including the localized
  `Link`) must wrap itself in `ClientMessages`.
- **Cache Components rules we rely on**:
  - Session-dependent UI (reads cookies) renders inside `<Suspense>` with a skeleton that mirrors the
    final layout. The `/space` shell itself is static.
  - `usePathname()` is URL data: `NavLink` renders a plain link as the static fallback and streams the
    active version (`aria-current`) inside `<Suspense>`. Follow the same pattern for new client hooks.
  - Visited routes stay mounted but hidden (React `<Activity>`). Ids can therefore appear twice in the
    DOM; scripts/tests must query the **visible** element (see `ScrollToHash.tsx`).
- `cn()` (`src/lib/cn.ts`) only joins classes; it does **not** resolve Tailwind conflicts. Add a prop
  (e.g. `Card padded`, `Card tone`) instead of overriding a class with a conflicting one.

### Handover points

**Member 3 (backend):**
- `getRealSession()` in `src/features/session/session.ts` and `hasRealSession()` in `src/proxy.ts`
  (Supabase session check). Real protection = server-side session + Row-Level Security.
- The `"user"` case in `src/data/index.ts`: a Supabase-backed `LearningDataSource`.
- Upload/analysis API; then set `analysisAvailable = true` in `src/config/upload.ts` and re-validate the
  file on the server with `validateCourseFile()` (`src/features/upload/rules.ts`).
- Confirm the upload size limit (**25 MB is provisional**) and the open questions in `CONTRACTS.md`.

**Member 2 (3D):**
- Review concept types, station ids and the **draft** concept-type → activity mapping
  (`src/features/progress/suggestedActivity.ts`, used for labels only). Nothing is decided yet.
- Lessons will live under the `(focus)` layout in Phase 3.

## Conventions

### Text & languages
- **No user-facing text in components.** Every string goes in `messages/<locale>/<namespace>.json`.
  English is the source of truth; `t("…")` keys are type-checked against it.
- New namespace = new JSON file in all three locales + add it to `namespaces` in `src/i18n/request.ts`
  and to `src/types/next-intl.d.ts`. Then list it in the `ClientMessages` of the layout that needs it.
- Demo content (course/concept titles) lives in `src/data/demo/content/<locale>.json`, also checked by
  `npm run i18n:check`.
- The brand name comes from `src/config/brand.ts`, never typed by hand. It stays Latin in Arabic.
- Links: import `Link`, `useRouter`, `usePathname` from `@/i18n/navigation` (locale-aware), not from `next/*`.
- Dates: `format.dateTime(date, "short")` (shared format, Latin digits in every locale).
- Arabic plurals need `zero/one/two/few/many/other`. Pass numbers as strings when grouping must be avoided.

### RTL
- Use logical utilities: `ms-/me-`, `ps-/pe-`, `start-/end-`, `text-start`. Avoid `ml-/mr-/left-/right-`
  unless something must stay physical (e.g. labels on a picture that doesn't mirror).
- Directional icons mirror with `rtl:-scale-x-100`. `ArrowIcon` does it for you; use
  `direction="back"` for back links.
- Charts, sliders and number ranges stay `dir="ltr"`. Wrap file names and page references in `<bdi>`.
- Arabic uses IBM Plex Sans Arabic for everything, with letter-spacing forced to 0 (see `globals.css`).

### Design system
- Tokens live in `src/styles/tokens.css`. **Only the five brand colors** (+ mixes of them).
- Contrast: coral and sage are **never small text on cream**. Use `text-coral-deep` if coral text is needed.
- Reuse `components/ui` before writing new primitives: `Button`, `Section`, `SectionHeading`, `Eyebrow`,
  `GeoGlyph`, `Container`, `Card`/`CardHeader`/`Skeleton`/`EmptyState`, `StatusPill`, `ProgressBar`,
  `Notice`, `Field`/`TextInput`/`Select`, `Toggle`, `PageHeader`.
  Domain values (concept type, mastery, course status, page refs, "Sample data") have shared renderers
  in `components/space/ConceptBits.tsx`.
- Landing = bold and expressive. Personal space = calm: `paper` surfaces, fewer accents, no 3D.

### Accessibility
- One `<h1>` per page; every page has a translated `<title>`.
- An element's accessible name must **contain its visible text** (WCAG 2.5.3). Prefer visible text +
  an `sr-only` addition over an `aria-label` that replaces the visible text.
- Disabled features must say why (e.g. "Available with your account"), never just look broken.
- The footer's giant "EDUVORA" watermark is a decorative logotype (`aria-hidden`), exempt from contrast
  rules (WCAG 1.4.3); it is the only exclusion in our automated checks.

### Rendering
- Server Components by default; add `"use client"` only for interactivity, as low in the tree as possible.
- Cache Components is on: avoid `new Date()`, `Math.random()` or request data in server components
  without `<Suspense>`/`"use cache"` — the build will tell you.

### Secrets
- API keys only in `.env.local` (git-ignored), read only in server code (`src/app/api`, `src/lib/*`).
  Never prefix a secret with `NEXT_PUBLIC_`.

## Verifying a change

Before committing UI work: `npm run i18n:check`, `npm run typecheck`, `npm run lint`, `npm run build`,
then check the affected pages in EN, FR and AR at phone, tablet and desktop widths.
On low-memory machines run these **one at a time** (build and browser tests together can run out of memory).

The Phase 2a browser checks (Playwright + axe-core) were run from a temporary folder and are **not yet
in the repository**; adding them as a committed test suite is a pending task.
