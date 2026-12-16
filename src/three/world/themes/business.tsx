"use client";

import { Line } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import type { Group, Mesh } from "three";
import { palette } from "../../shared/palette";
import { worldBounds, type Vec3 } from "../layout";
import { Mat, mix, seeded, type ThemeKit } from "./kit";

/*
 * BUSINESS WORLD — an entrepreneurial city by day. Chapters are city blocks on a street grid;
 * each block's landmark comes from the chapter's own subject (market hall, factory, bank,
 * headquarters, plaza, offices); concepts are the businesses on its lots. Locked blocks are
 * construction sites; progress raises the flag and lights the windows.
 */

const SKY = mix(palette.cream, palette.sage, 0.18);
const GROUND = mix(palette.cream, palette.sage, 0.32);
const ROAD = mix(palette.forest, palette.sage, 0.28);
const WALL = mix(palette.cream, "#ffffff", 0.35);
const GLASS = mix(palette.sage, palette.forest, 0.25);
const ROOF = mix(palette.coral, palette.forest, 0.15);
const WOOD = mix(palette.coral, palette.forest, 0.45);

function Building({ size, color = WALL, windows = 0, lit = 0, ghost = false }: { size: [number, number, number]; color?: string; windows?: number; lit?: number; ghost?: boolean }) {
  const [w, h, d] = size;
  const rows = Math.max(0, Math.floor((h - 0.4) / 0.55));
  return (
    <group>
      <mesh position={[0, h / 2, 0]}>
        <boxGeometry args={size} />
        <Mat color={color} ghost={ghost} />
      </mesh>
      {windows > 0 &&
        Array.from({ length: rows }, (_, r) => (
          <mesh key={r} position={[0, 0.5 + r * 0.55, d / 2 + 0.005]}>
            <planeGeometry args={[w * 0.8, 0.22]} />
            <Mat color={r / Math.max(1, rows) < lit ? palette.butter : GLASS} glow={r / Math.max(1, rows) < lit ? 0.5 : 0} ghost={ghost} />
          </mesh>
        ))}
    </group>
  );
}

function Flag({ height, share, ghost }: { height: number; share: number; ghost: boolean }) {
  return (
    <group>
      <mesh position={[0, height / 2, 0]}>
        <cylinderGeometry args={[0.03, 0.03, height, 6]} />
        <Mat color={palette.forest} ghost={ghost} />
      </mesh>
      <mesh position={[0.28, height * (0.35 + share * 0.6), 0]}>
        <boxGeometry args={[0.52, 0.32, 0.02]} />
        <Mat color={share >= 1 ? palette.butter : palette.coral} glow={0.2} ghost={ghost} />
      </mesh>
    </group>
  );
}

function Smoke({ reducedMotion }: { reducedMotion: boolean }) {
  const puffs = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (!puffs.current || reducedMotion) return;
    puffs.current.children.forEach((p, i) => {
      const t = (clock.elapsedTime * 0.35 + i / 3) % 1;
      p.position.set(t * 0.3, t * 1.6, 0);
      p.scale.setScalar(0.4 + t * 0.9);
    });
  });
  return (
    <group ref={puffs}>
      {[0, 1, 2].map((i) => (
        <mesh key={i}>
          <sphereGeometry args={[0.22, 10, 10]} />
          <meshStandardMaterial color={palette.cream} transparent opacity={0.6} />
        </mesh>
      ))}
    </group>
  );
}

