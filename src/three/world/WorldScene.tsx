"use client";

import { CameraControls, RoundedBox } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState, type ComponentRef, type RefObject } from "react";
import { Color, MathUtils, Vector3, type Group, type Mesh, type MeshStandardMaterial, type PerspectiveCamera } from "three";
import { palette } from "../shared/palette";
import { statusColor, worldBounds, worldLayout, type ChapterLayout, type Vec3 } from "./layout";
import type { WorldChapter, WorldFocus, WorldHandlers, WorldStation } from "./types";

/*
 * LEARNING WORLD — a night-time constellation of floating districts.
 *   chapter  = hexagonal platform; its rim is a progress arc (sage = mastered share)
 *   station  = one concept: pedestal + glyph (shape = concept type, color = mastery)
 *   bridge   = stepping tiles to the next chapter; lit when the next chapter is open
 *   locked   = dark glass platform, ghosted stations and a padlock
 * Abstract geometry only, brand palette, matte materials, no textures/fonts/HDRs (works offline).
 */

type Props = WorldHandlers & {
  chapters: WorldChapter[];
  focus: WorldFocus;
  /** Calm mode: no floating, no pulsing, instant camera moves. */
  reducedMotion: boolean;
  /** Pixels of the canvas covered by UI (details panel): the view shifts to keep the subject visible. */
  inset?: { x: number; y: number };
  className?: string;
};

const BG = palette.forest;
const PLATFORM = "#31503f"; // forest lifted toward sage (mixed from the palette)
const PLATFORM_LOCKED = "#1b342d";
const sageGlow = new Color(palette.sage);
const butterGlow = new Color(palette.butter);

