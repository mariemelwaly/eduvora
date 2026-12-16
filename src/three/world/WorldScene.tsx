"use client";

import { CameraControls } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState, type ComponentRef, type RefObject } from "react";
import { MathUtils, Vector3, type Group, type Mesh, type PerspectiveCamera } from "three";
import { palette } from "../shared/palette";
import { statusColor, worldBounds, worldLayout, type ChapterLayout, type Vec3 } from "./layout";
import { KITS, PLACEMENT } from "./themes";
import type { WorldChapter, WorldFocus, WorldHandlers, WorldLinkView, WorldStation, WorldTheme } from "./types";

/*
 * LEARNING WORLD — scene engine. The course's subject world (theme kit: environment, districts,
 * concept objects, links, layout) is drawn here; the engine owns everything shared by all worlds:
 * camera flights, hit areas, hover/selection, mastery halos, the suggested-next beacon, labels.
 */

type Props = WorldHandlers & {
  chapters: WorldChapter[];
  theme: WorldTheme;
  /** Relationships the PDF states between concepts. */
  links: WorldLinkView[];
  focus: WorldFocus;
  /** Calm mode: no floating, no pulsing, instant camera moves. */
  reducedMotion: boolean;
  /** Pixels of the canvas covered by UI (details panel): the view shifts to keep the subject visible. */
  inset?: { x: number; y: number };
  className?: string;
};

