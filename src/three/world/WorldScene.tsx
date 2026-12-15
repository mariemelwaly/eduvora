"use client";

import { Float, Html, Line, OrbitControls, RoundedBox } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { useMemo, useRef, useState } from "react";
import type { Group, Mesh } from "three";
import { palette } from "../shared/palette";
import { stationPositions, statusColor, type Vec3 } from "./layout";
import type { WorldStation } from "./types";

/*
 * LEARNING WORLD — one station per concept on a rising spiral path.
 * Shape = concept type (same glyph vocabulary as the 2D UI); color = mastery.
 * Abstract geometry only, brand palette, matte materials.
 */

export default function WorldScene({
  stations,
  onSelect,
  className,
}: {
  stations: WorldStation[];
  onSelect: (id: string) => void;
  className?: string;
}) {
  const positions = useMemo(() => stationPositions(stations), [stations]);
  const [hovered, setHovered] = useState<string | null>(null);
  const center = useMemo<Vec3>(() => {
    const ys = positions.map((p) => p[1]);
    return [0, (Math.min(...ys) + Math.max(...ys)) / 2, 0];
  }, [positions]);

  return (
    <div className={className} style={{ cursor: hovered ? "pointer" : "grab" }}>
      <Canvas dpr={[1, 1.75]} camera={{ position: [0, center[1] + 6, 13], fov: 42 }} gl={{ antialias: true, alpha: true, powerPreference: "low-power" }}>
        <ambientLight intensity={0.65} />
        <directionalLight position={[6, 10, 6]} intensity={1.1} />
        <directionalLight position={[-6, 4, -4]} intensity={0.35} color={palette.sage} />

        {/* The path */}
        {positions.length > 1 && (
          <Line points={positions.map((p) => [p[0], p[1] - 0.55, p[2]] as Vec3)} color={palette.forest} lineWidth={2} dashed dashSize={0.25} gapSize={0.18} transparent opacity={0.35} />
        )}

        {stations.map((station, i) => (
          <Station
            key={station.id}
            station={station}
            position={positions[i]}
            hovered={hovered === station.id}
            onHover={(on) => setHovered(on ? station.id : null)}
            onSelect={() => onSelect(station.id)}
          />
        ))}

        {/* Central axis: the course itself */}
        <mesh position={[0, center[1], 0]}>
          <cylinderGeometry args={[0.08, 0.08, Math.max(2, positions.length * 0.4), 12]} />
          <meshStandardMaterial color={palette.forest} roughness={0.9} transparent opacity={0.25} />
        </mesh>

        <OrbitControls target={center} enablePan={false} minDistance={6} maxDistance={24} maxPolarAngle={Math.PI * 0.48} autoRotate={!hovered} autoRotateSpeed={0.5} />
      </Canvas>
    </div>
  );
}

function Station({
  station,
  position,
  hovered,
  onHover,
  onSelect,
}: {
  station: WorldStation;
  position: Vec3;
  hovered: boolean;
  onHover: (on: boolean) => void;
  onSelect: () => void;
}) {
  const group = useRef<Group>(null);
  const ring = useRef<Mesh>(null);
  const color = statusColor[station.status];

  useFrame(({ clock }) => {
    if (group.current) {
      const target = hovered ? 1.18 : 1;
      const s = group.current.scale.x + (target - group.current.scale.x) * 0.15;
      group.current.scale.setScalar(s);
    }
    if (ring.current && station.recommended) {
      const k = 1 + 0.18 * Math.sin(clock.elapsedTime * 3);
      ring.current.scale.set(k, k, 1);
    }
  });

  return (
    <group position={position}>
      {/* Platform */}
      <mesh position={[0, -0.6, 0]}>
        <cylinderGeometry args={[0.75, 0.85, 0.14, 40]} />
        <meshStandardMaterial color={palette.forest} roughness={0.85} />
      </mesh>
      {station.recommended && (
        <mesh ref={ring} position={[0, -0.51, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.88, 1.02, 48]} />
          <meshBasicMaterial color={palette.butter} />
        </mesh>
      )}

      <Float speed={1.6} rotationIntensity={0.35} floatIntensity={0.35}>
        <group
          ref={group}
          onPointerOver={(e) => {
            e.stopPropagation();
            onHover(true);
          }}
          onPointerOut={() => onHover(false)}
          onClick={(e) => {
            e.stopPropagation();
            onSelect();
          }}
        >
          <Glyph shape={station.shape} color={color} />
        </group>
      </Float>

      <Html position={[0, 0.95, 0]} center distanceFactor={10} zIndexRange={[10, 0]} style={{ pointerEvents: "none" }}>
        <span
          style={{
            display: "block",
            maxWidth: "11rem",
            padding: "0.25rem 0.6rem",
            borderRadius: "999px",
            background: hovered ? palette.forest : "rgba(245,241,231,0.92)",
            color: hovered ? palette.cream : palette.forest,
            fontSize: "0.8rem",
            fontWeight: 600,
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
            boxShadow: "0 2px 8px rgba(20,43,37,0.15)",
          }}
        >
          {station.title}
        </span>
      </Html>
    </group>
  );
}

function Glyph({ shape, color }: { shape: WorldStation["shape"]; color: string }) {
  const material = <meshStandardMaterial color={color} roughness={0.55} metalness={0.05} />;
  switch (shape) {
    case "sphere":
      return (
        <mesh>
          <sphereGeometry args={[0.45, 40, 40]} />
          {material}
        </mesh>
      );
    case "torus":
      return (
        <mesh rotation={[Math.PI / 2.6, 0, 0]}>
          <torusGeometry args={[0.38, 0.15, 24, 48]} />
          {material}
        </mesh>
      );
    case "diamond":
      return (
        <mesh>
          <octahedronGeometry args={[0.5]} />
          {material}
        </mesh>
      );
    case "cube":
      return (
        <RoundedBox args={[0.7, 0.7, 0.7]} radius={0.12} smoothness={4}>
          {material}
        </RoundedBox>
      );
    case "stack":
      return (
        <group>
          {[-0.22, 0, 0.22].map((y, i) => (
            <RoundedBox key={i} args={[0.8 - i * 0.12, 0.14, 0.6 - i * 0.08]} radius={0.04} position={[0, y, 0]}>
              {material}
            </RoundedBox>
          ))}
        </group>
      );
  }
}
