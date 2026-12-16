# `src/three` — 3D experiences

**Owner: Member 2 (3D Learning World & Interactive Experience).**
Everything that imports `three`, `@react-three/fiber` or `@react-three/drei` lives here — nowhere else.

## Rules of this folder

1. **No i18n, no page code.** Modules receive already-translated strings as props (e.g. `label`).
   This keeps 3D code independent from `next-intl` and from landing/dashboard layouts.
2. **Client-only, lazy-loaded.** Scenes are default exports loaded with `next/dynamic({ ssr: false })`
   from a small wrapper, so three.js (~250 kB) never blocks first paint.
3. **Always ship a 2D fallback.** `useRenderMode()` returns `"static"` without WebGL or when the user
   prefers reduced motion. The fallback is also what server-renders, so there is no layout shift.
4. **Brand palette only.** Use `shared/palette.ts` (mirrors `src/styles/tokens.css`). Matte, softly lit
   materials. Abstract geometry only — **no mountains, islands or landscapes.**
5. **Be frugal.** `dpr={[1, 1.75]}`, no external HDRs/models/textures unless needed, pause rendering
   off-screen (`frameloop="never"` when not intersecting).

## Structure

```
three/
├── shared/
│   ├── palette.ts        # brand colors as hex for materials
│   └── useRenderMode.ts  # "pending" | "3d" | "static"
└── hero/                 # landing page hero
    ├── index.ts          # public API → HeroVisual
    ├── HeroVisual.tsx    # wrapper: picks 3D or fallback, lazy-loads the scene
    ├── HeroScene.tsx     # the R3F <Canvas> (default export)
    └── HeroFallback.tsx  # static SVG twin of the scene
```

Pages import only the public entry: `import { HeroVisual } from "@/three/hero"`.

## Hero scene — "a PDF unfolding into ideas"

| Piece | What it is |
|---|---|
| `Rig` | Wraps everything: idle sway, slight pointer follow, ease-in scale on mount |
| `PageStack` | Four fanned cream pages; text lines on the top page; one **butter highlight** = the "concept found" |
| `Connections` | Dashed sage lines from the highlight (`HUB`) to each concept, plus concept→concept edges |
| `Concepts` | Floating shapes: butter sphere, coral torus, sage rounded cube, cream octahedron, coral dot |

Tuning knobs are at the top of `HeroScene.tsx`: `HUB`, `CONCEPTS` (positions) and `EDGES`.
If you move a shape, update the matching element in `HeroFallback.tsx` so both versions keep the same composition.

The HTML chips over the hero ("Chapter 3 · p. 14", "Concept found", …) belong to the landing page
(`components/landing/Hero.tsx`), not to this folder. They use physical `left`/`right` because the
scene does not mirror in Arabic.

## The Learning World (`three/world/`) — first version

Same split as the hero: `index.ts` → `WorldVisual` (picks 3D or fallback) → `WorldScene` (R3F) / `WorldFallback` (SVG).
Used by `components/learn/LearningWorldView.tsx` on `/space/courses/[id]/world`.

| Piece | What it is |
|---|---|
| Station | One per chapter: cream platform + coloured rim (butter when every concept is completed) |
| Concept node | One floating glyph per concept; click → `onSelect(conceptId)`. Completed = butter + glowing halo |
| Captions / tooltip | Plain DOM over the canvas, moved every frame from 3D positions (no drei `<Html>`: its extra React roots clashed with the app's `<Activity>` navigation) |
| `FitCamera` | Pulls the camera back so every station fits the canvas width (phones included) |

`layout.ts` holds the shared maths (station path, concept positions, glyph per station) so the 3D scene and the
2D fallback stay identical. Glyphs/colours reuse `components/landing/preview/stations.ts` in journey order.
Inputs are plain translated strings (`types.ts`): no i18n or routing in this folder.