export default function WorldScene({ chapters, focus, reducedMotion, inset, onFocusChapter, onSelectStation, className }: Props) {
  const layout = useMemo(() => worldLayout(chapters), [chapters]);
  const [hovered, setHovered] = useState<string | null>(null);
  const labels = useRef(new Map<string, HTMLElement>());
  const anchors = useMemo(
    () =>
      layout.flatMap((l, i) => [
        { id: chapters[i].id, pos: add(l.center, [0, -0.35, l.radius + 0.5]) },
        ...chapters[i].stations.map((s, k) => ({ id: s.id, pos: add(add(l.center, l.stations[k]), [0, 1.55, 0]) })),
      ]),
    [layout, chapters],
  );
  const register = (id: string) => (el: HTMLElement | null) => {
    if (el) labels.current.set(id, el);
    else labels.current.delete(id);
  };

  return (
    <div className={className} style={{ cursor: hovered ? "pointer" : "grab", touchAction: "none" }}>
      <Canvas
        dpr={[1, 1.75]}
        camera={{ position: [0, 14, 22], fov: 40, near: 0.1, far: 200 }}
        gl={{ antialias: true, powerPreference: "high-performance" }}
        onPointerMissed={() => focus.stationId && onFocusChapter(focus.chapterId)}
      >
        <color attach="background" args={[BG]} />
        <fog attach="fog" args={[BG, 45, 130]} />
        <hemisphereLight args={[palette.cream, palette.forest, 1.05]} />
        <directionalLight position={[8, 14, 10]} intensity={1.25} />
        <directionalLight position={[-10, 6, -8]} intensity={0.4} color={palette.sage} />

        <Starfield />

        {layout.map((l, i) => (
          <group key={chapters[i].id}>
            <Platform
              chapter={chapters[i]}
              layout={l}
              focused={focus.chapterId === chapters[i].id}
              dimmed={focus.chapterId !== null && focus.chapterId !== chapters[i].id}
              hovered={hovered === chapters[i].id}
              onHover={(on) => setHovered(on ? chapters[i].id : null)}
              onClick={() => onFocusChapter(chapters[i].id)}
              reducedMotion={reducedMotion}
            />
            {chapters[i].stations.map((s, k) => (
              <Station
                key={s.id}
                station={s}
                locked={chapters[i].state === "locked"}
                position={add(l.center, l.stations[k])}
                selected={focus.stationId === s.id}
                hovered={hovered === s.id}
                onHover={(on) => setHovered(on ? s.id : null)}
                onClick={() => onSelectStation(s.id)}
                reducedMotion={reducedMotion}
              />
            ))}
            {i < layout.length - 1 && (
              <Bridge from={l} to={layout[i + 1]} lit={chapters[i + 1].state !== "locked"} reducedMotion={reducedMotion} />
            )}
          </group>
        ))}

        <CameraRig layout={layout} chapters={chapters} focus={focus} reducedMotion={reducedMotion} inset={inset ?? NO_INSET} />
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
                <span style={{ fontSize: "0.65rem", fontWeight: 700, letterSpacing: "0.14em", color: locked ? "rgba(245,241,231,0.5)" : palette.sage }}>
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
                    color: locked ? "rgba(245,241,231,0.55)" : palette.cream,
                    textShadow: "0 1px 8px rgba(20,43,37,0.9)",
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
                    background: strong ? palette.butter : "rgba(245,241,231,0.94)",
                    color: palette.forest,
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

/* ------------------------------------------------------------------ camera */

function CameraRig({
  layout,
  chapters,
  focus,
  reducedMotion,
  inset,
}: {
  layout: ChapterLayout[];
  chapters: WorldChapter[];
  focus: WorldFocus;
  reducedMotion: boolean;
  inset: { x: number; y: number };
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
      const spanX = b.maxX - b.minX;
      if (aspect < 0.85) {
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
      const [sx, , sz] = l.stations[si];
      const out = Math.hypot(sx, sz) || 1;
      const k = Math.max(8, fit(6.5, 5.5));
      void c.setLookAt(x + sx + (sx / out) * k * 0.45, y + k * 0.62, z + sz + (sz / out) * k * 0.45 + k * 0.62, x + sx, y + 0.6, z + sz, animate);
    } else {
      const d = fit(l.radius * 2.4, l.radius * 2.2) + 1;
      void c.setLookAt(x, y + d * 0.62, z + d * 0.85, x, y + 0.4, z, animate);
    }
    // `fit` only depends on aspect, which is listed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout, chapters, focus.chapterId, focus.stationId, aspect, reducedMotion]);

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

/* ---------------------------------------------------------------- platform */

function Platform({
  chapter,
  layout,
  focused,
  dimmed,
  hovered,
  onHover,
  onClick,
  reducedMotion,
}: {
  chapter: WorldChapter;
  layout: ChapterLayout;
  focused: boolean;
  dimmed: boolean;
  hovered: boolean;
  onHover: (on: boolean) => void;
  onClick: () => void;
  reducedMotion: boolean;
}) {
  const locked = chapter.state === "locked";
  const completed = chapter.state === "completed";
  const total = chapter.stations.length;
  const share = total ? chapter.mastered / total : 0;
  const r = layout.radius;
  const top = useRef<MeshStandardMaterial>(null);
  const group = useRef<Group>(null);
  const seed = chapter.index * 1.7;

  useFrame(({ clock }, dt) => {
    if (top.current) {
      const target = hovered && !focused ? 0.22 : focused ? 0.12 : 0;
      top.current.emissiveIntensity = MathUtils.damp(top.current.emissiveIntensity, target, 8, dt);
    }
    if (group.current && !reducedMotion) {
      group.current.position.y = Math.sin(clock.elapsedTime * 0.6 + seed) * 0.08;
    }
  });

  return (
    <group position={layout.center}>
      <group ref={group}>
        {/* Body: a hexagonal slab with a tapered underside. */}
        <mesh
          position={[0, -0.25, 0]}
          onPointerOver={(e) => {
            e.stopPropagation();
            onHover(true);
          }}
          onPointerOut={() => onHover(false)}
          onClick={(e) => {
            e.stopPropagation();
            onClick();
          }}
        >
          <cylinderGeometry args={[r, r * 0.97, 0.5, 6]} />
          <meshStandardMaterial
            ref={top}
            color={locked ? PLATFORM_LOCKED : PLATFORM}
            emissive={palette.sage}
            emissiveIntensity={0}
            roughness={0.85}
            transparent={dimmed || locked}
            opacity={dimmed ? 0.45 : locked ? 0.8 : 1}
          />
        </mesh>
        <mesh position={[0, -1.05, 0]}>
          <cylinderGeometry args={[r * 0.97, r * 0.35, 1.1, 6]} />
          <meshStandardMaterial color={BG} roughness={1} transparent opacity={dimmed ? 0.35 : 0.9} />
        </mesh>

        {/* Rim: full faint ring + a progress arc (mastered share). */}
        <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[r * 0.86, r * 0.9, 64]} />
          <meshBasicMaterial color={palette.cream} transparent opacity={locked ? 0.06 : 0.14} />
        </mesh>
        {share > 0 && (
          <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, Math.PI / 2]}>
            <ringGeometry args={[r * 0.84, r * 0.92, 64, 1, 0, Math.PI * 2 * share]} />
            <meshBasicMaterial color={completed ? palette.butter : palette.sage} />
          </mesh>
        )}

        {/* Heart of the chapter: a beacon. Completed → butter crown; locked → padlock. */}
        {locked ? (
          <Padlock />
        ) : (
          <Beacon completed={completed} share={share} reducedMotion={reducedMotion} />
        )}
      </group>

    </group>
  );
}

function Beacon({ completed, share, reducedMotion }: { completed: boolean; share: number; reducedMotion: boolean }) {
  const crown = useRef<Mesh>(null);
  useFrame((_, dt) => {
    if (crown.current && !reducedMotion) crown.current.rotation.y += dt * 0.5;
  });
  const h = 0.35 + share * 1.1;
  return (
    <group>
      {/* Column grows with the chapter's mastery. */}
      <mesh position={[0, h / 2, 0]}>
        <cylinderGeometry args={[0.16, 0.22, h, 6]} />
        <meshStandardMaterial color={palette.sage} emissive={sageGlow} emissiveIntensity={0.15 + share * 0.35} roughness={0.6} />
      </mesh>
      <mesh ref={crown} position={[0, h + 0.28, 0]}>
        <octahedronGeometry args={[0.24]} />
        <meshStandardMaterial
          color={completed ? palette.butter : palette.cream}
          emissive={completed ? butterGlow : sageGlow}
          emissiveIntensity={completed ? 0.6 : 0.12}
          roughness={0.4}
        />
      </mesh>
    </group>
  );
}

function Padlock() {
  return (
    <group position={[0, 0.45, 0]}>
      <RoundedBox args={[0.6, 0.48, 0.3]} radius={0.06} smoothness={3}>
        <meshStandardMaterial color={palette.sage} transparent opacity={0.55} roughness={0.7} />
      </RoundedBox>
      <mesh position={[0, 0.3, 0]}>
        <torusGeometry args={[0.18, 0.05, 10, 24, Math.PI]} />
        <meshStandardMaterial color={palette.sage} transparent opacity={0.55} roughness={0.7} />
      </mesh>
    </group>
  );
}

/* ----------------------------------------------------------------- station */

function Station({
  station,
  locked,
  position,
  selected,
  hovered,
  onHover,
  onClick,
  reducedMotion,
}: {
  station: WorldStation;
  locked: boolean;
  position: Vec3;
  selected: boolean;
  hovered: boolean;
  onHover: (on: boolean) => void;
  onClick: () => void;
  reducedMotion: boolean;
}) {
  const glyph = useRef<Group>(null);
  const halo = useRef<Mesh>(null);
  const color = locked ? palette.sage : statusColor[station.status];
  const seed = position[0] * 0.7 + position[2];

  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    if (glyph.current) {
      const target = locked ? 0.8 : hovered || selected ? 1.25 : 1;
      const s = MathUtils.damp(glyph.current.scale.x, target, 10, dt);
      glyph.current.scale.setScalar(s);
      if (!reducedMotion && !locked) {
        glyph.current.position.y = 0.78 + Math.sin(t * 1.4 + seed) * 0.08;
        glyph.current.rotation.y += dt * (hovered || selected ? 0.9 : 0.25);
      }
    }
    if (halo.current && station.recommended && !locked && !reducedMotion) {
      const k = 1 + 0.22 * (0.5 + 0.5 * Math.sin(t * 2.6));
      halo.current.scale.set(k, k, 1);
    }
  });

  return (
    <group position={position}>
      {/* Pedestal (also the large hit target). */}
      <mesh
        position={[0, 0.12, 0]}
        onPointerOver={(e) => {
          e.stopPropagation();
          onHover(true);
        }}
        onPointerOut={() => onHover(false)}
        onClick={(e) => {
          e.stopPropagation();
          onClick();
        }}
      >
        <cylinderGeometry args={[0.5, 0.58, 0.24, 24]} />
        <meshStandardMaterial
          color={selected ? palette.cream : locked ? PLATFORM_LOCKED : "#4d6e60"}
          roughness={0.7}
          transparent={locked}
          opacity={locked ? 0.7 : 1}
        />
      </mesh>
      {/* Invisible column so hovering the floating glyph counts too. */}
      <mesh
        position={[0, 0.9, 0]}
        visible={false}
        onPointerOver={(e) => {
          e.stopPropagation();
          onHover(true);
        }}
        onPointerOut={() => onHover(false)}
        onClick={(e) => {
          e.stopPropagation();
          onClick();
        }}
      >
        <cylinderGeometry args={[0.5, 0.5, 1.3, 8]} />
      </mesh>

      {/* Status ring on the pedestal: mastered → sage halo, suggested → pulsing butter. */}
      {!locked && (station.recommended || station.status === "mastered" || selected) && (
        <mesh ref={halo} position={[0, 0.25, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.62, 0.74, 40]} />
          <meshBasicMaterial
            color={station.recommended ? palette.butter : selected ? palette.cream : palette.sage}
            transparent
            opacity={0.95}
          />
        </mesh>
      )}
      {!locked && station.recommended && (
        <mesh position={[0, 2.2, 0]}>
          <cylinderGeometry args={[0.03, 0.03, 3.2, 6]} />
          <meshBasicMaterial color={palette.butter} transparent opacity={0.45} />
        </mesh>
      )}

      <group ref={glyph} position={[0, 0.78, 0]}>
        <Glyph shape={station.shape} color={color} ghost={locked} glow={station.status === "mastered" && !locked} />
      </group>

    </group>
  );
}

