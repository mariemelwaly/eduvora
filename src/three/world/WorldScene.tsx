"use client";

import { Float, Line, OrbitControls } from "@react-three/drei";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { Vector3 } from "three";
import { palette } from "../shared/palette";
import { STATION_GAP, conceptOffset, stationPosition, stationStyle } from "./layout";

const FOV = 36;
import type { WorldConcept, WorldStation } from "./types";

/*
 * LEARNING WORLD — each chapter is a station (a cream platform), each concept a floating shape
 * above it. Completed concepts turn butter. Click a shape to open its lesson.
 * Abstract geometry and the brand palette only (src/three/README.md).
 *
 * Text (chapter captions, hover tooltip) is plain DOM layered over the canvas and positioned from
 * the 3D scene every frame — no extra React roots inside the canvas.
 */

type Vec3 = [number, number, number];
type Tooltip = { label: string; x: number; y: number };

type Props = {
  stations: WorldStation[];
  onSelect: (conceptId: string) => void;
  className?: string;
};

export default function WorldScene({ stations, onSelect, className }: Props) {
  const wrapper = useRef<HTMLDivElement>(null);
  const captions = useRef<Array<HTMLDivElement | null>>([]);
  const [onScreen, setOnScreen] = useState(true);
  const [tooltip, setTooltip] = useState<Tooltip | null>(null);

  // Stop rendering frames when the world is scrolled out of view.
  useEffect(() => {
    const node = wrapper.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  // Pointer cursor while a concept is hovered.
  useEffect(() => {
    document.body.style.cursor = tooltip ? "pointer" : "";
    return () => {
      document.body.style.cursor = "";
    };
  }, [tooltip]);

  const count = stations.length;
  // Starting distance; FitCamera then adjusts it to the canvas shape (phones are narrow).
  const distance = Math.max(10, count * 3.1);
  const path = useMemo(
    () => stations.map((_, i) => stationPosition(i, count)).map(([x, , z]) => [x, -0.05, z] as Vec3),
    [stations, count],
  );
  // Caption anchors: just in front of each platform's rim.
  const anchors = useMemo(
    () => stations.map((_, i) => stationPosition(i, count)).map(([x, , z]) => [x, -0.3, z + 1.75] as Vec3),
    [stations, count],
  );

  const hover = (label: string | null, e?: ThreeEvent<PointerEvent>) => {
    if (!label || !e) return setTooltip(null);
    setTooltip({ label, x: e.nativeEvent.offsetX, y: e.nativeEvent.offsetY });
  };

  return (
    <div ref={wrapper} className={className}>
      <Canvas
        frameloop={onScreen ? "always" : "never"}
        dpr={[1, 1.75]}
        camera={{ position: [0, distance * 0.5, distance], fov: FOV }}
        gl={{ antialias: true, alpha: true, powerPreference: "low-power" }}
        onPointerMissed={() => setTooltip(null)}
      >
        <ambientLight intensity={0.65} />
        <hemisphereLight args={[palette.cream, palette.forest, 0.7]} />
        <directionalLight position={[5, 8, 6]} intensity={1.8} />
        <directionalLight position={[-6, 3, -4]} intensity={0.35} color={palette.sage} />

        {count > 1 && <Line points={path} color={palette.sage} lineWidth={2} dashed dashSize={0.25} gapSize={0.18} />}

        {stations.map((station, i) => (
          <Station key={station.id} station={station} index={i} count={count} onSelect={onSelect} onHover={hover} />
        ))}

        <CaptionTracker anchors={anchors} targets={captions} />
        <FitCamera count={count} />

        <OrbitControls
          makeDefault
          enablePan={false}
          minDistance={5}
          maxDistance={distance * 3}
          minPolarAngle={Math.PI * 0.15}
          maxPolarAngle={Math.PI * 0.45}
          target={[0, 0.2, 0]}
        />
      </Canvas>

      {/* Decorative overlays: the page lists every lesson as real links (keyboard + screen readers). */}
      {stations.map((station, i) => (
        <div
          key={station.id}
          ref={(el) => {
            captions.current[i] = el;
          }}
          aria-hidden
          className="pointer-events-none absolute w-32 text-center select-none sm:w-44"
          style={{ left: 0, top: 0, transform: "translate(-9999px, 0)" }}
        >
          <p className="text-[0.65rem] font-semibold tracking-[0.14em] text-ink-muted uppercase">{station.caption}</p>
          <p className="line-clamp-2 font-display text-sm leading-tight font-bold text-forest">{station.label}</p>
        </div>
      ))}
      {tooltip && (
        <div
          aria-hidden
          className="pointer-events-none absolute max-w-56 -translate-x-1/2 -translate-y-[calc(100%+14px)] rounded-md bg-forest px-3 py-1.5 text-center text-xs font-semibold text-cream shadow-soft"
          style={{ left: tooltip.x, top: tooltip.y }}
        >
          {tooltip.label}
        </div>
      )}
    </div>
  );
}

/**
 * Places the camera so the whole row of stations fits the canvas width, whatever its shape.
 * Runs on mount and when the canvas is resized (e.g. rotating a phone).
 */
function FitCamera({ count }: { count: number }) {
  const camera = useThree((state) => state.camera);
  const width = useThree((state) => state.size.width);
  const height = useThree((state) => state.size.height);

  useEffect(() => {
    const aspect = width / Math.max(height, 1);
    const sceneWidth = (count - 1) * STATION_GAP + 4.2; // stations + platform radius on both sides
    const halfV = (FOV * Math.PI) / 360;
    const halfH = Math.atan(Math.tan(halfV) * aspect);
    // The camera looks down at ~27°, so the horizontal fit needs a little extra room.
    const distance = Math.max(10, (sceneWidth / 2 / Math.tan(halfH)) * 0.92);
    camera.position.set(0, distance * 0.5, distance);
    camera.lookAt(0, 0.2, 0);
  }, [camera, width, height, count]);

  return null;
}

/** Moves each caption <div> to its 3D anchor's screen position (direct DOM writes, no re-render). */
function CaptionTracker({ anchors, targets }: { anchors: Vec3[]; targets: RefObject<Array<HTMLDivElement | null>> }) {
  const v = useMemo(() => new Vector3(), []);
  useFrame(({ camera, size }) => {
    anchors.forEach((anchor, i) => {
      const el = targets.current?.[i];
      if (!el) return;
      v.set(...anchor).project(camera);
      // Keep the whole caption inside the canvas (narrow phone screens).
      const half = el.offsetWidth / 2;
      const x = Math.min(Math.max(((v.x + 1) / 2) * size.width, half + 4), size.width - half - 4);
      const y = ((1 - v.y) / 2) * size.height;
      el.style.transform = `translate(${x}px, ${y}px) translate(-50%, 0)`;
      el.style.opacity = v.z < 1 ? "1" : "0";
    });
  });
  return null;
}

function Station({
  station,
  index,
  count,
  onSelect,
  onHover,
}: {
  station: WorldStation;
  index: number;
  count: number;
  onSelect: (conceptId: string) => void;
  onHover: (label: string | null, e?: ThreeEvent<PointerEvent>) => void;
}) {
  const position = stationPosition(index, count);
  const style = stationStyle(index);
  const allDone = station.concepts.length > 0 && station.concepts.every((c) => c.done);

  return (
    <group position={position}>
      {/* Platform */}
      <mesh position={[0, -0.12, 0]}>
        <cylinderGeometry args={[1.55, 1.7, 0.24, 48]} />
        <meshStandardMaterial color={palette.cream} roughness={0.85} />
      </mesh>
      {/* Rim: butter when every concept of the chapter is completed */}
      <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.38, 1.55, 48]} />
        <meshStandardMaterial color={allDone ? palette.butter : palette[style.color]} roughness={0.7} />
      </mesh>

      {station.concepts.map((concept, i) => (
        <ConceptNode
          key={concept.id}
          concept={concept}
          position={conceptOffset(i, station.concepts.length)}
          glyph={style.glyph}
          color={palette[style.color]}
          onSelect={onSelect}
          onHover={onHover}
        />
      ))}
    </group>
  );
}