/** The chapter's landmark, chosen from its subject. */
function Landmark({ kind, share, ghost, reducedMotion }: { kind: string; share: number; ghost: boolean; reducedMotion: boolean }) {
  switch (kind) {
    case "market":
      return (
        <group>
          {[-1.1, -0.37, 0.37, 1.1].map((x) => (
            <mesh key={x} position={[x, 0.9, 0]}>
              <cylinderGeometry args={[0.07, 0.07, 1.8, 8]} />
              <Mat color={WALL} ghost={ghost} />
            </mesh>
          ))}
          <mesh position={[0, 2, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.75, 0.75, 2.8, 3]} />
            <Mat color={ROOF} ghost={ghost} />
          </mesh>
          <group position={[1.6, 0, 0]}>
            <Flag height={2.6} share={share} ghost={ghost} />
          </group>
        </group>
      );
    case "factory":
      return (
        <group>
          <Building size={[3, 1.4, 1.8]} color={mix(GROUND, palette.forest, 0.25)} windows={1} lit={share} ghost={ghost} />
          {[-1, 0, 1].map((x) => (
            <mesh key={x} position={[x, 1.65, 0]} rotation={[0, 0, Math.PI / 4]}>
              <boxGeometry args={[0.7, 0.7, 1.7]} />
              <Mat color={ROOF} ghost={ghost} />
            </mesh>
          ))}
          <mesh position={[1.25, 2.1, -0.6]}>
            <cylinderGeometry args={[0.18, 0.24, 2.6, 10]} />
            <Mat color={WOOD} ghost={ghost} />
          </mesh>
          {!ghost && (
            <group position={[1.25, 3.5, -0.6]}>
              <Smoke reducedMotion={reducedMotion} />
            </group>
          )}
        </group>
      );
    case "bank":
      return (
        <group>
          <mesh position={[0, 0.15, 0]}>
            <boxGeometry args={[3, 0.3, 1.8]} />
            <Mat color={WALL} ghost={ghost} />
          </mesh>
          {[-1.1, -0.37, 0.37, 1.1].map((x) => (
            <mesh key={x} position={[x, 1, 0.6]}>
              <cylinderGeometry args={[0.13, 0.15, 1.4, 12]} />
              <Mat color={WALL} ghost={ghost} />
            </mesh>
          ))}
          <Building size={[2.6, 1.7, 1.1]} color={mix(WALL, palette.sage, 0.15)} windows={0} ghost={ghost} />
          <mesh position={[0, 2.05, 0.1]} rotation={[0, Math.PI / 4, 0]} scale={[1.55, 0.45, 0.85]}>
            <coneGeometry args={[1.4, 1, 4]} />
            <Mat color={palette.butter} glow={share * 0.4} ghost={ghost} />
          </mesh>
        </group>
      );
    case "headquarters":
      return (
        <group>
          <Building size={[1.6, 5.2, 1.6]} color={GLASS} windows={1} lit={share} ghost={ghost} />
          <mesh position={[0, 5.3, 0]}>
            <cylinderGeometry args={[0.6, 0.6, 0.12, 20]} />
            <Mat color={palette.butter} glow={0.2} ghost={ghost} />
          </mesh>
          <group position={[0, 5.35, 0]}>
            <Flag height={1.2} share={share} ghost={ghost} />
          </group>
        </group>
      );
    case "plaza":
      return (
        <group>
          <mesh position={[0, 0.2, 0]}>
            <cylinderGeometry args={[1.2, 1.3, 0.4, 32]} />
            <Mat color={WALL} ghost={ghost} />
          </mesh>
          <mesh position={[0, 0.42, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[1.05, 32]} />
            <Mat color={mix(palette.sage, palette.forest, 0.2)} glow={0.15} ghost={ghost} />
          </mesh>
          <mesh position={[0, 0.9, 0]}>
            <cylinderGeometry args={[0.12, 0.2, 1, 12]} />
            <Mat color={WALL} ghost={ghost} />
          </mesh>
          <group position={[1.5, 0, 0]}>
            <Flag height={2.4} share={share} ghost={ghost} />
          </group>
        </group>
      );
    default:
      return (
        <group>
          <group position={[-0.8, 0, 0]}>
            <Building size={[1.3, 3.2, 1.3]} windows={1} lit={share} ghost={ghost} />
          </group>
          <group position={[0.8, 0, 0]}>
            <Building size={[1.3, 2.2, 1.3]} color={mix(WALL, palette.sage, 0.2)} windows={1} lit={share} ghost={ghost} />
          </group>
        </group>
      );
  }
}

function ConstructionSite() {
  return (
    <group>
      <mesh position={[0, 1.4, 0]}>
        <boxGeometry args={[2.6, 2.8, 1.6]} />
        <meshBasicMaterial color={palette.forest} wireframe transparent opacity={0.35} />
      </mesh>
      <mesh position={[1.6, 2.4, 0]}>
        <boxGeometry args={[0.16, 4.8, 0.16]} />
        <Mat color={palette.butter} />
      </mesh>
      <mesh position={[0.6, 4.7, 0]}>
        <boxGeometry args={[2.6, 0.14, 0.14]} />
        <Mat color={palette.butter} />
      </mesh>
      <mesh position={[0, 0.15, 1.2]}>
        <boxGeometry args={[3, 0.3, 0.06]} />
        <Mat color={palette.coral} />
      </mesh>
    </group>
  );
}

function Van({ from, to, reducedMotion, seed }: { from: Vec3; to: Vec3; reducedMotion: boolean; seed: number }) {
  const van = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    if (!van.current) return;
    const t = reducedMotion ? 0.5 : (clock.elapsedTime * 0.12 + seed) % 1;
    // L-shaped route along the streets: first along x, then along z.
    const corner: Vec3 = [to[0], 0, from[2]];
    const p = t < 0.5 ? lerp(from, corner, t * 2) : lerp(corner, to, (t - 0.5) * 2);
    van.current.position.set(p[0], 0.25, p[2]);
    van.current.rotation.y = t < 0.5 ? (to[0] > from[0] ? 0 : Math.PI) : to[2] > from[2] ? -Math.PI / 2 : Math.PI / 2;
  });
  return (
    <mesh ref={van}>
      <boxGeometry args={[0.7, 0.35, 0.35]} />
      <Mat color={palette.butter} />
    </mesh>
  );
}
const lerp = (a: Vec3, b: Vec3, t: number): Vec3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