function Glyph({ shape, color, ghost, glow }: { shape: WorldStation["shape"]; color: string; ghost: boolean; glow: boolean }) {
  const material = (
    <meshStandardMaterial
      color={color}
      roughness={0.5}
      metalness={0.05}
      emissive={glow ? sageGlow : undefined}
      emissiveIntensity={glow ? 0.25 : 0}
      transparent={ghost}
      opacity={ghost ? 0.28 : 1}
      wireframe={ghost}
    />
  );
  switch (shape) {
    case "sphere":
      return (
        <mesh>
          <sphereGeometry args={[0.36, 32, 32]} />
          {material}
        </mesh>
      );
    case "torus":
      return (
        <mesh rotation={[Math.PI / 2.6, 0, 0]}>
          <torusGeometry args={[0.3, 0.12, 18, 40]} />
          {material}
        </mesh>
      );
    case "diamond":
      return (
        <mesh>
          <octahedronGeometry args={[0.4]} />
          {material}
        </mesh>
      );
    case "cube":
      return (
        <RoundedBox args={[0.56, 0.56, 0.56]} radius={0.1} smoothness={3}>
          {material}
        </RoundedBox>
      );
    case "stack":
      return (
        <group>
          {[-0.18, 0, 0.18].map((y, i) => (
            <RoundedBox key={i} args={[0.66 - i * 0.1, 0.12, 0.5 - i * 0.07]} radius={0.035} position={[0, y, 0]}>
              {material}
            </RoundedBox>
          ))}
        </group>
      );
  }
}

