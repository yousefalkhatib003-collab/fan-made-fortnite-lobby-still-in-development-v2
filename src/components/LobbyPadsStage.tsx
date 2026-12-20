import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { Plus, UserPlus } from 'lucide-react';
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

export interface LobbyPartySlot {
  id: number;
  label: string;
  mode: PadSlotStatus;
  inviteName?: string;
}

export type LobbyPartyAction = 'invite' | 'fill' | 'ready' | 'clear';

export interface LobbyPadsStageProps {
  config: PadStageConfig;
  /** Statuses for the 3 empty squad pads (index 0: left, 1: right-inner, 2: far-right) */
  slotStatuses: [PadSlotStatus, PadSlotStatus, PadSlotStatus];
  /** Which squad slot (0..2) is currently hovered in the HUD */
  hoveredSlotId: number | null;
  /** Whether the leader is currently ready / searching */
  leaderReady?: boolean;
  partySlots: LobbyPartySlot[];
  openSlotId: number | null;
  showNameplate: boolean;
  hudScale: number;
  onSlotToggle: (slotId: number) => void;
  onSlotAction: (slotId: number, action: LobbyPartyAction) => void;
  onSlotHover: (slotId: number | null) => void;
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
  partySlots,
  openSlotId,
  showNameplate,
  hudScale,
  onSlotToggle,
  onSlotAction,
  onSlotHover,
}) => {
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

  const leaderRadius = 0.52 * config.padScale;

  return (
    <group
      position={[0, config.floorY, 0]}
      rotation={[config.tiltX, 0, 0]}
      name="LobbyPadsStage"
    >
      {/* Faint rising light-shaft behind the leader to separate silhouette from bright skies */}
      <mesh position={[0, 1.35, -0.45]} material={lightShaftMat} renderOrder={-1}>
        <planeGeometry args={[1.65, 2.85]} />
      </mesh>

      {/* Pad 0: Center Leader Ring directly beneath the equipped skin */}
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

      {showNameplate && (
        <Html
          center
          position={[0, 1.94, 0]}
          zIndexRange={[30, 10]}
        >
          <div
            className="pointer-events-none inline-flex items-center gap-2.5 whitespace-nowrap text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)]"
            style={{
              transform: `translateY(calc(-50% - 10px)) scale(${hudScale * 1.2})`,
              transformOrigin: 'bottom center',
            }}
          >
            <div className="relative h-9 w-7 shrink-0">
              <svg
                aria-hidden="true"
                viewBox="0 0 24 15"
                className="absolute left-1/2 top-0 z-10 h-4 w-5 -translate-x-1/2"
              >
                <path
                  d="M2 4.5 7 8 12 1.5 17 8l5-3.5-2 9H4l-2-9Z"
                  fill="#facc15"
                />
                <path d="M5 15h14" stroke="#fff1a6" strokeWidth="1.5" />
              </svg>
              <svg
                aria-hidden="true"
                viewBox="0 0 28 30"
                className="absolute bottom-0 left-1/2 h-7 w-7 -translate-x-1/2"
              >
                <defs>
                  <clipPath id="party-shield-clip">
                    <path d="M3 2.5h22v14.2C25 22 14 28 14 28S3 22 3 16.7V2.5Z" />
                  </clipPath>
                </defs>
                <path
                  d="M3 2.5h22v14.2C25 22 14 28 14 28S3 22 3 16.7V2.5Z"
                  fill="#111827"
                  stroke="#f8fafc"
                  strokeWidth="1.5"
                />
                <path
                  d="M3.8 15.4c3-2.3 5.5 1.8 8.6-.2 3.2-2 5.3 2.1 8.4.1 1.2-.8 2.4-.8 3.4-.2v1.6c0 4.3-10.2 9.9-10.2 9.9S3.8 21 3.8 16.7v-1.3Z"
                  fill="#f8fafc"
                  clipPath="url(#party-shield-clip)"
                />
              </svg>
              <span className="absolute -bottom-1 -left-1.5 z-20 text-[11px] font-black leading-none text-white drop-shadow">
                1
              </span>
            </div>
            <div className="flex flex-col">
              <span className="font-sans text-sm font-extrabold leading-tight tracking-tight text-white sm:text-base">
                You
              </span>
              <span
                className={`font-sans text-xs font-bold leading-tight sm:text-[13px] ${
                  leaderReady ? 'text-[#4ade80]' : 'text-[#ff6b57]'
                }`}
              >
                {leaderReady ? 'Ready' : 'Not Ready'}
              </span>
            </div>
          </div>
        </Html>
      )}

      {partySlots.map((slot) => {
        const pad = squadPositions[slot.id];
        if (!pad) return null;
        const isOpen = openSlotId === slot.id;
        return (
          <Html
            key={slot.id}
            center
            position={[pad.pos[0], pad.pos[1] + 1.05, pad.pos[2]]}
            zIndexRange={[30, 10]}
          >
            <div className="pointer-events-auto relative flex h-10 w-10 items-center justify-center">
              <button
                type="button"
                onClick={() => onSlotToggle(slot.id)}
                onMouseEnter={() => onSlotHover(slot.id)}
                onMouseLeave={() => onSlotHover(null)}
                aria-label={`${slot.label} party pad`}
                className={`group relative flex h-10 w-10 items-center justify-center rounded-[6px] border-2 text-white/90 shadow-[0_4px_14px_rgba(0,6,18,0.42)] backdrop-blur-sm transition-all hover:bg-white/20 ${
                  slot.mode === 'ready'
                    ? 'border-emerald-300/90 bg-emerald-400/25 text-emerald-100'
                    : slot.mode === 'invited'
                      ? 'border-amber-300/90 bg-amber-400/25 text-amber-200'
                      : slot.mode === 'fill'
                        ? 'border-cyan-300/90 bg-cyan-400/25 text-cyan-100'
                        : 'border-white/90 bg-white/10 hover:bg-white/20 hover:text-white'
                }`}
                style={{
                  transform: `rotate(-3deg) scale(${hudScale * (hoveredSlotId === slot.id ? 1.1 : 1)})`,
                }}
              >
                <Plus
                  className={`h-5 w-5 transition-transform ${isOpen ? 'rotate-45' : ''}`}
                  strokeWidth={1.6}
                />
              </button>

              {!isOpen && (slot.mode !== 'empty' || hoveredSlotId === slot.id) && (
                <span
                  className="pointer-events-none absolute left-1/2 top-[calc(100%+6px)] -translate-x-1/2 whitespace-nowrap rounded-md border border-white/10 bg-slate-950/80 px-2 py-0.5 ui-label text-[8px] tracking-wider text-white/90"
                  style={{ transform: `translateX(-50%) scale(${hudScale})`, transformOrigin: 'top center' }}
                >
                  {slot.mode === 'ready'
                    ? 'READY'
                    : slot.mode === 'fill'
                      ? 'FILL'
                      : slot.mode === 'invited'
                        ? slot.inviteName || 'INVITED'
                        : 'INVITE / FILL'}
                </span>
              )}

              {isOpen && (
                <div
                  className="absolute left-1/2 top-[calc(100%+8px)] flex min-w-[124px] -translate-x-1/2 flex-col gap-1 rounded-xl border border-white/15 bg-slate-950/90 p-1.5 shadow-xl backdrop-blur-md"
                  style={{ transform: `translateX(-50%) scale(${hudScale})`, transformOrigin: 'top center' }}
                >
                  <button
                    type="button"
                    onClick={() => onSlotAction(slot.id, 'invite')}
                    className="flex w-full items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-left ui-label text-[10px] text-white hover:bg-white/15"
                  >
                    <UserPlus className="h-3 w-3 text-cyan-300" />
                    Invite
                  </button>
                  <button
                    type="button"
                    onClick={() => onSlotAction(slot.id, 'fill')}
                    className="w-full rounded-lg px-2.5 py-1.5 text-left ui-label text-[10px] text-white hover:bg-white/15"
                  >
                    {slot.mode === 'fill' ? 'No Fill' : 'Fill Slot'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onSlotAction(slot.id, 'ready')}
                    className="w-full rounded-lg px-2.5 py-1.5 text-left ui-label text-[10px] text-emerald-300 hover:bg-emerald-500/20"
                  >
                    Mark Ready
                  </button>
                  {slot.mode !== 'empty' && (
                    <button
                      type="button"
                      onClick={() => onSlotAction(slot.id, 'clear')}
                      className="w-full rounded-lg px-2.5 py-1.5 text-left ui-label text-[10px] text-rose-300 hover:bg-rose-500/20"
                    >
                      Clear
                    </button>
                  )}
                </div>
              )}
            </div>
          </Html>
        );
      })}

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