export default function WorldScene({ chapters, theme, links, focus, reducedMotion, inset, onFocusChapter, onSelectStation, className }: Props) {
  const kit = KITS[theme];
  const place = PLACEMENT[theme];
  const layout = useMemo(() => worldLayout(chapters, theme), [chapters, theme]);
  const [hovered, setHovered] = useState<string | null>(null);
  const labels = useRef(new Map<string, HTMLElement>());
  const positions = useMemo(() => {
    const m = new Map<string, { pos: Vec3; chapter: number }>();
    layout.forEach((l, i) => chapters[i].stations.forEach((s, k) => m.set(s.id, { pos: add(l.center, l.stations[k]), chapter: i })));
    return m;
  }, [layout, chapters]);
  const anchors = useMemo(
    () =>
      layout.flatMap((l, i) => [
        { id: chapters[i].id, pos: add(l.center, place.chapterLabel(l.radius)) },
        ...chapters[i].stations.map((s, k) => ({ id: s.id, pos: add(add(l.center, l.stations[k]), [0, place.labelY, 0]) })),
      ]),
    [layout, chapters, place],
  );
  const register = (id: string) => (el: HTMLElement | null) => {
    if (el) labels.current.set(id, el);
    else labels.current.delete(id);
  };
  const onLight = kit.labels === "on-light";

  return (
    <div className={className} style={{ cursor: hovered ? "pointer" : "grab", touchAction: "none" }}>
      <Canvas
        dpr={[1, 1.75]}
        camera={{ position: [0, 14, 22], fov: 40, near: 0.1, far: 260 }}
        gl={{ antialias: true, powerPreference: "high-performance" }}
        onPointerMissed={() => focus.stationId && onFocusChapter(focus.chapterId)}
      >
        <color attach="background" args={[kit.background]} />
        <fog attach="fog" args={[kit.background, kit.fog[0], kit.fog[1]]} />
        <kit.Lights />
        <kit.Environment layout={layout} reducedMotion={reducedMotion} />

        {layout.map((l, i) => {
          const ch = chapters[i];
          const total = ch.stations.length;
          const share = total ? ch.mastered / total : 0;
          return (
            <group key={ch.id}>
              <group position={l.center}>
                {/* Hit area of the chapter (its footprint). */}
                <mesh
                  visible={false}
                  position={[0, 0.2, 0]}
                  onPointerOver={(e) => {
                    e.stopPropagation();
                    setHovered(ch.id);
                  }}
                  onPointerOut={() => setHovered(null)}
                  onClick={(e) => {
                    e.stopPropagation();
                    onFocusChapter(ch.id);
                  }}
                >
                  <cylinderGeometry args={[l.radius, l.radius, 0.6, 16]} />
                </mesh>
                <kit.District
                  chapter={ch}
                  layout={l}
                  share={share}
                  locked={ch.state === "locked"}
                  completed={ch.state === "completed"}
                  dimmed={focus.chapterId !== null && focus.chapterId !== ch.id}
                  focused={focus.chapterId === ch.id}
                  reducedMotion={reducedMotion}
                />
              </group>
              {ch.stations.map((s, k) => (
                <Station
                  key={s.id}
                  station={s}
                  seed={i * 7 + k}
                  locked={ch.state === "locked"}
                  position={add(l.center, l.stations[k])}
                  selected={focus.stationId === s.id}
                  hovered={hovered === s.id}
                  onHover={(on) => setHovered(on ? s.id : null)}
                  onClick={() => onSelectStation(s.id)}
                  reducedMotion={reducedMotion}
                  theme={theme}
                />
              ))}
              {i < layout.length - 1 && (
                <kit.Link from={l.center} to={layout[i + 1].center} kind="route" lit={chapters[i + 1].state !== "locked"} reducedMotion={reducedMotion} seed={i} />
              )}
            </group>
          );
        })}

        {links.map((link, i) => {
          const a = positions.get(link.from);
          const b = positions.get(link.to);
          if (!a || !b) return null;
          const lit = chapters[a.chapter].state !== "locked" && chapters[b.chapter].state !== "locked";
          return <kit.Link key={`${link.from}-${link.to}`} from={a.pos} to={b.pos} kind="relation" lit={lit} reducedMotion={reducedMotion} seed={i + 3} />;
        })}

        <CameraRig layout={layout} chapters={chapters} focus={focus} reducedMotion={reducedMotion} inset={inset ?? NO_INSET} linear={theme === "neutral" || theme === "physics"} />
        <LabelProjector anchors={anchors} labels={labels} />
      </Canvas>

      {/* Labels: plain DOM in this React tree, moved every frame by LabelProjector. */}
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        {chapters.map((ch) => {
          const locked = ch.state === "locked";
          const dimmed = focus.chapterId !== null && focus.chapterId !== ch.id;
          const focused = focus.chapterId === ch.id;
          return (
            <div key={ch.id} ref={register(ch.id)} style={{ position: "absolute", left: 0, top: 0, visibility: "hidden", willChange: "transform" }}>
              <div style={{ display: "grid", justifyItems: "center", gap: 2, opacity: dimmed ? 0.4 : 1, transition: "opacity 300ms", whiteSpace: "nowrap" }}>
                <span style={{ fontSize: "0.65rem", fontWeight: 700, letterSpacing: "0.14em", color: onLight ? (locked ? "rgba(20,43,37,0.45)" : "#3d6b5a") : locked ? "rgba(245,241,231,0.5)" : palette.sage }}>
                  {String(ch.index).padStart(2, "0")}
                </span>
                <span
                  dir="auto"
                  style={{
                    maxWidth: "14rem",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    fontSize: focused ? "0.95rem" : "0.8rem",
                    fontWeight: 700,
                    color: onLight ? (locked ? "rgba(20,43,37,0.5)" : palette.forest) : locked ? "rgba(245,241,231,0.55)" : palette.cream,
                    textShadow: onLight ? "0 1px 6px rgba(255,255,255,0.95), 0 0 2px rgba(255,255,255,0.9)" : "0 1px 8px rgba(20,43,37,0.9)",
                  }}
                >
                  {ch.title}
                </span>
              </div>
            </div>
          );
        })}
        {chapters.flatMap((ch) =>
          ch.stations.map((st) => {
            const show = ch.state !== "locked" && (focus.chapterId === ch.id || hovered === st.id);
            const strong = hovered === st.id || focus.stationId === st.id;
            return (
              <div key={st.id} ref={register(st.id)} style={{ position: "absolute", left: 0, top: 0, visibility: "hidden", willChange: "transform" }}>
                <span
                  dir="auto"
                  style={{
                    display: "block",
                    maxWidth: "12rem",
                    padding: "0.3rem 0.7rem",
                    borderRadius: "999px",
                    background: strong ? palette.butter : onLight ? palette.forest : "rgba(245,241,231,0.94)",
                    color: strong || !onLight ? palette.forest : palette.cream,
                    fontSize: "0.78rem",
                    fontWeight: 650,
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    boxShadow: "0 6px 18px rgba(0,0,0,0.25)",
                    opacity: show ? 1 : 0,
                    transform: `translateY(${show ? 0 : 4}px)`,
                    transition: "opacity 200ms, transform 200ms, background-color 200ms",
                  }}
                >
                  {st.title}
                </span>
              </div>
            );
          }),
        )}
      </div>
    </div>
  );
}

