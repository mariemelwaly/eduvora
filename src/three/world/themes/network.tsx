"use client";

import { Line } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { CatmullRomCurve3, Vector3, type Group, type Mesh } from "three";
import { palette } from "../../shared/palette";
import { worldBounds, type Vec3 } from "../layout";
import { Mat, mix, seeded, type ThemeKit } from "./kit";

/*
 * NETWORK WORLD — a connected digital infrastructure at night. Chapters are network zones on a
 * ring around the backbone core; concepts are the devices of each zone (router, switch, server,
 * packets, layer stack…); cables carry moving packets. Locked zones are offline (no traffic,
 * red status LEDs); progress lights the zone's LED ring.
 */

const NIGHT = mix(palette.forest, "#000000", 0.35);
const FLOOR = mix(palette.forest, palette.sage, 0.06);
const METAL = mix(palette.forest, palette.sage, 0.35);
const LED = palette.sage;

function Leds({ count, lit, radius, off }: { count: number; lit: number; radius: number; off: boolean }) {
  return (
    <group>
      {Array.from({ length: count }, (_, i) => {
        const a = (i / count) * Math.PI * 2;
        const on = i < Math.round(lit * count);
        return (
          <mesh key={i} position={[Math.cos(a) * radius, 0.08, Math.sin(a) * radius]}>
            <boxGeometry args={[0.22, 0.08, 0.22]} />
            <meshBasicMaterial color={off ? mix(palette.coral, NIGHT, 0.4) : on ? palette.butter : mix(LED, NIGHT, 0.6)} />
          </mesh>
        );
      })}
    </group>
  );
}

function Packet({ curve, speed, offset, color }: { curve: CatmullRomCurve3; speed: number; offset: number; color: string }) {
  const ref = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    if (ref.current) ref.current.position.copy(curve.getPointAt((clock.elapsedTime * speed + offset) % 1));
  });
  return (
    <mesh ref={ref}>
      <boxGeometry args={[0.18, 0.18, 0.18]} />
      <meshBasicMaterial color={color} />
    </mesh>
  );
}

function Rack({ h = 2, lit = 0.5, ghost = false, main }: { h?: number; lit?: number; ghost?: boolean; main: string }) {
  const rows = Math.floor(h / 0.28);
  return (
    <group>
      <mesh position={[0, h / 2, 0]}>
        <boxGeometry args={[0.7, h, 0.6]} />
        <Mat color={METAL} ghost={ghost} />
      </mesh>
      {Array.from({ length: rows }, (_, r) => (
        <mesh key={r} position={[0, 0.2 + r * 0.28, 0.305]}>
          <planeGeometry args={[0.55, 0.06]} />
          <meshBasicMaterial color={ghost ? METAL : r / rows < lit ? main : mix(LED, NIGHT, 0.55)} />
        </mesh>
      ))}
    </group>
  );
}

function ZoneLandmark({ kind, share, off }: { kind: string; share: number; off: boolean }) {
  const ghost = off;
  switch (kind) {
    case "stack":
      return (
        <group>
          {Array.from({ length: 7 }, (_, i) => (
            <mesh key={i} position={[0, 0.25 + i * 0.36, 0]}>
              <boxGeometry args={[2 - i * 0.12, 0.26, 1.3 - i * 0.06]} />
              <meshStandardMaterial
                color={i < Math.round(share * 7) ? palette.butter : LED}
                emissive={i < Math.round(share * 7) ? palette.butter : LED}
                emissiveIntensity={ghost ? 0 : 0.35}
                transparent
                opacity={ghost ? 0.2 : 0.55}
              />
            </mesh>
          ))}
        </group>
      );
    case "addressing":
      return (
        <group>
          {[-0.85, 0, 0.85].map((x) => (
            <group key={x} position={[x, 0, 0]}>
              <Rack h={1.8} lit={share} ghost={ghost} main={palette.butter} />
            </group>
          ))}
        </group>
      );
    case "backbone":
      return (
        <group>
          <mesh position={[0, 0.15, 0]}>
            <boxGeometry args={[3.4, 0.3, 0.5]} />
            <Mat color={METAL} ghost={ghost} />
          </mesh>
          {[-0.12, 0, 0.12].map((z) => (
            <mesh key={z} position={[0, 0.32, z]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.03, 0.03, 3.4, 6]} />
              <meshBasicMaterial color={ghost ? METAL : palette.butter} />
            </mesh>
          ))}
        </group>
      );
    case "datacenter":
      return (
        <group>
          {[-1.1, -0.37, 0.37, 1.1].map((x) => (
            <group key={x} position={[x, 0, 0]}>
              <Rack h={2.6} lit={share} ghost={ghost} main={LED} />
            </group>
          ))}
        </group>
      );
    default:
      return (
        <group>
          <mesh position={[0, 0.5, 0]}>
            <cylinderGeometry args={[0.5, 0.6, 1, 6]} />
            <Mat color={METAL} ghost={ghost} />
          </mesh>
          <mesh position={[0, 1.05, 0]}>
            <sphereGeometry args={[0.25, 12, 12]} />
            <meshBasicMaterial color={ghost ? METAL : palette.butter} />
          </mesh>
        </group>
      );
  }
}

