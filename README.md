# EDUVORA

**Learning beyond boundaries.** · Built by **THRYNX** for **Ryze Hacks 2026**

EDUVORA turns PDF courses into interactive, visual and adaptive learning experiences:
upload a course → concepts are extracted and mapped → each concept becomes the activity that suits it →
the path adapts to the learner's results.

## Status

| Phase | State |
|---|---|
| Project setup, design system, i18n (EN / FR / AR + RTL) | ✅ |
| Landing page (responsive, 3D hero with 2D fallback) | ✅ |
| Dashboard | ⏳ placeholder page at `/[locale]/dashboard` |
| PDF upload & processing, AI analysis, Learning World, lessons, progress | ⏳ |

The landing page's "learning world" preview uses **sample content** (a biology chapter) from the
message files. No backend is connected yet.

## Getting started

```bash
npm install
npm run dev        # http://localhost:3000
```

Requires Node 20+. Copy `.env.example` to `.env.local` when backend phases begin.

## Stack

Next.js 16 (App Router, Cache Components) · React 19 · TypeScript · Tailwind CSS v4 · next-intl ·
three.js + React Three Fiber + Drei. Planned: Supabase, PDF.js, Claude / OpenAI.

## Docs

- [`docs/TEAM.md`](docs/TEAM.md): who owns what, conventions, i18n/RTL and design rules
- [`src/three/README.md`](src/three/README.md): 3D architecture and the hero scene handover
- `src/styles/tokens.css`: design tokens and contrast rules
