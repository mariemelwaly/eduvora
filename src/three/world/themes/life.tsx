"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { BackSide, CatmullRomCurve3, DoubleSide, Vector3, type Group, type InstancedMesh, type Mesh } from "three";
import { Object3D } from "three";
import { palette } from "../../shared/palette";
import { worldBounds, type Vec3 } from "../layout";
import { Mat, mix, seeded, type ThemeKit } from "./kit";

/*
 * LIFE WORLD — inside living matter. Chapters are cells/compartments (a membrane bubble with its
 * own interior: nucleus, mitochondria, membrane channels) or, for ecology, a living island;
 * concepts are organelles and living structures; cytoskeleton filaments carry vesicles between
 * related concepts. Locked compartments are dormant (dull, closed membrane).
 */

const CYTO = mix(palette.cream, palette.sage, 0.28);
const MEMBRANE = mix(palette.sage, palette.butter, 0.15);
const DARK = mix(palette.forest, palette.sage, 0.3);
const ROSE = mix(palette.coral, palette.cream, 0.25);

function Vesicles({ size, reducedMotion }: { size: number; reducedMotion: boolean }) {
  const mesh = useRef<InstancedMesh>(null);
  const seeds = useMemo(() => {
    const rand = seeded(21);
    return Array.from({ length: 70 }, () => [(rand() - 0.5) * size, rand() * 10 - 2, (rand() - 0.5) * size, 0.1 + rand() * 0.25, rand() * 6]);
  }, [size]);
  const tmp = useMemo(() => new Object3D(), []);
  useFrame(({ clock }) => {
    if (!mesh.current) return;
    const t = reducedMotion ? 0 : clock.elapsedTime;
    seeds.forEach(([x, y, z, r, ph], i) => {
      tmp.position.set(x + Math.sin(t * 0.2 + ph) * 0.8, y + Math.sin(t * 0.3 + ph * 2) * 0.5, z + Math.cos(t * 0.2 + ph) * 0.8);
      tmp.scale.setScalar(r);
      tmp.updateMatrix();
      mesh.current!.setMatrixAt(i, tmp.matrix);
    });
    mesh.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, seeds.length]}>
      <sphereGeometry args={[1, 10, 10]} />
      <meshStandardMaterial color={MEMBRANE} transparent opacity={0.55} />
    </instancedMesh>
  );
}

function Interior({ kind, r, ghost }: { kind: string; r: number; ghost: boolean }) {
  switch (kind) {
    case "nucleus":
      return (
        <group position={[0, 0, 0]}>
          <mesh>
            <sphereGeometry args={[r * 0.28, 24, 24]} />
            <meshStandardMaterial color={ROSE} transparent opacity={ghost ? 0.12 : 0.35} />
          </mesh>
          {!ghost &&
            Array.from({ length: 9 }, (_, i) => (
              <mesh key={i} position={[Math.cos(i * 2.4) * r * 0.15, Math.sin(i * 1.7) * r * 0.12, Math.sin(i * 2.4) * r * 0.15]}>
                <torusKnotGeometry args={[0.1, 0.025, 30, 6]} />
                <meshStandardMaterial color={palette.coral} />
              </mesh>
            ))}
        </group>
      );
    case "energy":
      return (
        <group>
          {[0, 1, 2].map((i) => (
            <mesh key={i} position={[Math.cos(i * 2.1) * r * 0.3, -0.4 + i * 0.3, Math.sin(i * 2.1) * r * 0.3]} rotation={[0, i, Math.PI / 2]}>
              <capsuleGeometry args={[0.18, 0.5, 4, 10]} />
              <meshStandardMaterial color={palette.coral} transparent opacity={ghost ? 0.15 : 0.45} />
            </mesh>
          ))}
        </group>
      );
    case "membrane":
      return (
        <group>
          {Array.from({ length: 10 }, (_, i) => {
            const a = (i / 10) * Math.PI * 2;
            return (
              <mesh key={i} position={[Math.cos(a) * r * 0.96, -0.2, Math.sin(a) * r * 0.96]} rotation={[0, -a, Math.PI / 2]}>
                <cylinderGeometry args={[0.12, 0.12, 0.5, 10, 1, true]} />
                <meshStandardMaterial color={palette.butter} side={DoubleSide} transparent opacity={ghost ? 0.15 : 0.8} />
              </mesh>
            );
          })}
        </group>
      );
    default:
      return null;
  }
}

