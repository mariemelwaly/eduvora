"use client";

import { Float, Line, RoundedBox } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { MathUtils, type Group } from "three";
import { palette } from "../shared/palette";

/*
 * HERO SCENE — "a PDF unfolding into ideas".
 * A fanned stack of cream pages; one highlighted line on the top page sends
 * connections up to floating geometric "concepts". Abstract, no landscapes.
 *
 * Coordinates: camera at z=10 with fov 32 → visible area ≈ 5.7 units tall.
 * Keep the composition inside x ∈ [-2.3, 2.3], y ∈ [-2.7, 2.7].
 */

type Vec3 = [number, number, number];

/** Where the connections start: the highlighted line on the top page (tuned by eye). */
const HUB: Vec3 = [-0.75, -0.55, 0.55];

const CONCEPTS = {
  sphere: [1.05, 1.2, 0.4] as Vec3,
  torus: [-1.35, 1.45, -0.2] as Vec3,
  cube: [1.6, -0.55, -0.3] as Vec3,
  gem: [0.05, 2.25, -0.6] as Vec3,
  dot: [-1.85, 0.25, 0.5] as Vec3,
};

const EDGES: Array<[Vec3, Vec3]> = [
  [HUB, CONCEPTS.sphere],
  [HUB, CONCEPTS.torus],
  [HUB, CONCEPTS.dot],
  [CONCEPTS.sphere, CONCEPTS.gem],
  [CONCEPTS.sphere, CONCEPTS.cube],
];

export default function HeroScene({ className }: { className?: string }) {
  const wrapper = useRef<HTMLDivElement>(null);
  const [onScreen, setOnScreen] = useState(true);

  // Stop rendering frames when the hero is scrolled out of view.
  useEffect(() => {
    const node = wrapper.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={wrapper} className={className}>
      <Canvas
        frameloop={onScreen ? "always" : "never"}
        dpr={[1, 1.75]}
        camera={{ position: [0, 0, 10], fov: 32 }}
        gl={{ antialias: true, alpha: true, powerPreference: "low-power" }}
      >
        <ambientLight intensity={0.6} />
        <hemisphereLight args={[palette.cream, palette.forest, 0.7]} />
        <directionalLight position={[4, 6, 6]} intensity={1.9} />
        <directionalLight position={[-5, -2, 3]} intensity={0.4} color={palette.sage} />

        <Rig>
          <PageStack />
          <Connections />
          <Concepts />
        </Rig>
      </Canvas>
    </div>
  );
}

/** Gentle idle sway + follows the pointer a little. Also eases the scene in on mount. */
function Rig({ children }: { children: ReactNode }) {
  const group = useRef<Group>(null);

  useFrame((state, delta) => {
    const g = group.current;
    if (!g) return;
    const t = state.clock.elapsedTime;
    g.rotation.y = MathUtils.damp(g.rotation.y, state.pointer.x * 0.22 + Math.sin(t * 0.25) * 0.06, 2.5, delta);
    g.rotation.x = MathUtils.damp(g.rotation.x, -state.pointer.y * 0.1, 2.5, delta);
    const s = MathUtils.damp(g.scale.x, 1, 3, delta);
    g.scale.setScalar(s);
  });

  return (
    <group ref={group} scale={0.86}>
      {children}
    </group>
  );
}

/** The "PDF": four fanned pages, with text lines on the top one. */
function PageStack() {
  const pages = [0, 1, 2, 3];
  return (
    <group position={[-0.55, -1.3, 0]} rotation={[-0.95, 0.12, 0.38]}>
      {pages.map((i) => (
        <RoundedBox
          key={i}
          args={[2.3, 2.95, 0.045]}
          radius={0.02}
          smoothness={2}
          position={[i * 0.07, -i * 0.05, -i * 0.11]}
          rotation={[0, 0, -i * 0.05]}
        >
          <meshStandardMaterial color={palette.cream} roughness={0.85} />
        </RoundedBox>
      ))}

      {/* Text on the top page */}
      <group position={[0, 0, 0.03]}>
        <TextLine width={1.25} y={1.05} height={0.13} color={palette.forest} />
        {[1.7, 1.55, 1.75, 1.2].map((w, i) => (
          <TextLine key={i} width={w} y={0.62 - i * 0.24} color={palette.sage} />
        ))}
        {/* The "concept found" highlight */}
        <TextLine width={1.15} y={-0.45} height={0.16} color={palette.butter} />
        {[1.65, 1.4].map((w, i) => (
          <TextLine key={i} width={w} y={-0.82 - i * 0.24} color={palette.sage} />
        ))}
      </group>
    </group>
  );
}

function TextLine({ width, y, height = 0.07, color }: { width: number; y: number; height?: number; color: string }) {
  // Left-aligned like real text: shift by half the width from the page's left margin.
  return (
    <mesh position={[-0.85 + width / 2, y, 0]}>
      <boxGeometry args={[width, height, 0.01]} />
      <meshStandardMaterial color={color} roughness={0.9} />
    </mesh>
  );
}

function Connections() {
  return (
    <>
      {EDGES.map(([from, to], i) => (
        <Line
          key={i}
          points={[from, to]}
          color={palette.sage}
          lineWidth={1.4}
          dashed
          dashSize={0.12}
          gapSize={0.08}
          transparent
          opacity={0.85}
        />
      ))}
      <mesh position={HUB}>
        <sphereGeometry args={[0.07, 24, 24]} />
        <meshBasicMaterial color={palette.butter} />
      </mesh>
    </>
  );
}

/** Floating geometric concepts. Float amplitudes stay small so the lines still meet them. */
function Concepts() {
  const float = { speed: 1.3, floatIntensity: 0.35, rotationIntensity: 0.5 } as const;
  return (
    <>
      <Float {...float} position={CONCEPTS.sphere}>
        <mesh>
          <sphereGeometry args={[0.5, 64, 64]} />
          <meshPhysicalMaterial color={palette.butter} roughness={0.32} clearcoat={0.6} clearcoatRoughness={0.3} />
        </mesh>
      </Float>

      <Float {...float} speed={1.1} position={CONCEPTS.torus}>
        <mesh rotation={[0.9, 0.4, 0]}>
          <torusGeometry args={[0.42, 0.15, 32, 96]} />
          <meshStandardMaterial color={palette.coral} roughness={0.45} />
        </mesh>
      </Float>

      <Float {...float} speed={0.9} position={CONCEPTS.cube}>
        <RoundedBox args={[0.72, 0.72, 0.72]} radius={0.12} smoothness={4} rotation={[0.5, 0.7, 0.2]}>
          <meshStandardMaterial color={palette.sage} roughness={0.5} />
        </RoundedBox>
      </Float>

      <Float {...float} speed={1.6} position={CONCEPTS.gem}>
        <mesh rotation={[0.3, 0.6, 0]}>
          <octahedronGeometry args={[0.32]} />
          <meshStandardMaterial color={palette.cream} roughness={0.35} flatShading />
        </mesh>
      </Float>

      <Float {...float} speed={2} position={CONCEPTS.dot}>
        <mesh>
          <sphereGeometry args={[0.16, 32, 32]} />
          <meshStandardMaterial color={palette.coral} roughness={0.4} />
        </mesh>
      </Float>
    </>
  );
}
