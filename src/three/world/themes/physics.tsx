"use client";

import { Line } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { CatmullRomCurve3, Vector3, type Group, type Mesh } from "three";
import { palette } from "../../shared/palette";
import { worldBounds, type Vec3 } from "../layout";
import { Mat, mix, type ThemeKit } from "./kit";

/*
 * PHYSICS WORLD — a laboratory. Chapters are lab benches whose equipment comes from the chapter
 * (an inclined track with a rolling ball, a drop tower, a circuit board with flowing current);
 * concepts are apparatus (cart, force vector, falling ball, battery, bulb, resistor, formula
 * board, pendulum, magnet); wires carry current between related ones. Locked benches are
 * covered; a gauge on each bench shows its progress.
 */

const ROOM = mix(palette.cream, palette.sage, 0.12);
const FLOOR = mix(palette.cream, palette.forest, 0.12);
const BENCH = mix(palette.coral, palette.forest, 0.55);
const STEEL = mix(palette.forest, palette.sage, 0.45);
const PCB = mix(palette.forest, palette.sage, 0.35);

function Gauge({ share }: { share: number }) {
  return (
    <group>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.42, 0.42, 0.08, 28]} />
        <Mat color={palette.cream} />
      </mesh>
      <mesh position={[0, 0, 0.05]} rotation={[0, 0, Math.PI * 0.75 - share * Math.PI * 1.5]}>
        <boxGeometry args={[0.04, 0.34, 0.02]} />
        <Mat color={palette.coral} />
      </mesh>
      <mesh position={[0, 0, 0.045]} rotation={[0, 0, Math.PI * 0.25]}>
        <ringGeometry args={[0.3, 0.36, 28, 1, 0, Math.PI * 1.5 * share]} />
        <meshBasicMaterial color={palette.sage} />
      </mesh>
    </group>
  );
}

function Equipment({ kind, half, reducedMotion }: { kind: string; half: number; reducedMotion: boolean }) {
  const ball = useRef<Mesh>(null);
  const dots = useRef<Group>(null);
  useFrame(({ clock }) => {
    const t = reducedMotion ? 0.3 : clock.elapsedTime;
    if (ball.current && kind === "track") {
      const f = (t * 0.25) % 1;
      ball.current.position.set(-half + 0.4 + f * (half * 2 - 0.8), 1.25 + (1 - f) * 0.9, -0.85);
    }
    if (ball.current && kind === "droptower") {
      const f = (t * 0.6) % 1;
      ball.current.position.set(half - 0.7, 4.2 - f * f * 3.1, -0.8);
    }
    if (dots.current) dots.current.children.forEach((d, i) => d.position.setX(-half + ((t * 0.8 + i / 6) % 1) * half * 2));
  });
  switch (kind) {
    case "track":
      return (
        <group>
          <mesh position={[0, 1.6, -0.85]} rotation={[0, 0, -Math.atan2(0.9, half * 2 - 0.8)]}>
            <boxGeometry args={[half * 2 - 0.6, 0.06, 0.3]} />
            <Mat color={STEEL} />
          </mesh>
          <mesh ref={ball}>
            <sphereGeometry args={[0.15, 16, 16]} />
            <Mat color={palette.coral} />
          </mesh>
        </group>
      );
    case "droptower":
      return (
        <group>
          <mesh ref={ball}>
            <sphereGeometry args={[0.16, 16, 16]} />
            <Mat color={palette.coral} />
          </mesh>
        <group position={[half - 0.7, 0, -0.8]}>
          {[-0.3, 0.3].map((x) => (
            <mesh key={x} position={[x, 2.6, 0]}>
              <boxGeometry args={[0.06, 3.4, 0.06]} />
              <Mat color={STEEL} />
            </mesh>
          ))}
          <mesh position={[0, 4.3, 0]}>
            <boxGeometry args={[0.7, 0.08, 0.2]} />
            <Mat color={STEEL} />
          </mesh>
        </group>
        </group>
      );
    case "circuit":
      return (
        <group position={[0, 0.94, -0.6]}>
          <mesh>
            <boxGeometry args={[half * 2 - 0.3, 0.04, 0.6]} />
            <Mat color={PCB} />
          </mesh>
          {[-0.15, 0.15].map((z) => (
            <mesh key={z} position={[0, 0.025, z]}>
              <boxGeometry args={[half * 2 - 0.5, 0.01, 0.04]} />
              <Mat color={palette.butter} glow={0.2} />
            </mesh>
          ))}
          {!reducedMotion && (
            <group ref={dots} position={[0, 0.05, 0.15]}>
              {Array.from({ length: 6 }, (_, i) => (
                <mesh key={i}>
                  <sphereGeometry args={[0.04, 8, 8]} />
                  <meshBasicMaterial color={palette.butter} />
                </mesh>
              ))}
            </group>
          )}
        </group>
      );
    default:
      return null;
  }
}

