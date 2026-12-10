# EDUVORA — team guide (THRYNX · Ryze Hacks 2026)

## Ownership

| Area | Owner | Paths |
|---|---|---|
| UI/UX, design system, pages | Member 1 | `src/styles/`, `src/components/ui/`, `src/components/layout/`, `src/components/landing/`, `src/app/[locale]/**/page.tsx`, `messages/` |
| 3D Learning World & interactions | Member 2 | `src/three/` (see `src/three/README.md`) |
| Backend, PDF processing, AI | Member 3 | `src/app/api/`, `src/lib/ai/`, `src/lib/pdf/`, `src/lib/supabase/` *(to be created)* |
| Shared — agree before changing | All | `src/types/`, `src/features/`, `src/config/`, `src/i18n/`, `next.config.ts`, `package.json` |

**Don't edit another member's area without checking with them first.**

## Commands

```bash
npm run dev          # http://localhost:3000 → redirects to /en
npm run build        # production build (also type-checks)
npm run lint
npm run typecheck
npm run i18n:check   # every locale must have exactly the English keys
```

## Conventions

### Text & languages
- **No user-facing text in components.** Every string goes in `messages/<locale>/<namespace>.json`.
  English is the source of truth; `t("…")` keys are type-checked against it.
- New namespace = new JSON file in all three locales + add it to `namespaces` in `src/i18n/request.ts`
  and to `src/types/next-intl.d.ts`.
- The brand name comes from `src/config/brand.ts`, never typed by hand. It stays Latin in Arabic.
- Links: import `Link`, `useRouter`, `usePathname` from `@/i18n/navigation` (locale-aware), not from `next/*`.

### RTL
- Use logical utilities: `ms-/me-`, `ps-/pe-`, `start-/end-`, `text-start`. Avoid `ml-/mr-/left-/right-`
  unless something must stay physical (e.g. labels on a picture that doesn't mirror).
- Directional icons mirror with `rtl:-scale-x-100` (`ArrowIcon` already does).
- Charts, sliders and number ranges stay `dir="ltr"`.
- Arabic uses IBM Plex Sans Arabic for everything, with letter-spacing forced to 0 (see `globals.css`).

### Design system
- Tokens live in `src/styles/tokens.css`. **Only the five brand colors** (+ mixes of them).
- Contrast: coral and sage are **never small text on cream**. Use `text-coral-deep` if coral text is needed.
- Reuse `components/ui` (`Button`, `Section`, `SectionHeading`, `Eyebrow`, `GeoGlyph`, `Container`)
  before writing new primitives.
- Landing = bold and expressive. App screens (dashboard, lessons) = calm: `paper` surfaces, fewer accents.

### Rendering
- Server Components by default; add `"use client"` only for interactivity, as low in the tree as possible.
- Cache Components is on: avoid `new Date()`, `Math.random()` or request data in server components
  without `<Suspense>`/`"use cache"` — the build will tell you.

### Secrets
- API keys only in `.env.local` (git-ignored), read only in server code (`src/app/api`, `src/lib/*`).
  Never prefix a secret with `NEXT_PUBLIC_`.
