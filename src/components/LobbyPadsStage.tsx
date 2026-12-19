import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

export type PadSlotStatus = 'empty' | 'invited' | 'fill' | 'ready';

export interface PadStageConfig {
  floorY: number;
  groundOffsetY: number;
  spreadX: number;
  depthZ: number;
  tiltX: number;
  padScale: number;
}

export const DEFAULT_PAD_STAGE_CONFIG: PadStageConfig = {
  floorY: -0.06,
  groundOffsetY: 0,
  spreadX: 1,
  depthZ: 1,
  tiltX: 0,
  padScale: 1,
};

/**
 * Per-gamemode perspective presets keeping all 4 rings inside the safe center lane.
 */
export const PAD_STAGE_CONFIGS: Record<string, PadStageConfig> = {
  br: {
    ...DEFAULT_PAD_STAGE_CONFIG,
    floorY: 0.02,
    groundOffsetY: 0.02,
    tiltX: -0.03,
    padScale: 0.94,
  },
  'zb-br': { ...DEFAULT_PAD_STAGE_CONFIG },
  reload: { ...DEFAULT_PAD_STAGE_CONFIG, spreadX: 0.98 },
  override: { ...DEFAULT_PAD_STAGE_CONFIG },
};

export interface ProjectedPadAnchor {
  id: number; // 0 = left squad, 1 = inner-right squad, 2 = far-right squad
  x: number; // viewport % (0..100)
  y: number; // viewport % (0..100)
}

export interface LobbyPadsStageProps {
  config: PadStageConfig;
  /** Statuses for the 3 empty squad pads (index 0: left, 1: right-inner, 2: far-right) */
  slotStatuses: [PadSlotStatus, PadSlotStatus, PadSlotStatus];
  /** Which squad slot (0..2) is currently hovered in the HUD */
  hoveredSlotId: number | null;
  /** Whether the leader is currently ready / searching */
  leaderReady?: boolean;
  /** Callback invoked with viewport-% anchor positions centered directly on each squad pad */
  onProjectAnchors?: (anchors: ProjectedPadAnchor[]) => void;
}

// Tight 4-pad arc staying well inside the safe center lane
const LEADER_BASE_POS: [number, number, number] = [0, 0, 0];
const SQUAD_PADS: Array<{ pos: [number, number, number]; scale: number }> = [
  { pos: [-1.08, 0.01, -0.58], scale: 0.84 }, // Pad 1 (Left Squad)
  { pos: [1.06, 0.01, -0.56], scale: 0.84 },  // Pad 2 (Right-Inner Squad)
  { pos: [1.92, 0.03, -1.04], scale: 0.78 },  // Pad 3 (Far-Right Squad)
];

/**
 * Soft translucent interior disc shader — blends seamlessly into water, cliffs,
 * and terrain with zero opaque hockey-puck fill.
 */
function createTranslucentInteriorMaterial(colorHex: string, opacity: number) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity },
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float dist = length(vUv - vec2(0.5)) * 2.0;
        float rimBoost = smoothstep(0.55, 0.96, dist);
        float centerSoft = (1.0 - smoothstep(0.0, 0.92, dist)) * 0.55;
        float pulse = 0.92 + 0.08 * sin(uTime * 1.8);
        float edgeMask = 1.0 - smoothstep(0.95, 1.0, dist);
        float alpha = (centerSoft + rimBoost * 0.55) * uOpacity * pulse * edgeMask;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
}

/**
 * Gentle vertical mist / light-column fade rising from each ring.
 */
function createMistColumnMaterial(colorHex: string, baseOpacity: number) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: baseOpacity },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalView;
      void main() {
        vUv = uv;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormalView;
      void main() {
        float verticalFade = pow(1.0 - vUv.y, 2.45);
        float edgeFeather = pow(abs(vNormalView.z), 2.1);
        float shimmer = 0.9 + 0.1 * sin(vUv.x * 12.566 + uTime * 1.3);
        float alpha = verticalFade * edgeFeather * uOpacity * shimmer;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
}

/**
 * Faint vertical rising light-shaft placed behind the leader to separate the character
 * silhouette cleanly from bright skies and background structures.
 */
function createLeaderLightShaftMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color('#6fe8ff') },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        float xDist = abs(vUv.x - 0.5) * 2.0;
        float horizFade = pow(clamp(1.0 - xDist, 0.0, 1.0), 2.2);
        float vertFade = smoothstep(0.0, 0.18, vUv.y) * pow(1.0 - vUv.y, 1.85);
        float alpha = horizFade * vertFade * 0.11;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
}

