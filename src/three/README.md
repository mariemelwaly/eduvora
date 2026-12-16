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

## Learning World — `three/world/`: one world per subject

Every course gets **its own world, designed from its grounded content** (`features/world/`):

1. `features/world/design.ts` reads the course's chapter/concept titles, summaries and (uploaded courses)
   PDF passages, key points and card terms, and decides — deterministically, offline:
   - the **theme** (`business`, `network`, `life`, `math`, `physics`) from the subject's EN/FR/AR terms in
     `features/world/catalog.ts`; **`neutral`** when they are too few or too mixed (never pretend);
   - each chapter's **district** and each concept's **object** from their own words;
   - **links** where a concept's PDF passage names another concept.
   Every choice keeps the PDF word that caused it; the explorer shows it ("a market stall — your PDF says « marché »").
2. `three/world/WorldScene.tsx` is the **engine** shared by every world: camera flights, hit areas, hover/selection,
   mastery halos, suggested-next beacon, projected DOM labels, locked/available/completed states.
3. `three/world/themes/<theme>.tsx` is a **kit**: environment, district architecture, concept objects and link style.
   `layout.ts` gives each theme its spatial composition (city grid, network ring, organic cluster, lattice, lab benches,
   neutral path), shared with the 2D map (`WorldFallback`).

| Theme | Environment | Chapter = | Concepts = | Links = |
|---|---|---|---|---|
| business | daylight city, streets, filler buildings | city block with a landmark (market hall, factory, bank, HQ tower, plaza); locked = construction site | stall, billboard, crates, vault, chart, org chart, meeting, tower… | delivery vans; elevated tram line |
| network | night grid floor, backbone core | zone with LED ring (OSI stack, racks, backbone, data center); locked = offline | router, switch, server, packet, layer stack, IP tag, fiber, cloud… | cables with moving packets |
| life | inside living matter, drifting vesicles | membrane compartment (nucleus, energy, membrane) or living island (ecology); locked = dormant | nucleus, mitochondrion, chloroplast, ribosome, DNA helix, channel, tree… | filaments with vesicles |
| math | star field, coordinate axes | graph-paper plane with polyhedron core; edges light with progress | dice, Venn sets, coins, balance, curve, vector, matrix… | graph edges |
| physics | lab room, tiled floor | lab bench (track + rolling ball, drop tower, circuit board), gauge; locked = covered | cart, force vector, falling ball, battery, bulb, resistor, formula board… | wires with current |
| neutral | night sky | hexagonal platform | glyph by concept type | stepping tiles |

Rules: brand palette only (variants mixed with `mix()`), matte materials, no textures/fonts/HDRs (works offline),
layout coordinates rounded (server and browser `Math.sin` differ in the last digit), and **no drei `<Html>`**
(per-label React roots throw on unmount with React 19; labels are projected DOM).

To add a subject: a catalogue entry (lexicon, districts, objects, defaults by concept type), a kit, a layout,
and the names in `messages/*/lesson.json` → `world.themes|districts|objects`.