export const networkKit: ThemeKit = {
  background: NIGHT,
  fog: [40, 120],
  labels: "on-dark",
  Lights: () => (
    <>
      <hemisphereLight args={[palette.cream, NIGHT, 1.1]} />
      <ambientLight intensity={0.35} />
      <directionalLight position={[10, 18, 6]} intensity={1.1} color={palette.cream} />
      <pointLight position={[0, 6, 0]} intensity={30} distance={40} color={palette.sage} />
    </>
  ),
  Environment: ({ layout, reducedMotion }) => {
    const b = worldBounds(layout);
    const size = Math.max(b.maxX - b.minX, b.maxZ - b.minZ) + 40;
    const grid = useMemo(() => {
      const pts: number[] = [];
      for (let i = -size / 2; i <= size / 2; i += 2) pts.push(i, 0, -size / 2, i, 0, size / 2, -size / 2, 0, i, size / 2, 0, i);
      return new Float32Array(pts);
    }, [size]);
    const dust = useMemo(() => {
      const rand = seeded(11);
      return new Float32Array(Array.from({ length: 160 * 3 }, (_, i) => (i % 3 === 1 ? 1 + rand() * 12 : (rand() - 0.5) * size)));
    }, [size]);
    const core = useRef<Group>(null);
    useFrame((_, dt) => {
      if (core.current && !reducedMotion) core.current.rotation.y += dt * 0.3;
    });
    return (
      <group>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
          <planeGeometry args={[size, size]} />
          <Mat color={FLOOR} />
        </mesh>
        <lineSegments position={[0, 0.005, 0]}>
          <bufferGeometry>
            <bufferAttribute attach="attributes-position" args={[grid, 3]} />
          </bufferGeometry>
          <lineBasicMaterial color={LED} transparent opacity={0.12} />
        </lineSegments>
        <points>
          <bufferGeometry>
            <bufferAttribute attach="attributes-position" args={[dust, 3]} />
          </bufferGeometry>
          <pointsMaterial color={palette.sage} size={0.08} transparent opacity={0.6} />
        </points>
        {/* The backbone core every zone connects to. */}
        <group ref={core}>
          <mesh position={[0, 2.2, 0]}>
            <cylinderGeometry args={[1, 1.3, 4.4, 6]} />
            <Mat color={METAL} />
          </mesh>
          {[0.8, 1.8, 2.8, 3.8].map((y) => (
            <mesh key={y} position={[0, y, 0]}>
              <torusGeometry args={[1.18, 0.05, 8, 6]} />
              <meshBasicMaterial color={palette.butter} />
            </mesh>
          ))}
        </group>
      </group>
    );
  },
  District: ({ chapter, layout, share, locked, dimmed }) => {
    const r = layout.radius;
    const toCore = Math.atan2(-layout.center[0], -layout.center[2]);
    return (
      <group>
        <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[r, 48]} />
          <Mat color={mix(FLOOR, palette.sage, locked ? 0.06 : 0.22)} glow={locked ? 0 : 0.08} opacity={dimmed ? 0.6 : 1} />
        </mesh>
        <mesh position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[r - 0.12, r, 64]} />
          <meshBasicMaterial color={locked ? mix(palette.coral, NIGHT, 0.5) : LED} transparent opacity={dimmed ? 0.35 : 0.9} />
        </mesh>
        <Leds count={16} lit={share} radius={r + 0.4} off={locked} />
        {/* The zone's landmark stands on the far side, away from the core. */}
        <group position={[-Math.sin(toCore) * (r - 1.3), 0, -Math.cos(toCore) * (r - 1.3)]} rotation={[0, toCore, 0]}>
          <ZoneLandmark kind={chapter.district} share={share} off={locked} />
        </group>
      </group>
    );
  },
  ConceptObject: ({ object, accent, locked, mastered, active, reducedMotion, seed }) => {
    // Locked devices are powered off: solid grey hardware, dark LEDs (never invisible on the night floor).
    const g = locked;
    const main = g ? mix(METAL, palette.cream, 0.2) : accent;
    const bob = useRef<Group>(null);
    useFrame(({ clock }, dt) => {
      if (!bob.current || reducedMotion) return;
      if (object === "packet" || object === "cloud") bob.current.position.y = Math.sin(clock.elapsedTime * 1.5 + seed) * 0.12;
      if (active) bob.current.rotation.y += dt * 0.8;
    });
    return (
      <group ref={bob} scale={1.35}>
        {networkObject(object, main, g, mastered)}
      </group>
    );
  },
  Link: ({ from, to, kind, lit, reducedMotion, seed }) => {
    // Cables run through the core for routes, directly for relations; packets travel when online.
    const curve = useMemo(() => {
      const a = new Vector3(from[0], 0.15, from[2]);
      const c = new Vector3(to[0], 0.15, to[2]);
      const mid = kind === "route" ? new Vector3(0, 0.4, 0) : new Vector3((a.x + c.x) / 2, 1.6, (a.z + c.z) / 2);
      return new CatmullRomCurve3([a, mid, c]);
    }, [from, to, kind]);
    const points = useMemo(() => curve.getPoints(32).map((p) => [p.x, p.y, p.z] as Vec3), [curve]);
    return (
      <group>
        <Line points={points} color={lit ? LED : mix(METAL, NIGHT, 0.3)} lineWidth={kind === "route" ? 2.4 : 1.4} transparent opacity={lit ? 0.85 : 0.4} />
        {lit && !reducedMotion && [0, 0.5].map((o) => <Packet key={o} curve={curve} speed={kind === "route" ? 0.12 : 0.2} offset={o + (seed % 7) / 7} color={palette.butter} />)}
      </group>
    );
  },
};