/** Projects each label's 3D anchor to screen space every frame (no extra React roots). */
function LabelProjector({ anchors, labels }: { anchors: Array<{ id: string; pos: Vec3 }>; labels: RefObject<Map<string, HTMLElement>> }) {
  const v = useMemo(() => new Vector3(), []);
  useFrame(({ camera, size }) => {
    for (const a of anchors) {
      const el = labels.current.get(a.id);
      if (!el) continue;
      v.set(a.pos[0], a.pos[1], a.pos[2]).project(camera);
      const behind = v.z > 1;
      el.style.visibility = behind ? "hidden" : "visible";
      if (behind) continue;
      const x = (v.x * 0.5 + 0.5) * size.width;
      const y = (-v.y * 0.5 + 0.5) * size.height;
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
    }
  });
  return null;
}

const NO_INSET = { x: 0, y: 0 };
const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

/* ----------------------------------------------------------------- station */

/** One concept: hit area, hover/selection, mastery halo, suggested-next beacon; the kit draws the object. */
function Station({
  station,
  seed,
  locked,
  position,
  selected,
  hovered,
  onHover,
  onClick,
  reducedMotion,
  theme,
}: {
  station: WorldStation;
  seed: number;
  locked: boolean;
  position: Vec3;
  selected: boolean;
  hovered: boolean;
  onHover: (on: boolean) => void;
  onClick: () => void;
  reducedMotion: boolean;
  theme: WorldTheme;
}) {
  const kit = KITS[theme];
  const place = PLACEMENT[theme];
  const scale = useRef<Group>(null);
  const halo = useRef<Mesh>(null);
  const accent = statusColor[station.status];
  useFrame(({ clock }, dt) => {
    if (scale.current) scale.current.scale.setScalar(MathUtils.damp(scale.current.scale.x, hovered || selected ? 1.15 : 1, 10, dt));
    if (halo.current && station.recommended && !locked && !reducedMotion) {
      const k = 1 + 0.22 * (0.5 + 0.5 * Math.sin(clock.elapsedTime * 2.6));
      halo.current.scale.set(k, k, 1);
    }
  });
  const hit = {
    onPointerOver: (e: { stopPropagation: () => void }) => {
      e.stopPropagation();
      onHover(true);
    },
    onPointerOut: () => onHover(false),
    onClick: (e: { stopPropagation: () => void }) => {
      e.stopPropagation();
      onClick();
    },
  };
  return (
    <group position={position}>
      <mesh visible={false} position={[0, place.labelY / 2, 0]} {...hit}>
        <cylinderGeometry args={[0.85, 0.85, Math.max(1.2, place.labelY), 10]} />
      </mesh>
      {!locked && (station.recommended || station.status === "mastered" || selected) && (
        <mesh ref={halo} position={[0, place.ringY, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.95, 1.08, 48]} />
          <meshBasicMaterial color={station.recommended ? palette.butter : selected ? palette.cream : palette.sage} transparent opacity={0.95} />
        </mesh>
      )}
      {!locked && station.recommended && (
        <mesh position={[0, place.labelY + 1.6, 0]}>
          <cylinderGeometry args={[0.03, 0.03, 3.2, 6]} />
          <meshBasicMaterial color={palette.butter} transparent opacity={0.5} />
        </mesh>
      )}
      <group ref={scale}>
        <kit.ConceptObject object={station.object} accent={accent} locked={locked} mastered={station.status === "mastered"} active={hovered || selected} reducedMotion={reducedMotion} seed={seed} />
      </group>
    </group>
  );
}

/* ------------------------------------------------------------------ camera */

