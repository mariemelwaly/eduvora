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

## Next: the Learning World

Suggested home: `three/world/` with the same split (`index.ts`, `WorldVisual`, `WorldScene`, `WorldFallback`).
Station ids and their glyph vocabulary are already defined in
`components/landing/preview/stations.ts` (`discovery`, `visual`, `experiment`, `challenge`, `mastery`):
reuse them so the 2D fallback and the 3D world stay in sync.