function Filament({ from, to, lit, reducedMotion, seed, lift }: { from: Vec3; to: Vec3; lit: boolean; reducedMotion: boolean; seed: number; lift: number }) {
  const curve = useMemo(() => {
    const a = new Vector3(...from);
    const b = new Vector3(...to);
    const m = a.clone().lerp(b, 0.5).add(new Vector3(Math.sin(seed) * 1.2, lift, Math.cos(seed) * 1.2));
    return new CatmullRomCurve3([a, m, b]);
  }, [from, to, seed, lift]);
  const ves = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    if (ves.current && lit && !reducedMotion) ves.current.position.copy(curve.getPointAt((clock.elapsedTime * 0.15 + (seed % 5) / 5) % 1));
  });
  return (
    <group>
      <mesh>
        <tubeGeometry args={[curve, 32, lift > 2 ? 0.07 : 0.04, 6, false]} />
        <meshStandardMaterial color={lit ? MEMBRANE : DARK} transparent opacity={lit ? 0.75 : 0.25} />
      </mesh>
      {lit && !reducedMotion && (
        <mesh ref={ves}>
          <sphereGeometry args={[0.14, 10, 10]} />
          <meshStandardMaterial color={palette.butter} emissive={palette.butter} emissiveIntensity={0.4} />
        </mesh>
      )}
    </group>
  );
}

export const lifeKit: ThemeKit = {
  background: CYTO,
  fog: [30, 85],
  labels: "on-light",
  Lights: () => (
    <>
      <hemisphereLight args={["#ffffff", palette.sage, 1.1]} />
      <directionalLight position={[6, 14, 8]} intensity={1.1} color={mix("#ffffff", palette.butter, 0.2)} />
      <pointLight position={[0, 4, 0]} intensity={20} distance={40} color={palette.coral} />
    </>
  ),
  Environment: ({ layout, reducedMotion }) => {
    const b = worldBounds(layout);
    const size = Math.max(b.maxX - b.minX, b.maxZ - b.minZ) + 24;
    return (
      <group>
        {/* The living space everything floats in: a huge translucent wall around the world. */}
        <mesh>
          <sphereGeometry args={[size, 32, 32]} />
          <meshStandardMaterial color={mix(CYTO, palette.sage, 0.4)} side={BackSide} transparent opacity={0.6} />
        </mesh>
        <Vesicles size={size} reducedMotion={reducedMotion} />
      </group>
    );
  },
  District: ({ chapter, layout, share, locked, completed, dimmed, reducedMotion }) => {
    const r = layout.radius;
    const membrane = useRef<Mesh>(null);
    useFrame(({ clock }) => {
      if (membrane.current && !reducedMotion && !locked) {
        const k = 1 + Math.sin(clock.elapsedTime * 0.8 + chapter.index) * 0.015;
        membrane.current.scale.set(k, k * 0.82, k);
      }
    });
    if (chapter.district === "ecosystem")
      return (
        <group position={[0, -0.8, 0]}>
          <mesh>
            <cylinderGeometry args={[r, r * 0.7, 0.8, 24]} />
            <Mat color={locked ? DARK : mix(palette.sage, palette.forest, 0.15)} opacity={dimmed ? 0.5 : 1} />
          </mesh>
          <mesh position={[r * 0.4, 0.41, -r * 0.3]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[r * 0.28, 24]} />
            <Mat color={mix(palette.forest, palette.sage, 0.4)} glow={0.1} />
          </mesh>
          <mesh position={[0, 0.45, 0]} rotation={[-Math.PI / 2, 0, Math.PI / 2]}>
            <ringGeometry args={[r * 0.92, r, 48, 1, 0, Math.PI * 2 * share]} />
            <meshBasicMaterial color={completed ? palette.butter : palette.cream} />
          </mesh>
        </group>
      );
    return (
      <group>
        <mesh ref={membrane}>
          <sphereGeometry args={[r, 40, 32]} />
          <meshStandardMaterial
            color={locked ? DARK : MEMBRANE}
            emissive={completed ? palette.butter : MEMBRANE}
            emissiveIntensity={locked ? 0 : 0.1 + share * 0.25}
            transparent
            opacity={locked ? 0.55 : dimmed ? 0.08 : 0.16}
            side={DoubleSide}
            depthWrite={false}
          />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[r * 1.005, 0.05, 8, 64, Math.PI * 2 * Math.max(share, 0.02)]} />
          <meshBasicMaterial color={completed ? palette.butter : palette.sage} />
        </mesh>
        <Interior kind={chapter.district} r={r} ghost={locked} />
      </group>
    );
  },
  ConceptObject: ({ object, accent, locked, mastered, active, reducedMotion, seed }) => {
    const g = locked;
    const main = g ? palette.sage : accent;
    const float = useRef<Group>(null);
    useFrame(({ clock }, dt) => {
      if (!float.current || reducedMotion) return;
      float.current.position.y = Math.sin(clock.elapsedTime * 0.9 + seed) * 0.12;
      float.current.rotation.y += dt * (active ? 0.9 : 0.15);
    });
    return <group ref={float}>{lifeObject(object, main, g, mastered)}</group>;
  },
  Link: ({ from, to, kind, lit, reducedMotion, seed }) => <Filament from={from} to={to} lit={lit} reducedMotion={reducedMotion} seed={seed} lift={kind === "route" ? 3 : 1.2} />,
};