interface SinglePadProps {
  position: [number, number, number];
  radius: number;
  isLeader?: boolean;
  status?: PadSlotStatus;
  hovered?: boolean;
  name: string;
}

/**
 * Thin, perspective-tilted energy ring with soft translucent interior,
 * subtle cyan rim glow, and gentle vertical mist fade (no thick hockey puck).
 */
const LobbyPad: React.FC<SinglePadProps> = ({
  position,
  radius,
  isLeader = false,
  status = 'empty',
  hovered = false,
  name,
}) => {
  const rimMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const outerHaloMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const scanRingRef = useRef<THREE.Mesh>(null);

  const glowColor = useMemo(() => {
    if (status === 'ready') return '#44f2ab';
    if (status === 'invited') return '#ffd166';
    if (status === 'fill') return '#5be8ff';
    return isLeader ? '#6deaff' : '#7adff5';
  }, [isLeader, status]);

  const interiorMat = useMemo(
    () =>
      createTranslucentInteriorMaterial(
        glowColor,
        isLeader ? 0.28 : 0.14
      ),
    [glowColor, isLeader]
  );

  const mistMat = useMemo(
    () => createMistColumnMaterial(glowColor, isLeader ? 0.2 : 0.09),
    [glowColor, isLeader]
  );

  useEffect(() => {
    return () => {
      interiorMat.dispose();
      mistMat.dispose();
    };
  }, [interiorMat, mistMat]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    interiorMat.uniforms.uTime.value = t;
    mistMat.uniforms.uTime.value = t;

    const targetInterior = isLeader
      ? 0.28
      : hovered
        ? 0.24
        : status === 'ready'
          ? 0.28
          : status === 'invited' || status === 'fill'
            ? 0.22
            : 0.12;
    interiorMat.uniforms.uOpacity.value = THREE.MathUtils.lerp(
      interiorMat.uniforms.uOpacity.value,
      targetInterior,
      0.12
    );

    const targetMist = isLeader
      ? 0.2
      : hovered
        ? 0.17
        : status === 'ready'
          ? 0.18
          : status === 'invited' || status === 'fill'
            ? 0.14
            : 0.07;
    mistMat.uniforms.uOpacity.value = THREE.MathUtils.lerp(
      mistMat.uniforms.uOpacity.value,
      targetMist,
      0.12
    );

    if (rimMatRef.current) {
      const targetOpacity = isLeader
        ? 0.78 + Math.sin(t * 2.0) * 0.08
        : hovered
          ? 0.72
          : status === 'ready'
            ? 0.85
            : status === 'invited' || status === 'fill'
              ? 0.68
              : 0.44;
      rimMatRef.current.opacity = THREE.MathUtils.lerp(
        rimMatRef.current.opacity,
        targetOpacity,
        0.14
      );
    }

    if (outerHaloMatRef.current) {
      const targetHalo = isLeader ? 0.22 : hovered ? 0.2 : status !== 'empty' ? 0.18 : 0.09;
      outerHaloMatRef.current.opacity = THREE.MathUtils.lerp(
        outerHaloMatRef.current.opacity,
        targetHalo,
        0.14
      );
    }

    if (scanRingRef.current) {
      const activeScan = status === 'invited' || status === 'fill';
      scanRingRef.current.visible = activeScan;
      if (activeScan) {
        const wave = (t * 0.7) % 1;
        const s = 0.35 + wave * 0.65;
        scanRingRef.current.scale.set(s, s, 1);
        const m = scanRingRef.current.material as THREE.MeshBasicMaterial;
        m.opacity = (1 - wave) * 0.45;
      }
    }
  });

  return (
    <group position={position} name={name}>
      {/* Soft shadow grounding the ring on terrain */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.004, 0]}
        renderOrder={0}
      >
        <circleGeometry args={[radius * 1.12, 56]} />
        <meshBasicMaterial
          color="#020812"
          transparent
          opacity={isLeader ? 0.34 : 0.18}
          depthWrite={false}
        />
      </mesh>

      {/* Soft translucent interior wash (no opaque disc cap) */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.001, 0]}
        material={interiorMat}
        renderOrder={1}
      >
        <circleGeometry args={[radius * 0.98, 64]} />
      </mesh>

      {/* Outer soft additive cyan rim halo */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.003, 0]}
        renderOrder={2}
      >
        <ringGeometry args={[radius * 0.9, radius * 1.12, 72]} />
        <meshBasicMaterial
          ref={outerHaloMatRef}
          color={glowColor}
          transparent
          opacity={isLeader ? 0.22 : 0.09}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {/* Crisp thin perspective energy ring (no harsh white outer border) */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.005, 0]}
        renderOrder={3}
      >
        <ringGeometry args={[radius * 0.94, radius * 1.0, 72]} />
        <meshBasicMaterial
          ref={rimMatRef}
          color={glowColor}
          transparent
          opacity={isLeader ? 0.78 : 0.44}
          depthWrite={false}
        />
      </mesh>

      {/* Animated scanning ring shown while slot is invited/filling */}
      <mesh
        ref={scanRingRef}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.008, 0]}
        visible={false}
        renderOrder={4}
      >
        <ringGeometry args={[radius * 0.85, radius * 0.9, 64]} />
        <meshBasicMaterial
          color={glowColor}
          transparent
          opacity={0.42}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {/* Gentle vertical mist / light-column fade */}
      <mesh
        position={[0, isLeader ? 0.36 : 0.22, -0.02]}
        material={mistMat}
        renderOrder={5}
      >
        <cylinderGeometry
          args={[radius * 1.04, radius * 0.96, isLeader ? 0.72 : 0.44, 48, 1, true]}
        />
      </mesh>
    </group>
  );
};

