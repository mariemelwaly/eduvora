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

## Learning World — `three/world/`

Public entry: `import { WorldVisual } from "@/three/world"`; the HUD, details panel and routing live in
`components/world/WorldExplorer.tsx` (this folder stays free of i18n and routing).

| Piece | What it is |
|---|---|
| Chapter | Hexagonal floating platform. Rim = progress arc (sage; butter when completed). Centre = beacon whose column grows with mastery; a padlock when locked |
| Station | One concept: pedestal + glyph. Shape = concept type, colour = mastery (cream/butter/sage/coral). Suggested next = pulsing butter ring + light beam; locked = ghosted wireframe |
| Bridge | Stepping tiles to the next chapter; lit (sage, travelling spark) when that chapter is open |
| Camera | drei `CameraControls`: overview → chapter → station flights; portrait screens look down the path. The view offset follows the details panel so the subject stays visible |
| Labels | Plain DOM in the same React tree, projected each frame (`LabelProjector`). **Don't use drei `<Html>`**: its per-label React roots throw on unmount with React 19 |
| Fallback | `WorldFallback` is an interactive 2D map (same layout, states and handlers). Shown without WebGL, if WebGL crashes (error boundary), by choice ("Map"), and by default with reduced motion |

Locked / available / completed come from `features/learning/path.ts` (`chapterStates`), computed in the browser from the
local quiz results by `components/world/LocalProgressWorld.tsx` (the backend does not track progress yet). Layout: `layout.ts` (`worldLayout`),
shared by the scene and the map. Deep link: `routes.space.world(courseId, conceptId)` opens the world on a station.