export const physicsKit: ThemeKit = {
  background: ROOM,
  fog: [40, 110],
  labels: "on-light",
  Lights: () => (
    <>
      <hemisphereLight args={["#ffffff", FLOOR, 1.05]} />
      <directionalLight position={[4, 18, 10]} intensity={1.4} />
      <pointLight position={[0, 7, 4]} intensity={18} distance={40} color={palette.butter} />
    </>
  ),
  Environment: ({ layout }) => {
    const b = worldBounds(layout);
    const W = b.maxX - b.minX + 20;
    const lines = useMemo(() => {
      const pts: number[] = [];
      for (let x = -W / 2; x <= W / 2; x += 1.5) pts.push(x, 0, -12, x, 0, 12);
      for (let z = -12; z <= 12; z += 1.5) pts.push(-W / 2, 0, z, W / 2, 0, z);
      return new Float32Array(pts);
    }, [W]);
    return (
      <group position={[(b.minX + b.maxX) / 2, 0, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]}>
          <planeGeometry args={[W, 24]} />
          <Mat color={FLOOR} />
        </mesh>
        <lineSegments position={[0, 0.002, 0]}>
          <bufferGeometry>
            <bufferAttribute attach="attributes-position" args={[lines, 3]} />
          </bufferGeometry>
          <lineBasicMaterial color={palette.forest} transparent opacity={0.08} />
        </lineSegments>
        <mesh position={[0, 4, -6]}>
          <boxGeometry args={[W, 8, 0.2]} />
          <Mat color={mix(ROOM, palette.sage, 0.2)} />
        </mesh>
        {Array.from({ length: Math.max(2, Math.floor(W / 10)) }, (_, i) => (
          <mesh key={i} position={[-W / 2 + ((i + 0.5) * W) / Math.max(2, Math.floor(W / 10)), 7, 0]}>
            <boxGeometry args={[2.2, 0.12, 0.5]} />
            <meshStandardMaterial color={palette.cream} emissive={palette.butter} emissiveIntensity={0.6} />
          </mesh>
        ))}
      </group>
    );
  },
  District: ({ chapter, layout, share, locked, dimmed, reducedMotion }) => {
    const half = layout.radius;
    return (
      <group>
        <mesh position={[0, 0.9, 0]}>
          <boxGeometry args={[half * 2, 0.12, 2.4]} />
          <Mat color={BENCH} opacity={dimmed ? 0.6 : 1} />
        </mesh>
        {[-1, 1].flatMap((sx) =>
          [-1, 1].map((sz) => (
            <mesh key={`${sx}${sz}`} position={[sx * (half - 0.2), 0.42, sz * 1]}>
              <boxGeometry args={[0.1, 0.84, 0.1]} />
              <Mat color={STEEL} />
            </mesh>
          )),
        )}
        {locked ? (
          <mesh position={[0, 1.35, 0]}>
            <boxGeometry args={[half * 2 + 0.1, 0.9, 2.5]} />
            <Mat color={mix(palette.sage, palette.forest, 0.3)} opacity={0.92} />
          </mesh>
        ) : (
          <>
            <Equipment kind={chapter.district} half={half} reducedMotion={reducedMotion} />
            <group position={[-half + 0.5, 1.5, 1.05]}>
              <Gauge share={share} />
            </group>
          </>
        )}
      </group>
    );
  },
  ConceptObject: ({ object, accent, locked, mastered, active, reducedMotion, seed }) => {
    const g = locked;
    const main = g ? palette.sage : accent;
    const anim = useRef<Group>(null);
    useFrame(({ clock }) => {
      if (!anim.current || reducedMotion) return;
      const t = clock.elapsedTime + seed;
      if (object === "pendulum") anim.current.rotation.z = Math.sin(t * 2) * 0.45;
      else if (object === "cart") anim.current.position.x = Math.sin(t * 0.8) * 0.25;
      else if (active) anim.current.rotation.y = t * 0.8;
    });
    if (locked) return null; // under the bench cover
    return (
      <group>
        <group ref={anim} position={object === "pendulum" ? [0, 1.1, 0] : [0, 0, 0]}>
          {physicsObject(object, main, mastered)}
        </group>
        {object === "pendulum" && (
          <mesh position={[0, 1.15, 0]}>
            <boxGeometry args={[0.8, 0.05, 0.05]} />
            <Mat color={STEEL} />
          </mesh>
        )}
      </group>
    );
  },
  Link: ({ from, to, kind, lit, reducedMotion, seed }) => {
    // Wires on the floor between benches / between related apparatus, current flowing when open.
    const curve = useMemo(() => {
      const y = kind === "route" ? 0.05 : 1.02;
      return new CatmullRomCurve3([new Vector3(from[0], y, from[2] + 0.6), new Vector3((from[0] + to[0]) / 2, y + (kind === "route" ? 0 : 0.6), (from[2] + to[2]) / 2 + 1.4), new Vector3(to[0], y, to[2] + 0.6)]);
    }, [from, to, kind]);
    const pts = useMemo(() => curve.getPoints(30).map((p) => [p.x, p.y, p.z] as Vec3), [curve]);
    const e = useRef<Mesh>(null);
    useFrame(({ clock }) => {
      if (e.current && lit && !reducedMotion) e.current.position.copy(curve.getPointAt((clock.elapsedTime * 0.3 + (seed % 5) / 5) % 1));
    });
    return (
      <group>
        <Line points={pts} color={lit ? palette.coral : STEEL} lineWidth={kind === "route" ? 3 : 1.8} transparent opacity={lit ? 0.9 : 0.4} />
        {lit && !reducedMotion && (
          <mesh ref={e}>
            <sphereGeometry args={[0.07, 8, 8]} />
            <meshBasicMaterial color={palette.butter} />
          </mesh>
        )}
      </group>
    );
  },
};

