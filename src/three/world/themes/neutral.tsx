"use client";

import { RoundedBox } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import type { Group, Mesh } from "three";
import { palette } from "../../shared/palette";
import { Mat, type ThemeKit } from "./kit";

/*
 * NEUTRAL WORLD — when the PDF doesn't say enough about one subject to build its world, EDUVORA
 * doesn't pretend: floating hexagonal platforms, abstract glyphs by concept type (definition,
 * relationship, calculation, procedure, application), a night sky.
 */

const PLATFORM = "#31503f";
const PLATFORM_LOCKED = "#1b342d";

export const neutralKit: ThemeKit = {
  background: palette.forest,
  fog: [45, 130],
  labels: "on-dark",
  Lights: () => (
    <>
      <hemisphereLight args={[palette.cream, palette.forest, 1.05]} />
      <directionalLight position={[8, 14, 10]} intensity={1.25} />
      <directionalLight position={[-10, 6, -8]} intensity={0.4} color={palette.sage} />
    </>
  ),
  Environment: () => <Stars />,
  District: ({ chapter, layout, share, locked, completed, dimmed, reducedMotion }) => {
    const r = layout.radius;
    const group = useRef<Group>(null);
    useFrame(({ clock }) => {
      if (group.current && !reducedMotion) group.current.position.y = Math.sin(clock.elapsedTime * 0.6 + chapter.index * 1.7) * 0.08;
    });
    return (
      <group ref={group}>
        <mesh position={[0, -0.25, 0]}>
          <cylinderGeometry args={[r, r * 0.97, 0.5, 6]} />
          <Mat color={locked ? PLATFORM_LOCKED : PLATFORM} opacity={dimmed ? 0.45 : locked ? 0.8 : 1} />
        </mesh>
        <mesh position={[0, -1.05, 0]}>
          <cylinderGeometry args={[r * 0.97, r * 0.35, 1.1, 6]} />
          <Mat color={palette.forest} opacity={dimmed ? 0.35 : 0.9} />
        </mesh>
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
        {locked ? (
          <group position={[0, 0.45, 0]}>
            <RoundedBox args={[0.6, 0.48, 0.3]} radius={0.06} smoothness={3}>
              <Mat color={palette.sage} opacity={0.55} />
            </RoundedBox>
            <mesh position={[0, 0.3, 0]}>
              <torusGeometry args={[0.18, 0.05, 10, 24, Math.PI]} />
              <Mat color={palette.sage} opacity={0.55} />
            </mesh>
          </group>
        ) : (
          <mesh position={[0, (0.35 + share * 1.1) / 2, 0]}>
            <cylinderGeometry args={[0.16, 0.22, 0.35 + share * 1.1, 6]} />
            <Mat color={palette.sage} glow={0.15 + share * 0.35} />
          </mesh>
        )}
      </group>
    );
  },
  ConceptObject: ({ object, accent, locked, mastered }) => {
    const m = <Mat color={locked ? palette.sage : accent} ghost={locked} glow={mastered ? 0.25 : 0} wire={locked} />;
    return (
      <group position={[0, 0.78, 0]}>
        <mesh position={[0, -0.66, 0]}>
          <cylinderGeometry args={[0.5, 0.58, 0.24, 24]} />
          <Mat color={locked ? PLATFORM_LOCKED : "#4d6e60"} />
        </mesh>
        {object === "application" ? (
          <mesh>
            <sphereGeometry args={[0.36, 32, 32]} />
            {m}
          </mesh>
        ) : object === "procedure" ? (
          <mesh rotation={[Math.PI / 2.6, 0, 0]}>
            <torusGeometry args={[0.3, 0.12, 18, 40]} />
            {m}
          </mesh>
        ) : object === "relationship" ? (
          <mesh>
            <octahedronGeometry args={[0.4]} />
            {m}
          </mesh>
        ) : object === "calculation" ? (
          <RoundedBox args={[0.56, 0.56, 0.56]} radius={0.1} smoothness={3}>
            {m}
          </RoundedBox>
        ) : (
          <group>
            {[-0.18, 0, 0.18].map((y, i) => (
              <RoundedBox key={i} args={[0.66 - i * 0.1, 0.12, 0.5 - i * 0.07]} radius={0.035} position={[0, y, 0]}>
                {m}
              </RoundedBox>
            ))}
          </group>
        )}
      </group>
    );
  },
  Link: ({ from, to, kind, lit, reducedMotion }) => {
    const tiles = useMemo(() => {
      if (kind !== "route") return [];
      const len = Math.hypot(to[0] - from[0], to[2] - from[2]);
      const count = Math.max(2, Math.round(len / 0.7));
      const yaw = Math.atan2(to[0] - from[0], to[2] - from[2]);
      return Array.from({ length: count }, (_, i) => {
        const f = (i + 0.5) / count;
        return { pos: [from[0] + (to[0] - from[0]) * f, from[1] + (to[1] - from[1]) * f - 0.12, from[2] + (to[2] - from[2]) * f] as const, yaw };
      });
    }, [from, to, kind]);
    const spark = useRef<Mesh>(null);
    useFrame(({ clock }) => {
      if (!spark.current || !lit || reducedMotion || !tiles.length) return;
      const p = tiles[Math.min(tiles.length - 1, Math.floor(((clock.elapsedTime * 0.35) % 1) * tiles.length))].pos;
      spark.current.position.set(p[0], p[1] + 0.22, p[2]);
    });
    if (kind === "relation") return null;
    return (
      <group>
        {tiles.map((t, i) => (
          <mesh key={i} position={[...t.pos]} rotation={[0, t.yaw, 0]}>
            <boxGeometry args={[0.7, 0.08, 0.42]} />
            <Mat color={lit ? palette.sage : PLATFORM_LOCKED} glow={lit ? 0.12 : 0} opacity={lit ? 1 : 0.6} />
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
  },
};

/** A few hundred faint points far away: depth without textures. */
export function Stars({ color = palette.cream, opacity = 0.5 }: { color?: string; opacity?: number }) {
  const positions = useMemo(() => {
    const n = 420;
    const arr = new Float32Array(n * 3);
    let s = 7;
    const rand = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < n; i++) {
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(rand() * 1.4 - 0.4);
      const r = 55 + rand() * 25;
      arr.set([r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi) - 8, r * Math.sin(phi) * Math.sin(theta)], i * 3);
    }
    return arr;
  }, []);
  return (
    <points>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial color={color} size={0.18} sizeAttenuation transparent opacity={opacity} fog={false} />
    </points>
  );
}