function CameraRig({
  layout,
  chapters,
  focus,
  reducedMotion,
  inset,
  linear,
}: {
  layout: ChapterLayout[];
  chapters: WorldChapter[];
  focus: WorldFocus;
  reducedMotion: boolean;
  inset: { x: number; y: number };
  /** Worlds laid out along one line (path, lab benches) are framed down that line in portrait. */
  linear: boolean;
}) {
  const controls = useRef<ComponentRef<typeof CameraControls>>(null);
  const { size, camera } = useThree();
  const aspect = size.width / Math.max(1, size.height);
  const offset = useRef({ x: 0, y: 0 });

  // Distance at which a box `w` wide and `d` deep fills the view (both fovs considered).
  const fit = (w: number, d: number) => {
    const vfov = MathUtils.degToRad(40);
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * aspect);
    return Math.max(w / 2 / Math.tan(hfov / 2), d / 2 / Math.tan(vfov / 2)) * 1.08;
  };

  useEffect(() => {
    const c = controls.current;
    if (!c || layout.length === 0) return;
    const animate = !reducedMotion;
    const ci = chapters.findIndex((ch) => ch.id === focus.chapterId);

    if (ci === -1) {
      // Overview: frame every chapter.
      const b = worldBounds(layout);
      const cz = (b.minZ + b.maxZ) / 2;
      const cx = (b.minX + b.maxX) / 2;
      const cy = layout.reduce((n, l) => n + l.center[1], 0) / layout.length;
      const spanX = b.maxX - b.minX;
      if (!linear) {
        // Grids, rings and clusters: framed from their centre, a little from above.
        const d = fit(spanX + 4, (b.maxZ - b.minZ) * 0.85 + 4) + 3;
        void c.setLookAt(cx, cy + d * 0.62, cz + d * 0.78, cx, cy, cz, animate);
      } else if (aspect < 0.85) {
        // Portrait: look down the path from its start, so chapters stack up the screen.
        const d = fit(b.maxZ - b.minZ + 3, spanX * 0.55) + spanX * 0.25;
        void c.setLookAt(b.minX - d * 0.35, d * 0.95, cz + d * 0.25, b.minX + spanX * 0.42, 0, cz, animate);
      } else {
        const d = fit(spanX + 2, (b.maxZ - b.minZ) * 0.8 + 6) + 2;
        void c.setLookAt(0, d * 0.6, cz + d * 0.8, 0, 0, cz, animate);
      }
      return;
    }

    const l = layout[ci];
    const [x, y, z] = l.center;
    const si = focus.stationId ? chapters[ci].stations.findIndex((s) => s.id === focus.stationId) : -1;
    if (si >= 0) {
      // Station: come close, looking at it from just outside the platform.
      const [sx, sy, sz] = l.stations[si];
      const out = Math.hypot(sx, sz) || 1;
      const k = Math.max(8, fit(6.5, 5.5));
      void c.setLookAt(x + sx + (sx / out) * k * 0.45, y + sy + k * 0.62, z + sz + (sz / out) * k * 0.45 + k * 0.62, x + sx, y + sy + 0.6, z + sz, animate);
    } else {
      const d = fit(l.radius * 2.4, l.radius * 2.2) + 1;
      void c.setLookAt(x, y + d * 0.62, z + d * 0.85, x, y + 0.4, z, animate);
    }
    // `fit` only depends on aspect, which is listed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout, chapters, focus.chapterId, focus.stationId, aspect, reducedMotion, linear]);

  // Ease the view offset so the subject sits in the visible part of the canvas.
  const applied = useRef({ x: 0, y: 0, w: 0, h: 0 });
  useFrame((_, dt) => {
    const o = offset.current;
    const k = reducedMotion ? 1 : 1 - Math.exp(-dt * 6);
    o.x += (inset.x / 2 - o.x) * k;
    o.y += (inset.y / 2 - o.y) * k;
    const last = applied.current;
    const moved = Math.abs(o.x - last.x) > 0.25 || Math.abs(o.y - last.y) > 0.25;
    if (!moved && last.w === size.width && last.h === size.height) return;
    applied.current = { x: o.x, y: o.y, w: size.width, h: size.height };
    const cam = camera as PerspectiveCamera;
    if (Math.abs(o.x) < 0.5 && Math.abs(o.y) < 0.5) cam.clearViewOffset();
    else cam.setViewOffset(size.width, size.height, o.x, o.y, size.width, size.height);
    cam.updateProjectionMatrix();
  });

  return (
    <CameraControls
      ref={controls}
      makeDefault
      minDistance={4}
      maxDistance={90}
      minPolarAngle={0.2}
      maxPolarAngle={Math.PI * 0.46}
      smoothTime={0.55}
      draggingSmoothTime={0.15}
      dollySpeed={0.6}
    />
  );
}