export const businessKit: ThemeKit = {
  background: SKY,
  fog: [110, 260],
  labels: "on-light",
  Lights: () => (
    <>
      <hemisphereLight args={["#ffffff", GROUND, 1.1]} />
      <directionalLight position={[14, 22, 10]} intensity={1.6} color={mix("#ffffff", palette.butter, 0.25)} />
      <directionalLight position={[-12, 8, -10]} intensity={0.35} color={palette.sage} />
    </>
  ),
  Environment: ({ layout }) => {
    const b = worldBounds(layout);
    const pitch = layout.length > 1 ? Math.min(...layout.slice(1).map((l, i) => Math.hypot(l.center[0] - layout[i].center[0], l.center[2] - layout[i].center[2]))) : 14;
    const fillers = useMemo(() => {
      const rand = seeded(layout.length + 3);
      const out: Array<{ p: Vec3; s: [number, number, number]; c: string }> = [];
      const W = b.maxX - b.minX + 16;
      const D = b.maxZ - b.minZ + 16;
      for (let i = 0; i < 46; i++) {
        const side = i % 4;
        const t = rand();
        const x = side < 2 ? b.minX - 8 + t * W : side === 2 ? b.minX - 6 - rand() * 4 : b.maxX + 6 + rand() * 4;
        const z = side === 0 ? b.minZ - 6 - rand() * 4 : side === 1 ? b.maxZ + 6 + rand() * 4 : b.minZ - 8 + t * D;
        out.push({ p: [x, 0, z], s: [1.2 + rand() * 1.4, 1 + rand() * 4.5, 1.2 + rand() * 1.4], c: [WALL, mix(WALL, palette.sage, 0.25), mix(WALL, palette.coral, 0.15)][i % 3] });
      }
      return out;
    }, [b.maxX, b.maxZ, b.minX, b.minZ, layout.length]);
    const roads = useMemo(() => {
      const xs = [...new Set(layout.map((l) => Math.round(l.center[0] * 10) / 10))];
      const zs = [...new Set(layout.map((l) => Math.round(l.center[2] * 10) / 10))];
      return {
        alongX: zs.flatMap((z) => [z - pitch / 2, z + pitch / 2]),
        alongZ: xs.flatMap((x) => [x - pitch / 2, x + pitch / 2]),
      };
    }, [layout, pitch]);
    const W = b.maxX - b.minX + 26;
    const D = b.maxZ - b.minZ + 26;
    const cx = (b.minX + b.maxX) / 2;
    const cz = (b.minZ + b.maxZ) / 2;
    return (
      <group>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[cx, -0.02, cz]}>
          <planeGeometry args={[W + 60, D + 60]} />
          <Mat color={GROUND} />
        </mesh>
        {[...new Set(roads.alongX)].map((z) => (
          <group key={`x${z}`}>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[cx, 0, z]}>
              <planeGeometry args={[W, 2.6]} />
              <Mat color={ROAD} />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[cx, 0.01, z]}>
              <planeGeometry args={[W, 0.08]} />
              <meshBasicMaterial color={palette.butter} />
            </mesh>
          </group>
        ))}
        {[...new Set(roads.alongZ)].map((x) => (
          <mesh key={`z${x}`} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.005, cz]}>
            <planeGeometry args={[2.6, D]} />
            <Mat color={ROAD} />
          </mesh>
        ))}
        {fillers.map((f, i) => (
          <group key={i} position={f.p}>
            <Building size={f.s} color={f.c} windows={f.s[1] > 2.5 ? 1 : 0} />
          </group>
        ))}
        {fillers.slice(0, 24).map((f, i) => (
          <mesh key={`t${i}`} position={[f.p[0] + 2.2, 0.8, f.p[2] + 1.4]}>
            <coneGeometry args={[0.5, 1.6, 8]} />
            <Mat color={palette.sage} />
          </mesh>
        ))}
      </group>
    );
  },
  District: ({ chapter, layout, share, locked, dimmed, reducedMotion }) => {
    const s = layout.radius * 2;
    return (
      <group>
        <mesh position={[0, 0.12, 0]}>
          <boxGeometry args={[s, 0.24, s]} />
          <Mat color={locked ? mix(GROUND, palette.forest, 0.12) : WALL} opacity={dimmed ? 0.6 : 1} />
        </mesh>
        <group position={[0, 0.24, -layout.radius + 1.3]}>
          {locked ? <ConstructionSite /> : <Landmark kind={chapter.district} share={share} ghost={dimmed} reducedMotion={reducedMotion} />}
        </group>
      </group>
    );
  },
  ConceptObject: ({ object, accent, locked, mastered, active, reducedMotion }) => {
    const g = locked;
    const main = g ? palette.sage : accent;
    const spin = useRef<Group>(null);
    useFrame((_, dt) => {
      if (spin.current && !reducedMotion && (active || object === "gears" || object === "globe")) spin.current.rotation.y += dt * (active ? 0.8 : 0.3);
    });
    return (
      <group>
        <mesh position={[0, 0.03, 0]}>
          <boxGeometry args={[1.8, 0.06, 1.8]} />
          <Mat color={mix(GROUND, palette.forest, 0.08)} ghost={g} />
        </mesh>
        <group ref={spin}>{businessObject(object, main, g, mastered)}</group>
      </group>
    );
  },
  Link: ({ from, to, kind, lit, reducedMotion, seed }) => {
    if (kind === "route") return lit ? <Van from={from} to={to} reducedMotion={reducedMotion} seed={seed} /> : null;
    // Relations: an elevated tram line between the two businesses the PDF links.
    const h = 3 + (seed % 3) * 0.4;
    const pts: Vec3[] = [
      [from[0], from[1] + 0.5, from[2]],
      [from[0], h, from[2]],
      [to[0], h, to[2]],
      [to[0], to[1] + 0.5, to[2]],
    ];
    return <Line points={pts} color={lit ? palette.coral : mix(GROUND, palette.forest, 0.3)} lineWidth={lit ? 2.5 : 1.2} dashed={!lit} dashSize={0.3} gapSize={0.2} transparent opacity={lit ? 0.9 : 0.5} />;
  },
};