function ConceptNode({
  concept,
  position,
  glyph,
  color,
  onSelect,
  onHover,
}: {
  concept: WorldConcept;
  position: Vec3;
  glyph: string;
  color: string;
  onSelect: (conceptId: string) => void;
  onHover: (label: string | null, e?: ThreeEvent<PointerEvent>) => void;
}) {
  const [hovered, setHovered] = useState(false);
  const label = concept.done ? `✓ ${concept.label}` : concept.label;
  const fill = concept.done ? palette.butter : color;

  return (
    <Float speed={1.6} rotationIntensity={0.5} floatIntensity={0.5}>
      <group
        position={position}
        scale={hovered ? 1.25 : 1}
        onClick={(e) => {
          e.stopPropagation();
          onHover(null);
          onSelect(concept.id);
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
          onHover(label, e);
        }}
        onPointerMove={(e) => {
          e.stopPropagation();
          onHover(label, e);
        }}
        onPointerOut={() => {
          setHovered(false);
          onHover(null);
        }}
      >
        <mesh>
          <Glyph kind={glyph} />
          <meshStandardMaterial
            color={fill}
            roughness={0.45}
            emissive={concept.done ? palette.butter : "#000000"}
            emissiveIntensity={concept.done ? 0.25 : 0}
          />
        </mesh>
        {/* Completed: a glowing halo, visible on every station colour (even butter ones). */}
        {concept.done && (
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.36, 0]}>
            <torusGeometry args={[0.36, 0.04, 12, 48]} />
            <meshStandardMaterial color={palette.butter} emissive={palette.butter} emissiveIntensity={0.9} />
          </mesh>
        )}
      </group>
    </Float>
  );
}

/** Geometry per station glyph (same vocabulary as components/landing/preview/stations.ts). */
function Glyph({ kind }: { kind: string }) {
  switch (kind) {
    case "cube":
      return <boxGeometry args={[0.42, 0.42, 0.42]} />;
    case "sphere":
      return <sphereGeometry args={[0.27, 32, 32]} />;
    case "triangle":
      return <coneGeometry args={[0.3, 0.48, 3]} />;
    case "torus":
      return <torusGeometry args={[0.22, 0.09, 16, 40]} />;
    case "ring":
      return <torusGeometry args={[0.25, 0.05, 12, 40]} />;
    default:
      return <octahedronGeometry args={[0.3]} />;
  }
}
