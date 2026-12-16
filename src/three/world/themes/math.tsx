"use client";

import { Line } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { CatmullRomCurve3, Vector3, type Group, type Mesh } from "three";
import { palette } from "../../shared/palette";
import { worldBounds, type Vec3 } from "../layout";
import { Stars } from "./neutral";
import { Mat, mix, type ThemeKit } from "./kit";

/*
 * MATH WORLD — a geometric universe. Chapters are floating graph-paper planes with a rotating
 * polyhedron core; concepts sit at the vertices of a polygon and are mathematical objects
 * (dice, Venn sets, coins, balance, curve, vector, matrix, polyhedron, bars); links are straight
 * lines, like edges of a graph. Locked planes are bare wireframes.
 */

const SPACE = mix(palette.forest, "#000000", 0.25);
const PAPER = mix(palette.forest, palette.sage, 0.18);
const INK = palette.cream;

function GridPlane({ size, ghost }: { size: number; ghost: boolean }) {
  const lines = useMemo(() => {
    const pts: number[] = [];
    const h = size / 2;
    for (let v = -h; v <= h + 0.001; v += size / 8) pts.push(v, 0, -h, v, 0, h, -h, 0, v, h, 0, v);
    return new Float32Array(pts);
  }, [size]);
  return (
    <group>
      {!ghost && (
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[size, size]} />
          <meshStandardMaterial color={PAPER} transparent opacity={0.55} />
        </mesh>
      )}
      <lineSegments position={[0, 0.01, 0]}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[lines, 3]} />
        </bufferGeometry>
        <lineBasicMaterial color={INK} transparent opacity={ghost ? 0.12 : 0.22} />
      </lineSegments>
    </group>
  );
}

export const mathKit: ThemeKit = {
  background: SPACE,
  fog: [45, 120],
  labels: "on-dark",
  Lights: () => (
    <>
      <hemisphereLight args={[palette.cream, SPACE, 0.9]} />
      <directionalLight position={[8, 16, 6]} intensity={1.1} />
      <pointLight position={[0, 8, 0]} intensity={25} distance={50} color={palette.butter} />
    </>
  ),
  Environment: ({ layout }) => {
    const b = worldBounds(layout);
    const L = Math.max(b.maxX - b.minX, b.maxZ - b.minZ) / 2 + 10;
    return (
      <group>
        <Stars color={palette.butter} opacity={0.6} />
        {/* Coordinate axes through the whole world. */}
        {[
          [[-L, -2, 0], [L, -2, 0]],
          [[0, -2, -L], [0, -2, L]],
          [[0, -2, 0], [0, 12, 0]],
        ].map((p, i) => (
          <Line key={i} points={p as Vec3[]} color={i === 2 ? palette.coral : palette.sage} lineWidth={1} transparent opacity={0.45} />
        ))}
      </group>
    );
  },
  District: ({ chapter, layout, share, locked, completed, reducedMotion }) => {
    const r = layout.radius;
    const core = useRef<Group>(null);
    useFrame((_, dt) => {
      if (core.current && !reducedMotion && !locked) core.current.rotation.y += dt * 0.25;
    });
    const n = chapter.stations.length;
    const polygon = layout.stations.length > 1 ? [...layout.stations, layout.stations[0]].map((p) => [p[0], 0.05, p[2]] as Vec3) : [];
    const lit = Math.round(share * Math.max(1, n));
    return (
      <group>
        <GridPlane size={r * 2.1} ghost={locked} />
        {polygon.length > 2 &&
          polygon.slice(1).map((p, i) => (
            <Line key={i} points={[polygon[i], p]} color={i < lit ? palette.butter : palette.sage} lineWidth={i < lit ? 3 : 1.5} transparent opacity={locked ? 0.25 : 0.9} />
          ))}
        <group ref={core} position={[0, 1.6, 0]}>
          <mesh>
            <icosahedronGeometry args={[0.7, 0]} />
            <meshStandardMaterial color={completed ? palette.butter : palette.sage} wireframe transparent opacity={locked ? 0.25 : 0.9} />
          </mesh>
          <mesh scale={0.45 + share * 0.5}>
            <icosahedronGeometry args={[0.6, 0]} />
            <Mat color={completed ? palette.butter : palette.sage} glow={0.3} ghost={locked} />
          </mesh>
        </group>
        <DistrictDecor kind={chapter.district} r={r} ghost={locked} />
      </group>
    );
  },
  ConceptObject: ({ object, accent, locked, mastered, active, reducedMotion, seed }) => {
    const g = locked;
    const main = g ? palette.sage : accent;
    const spin = useRef<Group>(null);
    useFrame(({ clock }, dt) => {
      if (!spin.current || reducedMotion) return;
      spin.current.rotation.y += dt * (active ? 0.9 : 0.25);
      spin.current.position.y = Math.sin(clock.elapsedTime + seed) * 0.08;
    });
    return <group ref={spin}>{mathObject(object, main, g, mastered)}</group>;
  },
  Link: ({ from, to, kind, lit, reducedMotion, seed }) => {
    const ref = useRef<Mesh>(null);
    const curve = useMemo(() => new CatmullRomCurve3([new Vector3(from[0], from[1] + 1.6, from[2]), new Vector3(to[0], to[1] + 1.6, to[2])]), [from, to]);
    useFrame(({ clock }) => {
      if (ref.current && lit && !reducedMotion) ref.current.position.copy(curve.getPointAt((clock.elapsedTime * 0.2 + (seed % 5) / 5) % 1));
    });
    const a: Vec3 = kind === "route" ? [from[0], from[1] + 1.6, from[2]] : [from[0], from[1] + 0.6, from[2]];
    const b: Vec3 = kind === "route" ? [to[0], to[1] + 1.6, to[2]] : [to[0], to[1] + 0.6, to[2]];
    return (
      <group>
        <Line points={[a, b]} color={lit ? palette.butter : palette.sage} lineWidth={kind === "route" ? 2 : 1.2} dashed={kind === "relation"} dashSize={0.25} gapSize={0.15} transparent opacity={lit ? 0.8 : 0.3} />
        {kind === "route" && lit && !reducedMotion && (
          <mesh ref={ref}>
            <octahedronGeometry args={[0.15]} />
            <meshBasicMaterial color={palette.butter} />
          </mesh>
        )}
      </group>
    );
  },
};