/* ------------------------------------------------------------------ bridge */

function Bridge({ from, to, lit, reducedMotion }: { from: ChapterLayout; to: ChapterLayout; lit: boolean; reducedMotion: boolean }) {
  const tiles = useMemo(() => {
    const [ax, ay, az] = from.center;
    const [bx, by, bz] = to.center;
    const len = Math.hypot(bx - ax, bz - az);
    const start = from.radius * 0.95;
    const end = len - to.radius * 0.95;
    const count = Math.max(2, Math.round((end - start) / 0.62));
    const yaw = Math.atan2(bx - ax, bz - az);
    return Array.from({ length: count }, (_, i) => {
      const f = (start + ((i + 0.5) / count) * (end - start)) / len;
      return { pos: [ax + (bx - ax) * f, ay + (by - ay) * f - 0.12, az + (bz - az) * f] as Vec3, yaw };
    });
  }, [from, to]);

  const spark = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    if (!spark.current || !lit || reducedMotion || tiles.length === 0) return;
    const f = (clock.elapsedTime * 0.35) % 1;
    const i = Math.min(tiles.length - 1, Math.floor(f * tiles.length));
    const p = tiles[i].pos;
    spark.current.position.set(p[0], p[1] + 0.22, p[2]);
  });

  return (
    <group>
      {tiles.map((tile, i) => (
        <mesh key={i} position={tile.pos} rotation={[0, tile.yaw, 0]}>
          <boxGeometry args={[0.7, 0.08, 0.42]} />
          <meshStandardMaterial
            color={lit ? palette.sage : PLATFORM_LOCKED}
            emissive={lit ? sageGlow : undefined}
            emissiveIntensity={lit ? 0.12 : 0}
            roughness={0.8}
            transparent={!lit}
            opacity={lit ? 1 : 0.6}
          />
        </mesh>
      ))}
      {lit && !reducedMotion && (
        <mesh ref={spark}>
          <sphereGeometry args={[0.09, 12, 12]} />
          <meshBasicMaterial color={palette.butter} />
        </mesh>
      )}
    </group>
  );
}

/* --------------------------------------------------------------- starfield */

/** A few hundred faint points far away: depth without textures. */
function Starfield() {
  const positions = useMemo(() => {
    const n = 420;
    const arr = new Float32Array(n * 3);
    let s = 7;
    const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < n; i++) {
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(rand() * 1.4 - 0.4);
      const r = 45 + rand() * 25;
      arr[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      arr[i * 3 + 1] = r * Math.cos(phi) - 8;
      arr[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    return arr;
  }, []);
  return (
    <points>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial color={palette.cream} size={0.18} sizeAttenuation transparent opacity={0.5} fog={false} />
    </points>
  );
}