function lifeObject(object: string, main: string, g: boolean, mastered: boolean) {
  const glow = mastered ? 0.3 : 0.05;
  switch (object) {
    case "nucleus":
      return (
        <group>
          <mesh>
            <sphereGeometry args={[0.5, 28, 28]} />
            <meshStandardMaterial color={ROSE} transparent opacity={g ? 0.2 : 0.45} />
          </mesh>
          <mesh>
            <sphereGeometry args={[0.24, 20, 20]} />
            <Mat color={main} glow={glow} ghost={g} />
          </mesh>
        </group>
      );
    case "mitochondrion":
      return (
        <group rotation={[0, 0, 0.4]}>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <capsuleGeometry args={[0.28, 0.6, 6, 16]} />
            <meshStandardMaterial color={palette.coral} transparent opacity={g ? 0.2 : 0.55} />
          </mesh>
          {[-0.25, 0, 0.25].map((x) => (
            <mesh key={x} position={[x, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
              <torusGeometry args={[0.16, 0.04, 6, 16]} />
              <Mat color={main} glow={glow} ghost={g} />
            </mesh>
          ))}
        </group>
      );
    case "chloroplast":
      return (
        <group>
          <mesh rotation={[0, 0, Math.PI / 2]} scale={[1, 1, 0.6]}>
            <capsuleGeometry args={[0.3, 0.6, 6, 16]} />
            <meshStandardMaterial color={palette.sage} transparent opacity={g ? 0.2 : 0.6} />
          </mesh>
          {[-0.25, 0, 0.25].map((x) => (
            <group key={x} position={[x, 0, 0]}>
              {[0, 1, 2].map((k) => (
                <mesh key={k} position={[0, -0.08 + k * 0.08, 0]}>
                  <cylinderGeometry args={[0.1, 0.1, 0.05, 12]} />
                  <Mat color={main} ghost={g} glow={glow} />
                </mesh>
              ))}
            </group>
          ))}
        </group>
      );
    case "ribosome":
      return (
        <group>
          <mesh position={[0, 0.12, 0]}>
            <sphereGeometry args={[0.22, 16, 16]} />
            <Mat color={main} ghost={g} glow={glow} />
          </mesh>
          <mesh position={[0, -0.15, 0]}>
            <sphereGeometry args={[0.3, 16, 16]} />
            <Mat color={ROSE} ghost={g} />
          </mesh>
        </group>
      );
    case "helix":
      return (
        <group>
          {Array.from({ length: 14 }, (_, i) => {
            const a = i * 0.55;
            const y = -0.7 + i * 0.1;
            return (
              <group key={i}>
                <mesh position={[Math.cos(a) * 0.28, y, Math.sin(a) * 0.28]}>
                  <sphereGeometry args={[0.07, 8, 8]} />
                  <Mat color={main} ghost={g} glow={glow} />
                </mesh>
                <mesh position={[-Math.cos(a) * 0.28, y, -Math.sin(a) * 0.28]}>
                  <sphereGeometry args={[0.07, 8, 8]} />
                  <Mat color={palette.coral} ghost={g} />
                </mesh>
                {i % 2 === 0 && (
                  <mesh position={[0, y, 0]} rotation={[0, -a, Math.PI / 2]}>
                    <cylinderGeometry args={[0.018, 0.018, 0.56, 4]} />
                    <Mat color={palette.cream} ghost={g} />
                  </mesh>
                )}
              </group>
            );
          })}
        </group>
      );
    case "channel":
      return (
        <group>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.6, 0.6, 0.2, 24]} />
            <meshStandardMaterial color={palette.butter} transparent opacity={g ? 0.15 : 0.45} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.16, 0.16, 0.7, 16, 1, true]} />
            <meshStandardMaterial color={main} side={DoubleSide} emissive={main} emissiveIntensity={g ? 0 : glow} transparent={g} opacity={g ? 0.3 : 1} />
          </mesh>
          {[0.5, -0.5].map((z, i) => (
            <mesh key={z} position={[0.2 * i, 0.1, z]}>
              <sphereGeometry args={[0.06, 8, 8]} />
              <Mat color={palette.coral} ghost={g} />
            </mesh>
          ))}
        </group>
      );
    case "tree":
      return (
        <group position={[0, -0.6, 0]}>
          <mesh position={[0, 0.4, 0]}>
            <cylinderGeometry args={[0.08, 0.12, 0.8, 8]} />
            <Mat color={mix(palette.coral, palette.forest, 0.5)} ghost={g} />
          </mesh>
          {[
            [0, 1.05, 0, 0.45],
            [0.25, 0.85, 0.1, 0.3],
            [-0.25, 0.9, -0.05, 0.32],
          ].map(([x, y, z, r], i) => (
            <mesh key={i} position={[x, y, z]}>
              <sphereGeometry args={[r, 14, 14]} />
              <Mat color={i === 0 ? main : palette.sage} ghost={g} glow={i === 0 ? glow : 0} />
            </mesh>
          ))}
        </group>
      );
    case "chain":
      return (
        <group>
          {[0.18, 0.26, 0.36].map((r, i) => (
            <mesh key={i} position={[-0.6 + i * 0.6, 0, 0]}>
              <sphereGeometry args={[r, 14, 14]} />
              <Mat color={i === 2 ? main : [palette.sage, palette.coral][i]} ghost={g} glow={i === 2 ? glow : 0} />
            </mesh>
          ))}
          {[-0.3, 0.3].map((x) => (
            <mesh key={x} position={[x, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
              <coneGeometry args={[0.07, 0.18, 8]} />
              <Mat color={palette.forest} ghost={g} />
            </mesh>
          ))}
        </group>
      );
    default: // a cell
      return (
        <group>
          <mesh scale={[1, 0.8, 1]}>
            <sphereGeometry args={[0.5, 24, 24]} />
            <meshStandardMaterial color={MEMBRANE} transparent opacity={g ? 0.15 : 0.4} />
          </mesh>
          <mesh>
            <sphereGeometry args={[0.18, 16, 16]} />
            <Mat color={main} ghost={g} glow={glow} />
          </mesh>
        </group>
      );
  }
}