function DistrictDecor({ kind, r, ghost }: { kind: string; r: number; ghost: boolean }) {
  if (ghost) return null;
  switch (kind) {
    case "algebra":
    case "analysis": {
      const pts = Array.from({ length: 40 }, (_, i) => {
        const x = -r + (i / 39) * 2 * r;
        return [x, 0.4 + Math.sin(x * 1.3) * 0.5 + (kind === "analysis" ? x * 0.15 : 0), -r * 0.9] as Vec3;
      });
      return <Line points={pts} color={palette.coral} lineWidth={2.5} />;
    }
    case "geometry":
      return (
        <mesh position={[r * 0.75, 0.5, -r * 0.75]}>
          <tetrahedronGeometry args={[0.5]} />
          <meshStandardMaterial color={palette.coral} wireframe />
        </mesh>
      );
    case "probability":
      return (
        <group position={[r * 0.8, 0.3, -r * 0.8]} rotation={[0.4, 0.6, 0]}>
          <mesh>
            <boxGeometry args={[0.45, 0.45, 0.45]} />
            <meshStandardMaterial color={palette.cream} transparent opacity={0.35} />
          </mesh>
        </group>
      );
    default:
      return null;
  }
}

function mathObject(object: string, main: string, g: boolean, mastered: boolean) {
  const glow = mastered ? 0.35 : 0.08;
  switch (object) {
    case "dice": {
      const pips: Vec3[] = [
        [0, 0, 0.3],
        [-0.15, 0.15, 0.3],
        [0.15, -0.15, 0.3],
        [0.3, 0.15, -0.15],
        [0.3, -0.15, 0.15],
      ];
      return (
        <group rotation={[0.5, 0.6, 0]}>
          <mesh>
            <boxGeometry args={[0.6, 0.6, 0.6]} />
            <Mat color={main} glow={glow} ghost={g} />
          </mesh>
          {pips.map((p, i) => (
            <mesh key={i} position={p}>
              <sphereGeometry args={[0.055, 8, 8]} />
              <Mat color={palette.forest} ghost={g} />
            </mesh>
          ))}
        </group>
      );
    }
    case "venn":
      return (
        <group rotation={[Math.PI / 2.4, 0, 0]}>
          {[
            [-0.2, 0],
            [0.2, 0],
            [0, 0.3],
          ].map(([x, y], i) => (
            <mesh key={i} position={[x, y, 0]}>
              <torusGeometry args={[0.36, 0.04, 8, 40]} />
              <Mat color={i === 0 ? main : [palette.sage, palette.coral, palette.cream][i]} glow={i === 0 ? glow : 0.1} ghost={g} />
            </mesh>
          ))}
        </group>
      );
    case "coins":
      return (
        <group>
          {[-0.3, 0.3].map((x, i) => (
            <mesh key={x} position={[x, 0, 0]} rotation={[Math.PI / 2, 0, i ? 0.6 : -0.6]}>
              <cylinderGeometry args={[0.3, 0.3, 0.06, 24]} />
              <Mat color={i ? main : palette.butter} glow={glow} ghost={g} />
            </mesh>
          ))}
        </group>
      );
    case "balance":
      return (
        <group>
          <mesh position={[0, -0.1, 0]}>
            <coneGeometry args={[0.15, 0.45, 3]} />
            <Mat color={INK} ghost={g} />
          </mesh>
          <mesh position={[0, 0.15, 0]}>
            <boxGeometry args={[1.2, 0.05, 0.05]} />
            <Mat color={main} glow={glow} ghost={g} />
          </mesh>
          {[-0.55, 0.55].map((x) => (
            <mesh key={x} position={[x, 0.02, 0]}>
              <cylinderGeometry args={[0.18, 0.1, 0.08, 16]} />
              <Mat color={palette.sage} ghost={g} />
            </mesh>
          ))}
        </group>
      );
    case "curve": {
      const pts = Array.from({ length: 30 }, (_, i) => {
        const t = -1 + (i / 29) * 2;
        return new Vector3(t * 0.6, Math.sin(t * 3) * 0.3, 0);
      });
      return (
        <mesh>
          <tubeGeometry args={[new CatmullRomCurve3(pts), 40, 0.05, 6, false]} />
          <Mat color={main} glow={glow} ghost={g} />
        </mesh>
      );
    }
    case "arrow":
      return (
        <group rotation={[0, 0, -0.7]}>
          <mesh position={[0, 0, 0]}>
            <cylinderGeometry args={[0.05, 0.05, 0.9, 8]} />
            <Mat color={main} glow={glow} ghost={g} />
          </mesh>
          <mesh position={[0, 0.55, 0]}>
            <coneGeometry args={[0.13, 0.25, 12]} />
            <Mat color={main} glow={glow} ghost={g} />
          </mesh>
        </group>
      );
    case "matrix":
      return (
        <group>
          {Array.from({ length: 9 }, (_, i) => (
            <mesh key={i} position={[(i % 3) * 0.3 - 0.3, Math.floor(i / 3) * 0.3 - 0.3, 0]}>
              <boxGeometry args={[0.22, 0.22, 0.22]} />
              <Mat color={i % 4 === 0 ? main : palette.sage} glow={i % 4 === 0 ? glow : 0.05} ghost={g} />
            </mesh>
          ))}
        </group>
      );
    case "bars":
      return (
        <group>
          {[0.3, 0.7, 0.5, 0.9].map((h, i) => (
            <mesh key={i} position={[-0.36 + i * 0.24, h / 2 - 0.3, 0]}>
              <boxGeometry args={[0.18, h, 0.18]} />
              <Mat color={i === 3 ? main : palette.sage} glow={i === 3 ? glow : 0.05} ghost={g} />
            </mesh>
          ))}
        </group>
      );
    default: // polyhedron
      return (
        <mesh>
          <dodecahedronGeometry args={[0.45]} />
          <Mat color={main} glow={glow} ghost={g} />
        </mesh>
      );
  }
}