function networkObject(object: string, main: string, g: boolean, mastered: boolean) {
  const led = (p: Vec3, c = main) => (
    <mesh key={p.join(",")} position={p}>
      <sphereGeometry args={[0.05, 8, 8]} />
      <meshBasicMaterial color={g ? METAL : c} />
    </mesh>
  );
  switch (object) {
    case "router":
      return (
        <group>
          <mesh position={[0, 0.25, 0]}>
            <cylinderGeometry args={[0.55, 0.6, 0.3, 24]} />
            <Mat color={METAL} />
          </mesh>
          {[-0.3, 0, 0.3].map((x) => (
            <mesh key={x} position={[x, 0.75, -0.3]} rotation={[0.2, 0, x]}>
              <cylinderGeometry args={[0.025, 0.025, 0.8, 6]} />
              <Mat color={palette.cream} />
            </mesh>
          ))}
          {[-0.3, -0.1, 0.1, 0.3].map((x) => led([x, 0.3, 0.55]))}
          <mesh position={[0, 0.42, 0]}>
            <cylinderGeometry args={[0.35, 0.35, 0.04, 24]} />
            <Mat color={main} glow={mastered ? 0.5 : 0.2} />
          </mesh>
        </group>
      );
    case "switch":
      return (
        <group>
          <mesh position={[0, 0.3, 0]}>
            <boxGeometry args={[1.5, 0.22, 0.6]} />
            <Mat color={METAL} />
          </mesh>
          {Array.from({ length: 8 }, (_, i) => (
            <mesh key={i} position={[-0.6 + i * 0.17, 0.3, 0.305]}>
              <planeGeometry args={[0.1, 0.08]} />
              <meshBasicMaterial color={g ? METAL : i % 3 === 0 ? palette.butter : main} />
            </mesh>
          ))}
        </group>
      );
    case "server":
      return <Rack h={1.6} lit={mastered ? 1 : 0.5} main={main} />;
    case "packet":
      return (
        <group position={[0, 0.9, 0]}>
          <mesh>
            <boxGeometry args={[0.55, 0.55, 0.55]} />
            <meshStandardMaterial color={main} emissive={main} emissiveIntensity={g ? 0 : 0.5} transparent opacity={g ? 0.25 : 0.9} />
          </mesh>
          <mesh>
            <boxGeometry args={[0.7, 0.7, 0.7]} />
            <meshBasicMaterial color={LED} wireframe transparent opacity={0.4} />
          </mesh>
        </group>
      );
    case "stack":
      return (
        <group>
          {Array.from({ length: 5 }, (_, i) => (
            <mesh key={i} position={[0, 0.2 + i * 0.26, 0]}>
              <boxGeometry args={[0.9 - i * 0.08, 0.18, 0.7 - i * 0.05]} />
              <Mat color={i === 4 ? main : mix(METAL, LED, i / 6)} glow={0.2} />
            </mesh>
          ))}
        </group>
      );
    case "tag":
      return (
        <group>
          <mesh position={[0, 0.5, 0]}>
            <boxGeometry args={[0.06, 1, 0.06]} />
            <Mat color={METAL} />
          </mesh>
          <mesh position={[0, 1.1, 0]}>
            <boxGeometry args={[1.1, 0.45, 0.06]} />
            <Mat color={main} glow={mastered ? 0.4 : 0.15} />
          </mesh>
          {[-0.36, -0.12, 0.12, 0.36].map((x) => led([x, 1.1, 0.04], NIGHT))}
        </group>
      );
    case "fiber":
      return (
        <group>
          <mesh position={[0, 0.45, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.38, 0.14, 12, 30]} />
            <Mat color={main} glow={0.3} />
          </mesh>
          <mesh position={[0, 0.45, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.22, 0.22, 0.32, 16]} />
            <Mat color={METAL} />
          </mesh>
        </group>
      );
    case "cloud":
      return (
        <group position={[0, 1, 0]}>
          {[
            [0, 0, 0, 0.42],
            [0.4, -0.08, 0, 0.32],
            [-0.4, -0.08, 0, 0.32],
            [0.15, 0.22, 0, 0.3],
          ].map(([x, y, z, r], i) => (
            <mesh key={i} position={[x, y, z]}>
              <sphereGeometry args={[r, 16, 16]} />
              <Mat color={i === 0 ? main : palette.cream} glow={0.15} />
            </mesh>
          ))}
        </group>
      );
    case "firewall":
      return (
        <group>
          {Array.from({ length: 12 }, (_, i) => (
            <mesh key={i} position={[-0.45 + (i % 4) * 0.3 + (Math.floor(i / 4) % 2) * 0.15, 0.15 + Math.floor(i / 4) * 0.3, 0]}>
              <boxGeometry args={[0.28, 0.26, 0.3]} />
              <Mat color={i === 5 ? main : palette.coral} />
            </mesh>
          ))}
        </group>
      );
    default: // computer / terminal
      return (
        <group>
          <mesh position={[0, 0.9, 0]}>
            <boxGeometry args={[0.9, 0.6, 0.06]} />
            <Mat color={METAL} />
          </mesh>
          <mesh position={[0, 0.9, 0.035]}>
            <planeGeometry args={[0.78, 0.48]} />
            <meshBasicMaterial color={g ? METAL : main} />
          </mesh>
          <mesh position={[0, 0.35, 0]}>
            <boxGeometry args={[0.08, 0.5, 0.08]} />
            <Mat color={METAL} />
          </mesh>
          <mesh position={[0, 0.08, 0.25]}>
            <boxGeometry args={[0.7, 0.05, 0.25]} />
            <Mat color={METAL} />
          </mesh>
        </group>
      );
  }
}