export const LobbyPadsStage: React.FC<LobbyPadsStageProps> = ({
  config,
  slotStatuses,
  hoveredSlotId,
  leaderReady = false,
  onProjectAnchors,
}) => {
  const { camera } = useThree();
  const stageRef = useRef<THREE.Group>(null);
  const lastEmitRef = useRef(0);
  const tempVec = useMemo(() => new THREE.Vector3(), []);

  const lightShaftMat = useMemo(() => createLeaderLightShaftMaterial(), []);

  useEffect(() => {
    return () => {
      lightShaftMat.dispose();
    };
  }, [lightShaftMat]);

  const squadPositions = useMemo(
    () =>
      SQUAD_PADS.map((p) => ({
        pos: [
          THREE.MathUtils.clamp(p.pos[0] * config.spreadX, -1.6, 2.35),
          p.pos[1],
          p.pos[2] * config.depthZ,
        ] as [number, number, number],
        scale: p.scale,
      })),
    [config.depthZ, config.spreadX]
  );

  // Project each empty pad's `+` button anchor directly over its pad midpoint
  useFrame(({ clock }) => {
    if (!onProjectAnchors || !stageRef.current) return;
    const now = clock.getElapsedTime();
    if (now - lastEmitRef.current < 0.08) return;
    lastEmitRef.current = now;

    stageRef.current.updateMatrixWorld(true);
    const projected: ProjectedPadAnchor[] = squadPositions.map(({ pos }, idx) => {
      // Midpoint directly on the ring surface (small lift of 0.04 so it sits visually centered)
      tempVec.set(pos[0], pos[1] + 0.04, pos[2]);
      tempVec.applyMatrix4(stageRef.current!.matrixWorld);
      tempVec.project(camera);

      const rawX = (tempVec.x * 0.5 + 0.5) * 100;
      const rawY = (-tempVec.y * 0.5 + 0.5) * 100;
      return {
        id: idx,
        x: THREE.MathUtils.clamp(rawX, 24, 86),
        y: THREE.MathUtils.clamp(rawY, 50, 86),
      };
    });

    onProjectAnchors(projected);
  });

  const leaderRadius = 0.52 * config.padScale;

  return (
    <group
      ref={stageRef}
      position={[0, config.floorY, 0]}
      rotation={[config.tiltX, 0, 0]}
      name="LobbyPadsStage"
    >
      {/* Faint rising light-shaft behind the leader to separate silhouette from bright skies */}
      <mesh position={[0, 1.35, -0.45]} material={lightShaftMat} renderOrder={-1}>
        <planeGeometry args={[1.65, 2.85]} />
      </mesh>

      {/* Pad 0: Center Leader Ring directly beneath /models/skin.glb */}
      <LobbyPad
        name="Pad_0_Leader"
        position={LEADER_BASE_POS}
        radius={leaderRadius}
        isLeader
        status={leaderReady ? 'ready' : 'empty'}
      />

      {/* Pads 1..3: Tight translucent energy rings inside the safe center lane */}
      {squadPositions.map(({ pos, scale }, idx) => (
        <LobbyPad
          key={idx}
          name={`Pad_${idx + 1}_Squad`}
          position={pos}
          radius={leaderRadius * scale}
          status={slotStatuses[idx]}
          hovered={hoveredSlotId === idx}
        />
      ))}

      {/* Soft cyan boot-bounce pointLight that stays close to the boots and doesn't wash out the torso */}
      <pointLight
        position={[0, 0.14, 0.24]}
        intensity={1.15}
        distance={1.65}
        decay={2}
        color="#5ceaff"
      />
    </group>
  );
};

export default LobbyPadsStage;