function businessObject(object: string, main: string, g: boolean, mastered: boolean) {
  switch (object) {
    case "stall":
      return (
        <group>
          <mesh position={[0, 0.45, 0]}>
            <boxGeometry args={[1.2, 0.5, 0.6]} />
            <Mat color={WOOD} ghost={g} />
          </mesh>
          {[-0.55, 0.55].map((x) => (
            <mesh key={x} position={[x, 0.9, -0.25]}>
              <cylinderGeometry args={[0.04, 0.04, 1.3, 6]} />
              <Mat color={WALL} ghost={g} />
            </mesh>
          ))}
          {[-0.4, 0, 0.4].map((x, i) => (
            <mesh key={x} position={[x, 1.5, 0]} rotation={[0.45, 0, 0]}>
              <boxGeometry args={[0.4, 0.05, 0.9]} />
              <Mat color={i % 2 ? WALL : main} ghost={g} glow={mastered ? 0.2 : 0} />
            </mesh>
          ))}
          {[-0.3, 0, 0.3].map((x) => (
            <mesh key={`f${x}`} position={[x, 0.78, 0.1]}>
              <sphereGeometry args={[0.1, 10, 10]} />
              <Mat color={palette.coral} ghost={g} />
            </mesh>
          ))}
        </group>
      );
    case "billboard":
      return (
        <group>
          {[-0.5, 0.5].map((x) => (
            <mesh key={x} position={[x, 0.8, 0]}>
              <boxGeometry args={[0.08, 1.6, 0.08]} />
              <Mat color={palette.forest} ghost={g} />
            </mesh>
          ))}
          <mesh position={[0, 1.6, 0.05]}>
            <boxGeometry args={[1.5, 0.85, 0.08]} />
            <Mat color={main} glow={mastered ? 0.25 : 0.05} ghost={g} />
          </mesh>
          <mesh position={[0, 1.6, 0.1]}>
            <circleGeometry args={[0.22, 20]} />
            <Mat color={palette.coral} ghost={g} />
          </mesh>
        </group>
      );
    case "crates":
      return (
        <group>
          {[
            [-0.3, 0.25, 0],
            [0.3, 0.25, 0],
            [0, 0.75, 0],
            [0.15, 0.25, 0.55],
          ].map((p, i) => (
            <mesh key={i} position={p as Vec3}>
              <boxGeometry args={[0.5, 0.5, 0.5]} />
              <Mat color={i === 2 ? main : WOOD} ghost={g} glow={i === 2 && mastered ? 0.2 : 0} />
            </mesh>
          ))}
        </group>
      );
    case "vault":
      return (
        <group>
          <mesh position={[0, 0.55, 0]}>
            <boxGeometry args={[0.9, 1.1, 0.8]} />
            <Mat color={mix(palette.forest, palette.sage, 0.3)} ghost={g} />
          </mesh>
          <mesh position={[0, 0.6, 0.41]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.3, 0.3, 0.06, 24]} />
            <Mat color={main} glow={mastered ? 0.3 : 0.05} ghost={g} />
          </mesh>
          {[0.75, 0.62].map((x, i) => (
            <group key={x} position={[x, 0, 0.3 - i * 0.4]}>
              {Array.from({ length: 4 + i * 2 }, (_, k) => (
                <mesh key={k} position={[0, 0.06 + k * 0.1, 0]}>
                  <cylinderGeometry args={[0.16, 0.16, 0.08, 16]} />
                  <Mat color={palette.butter} ghost={g} />
                </mesh>
              ))}
            </group>
          ))}
        </group>
      );
    case "chart":
      return (
        <group>
          {[0.5, 0.9, 1.4].map((h, i) => (
            <mesh key={i} position={[-0.4 + i * 0.4, h / 2, 0]}>
              <boxGeometry args={[0.3, h, 0.3]} />
              <Mat color={i === 2 ? main : mix(palette.sage, WALL, 0.3)} ghost={g} glow={i === 2 && mastered ? 0.3 : 0} />
            </mesh>
          ))}
          <mesh position={[0.1, 1.65, 0.2]} rotation={[0, 0, -0.75]}>
            <coneGeometry args={[0.14, 0.32, 10]} />
            <Mat color={palette.coral} ghost={g} />
          </mesh>
        </group>
      );
    case "orgchart":
      return (
        <group>
          {[
            [0, 1.5, 1],
            [-0.45, 1, 2],
            [0.45, 1, 2],
            [-0.6, 0.5, 3],
            [0, 0.5, 3],
            [0.6, 0.5, 3],
          ].map(([x, y, lvl], i) => (
            <mesh key={i} position={[x, y, 0]}>
              <boxGeometry args={[0.36, 0.26, 0.26]} />
              <Mat color={lvl === 1 ? main : WALL} ghost={g} glow={lvl === 1 && mastered ? 0.3 : 0} />
            </mesh>
          ))}
          {[
            [0, 1.25, 0.9, 0.04],
            [0, 0.75, 1.2, 0.04],
          ].map(([x, y, w], i) => (
            <mesh key={`l${i}`} position={[x, y, 0]}>
              <boxGeometry args={[w, 0.04, 0.04]} />
              <Mat color={palette.forest} ghost={g} />
            </mesh>
          ))}
        </group>
      );
    case "meeting":
      return (
        <group>
          <mesh position={[0, 0.45, 0]}>
            <cylinderGeometry args={[0.45, 0.45, 0.08, 24]} />
            <Mat color={WOOD} ghost={g} />
          </mesh>
          {Array.from({ length: 5 }, (_, i) => {
            const a = (i / 5) * Math.PI * 2;
            return (
              <group key={i} position={[Math.cos(a) * 0.72, 0, Math.sin(a) * 0.72]}>
                <mesh position={[0, 0.4, 0]}>
                  <capsuleGeometry args={[0.13, 0.35, 4, 8]} />
                  <Mat color={i === 0 ? main : [palette.sage, palette.coral, WALL, GLASS][i % 4]} ghost={g} />
                </mesh>
                <mesh position={[0, 0.85, 0]}>
                  <sphereGeometry args={[0.11, 10, 10]} />
                  <Mat color={WALL} ghost={g} />
                </mesh>
              </group>
            );
          })}
        </group>
      );
    case "tower":
      return (
        <group>
          <Building size={[0.8, 2.4, 0.8]} color={GLASS} windows={1} lit={mastered ? 1 : 0.3} ghost={g} />
          <mesh position={[0, 2.5, 0]}>
            <boxGeometry args={[0.9, 0.18, 0.9]} />
            <Mat color={main} ghost={g} glow={mastered ? 0.3 : 0} />
          </mesh>
        </group>
      );
    case "globe":
      return (
        <group>
          <mesh position={[0, 0.3, 0]}>
            <cylinderGeometry args={[0.12, 0.3, 0.6, 10]} />
            <Mat color={palette.forest} ghost={g} />
          </mesh>
          <mesh position={[0, 1.1, 0]}>
            <sphereGeometry args={[0.5, 24, 24]} />
            <Mat color={main} ghost={g} glow={mastered ? 0.2 : 0} />
          </mesh>
          <mesh position={[0, 1.1, 0]} rotation={[0.4, 0, 0.3]}>
            <torusGeometry args={[0.62, 0.025, 8, 40]} />
            <Mat color={palette.coral} ghost={g} />
          </mesh>
        </group>
      );
    case "gears":
      return (
        <group>
          {[
            [-0.3, 0.75, 0.42],
            [0.35, 1.05, 0.3],
          ].map(([x, y, r], i) => (
            <group key={i} position={[x, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <mesh>
                <cylinderGeometry args={[r, r, 0.14, 16]} />
                <Mat color={i === 0 ? main : WALL} ghost={g} glow={i === 0 && mastered ? 0.25 : 0} />
              </mesh>
              {Array.from({ length: 8 }, (_, k) => (
                <mesh key={k} position={[Math.cos((k / 8) * Math.PI * 2) * r, 0, Math.sin((k / 8) * Math.PI * 2) * r]}>
                  <boxGeometry args={[0.12, 0.14, 0.12]} />
                  <Mat color={i === 0 ? main : WALL} ghost={g} />
                </mesh>
              ))}
            </group>
          ))}
          <mesh position={[0, 0.3, 0]}>
            <boxGeometry args={[1.1, 0.6, 0.3]} />
            <Mat color={mix(palette.forest, palette.sage, 0.35)} ghost={g} />
          </mesh>
        </group>
      );
    case "handshake":
      return (
        <group>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * 0.3, 0.8, 0]} rotation={[0, 0, s * 0.9]}>
              <capsuleGeometry args={[0.12, 0.7, 4, 8]} />
              <Mat color={s < 0 ? main : palette.coral} ghost={g} />
            </mesh>
          ))}
        </group>
      );
    default: // kiosk: an information panel on a post
      return (
        <group>
          <mesh position={[0, 0.6, 0]}>
            <boxGeometry args={[0.1, 1.2, 0.1]} />
            <Mat color={palette.forest} ghost={g} />
          </mesh>
          <mesh position={[0, 1.3, 0]}>
            <boxGeometry args={[0.9, 0.6, 0.08]} />
            <Mat color={main} ghost={g} glow={mastered ? 0.25 : 0} />
          </mesh>
        </group>
      );
  }
}