function physicsObject(object: string, main: string, mastered: boolean) {
  const glow = mastered ? 0.4 : 0.05;
  switch (object) {
    case "cart":
      return (
        <group>
          <mesh position={[0, 0.2, 0]}>
            <boxGeometry args={[0.7, 0.25, 0.4]} />
            <Mat color={main} glow={glow} />
          </mesh>
          {[-0.25, 0.25].flatMap((x) =>
            [-0.2, 0.2].map((z) => (
              <mesh key={`${x}${z}`} position={[x, 0.06, z]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.08, 0.08, 0.05, 12]} />
                <Mat color={palette.forest} />
              </mesh>
            )),
          )}
          <mesh position={[0.65, 0.25, 0]} rotation={[0, 0, -Math.PI / 2]}>
            <coneGeometry args={[0.1, 0.25, 10]} />
            <Mat color={palette.coral} />
          </mesh>
        </group>
      );
    case "arrow":
      return (
        <group position={[0, 0.5, 0]} rotation={[0, 0, -Math.PI / 2]}>
          <mesh>
            <cylinderGeometry args={[0.06, 0.06, 0.9, 10]} />
            <Mat color={main} glow={glow} />
          </mesh>
          <mesh position={[0, 0.55, 0]}>
            <coneGeometry args={[0.16, 0.3, 12]} />
            <Mat color={main} glow={glow} />
          </mesh>
        </group>
      );
    case "ball":
      return (
        <group>
          <mesh position={[0, 0.9, 0]}>
            <sphereGeometry args={[0.25, 20, 20]} />
            <Mat color={main} glow={glow} />
          </mesh>
          {[0.55, 0.35].map((y, i) => (
            <mesh key={y} position={[0, y, 0]}>
              <sphereGeometry args={[0.06 - i * 0.02, 8, 8]} />
              <meshBasicMaterial color={palette.forest} transparent opacity={0.3} />
            </mesh>
          ))}
        </group>
      );
    case "battery":
      return (
        <group>
          <mesh position={[0, 0.35, 0]}>
            <cylinderGeometry args={[0.2, 0.2, 0.7, 20]} />
            <Mat color={main} glow={glow} />
          </mesh>
          <mesh position={[0, 0.74, 0]}>
            <cylinderGeometry args={[0.08, 0.08, 0.08, 12]} />
            <Mat color={STEEL} />
          </mesh>
          <mesh position={[0, 0.2, 0.001]}>
            <cylinderGeometry args={[0.205, 0.205, 0.3, 20]} />
            <Mat color={palette.forest} />
          </mesh>
        </group>
      );
    case "bulb":
      return (
        <group>
          <mesh position={[0, 0.15, 0]}>
            <cylinderGeometry args={[0.12, 0.14, 0.3, 14]} />
            <Mat color={STEEL} />
          </mesh>
          <mesh position={[0, 0.52, 0]}>
            <sphereGeometry args={[0.28, 20, 20]} />
            <meshStandardMaterial color={main} emissive={palette.butter} emissiveIntensity={mastered ? 1.2 : 0.25} transparent opacity={0.85} />
          </mesh>
        </group>
      );
    case "resistor":
      return (
        <group position={[0, 0.35, 0]} rotation={[0, 0, Math.PI / 2]}>
          <mesh>
            <cylinderGeometry args={[0.13, 0.13, 0.55, 14]} />
            <Mat color={mix(palette.cream, palette.butter, 0.3)} />
          </mesh>
          {[-0.15, -0.05, 0.05, 0.15].map((y, i) => (
            <mesh key={y} position={[0, y, 0]}>
              <cylinderGeometry args={[0.135, 0.135, 0.04, 14]} />
              <Mat color={[palette.coral, main, palette.forest, palette.butter][i]} glow={i === 1 ? glow : 0} />
            </mesh>
          ))}
          {[-0.42, 0.42].map((y) => (
            <mesh key={y} position={[0, y, 0]}>
              <cylinderGeometry args={[0.015, 0.015, 0.3, 6]} />
              <Mat color={STEEL} />
            </mesh>
          ))}
        </group>
      );
    case "pendulum":
      return (
        <group>
          <mesh position={[0, -0.45, 0]}>
            <cylinderGeometry args={[0.01, 0.01, 0.9, 4]} />
            <Mat color={STEEL} />
          </mesh>
          <mesh position={[0, -0.95, 0]}>
            <sphereGeometry args={[0.14, 14, 14]} />
            <Mat color={main} glow={glow} />
          </mesh>
        </group>
      );
    case "magnet":
      return (
        <group position={[0, 0.45, 0]} rotation={[0, 0, Math.PI]}>
          <mesh>
            <torusGeometry args={[0.3, 0.1, 12, 24, Math.PI]} />
            <Mat color={main} glow={glow} />
          </mesh>
          {[-0.3, 0.3].map((x, i) => (
            <mesh key={x} position={[x, -0.12, 0]}>
              <boxGeometry args={[0.2, 0.25, 0.2]} />
              <Mat color={i ? palette.coral : palette.sage} />
            </mesh>
          ))}
        </group>
      );
    default: // board: a formula board on an easel
      return (
        <group>
          {[-0.3, 0.3].map((x) => (
            <mesh key={x} position={[x, 0.45, -0.1]} rotation={[0.15, 0, 0]}>
              <boxGeometry args={[0.04, 0.9, 0.04]} />
              <Mat color={BENCH} />
            </mesh>
          ))}
          <mesh position={[0, 0.65, 0]} rotation={[-0.15, 0, 0]}>
            <boxGeometry args={[0.85, 0.55, 0.04]} />
            <Mat color={mix(palette.forest, palette.sage, 0.2)} />
          </mesh>
          {[0.75, 0.62, 0.5].map((y, i) => (
            <mesh key={y} position={[-0.05 + i * 0.03, y, 0.03]} rotation={[-0.15, 0, 0]}>
              <planeGeometry args={[0.55 - i * 0.12, 0.035]} />
              <meshBasicMaterial color={i === 0 ? main : palette.cream} />
            </mesh>
          ))}
        </group>
      );
  }
}
