import React, {
  Component,
  Suspense,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import {
  ContactShadows,
  Environment,
  Lightformer,
  useAnimations,
  useGLTF,
} from '@react-three/drei';
import * as THREE from 'three';
import {
  DEFAULT_PAD_STAGE_CONFIG,
  LobbyPadsStage,
  type LobbyPartyAction,
  type LobbyPartySlot,
  type PadSlotStatus,
  type PadStageConfig,
} from './LobbyPadsStage';
import {
  DEFAULT_OUTFIT_ID,
  getLockerSkin,
  LOCKER_SKINS,
  type LockerSkin,
} from '../data/lockerskins';
import { publicAssetUrl } from '../utils/publicAssetUrl';

const SKIN_MODEL_URL = getLockerSkin(DEFAULT_OUTFIT_ID).modelUrl;
const DEFAULT_LOBBY_BG_URL = publicAssetUrl('images/lobby_bg.webp');
interface ChrisIdlePoseOffset {
  axis: readonly [number, number, number];
  baseAngle: number;
  amplitude?: number;
  frequencyHz?: number;
  phase?: number;
}

interface ChrisIdlePoseTarget {
  boneName: string;
  offsets: readonly ChrisIdlePoseOffset[];
}

const CHRIS_IDLE_POSE_TARGETS: readonly ChrisIdlePoseTarget[] = [
  {
    boneName: 'hips_21',
    offsets: [{ axis: [0, 0, 1], baseAngle: 0, amplitude: 0.005, frequencyHz: 0.08 }],
  },
  {
    boneName: 'DEF-shoulderL_426',
    offsets: [
      { axis: [0, 0, 1], baseAngle: -0.06, amplitude: 0.006, frequencyHz: 0.2 },
      { axis: [0, 1, 0], baseAngle: -0.08 },
    ],
  },
  {
    boneName: 'DEF-shoulderR_551',
    offsets: [
      { axis: [0, 0, 1], baseAngle: 0.06, amplitude: 0.006, frequencyHz: 0.2, phase: Math.PI },
      { axis: [0, 1, 0], baseAngle: 0.08 },
    ],
  },
  {
    boneName: 'DEF-upper_armL_536',
    offsets: [
      { axis: [0, 0, 1], baseAngle: -1.25 },
      { axis: [1, 0, 0], baseAngle: -0.38 },
    ],
  },
  {
    boneName: 'DEF-upper_armR_661',
    offsets: [
      { axis: [0, 0, 1], baseAngle: 1.25 },
      { axis: [1, 0, 0], baseAngle: -0.38 },
    ],
  },
  {
    boneName: 'DEF-forearmL_534',
    offsets: [
      { axis: [0, 0, 1], baseAngle: -1.55, amplitude: 0.008, frequencyHz: 0.2 },
      { axis: [1, 0, 0], baseAngle: -0.14 },
      { axis: [0, 1, 0], baseAngle: -0.1 },
    ],
  },
  {
    boneName: 'DEF-forearmR_659',
    offsets: [
      { axis: [0, 0, 1], baseAngle: 1.55, amplitude: 0.008, frequencyHz: 0.2, phase: Math.PI },
      { axis: [1, 0, 0], baseAngle: -0.14 },
      { axis: [0, 1, 0], baseAngle: 0.1 },
    ],
  },
  {
    boneName: 'DEF-handL_532',
    offsets: [
      { axis: [0, 1, 0], baseAngle: -0.15, amplitude: 0.01, frequencyHz: 0.2, phase: 0.7 },
      { axis: [1, 0, 0], baseAngle: 0.08 },
    ],
  },
  {
    boneName: 'DEF-handR_657',
    offsets: [
      { axis: [0, 1, 0], baseAngle: 0.15, amplitude: 0.01, frequencyHz: 0.2, phase: Math.PI + 0.7 },
      { axis: [1, 0, 0], baseAngle: 0.08 },
    ],
  },
  {
    boneName: 'DEF-spine_15',
    offsets: [{ axis: [1, 0, 0], baseAngle: 0.02, amplitude: 0.012, frequencyHz: 0.2 }],
  },
  {
    boneName: 'DEF-spine001_13',
    offsets: [{ axis: [1, 0, 0], baseAngle: 0.01, amplitude: 0.009, frequencyHz: 0.2 }],
  },
  {
    boneName: 'DEF-spine002_12',
    offsets: [{ axis: [1, 0, 0], baseAngle: 0.005, amplitude: 0.006, frequencyHz: 0.2 }],
  },
  {
    boneName: 'neck_411',
    offsets: [{ axis: [1, 0, 0], baseAngle: 0.012, amplitude: 0.004, frequencyHz: 0.07 }],
  },
  {
    boneName: 'head_405',
    offsets: [{ axis: [0, 0, 1], baseAngle: 0, amplitude: 0.006, frequencyHz: 0.06 }],
  },
];
const CHRIS_IDLE_POSE_BONE_NAMES = new Set<string>(
  CHRIS_IDLE_POSE_TARGETS.map(({ boneName }) => boneName)
);
const TARGET_CHARACTER_HEIGHT = 1.9;
const FALLBACK_CHARACTER_HEIGHT = 1.8;

// Fixed lobby camera resting on the front-center angle, framed so head & crown badge and full front pad stay inside viewport
const BASE_CAM_X = 0;
const BASE_CAM_Y = 1.54;
const BASE_CAM_Z = 4.95;
const CAM_TARGET = new THREE.Vector3(0, 0.96, 0);
// Vertical world offset matching DEFAULT_PAD_STAGE_CONFIG.floorY
const PAD_SURFACE_Y = -0.06;

// Extreme scale guard bounds (Sketchfab FBX exports often have scale 100 or 0.01)
const MIN_SAFE_SCALE = 0.00001;
const MAX_SAFE_SCALE = 1000;

export interface LobbyScene3DProps {
  outfit?: LockerSkin | null;
  /** Subtle darkening/blur focus when a full modal overlay (SHOP, PASSES, etc.) is open */
  overlayOpen?: boolean;
  /** Shifts camera smoothly so the live 3D character frames cleanly in the right half of LOCKER */
  lockerOpen?: boolean;
  /** Reframes the Locker character to the left when the item picker is active */
  lockerPickerOpen?: boolean;
  /** Active gamemode background image, used outside the Locker studio view */
  bgUrl?: string;
  /** Fallback image used when the active gamemode background fails to load */
  bgFallbackUrl?: string;
  /** Per-gamemode 4-pad stage configuration */
  padConfig?: PadStageConfig;
  /** Statuses for the 3 empty squad pads (left, right-inner, far-right) */
  slotStatuses?: [PadSlotStatus, PadSlotStatus, PadSlotStatus];
  partySlots: LobbyPartySlot[];
  openSlotId: number | null;
  showNameplate: boolean;
  hudScale: number;
  onSlotToggle: (slotId: number) => void;
  onSlotAction: (slotId: number, action: LobbyPartyAction) => void;
  onSlotHover: (slotId: number | null) => void;
  /** Currently hovered squad slot index (0..2) */
  hoveredSlotId?: number | null;
  /** Whether the leader is currently ready / searching */
  leaderReady?: boolean;
}

/**
 * Error boundary wrapping the GLTF model so malformed or missing files
 * cleanly fall back to the placeholder mannequin without crashing the canvas.
 */
interface ErrorBoundaryProps {
  fallback: React.ReactNode;
  children: React.ReactNode;
  modelUrl?: string;
  onError?: (error: Error) => void;
  resetKey?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

interface ModelLoadFailure {
  modelUrl: string;
  category: string;
  details: string;
}

function describeModelLoadFailure(error: Error) {
  const details = error.message || String(error);
  const status = details.match(/(?:HTTP\s*|responded with\s*)(\d{3})/i)?.[1];
  const missingFile = status === '404' || /\bnot found\b/i.test(details);

  return {
    category: missingFile
      ? 'Skin asset missing (HTTP 404)'
      : 'Skin request or GLTF parse failure',
    details,
  };
}

class ModelErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false });
    }
  }

  componentDidCatch(error: Error) {
    const modelUrl = this.props.modelUrl ?? '(unknown URL)';
    const failure = describeModelLoadFailure(error);
    console.error(
      `[LobbyScene3D] ${failure.category}: ${modelUrl}`,
      { message: failure.details, error }
    );
    this.props.onError?.(error);
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

/**
 * Fixed front-lobby camera with a smooth framing shift only when the Locker opens.
 */
const LobbyCameraRig: React.FC<{
  lockerOpen: boolean;
  lockerPickerOpen: boolean;
}> = ({ lockerOpen, lockerPickerOpen }) => {
  const { camera } = useThree();
  const smoothPos = useRef(new THREE.Vector3(BASE_CAM_X, BASE_CAM_Y, BASE_CAM_Z));
  const smoothTarget = useRef(CAM_TARGET.clone());

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);

    // Reframe the character into the left or right half for the two Locker layouts.
    const panX = lockerPickerOpen ? 0.92 : lockerOpen ? -0.92 : 0;
    const zoomZ = lockerOpen ? 4.32 : BASE_CAM_Z;
    const targetYOffset = lockerOpen ? 0.05 : 0;

    const targetX = BASE_CAM_X + panX;
    const targetY = BASE_CAM_Y + targetYOffset;

    smoothPos.current.x = THREE.MathUtils.lerp(smoothPos.current.x, targetX, dt * 4.2);
    smoothPos.current.y = THREE.MathUtils.lerp(smoothPos.current.y, targetY, dt * 4.2);
    smoothPos.current.z = THREE.MathUtils.lerp(smoothPos.current.z, zoomZ, dt * 4.2);

    smoothTarget.current.x = THREE.MathUtils.lerp(smoothTarget.current.x, panX * 0.92, dt * 4.2);
    smoothTarget.current.y = THREE.MathUtils.lerp(smoothTarget.current.y, CAM_TARGET.y + targetYOffset, dt * 4.2);
    smoothTarget.current.z = CAM_TARGET.z;

    camera.position.copy(smoothPos.current);
    camera.lookAt(smoothTarget.current);
  });

  return null;
};

const PAD_REMOVED_MARKER = true;
void PAD_REMOVED_MARKER;

/**
 * Clean stylized placeholder mannequin rendered when an outfit model fails to load.
 */
const PlaceholderMannequin: React.FC = () => {
  const groupRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    if (!groupRef.current) return;
    const t = clock.getElapsedTime();
    const breath = Math.sin(t * 1.85);
    groupRef.current.scale.y = 1 + breath * 0.004;
    groupRef.current.rotation.y = Math.sin(t * 0.7) * 0.016;
  });

  const armorMat = { color: '#2b3f57', roughness: 0.42, metalness: 0.45 };
  const trimMat = { color: '#172334', roughness: 0.55, metalness: 0.35 };
  const accentMat = {
    color: '#9cf5ff',
    emissive: '#3ce8ff',
    emissiveIntensity: 1.45,
    toneMapped: false as const,
  };

  return (
    <group ref={groupRef} position={[0, PAD_SURFACE_Y, 0]} name="PlaceholderMannequin">
      <mesh position={[0, 1.66, 0]} castShadow>
        <capsuleGeometry args={[0.105, 0.1, 12, 24]} />
        <meshStandardMaterial {...armorMat} />
      </mesh>
      <mesh position={[0, 1.68, 0.085]} castShadow>
        <boxGeometry args={[0.16, 0.055, 0.06]} />
        <meshStandardMaterial {...accentMat} />
      </mesh>
      <mesh position={[0, 1.5, 0]} castShadow>
        <cylinderGeometry args={[0.055, 0.065, 0.12, 16]} />
        <meshStandardMaterial {...trimMat} />
      </mesh>
      <mesh position={[0, 1.27, 0]} castShadow>
        <cylinderGeometry args={[0.21, 0.155, 0.42, 20]} />
        <meshStandardMaterial {...armorMat} />
      </mesh>
      <mesh position={[0, 1.32, 0.175]}>
        <circleGeometry args={[0.048, 24]} />
        <meshStandardMaterial {...accentMat} />
      </mesh>
      <mesh position={[0, 0.99, 0]} castShadow>
        <cylinderGeometry args={[0.15, 0.135, 0.18, 20]} />
        <meshStandardMaterial {...trimMat} />
      </mesh>
      <mesh position={[-0.26, 1.4, 0]} castShadow>
        <sphereGeometry args={[0.085, 20, 20]} />
        <meshStandardMaterial {...armorMat} />
      </mesh>
      <mesh position={[0.26, 1.4, 0]} castShadow>
        <sphereGeometry args={[0.085, 20, 20]} />
        <meshStandardMaterial {...armorMat} />
      </mesh>
      <group position={[-0.28, 1.36, 0]} rotation={[0.04, 0, -0.18]}>
        <mesh position={[0, -0.17, 0]} castShadow>
          <capsuleGeometry args={[0.052, 0.26, 10, 16]} />
          <meshStandardMaterial {...trimMat} />
        </mesh>
        <mesh position={[0.01, -0.44, 0.04]} rotation={[-0.14, 0, 0.06]} castShadow>
          <capsuleGeometry args={[0.045, 0.25, 10, 16]} />
          <meshStandardMaterial {...armorMat} />
        </mesh>
      </group>
      <group position={[0.28, 1.36, 0]} rotation={[0.04, 0, 0.18]}>
        <mesh position={[0, -0.17, 0]} castShadow>
          <capsuleGeometry args={[0.052, 0.26, 10, 16]} />
          <meshStandardMaterial {...trimMat} />
        </mesh>
        <mesh position={[-0.01, -0.44, 0.04]} rotation={[-0.14, 0, -0.06]} castShadow>
          <capsuleGeometry args={[0.045, 0.25, 10, 16]} />
          <meshStandardMaterial {...armorMat} />
        </mesh>
      </group>
      <group position={[-0.105, 0.9, 0]} rotation={[0, 0, -0.03]}>
        <mesh position={[0, -0.22, 0]} castShadow>
          <capsuleGeometry args={[0.068, 0.32, 10, 16]} />
          <meshStandardMaterial {...trimMat} />
        </mesh>
        <mesh position={[0, -0.62, 0]} castShadow>
          <capsuleGeometry args={[0.056, 0.32, 10, 16]} />
          <meshStandardMaterial {...armorMat} />
        </mesh>
        <mesh position={[0, -0.84, 0.045]} castShadow>
          <boxGeometry args={[0.115, 0.09, 0.24]} />
          <meshStandardMaterial {...trimMat} />
        </mesh>
      </group>
      <group position={[0.105, 0.9, 0]} rotation={[0, 0, 0.03]}>
        <mesh position={[0, -0.22, 0]} castShadow>
          <capsuleGeometry args={[0.068, 0.32, 10, 16]} />
          <meshStandardMaterial {...trimMat} />
        </mesh>
        <mesh position={[0, -0.62, 0]} castShadow>
          <capsuleGeometry args={[0.056, 0.32, 10, 16]} />
          <meshStandardMaterial {...armorMat} />
        </mesh>
        <mesh position={[0, -0.84, 0.045]} castShadow>
          <boxGeometry args={[0.115, 0.09, 0.24]} />
          <meshStandardMaterial {...trimMat} />
        </mesh>
      </group>
    </group>
  );
};

interface SkinModelProps {
  debugOffsetY?: number;
  debugPose?: boolean;
  floorY?: number;
  groundOffsetY?: number;
  idlePose?: LockerSkin['idlePose'];
  targetHeight?: number;
  modelUrl?: string;
  onGroundPosition?: (position: [number, number]) => void;
  onModelReady?: () => void;
  onInspectionComplete?: (visibleMeshCount: number, detail?: string) => void;
}

interface MeshIssue {
  name: string;
  type: string;
  reason: string;
}

interface ComputedPlacement {
  scale: number;
  position: [number, number, number];
  isAnimated: boolean;
  rotationY: number;
}

interface ProceduralBoneRotation {
  axisInParent: THREE.Vector3;
  deltaQuaternion: THREE.Quaternion;
  baseAngle: number;
  amplitude: number;
  frequencyHz: number;
  phase: number;
  worldAxis: readonly [number, number, number];
}

interface ProceduralBonePose {
  bone: THREE.Bone;
  restRotation: THREE.Euler;
  restQuaternion: THREE.Quaternion;
  rotations: ProceduralBoneRotation[];
}

function formatVec3(v: THREE.Vector3) {
  return {
    x: Number(v.x.toFixed(4)),
    y: Number(v.y.toFixed(4)),
    z: Number(v.z.toFixed(4)),
  };
}

/**
 * Computes a safe bounding box from an individual Mesh or SkinnedMesh
 * using bone-transformed world vertices when skinned, preventing extreme
 * raw attribute outliers from breaking auto-scale.
 */
function computeMeshWorldBox(mesh: THREE.Mesh): THREE.Box3 {
  const box = new THREE.Box3();
  const geom = mesh.geometry;
  const posAttr = geom?.attributes?.position;
  if (!posAttr || posAttr.count === 0) return box;

  if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) {
    const skinned = mesh as THREE.SkinnedMesh;
    const temp = new THREE.Vector3();
    skinned.skeleton?.update();
    for (let i = 0; i < posAttr.count; i += 1) {
      temp.fromBufferAttribute(posAttr, i);
      skinned.applyBoneTransform(i, temp);
      temp.applyMatrix4(skinned.matrixWorld);
      box.expandByPoint(temp);
    }
    return box;
  }

  geom.computeBoundingBox();
  if (geom.boundingBox) {
    box.copy(geom.boundingBox).applyMatrix4(mesh.matrixWorld);
  }
  return box;
}

function findLowestWorldPoint(
  meshes: readonly THREE.Mesh[],
  target: THREE.Vector3
): boolean {
  const point = new THREE.Vector3();
  let minY = Infinity;

  meshes.forEach((mesh) => {
    const position = mesh.geometry?.attributes?.position;
    if (!mesh.visible || !position) return;

    const skinned = mesh as THREE.SkinnedMesh;
    if (skinned.isSkinnedMesh) skinned.skeleton?.update();

    for (let i = 0; i < position.count; i += 1) {
      point.fromBufferAttribute(position, i);
      if (skinned.isSkinnedMesh) skinned.applyBoneTransform(i, point);
      point.applyMatrix4(mesh.matrixWorld);
      if (point.y < minY) {
        minY = point.y;
        target.copy(point);
      }
    }
  });

  return Number.isFinite(minY);
}

/**
 * Loads a configured outfit GLB, fixes frustum culling and materials, plays the first
 * idle animation clip safely if present, logs full diagnostics, guards Box3
 * auto-scaling against zero/extreme sizes, and grounds the character on y = 0.
 */
const SkinModel: React.FC<SkinModelProps> = ({
  debugOffsetY = 0,
  debugPose = false,
  floorY = PAD_SURFACE_Y,
  groundOffsetY = 0,
  idlePose,
  targetHeight = TARGET_CHARACTER_HEIGHT,
  modelUrl = SKIN_MODEL_URL,
  onGroundPosition,
  onModelReady,
  onInspectionComplete,
}) => {
  const gltf = useGLTF(modelUrl);
  const { gl } = useThree();
  const { actions, names, mixer } = useAnimations(gltf.animations, gltf.scene);
  const idleRef = useRef<THREE.Group>(null);
  const hasInspectedRef = useRef(false);
  const proceduralBonePosesRef = useRef<ProceduralBonePose[]>([]);
  const groundingMeshesRef = useRef<THREE.Mesh[]>([]);
  const groundingElapsedRef = useRef(0);
  const lowestPointRef = useRef(new THREE.Vector3());

  const [placement, setPlacement] = useState<ComputedPlacement>({
    scale: 1,
    position: [0, 0, 0],
    isAnimated: false,
    rotationY: 0,
  });

  // 1. Ensure materials are visible, DoubleSide fallback applied, frustumCulled disabled,
  //    and play the first idle animation clip safely before measuring posed bounds.
  useEffect(() => {
    const scene = gltf.scene;
    groundingElapsedRef.current = 0;
    const isChrisRedfield = /chris_redfield_advanced_rig\.glb$/i.test(modelUrl);
    const animationNames = gltf.animations.map((a) => a.name);
    const hasAnimations = animationNames.length > 0;

    // Pick first idle clip if present, otherwise first available clip
    let activeClipName: string | undefined;
    if (hasAnimations) {
      const preferred =
        names.find((n) => /idle/i.test(n)) || names[0] || animationNames[0];
      const action = preferred ? actions[preferred] : null;
      if (action) {
        activeClipName = preferred;
        action.reset().setEffectiveWeight(1).fadeIn(0.2).play();
        mixer.update(0.016);
      }
    }

    // Reset primitive transform so Box3 measures pure model space
    scene.position.set(0, 0, 0);
    scene.scale.set(1, 1, 1);
    scene.rotation.set(0, 0, 0);
    scene.updateMatrixWorld(true);

    const boneObjects = new Set<THREE.Bone>();
    const nodeNames: string[] = [];
    const issues: MeshIssue[] = [];
    let totalMeshes = 0;
    let visibleMeshes = 0;
    let hasSkinned = false;
    let cameraNodes = 0;
    let lightNodes = 0;

    const perMeshBoxes: Array<{
      name: string;
      box: THREE.Box3;
      size: THREE.Vector3;
      isSkinned: boolean;
      mesh: THREE.Mesh;
    }> = [];

    scene.traverse((obj) => {
      if (obj instanceof THREE.Camera) cameraNodes += 1;
      if (obj instanceof THREE.Light) lightNodes += 1;

      if (obj.name) {
        nodeNames.push(`${obj.name} (${obj.type})`);
      }

      if ((obj as THREE.Bone).isBone) {
        boneObjects.add(obj as THREE.Bone);
      }

      const isMesh = (obj as THREE.Mesh).isMesh;
      const isSkinned = (obj as THREE.SkinnedMesh).isSkinnedMesh;

      if (isMesh) {
        totalMeshes += 1;
        if (isSkinned) hasSkinned = true;

        const mesh = obj as THREE.Mesh;
        mesh.visible = true;
        const label = mesh.name || '(unnamed mesh)';
        const posAttr = mesh.geometry?.attributes?.position;
        const vertexCount = posAttr ? posAttr.count : 0;

        if (!mesh.visible) {
          issues.push({ name: label, type: mesh.type, reason: 'visible === false' });
        }
        if (vertexCount === 0) {
          issues.push({ name: label, type: mesh.type, reason: 'zero vertices' });
        }

        // Prevent SkinnedMesh bounding-sphere frustum culling bugs
        mesh.frustumCulled = false;
        mesh.castShadow = true;
        mesh.receiveShadow = true;

        // Inspect & safely harden materials — override glTF's default metallicFactor=1.0
        // and low Sketchfab roughnessFactor so skin/hair/fabric look soft & matte like Fortnite.
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        let meshHasOpaqueOrVisibleMat = false;

        mats.forEach((rawMat, idx) => {
          if (!rawMat) return;
          const mat = rawMat as THREE.MeshStandardMaterial;
          const matName = mat.name || '';
          const isWeaponMat = /pistol|gun|cannon|weapon|blade|metal/i.test(matName) || /pistol|cannon/i.test(label);

          if (mat.opacity === 0) {
            issues.push({
              name: `${label} [mat ${idx}: ${matName || 'unnamed'}]`,
              type: mesh.type,
              reason: 'opacity === 0',
            });
            mat.opacity = 1;
            mat.transparent = false;
          } else if (mat.transparent && mat.opacity < 0.05) {
            mat.opacity = 1;
            mat.transparent = false;
          }

          // Proper color space & max anisotropic filtering for crisp textures
          const maxAniso = Math.min(16, gl.capabilities.getMaxAnisotropy());
          if (mat.map) {
            mat.map.colorSpace = THREE.SRGBColorSpace;
            mat.map.anisotropy = maxAniso;
            mat.map.needsUpdate = true;
          }
          if (mat.normalMap) {
            mat.normalMap.colorSpace = THREE.NoColorSpace;
            mat.normalMap.anisotropy = maxAniso;
            mat.normalMap.needsUpdate = true;
          }
          if (mat.roughnessMap) {
            mat.roughnessMap.colorSpace = THREE.NoColorSpace;
            mat.roughnessMap.anisotropy = maxAniso;
            mat.roughnessMap.needsUpdate = true;
          }
          if (mat.metalnessMap) {
            mat.metalnessMap.colorSpace = THREE.NoColorSpace;
            mat.metalnessMap.anisotropy = maxAniso;
            mat.metalnessMap.needsUpdate = true;
          }
          if (mat.aoMap) mat.aoMap.anisotropy = maxAniso;

          if (isWeaponMat) {
            // Satin gunmetal finish (not mirror-chrome)
            mat.metalness = 0.55;
            mat.roughness = 0.46;
            mat.envMapIntensity = 0.45;
          } else {
            // Soft Fortnite-style matte skin, hair, and fabric shading
            mat.metalness = 0.04;
            mat.roughness = 0.86;
            mat.envMapIntensity = 0.2;
            if (mat.aoMap) {
              mat.aoMapIntensity = 0.55;
            }
          }

          if (mat.side !== THREE.DoubleSide) {
            mat.side = THREE.DoubleSide;
          }

          mat.needsUpdate = true;
          if (mat.opacity > 0) {
            meshHasOpaqueOrVisibleMat = true;
          }
        });

        if (isSkinned) {
          const sm = mesh as THREE.SkinnedMesh;
          sm.skeleton?.bones?.forEach((b) => {
            boneObjects.add(b);
          });
        }

        if (mesh.visible && vertexCount > 0 && meshHasOpaqueOrVisibleMat) {
          visibleMeshes += 1;
          const meshBox = computeMeshWorldBox(mesh);
          if (!meshBox.isEmpty()) {
            const meshSize = new THREE.Vector3();
            meshBox.getSize(meshSize);
            perMeshBoxes.push({
              name: label,
              box: meshBox,
              size: meshSize,
              isSkinned,
              mesh,
            });
          }
        }
      }
    });

    // Compute overall scene Box3 (including any SkinnedMesh raw bounds) for diagnostics
    const overallBox = new THREE.Box3().setFromObject(scene);
    const overallSize = new THREE.Vector3();
    overallBox.getSize(overallSize);

    // Compute robust posed character Box3 from bone-transformed vertices
    const posedBox = new THREE.Box3();
    perMeshBoxes.forEach((entry) => posedBox.union(entry.box));
    const posedSize = new THREE.Vector3();
    posedBox.getSize(posedSize);
    const boneNames = Array.from(boneObjects, (bone) => bone.name || '(unnamed bone)');

    proceduralBonePosesRef.current = [];
    if (idlePose === 'procedural' && isChrisRedfield && !activeClipName) {
      const bonesByName = new Map(
        Array.from(boneObjects, (bone) => [bone.name, bone] as const)
      );
      CHRIS_IDLE_POSE_TARGETS.forEach((target) => {
        const bone = bonesByName.get(target.boneName);
        if (!bone) return;

        const parentWorldQuaternion =
          bone.parent?.getWorldQuaternion(new THREE.Quaternion()) ??
          new THREE.Quaternion();

        proceduralBonePosesRef.current.push({
          bone,
          restRotation: bone.rotation.clone(),
          restQuaternion: bone.quaternion.clone(),
          rotations: target.offsets.map((offset) => ({
            worldAxis: offset.axis,
            axisInParent: new THREE.Vector3(...offset.axis)
              .applyQuaternion(parentWorldQuaternion.clone().invert())
              .normalize(),
            deltaQuaternion: new THREE.Quaternion(),
            baseAngle: offset.baseAngle,
            amplitude: offset.amplitude ?? 0,
            frequencyHz: offset.frequencyHz ?? 0,
            phase: offset.phase ?? 0,
          })),
        });
      });
    }

    // Exclude broken weapon/prop attachments from body grounding & auto-scale calculations
    const bodyCandidates = perMeshBoxes.filter(
      (m) => !/pistol|gun|cannon|weapon/i.test(m.name)
    );
    const usableMeshes = bodyCandidates.length > 0 ? bodyCandidates : perMeshBoxes;
    groundingMeshesRef.current = usableMeshes.map(({ mesh }) => mesh);

    const bodyUnionBox = new THREE.Box3();
    usableMeshes.forEach((entry) => bodyUnionBox.union(entry.box));

    // Guard auto-scale: prefer posed body character bounds if overallBox is empty, invalid,
    // zero, or wildly distorted by un-skinned outlier vertex buffers
    let activeBox = bodyUnionBox.isEmpty() ? (posedBox.isEmpty() ? overallBox : posedBox) : bodyUnionBox;
    let activeSize = new THREE.Vector3();
    activeBox.getSize(activeSize);

    // Extra guard: if a single attachment prop inflates height dramatically vs body meshes,
    // filter to the largest coherent height cluster (still keeping the prop visible).
    if (!isChrisRedfield && perMeshBoxes.length > 1) {
      const sortedHeights = perMeshBoxes
        .map((m) => m.size.y)
        .filter((h) => Number.isFinite(h) && h > 0.001)
        .sort((a, b) => a - b);
      const medianH = sortedHeights[Math.floor(sortedHeights.length / 2)] || 0;
      if (medianH > 0.001 && activeSize.y > medianH * 12) {
        const bodyBox = new THREE.Box3();
        perMeshBoxes.forEach((m) => {
          if (m.size.y <= medianH * 10) {
            bodyBox.union(m.box);
          }
        });
        if (!bodyBox.isEmpty()) {
          activeBox = bodyBox;
          activeBox.getSize(activeSize);
        }
      }
    }

    const rawHeight = activeSize.y;
    let computedScale = 1;
    let usedFallbackScale = false;

    if (
      !Number.isFinite(rawHeight) ||
      rawHeight <= 0.0001 ||
      activeBox.isEmpty()
    ) {
      computedScale = FALLBACK_CHARACTER_HEIGHT;
      usedFallbackScale = true;
    } else {
      const candidate = targetHeight / rawHeight;
      if (
        !Number.isFinite(candidate) ||
        candidate < MIN_SAFE_SCALE ||
        candidate > MAX_SAFE_SCALE
      ) {
        computedScale = FALLBACK_CHARACTER_HEIGHT / Math.max(rawHeight, 1);
        if (
          !Number.isFinite(computedScale) ||
          computedScale < MIN_SAFE_SCALE ||
          computedScale > MAX_SAFE_SCALE
        ) {
          computedScale = 1;
        }
        usedFallbackScale = true;
      } else {
        computedScale = candidate;
      }
    }

    const center = new THREE.Vector3();
    activeBox.getCenter(center);

    const scaledMinY =
      activeBox.isEmpty() || !Number.isFinite(activeBox.min.y)
        ? 0
        : activeBox.min.y * computedScale;
    const groundOffset = groundOffsetY - scaledMinY;

    const offsetX = activeBox.isEmpty() || !Number.isFinite(center.x)
      ? 0
      : -center.x * computedScale;

    const offsetZ = activeBox.isEmpty() || !Number.isFinite(center.z)
      ? 0
      : -center.z * computedScale;

    // Rigged Sketchfab/Fortnite exports typically face +Z already; older Tripo static mesh faced +X
    const rotationY = hasSkinned ? 0 : -Math.PI / 2;
    if (findLowestWorldPoint(groundingMeshesRef.current, lowestPointRef.current)) {
      const modelLowestPoint = scene.worldToLocal(lowestPointRef.current.clone());
      const x = modelLowestPoint.x * computedScale + offsetX;
      const z = modelLowestPoint.z * computedScale + offsetZ;
      const cos = Math.cos(rotationY);
      const sin = Math.sin(rotationY);
      onGroundPosition?.([x * cos + z * sin, -x * sin + z * cos]);
    }

    if (!hasInspectedRef.current) {
      hasInspectedRef.current = true;
      console.group(`[LobbyScene3D] Loaded ${modelUrl} hierarchy`);
      if (isChrisRedfield) {
        console.log('[Chris Redfield] Embedded animation count:', gltf.animations.length);
        console.log('[Chris Redfield] THREE.Bone/SkinnedMesh skeleton bone names:', boneNames);
        const resolvedPoseBones = new Map(
          proceduralBonePosesRef.current.map(({ bone }) => [bone.name, bone] as const)
        );
        const matchedPoseBoneNames = CHRIS_IDLE_POSE_TARGETS
          .filter(({ boneName }) => resolvedPoseBones.has(boneName))
          .map(({ boneName }) => boneName);
        const missingPoseBoneNames = CHRIS_IDLE_POSE_TARGETS
          .filter(({ boneName }) => !resolvedPoseBones.has(boneName))
          .map(({ boneName }) => boneName);
        console.log(
          `[Chris Redfield] Matched crossed-pose bones (${matchedPoseBoneNames.length}):`,
          matchedPoseBoneNames.join(', ')
        );
        console.log(
          `[Chris Redfield] Missing crossed-pose bones (${missingPoseBoneNames.length}):`,
          missingPoseBoneNames.join(', ') || 'none'
        );
        console.log('[Chris Redfield] Crossed-pose bone resolution:', {
          matched: matchedPoseBoneNames
            .map((boneName) => ({
              name: boneName,
              matrixAutoUpdate: resolvedPoseBones.get(boneName)?.matrixAutoUpdate,
            })),
          missing: missingPoseBoneNames,
          animationMixerHasRunningAction: Object.values(actions).some((action) =>
            action?.isRunning()
          ),
        });
        console.log(
          '[Chris Redfield] Candidate rest rotations:',
          Array.from(boneObjects)
            .filter((bone) => CHRIS_IDLE_POSE_BONE_NAMES.has(bone.name))
            .map((bone) => ({ name: bone.name, rotation: bone.rotation.toArray() }))
        );
      } else {
        console.log(`Bones (${boneNames.length}):`, boneNames);
      }
      console.log(`Named nodes (${nodeNames.length}):`, nodeNames);
      console.log('Animations:', animationNames, activeClipName ? `(playing: ${activeClipName})` : '(none)');
      console.log('Overall Box3:', {
        min: formatVec3(overallBox.min),
        max: formatVec3(overallBox.max),
        size: formatVec3(overallSize),
      });
      console.log('Posed Box3 (used for auto-scale):', {
        min: formatVec3(activeBox.min),
        max: formatVec3(activeBox.max),
        size: formatVec3(activeSize),
      });
      if (isChrisRedfield) {
        console.log('[Chris Redfield] Raw scene Box3:', {
          size: formatVec3(overallSize),
          minY: Number(overallBox.min.y.toFixed(4)),
          maxY: Number(overallBox.max.y.toFixed(4)),
        });
        console.log('[Chris Redfield] Visible mesh bounds:', {
          size: formatVec3(activeSize),
          minY: Number(activeBox.min.y.toFixed(4)),
          maxY: Number(activeBox.max.y.toFixed(4)),
          meshCount: perMeshBoxes.length,
          boneCount: boneNames.length,
          cameraCount: cameraNodes,
          lightCount: lightNodes,
          meshBounds: perMeshBoxes.map((mesh) => ({
            name: mesh.name,
            min: formatVec3(mesh.box.min),
            max: formatVec3(mesh.box.max),
            size: formatVec3(mesh.size),
          })),
        });
        console.log('[Chris Redfield] Final applied scale factor:', computedScale);
      }
      console.log(
        'Auto-scale factor:',
        computedScale,
        usedFallbackScale ? '(fallback guard triggered)' : '(ok)',
        '| groundOffsetY:',
        Number(groundOffset.toFixed(4))
      );
      console.log(
        'Per-mesh posed bounds:',
        perMeshBoxes.map((m) => ({
          name: m.name,
          isSkinned: m.isSkinned,
          min: formatVec3(m.box.min),
          max: formatVec3(m.box.max),
          size: formatVec3(m.size),
        }))
      );
      if (issues.length > 0) {
        console.warn('Mesh / material issues found:', issues);
      } else {
        console.log(`Mesh visibility check: ${visibleMeshes}/${totalMeshes} visible meshes OK (no zero-opacity or empty meshes).`);
      }
      console.groupEnd();
    }

    setPlacement({
      scale: computedScale,
      position: [offsetX, groundOffset, offsetZ],
      isAnimated: Boolean(activeClipName),
      rotationY,
    });

    onInspectionComplete?.(
      visibleMeshes,
      visibleMeshes === 0
        ? `No visible meshes found in ${modelUrl} (${totalMeshes} total, ${issues.length} issues).`
        : undefined
    );
    onModelReady?.();

    return () => {
      proceduralBonePosesRef.current.forEach(({ bone, restRotation }) => {
        bone.rotation.copy(restRotation);
      });
      proceduralBonePosesRef.current = [];
      groundingMeshesRef.current = [];
      if (activeClipName && actions[activeClipName]) {
        actions[activeClipName]?.fadeOut(0.15);
      }
    };
  }, [
    actions,
    floorY,
    gl,
    gltf.animations,
    gltf.scene,
    groundOffsetY,
    idlePose,
    mixer,
    modelUrl,
    names,
    onGroundPosition,
    onModelReady,
    onInspectionComplete,
    targetHeight,
  ]);

  // Subtle grounded idle micro-motion when unrigged / no idle clip is playing
  useFrame((state, delta) => {
    if (!idleRef.current) return;
    if (placement.isAnimated) {
      idleRef.current.scale.set(1, 1, 1);
      idleRef.current.rotation.set(0, placement.rotationY, 0);
      groundingElapsedRef.current += delta;
      if (groundingElapsedRef.current >= 0.15) {
        groundingElapsedRef.current = 0;
        idleRef.current.updateMatrixWorld(true);
        if (
          findLowestWorldPoint(groundingMeshesRef.current, lowestPointRef.current) &&
          idleRef.current.parent
        ) {
          const pointInParent = idleRef.current.parent.worldToLocal(
            lowestPointRef.current.clone()
          );
          const targetFloorY = floorY + debugOffsetY + groundOffsetY;
          const correction = targetFloorY - pointInParent.y;
          if (Math.abs(correction) > 0.001) {
            idleRef.current.position.y += correction;
            idleRef.current.updateMatrixWorld(true);
          }
        }
      }
      return;
    }

    const t = state.clock.elapsedTime;
    if (idlePose === 'procedural' && proceduralBonePosesRef.current.length > 0) {
      idleRef.current.scale.set(1, 1, 1);
      idleRef.current.rotation.set(0, placement.rotationY, 0);
      const frameDeltas: Array<{
        bone: string;
        offsets: Array<{ axis: readonly [number, number, number]; radians: number }>;
      }> | undefined = debugPose ? [] : undefined;
      proceduralBonePosesRef.current.forEach((pose) => {
        pose.bone.quaternion.copy(pose.restQuaternion);
        const appliedOffsets: Array<{
          axis: readonly [number, number, number];
          radians: number;
        }> = [];
        pose.rotations.forEach((offset) => {
          const angle =
            offset.baseAngle +
            Math.sin(2 * Math.PI * t * offset.frequencyHz + offset.phase) *
              offset.amplitude;
          offset.deltaQuaternion.setFromAxisAngle(offset.axisInParent, angle);
          pose.bone.quaternion.premultiply(offset.deltaQuaternion);
          appliedOffsets.push({ axis: offset.worldAxis, radians: angle });
        });
        frameDeltas?.push({ bone: pose.bone.name, offsets: appliedOffsets });
      });
      if (frameDeltas) {
        console.debug('[Chris Redfield] Per-frame procedural bone deltas (radians):', {
          time: Number(t.toFixed(3)),
          arms: frameDeltas.filter(({ bone }) =>
            /upper_arm|forearm/i.test(bone)
          ),
        });
      }
      return;
    }

    const breath = Math.sin(t * 1.75);
    idleRef.current.scale.set(
      1 + breath * 0.0022,
      1 + breath * 0.0055,
      1 + breath * 0.0022
    );
    idleRef.current.rotation.y = placement.rotationY + Math.sin(t * 0.62) * 0.022;
    idleRef.current.rotation.z = Math.sin(t * 0.48) * 0.004;
  });

  return (
    <group
      ref={idleRef}
      name="SkinModelRoot"
      position={[0, floorY + debugOffsetY, 0]}
    >
      <primitive
        object={gltf.scene}
        scale={placement.scale}
        position={placement.position}
      />
    </group>
  );
};

interface DeferredSkinModelProps {
  skin: LockerSkin;
  debugPose: boolean;
  floorY: number;
  groundOffsetY: number;
  fallback: React.ReactNode;
  onModelError: (modelUrl: string, error: Error) => void;
  onGroundPosition: (position: [number, number]) => void;
  onModelReady: () => void;
  onInspectionComplete: (visibleMeshCount: number, detail?: string) => void;
}

const DeferredSkinModel: React.FC<DeferredSkinModelProps> = ({
  skin,
  debugPose,
  floorY,
  groundOffsetY,
  fallback,
  onModelError,
  onGroundPosition,
  onModelReady,
  onInspectionComplete,
}) => {
  const displayedSkin = useDeferredValue(skin);

  return (
    <ModelErrorBoundary
      resetKey={displayedSkin.modelUrl}
      modelUrl={displayedSkin.modelUrl}
      fallback={fallback}
      onError={(error) => {
        onModelError(displayedSkin.modelUrl, error);
        onModelReady();
      }}
    >
      <Suspense fallback={null}>
        <SkinModel
          modelUrl={displayedSkin.modelUrl}
          debugPose={debugPose}
          floorY={floorY}
          groundOffsetY={groundOffsetY + displayedSkin.groundOffsetY}
          idlePose={displayedSkin.idlePose}
          targetHeight={displayedSkin.targetHeight}
          onGroundPosition={onGroundPosition}
          onModelReady={onModelReady}
          onInspectionComplete={onInspectionComplete}
        />
      </Suspense>
    </ModelErrorBoundary>
  );
};

const PreloadOutfitModel: React.FC<{
  modelUrl: string;
  onLoaded: () => void;
}> = ({ modelUrl, onLoaded }) => {
  useGLTF(modelUrl);
  const hasNotifiedRef = useRef(false);

  useEffect(() => {
    if (hasNotifiedRef.current) return;
    hasNotifiedRef.current = true;
    onLoaded();
  }, [modelUrl, onLoaded]);

  return null;
};

export const LobbyScene3D: React.FC<LobbyScene3DProps> = ({
  outfit,
  overlayOpen = false,
  lockerOpen = false,
  lockerPickerOpen = false,
  bgUrl = DEFAULT_LOBBY_BG_URL,
  bgFallbackUrl = DEFAULT_LOBBY_BG_URL,
  padConfig = DEFAULT_PAD_STAGE_CONFIG,
  slotStatuses = ['empty', 'empty', 'empty'],
  partySlots,
  openSlotId,
  showNameplate,
  hudScale,
  onSlotToggle,
  onSlotAction,
  onSlotHover,
  hoveredSlotId = null,
  leaderReady = false,
}) => {
  const [useBgFallback, setUseBgFallback] = useState(false);
  const [bgFailed, setBgFailed] = useState(false);
  const [debugEmptyMessage, setDebugEmptyMessage] = useState<string | null>(null);
  const [modelPreloadIndex, setModelPreloadIndex] = useState<number | null>(null);
  const [contactShadowXZ, setContactShadowXZ] = useState<[number, number]>([0, 0]);
  const [modelLoadFailure, setModelLoadFailure] =
    useState<ModelLoadFailure | null>(null);
  const modelPreloadTimerRef = useRef<number | null>(null);
  const hasStartedModelPreloadRef = useRef(false);

  const selectedSkin = outfit === undefined ? getLockerSkin(DEFAULT_OUTFIT_ID) : outfit;
  const stageDeltaY = padConfig.floorY - PAD_SURFACE_Y + padConfig.groundOffsetY;
  const stageFloorY = padConfig.floorY + padConfig.groundOffsetY;
  const characterFloorY = stageFloorY + (selectedSkin?.groundOffsetY ?? 0);
  const handleGroundPosition = useCallback((position: [number, number]) => {
    setContactShadowXZ(position);
  }, []);
  const handleModelError = useCallback((modelUrl: string, error: Error) => {
    setModelLoadFailure({
      modelUrl,
      ...describeModelLoadFailure(error),
    });
  }, []);
  useEffect(() => {
    setContactShadowXZ([0, 0]);
  }, [selectedSkin?.id]);
  useEffect(() => {
    setModelLoadFailure(null);
  }, [selectedSkin?.modelUrl]);
  const placeholderCharacter = (
    <group position={[0, stageDeltaY, 0]}>
      <PlaceholderMannequin />
    </group>
  );

  const startModelPreloading = useCallback(() => {
    if (hasStartedModelPreloadRef.current) return;
    hasStartedModelPreloadRef.current = true;
    modelPreloadTimerRef.current = window.setTimeout(() => setModelPreloadIndex(0), 500);
  }, []);

  useEffect(
    () => () => {
      if (modelPreloadTimerRef.current !== null) {
        window.clearTimeout(modelPreloadTimerRef.current);
      }
    },
    []
  );

  const scheduleNextModelPreload = useCallback(() => {
    if (modelPreloadTimerRef.current !== null) {
      window.clearTimeout(modelPreloadTimerRef.current);
    }
    modelPreloadTimerRef.current = window.setTimeout(
      () => setModelPreloadIndex((index) => (index === null ? 0 : index + 1)),
      150
    );
  }, []);

  useEffect(() => {
    setUseBgFallback(false);
    setBgFailed(false);
  }, [bgUrl, bgFallbackUrl]);

  const isDebugMode = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('debug') === '1';
  }, []);

  const handleInspectionComplete = useMemo(
    () => (visibleMeshCount: number, detail?: string) => {
      if (visibleMeshCount === 0 && detail) {
        setDebugEmptyMessage(detail);
      } else {
        setDebugEmptyMessage(null);
      }
    },
    []
  );

  const preloadSkin =
    modelPreloadIndex === null ? undefined : LOCKER_SKINS[modelPreloadIndex];

  return (
    <div className="fixed inset-0 z-0 h-screen w-screen overflow-hidden">
      {lockerOpen ? (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 48% 58%, #1d86e1 0%, #0d4fa6 45%, #051c48 100%)',
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage:
                'radial-gradient(ellipse 32% 18% at 69% 86%, rgba(119,205,255,0.28) 0%, rgba(72,159,255,0.12) 36%, transparent 76%), radial-gradient(ellipse 24% 40% at 69% 46%, rgba(125,190,255,0.11) 0%, transparent 76%)',
            }}
          />
        </>
      ) : bgFailed ? (
        <div className="pointer-events-none absolute inset-0 bg-[#0b57d0]" />
      ) : (
        <img
          src={useBgFallback ? bgFallbackUrl : bgUrl}
          alt="Fortnite Lobby Background"
          onError={() => {
            if (!useBgFallback && bgFallbackUrl !== bgUrl) {
              setUseBgFallback(true);
            } else {
              setBgFailed(true);
            }
          }}
          className="pointer-events-none absolute inset-0 h-full w-full select-none object-cover object-center"
          draggable={false}
        />
      )}

      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [BASE_CAM_X, BASE_CAM_Y, BASE_CAM_Z], fov: 33, near: 0.1, far: 100 }}
        gl={{
          alpha: true,
          antialias: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.12,
        }}
        style={{ position: 'absolute', inset: 0, zIndex: 0 }}
        className={`absolute inset-0 z-0 h-full w-full transition-all duration-300 pointer-events-none ${
          overlayOpen ? 'blur-[2px] brightness-[0.72]' : ''
        }`}
      >
        <LobbyCameraRig lockerOpen={lockerOpen} lockerPickerOpen={lockerPickerOpen} />

        {/* 3-point + bounce lighting rig matched to non-Winterfest sky */}
        {/* Cool hemisphere fill */}
        <hemisphereLight args={['#b8dcff', '#3a4a5e', 1.15]} />
        {/* Warm key directional light */}
        <directionalLight
          position={[-4.5, 4.4, 3.4]}
          intensity={2.25}
          color="#ffe4bf"
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-bias={-0.0004}
        />
        {/* Subtle cool side fill */}
        <directionalLight position={[4.2, 2.6, 1.8]} intensity={0.75} color="#9cd4ff" />
        {/* Crisp cyan rim light behind shoulders & hair */}
        <directionalLight position={[1.4, 2.7, -3.6]} intensity={1.35} color="#72ebff" />

        {/* Low-intensity procedural environment reflections */}
        <Environment resolution={256} frames={1}>
          <Lightformer
            form="rect"
            intensity={0.55}
            color="#ffe3ba"
            position={[-6, 3, 2]}
            scale={[6, 6, 1]}
            target={[0, 1, 0]}
          />
          <Lightformer
            form="rect"
            intensity={0.35}
            color="#96d4ff"
            position={[6, 4, 2]}
            scale={[6, 5, 1]}
            target={[0, 1, 0]}
          />
          <Lightformer
            form="ring"
            intensity={0.3}
            color="#66eeff"
            position={[0, -2, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            scale={4}
          />
        </Environment>

        <group position={[0, -0.28, 0]} scale={1.15} name="LobbyPartyStage">
          {/* Perspective-matched 4-pad Fortnite squad stage */}
          {!lockerOpen && (
            <LobbyPadsStage
              config={padConfig}
              slotStatuses={slotStatuses}
              hoveredSlotId={hoveredSlotId}
              leaderReady={leaderReady}
              partySlots={partySlots}
              openSlotId={openSlotId}
              showNameplate={showNameplate}
              hudScale={hudScale}
              onSlotToggle={onSlotToggle}
              onSlotAction={onSlotAction}
              onSlotHover={onSlotHover}
            />
          )}

          {/* Soft contact shadow directly under boots on Pad 0 */}
          <ContactShadows
            position={[contactShadowXZ[0], characterFloorY, contactShadowXZ[1]]}
            opacity={0.78}
            scale={1.45 * padConfig.padScale}
            blur={1.55}
            far={1.4}
            color="#021321"
          />

          {/* Character model standing squarely on Pad 0 */}
          {selectedSkin && (
            <DeferredSkinModel
              skin={selectedSkin}
              debugPose={isDebugMode}
              floorY={stageFloorY}
              groundOffsetY={0}
              fallback={placeholderCharacter}
              onModelError={handleModelError}
              onGroundPosition={handleGroundPosition}
              onModelReady={startModelPreloading}
              onInspectionComplete={handleInspectionComplete}
            />
          )}
        </group>
        {preloadSkin && (
          <ModelErrorBoundary
            key={preloadSkin.modelUrl}
            modelUrl={preloadSkin.modelUrl}
            fallback={null}
            onError={scheduleNextModelPreload}
          >
            <Suspense fallback={null}>
              <PreloadOutfitModel
                modelUrl={preloadSkin.modelUrl}
                onLoaded={scheduleNextModelPreload}
              />
            </Suspense>
          </ModelErrorBoundary>
        )}
      </Canvas>

      {modelLoadFailure && (
        <div
          role="alert"
          className="pointer-events-none fixed bottom-24 left-1/2 z-50 w-[min(92vw,34rem)] -translate-x-1/2 rounded-lg border border-red-300/50 bg-slate-950/90 px-4 py-3 text-white shadow-2xl backdrop-blur-md"
        >
          <div className="ui-label text-xs font-black tracking-widest text-red-300">
            SKIN MODEL FAILED TO LOAD
          </div>
          <p className="mt-1 text-sm font-bold">
            {modelLoadFailure.category}
          </p>
          <code className="mt-1 block break-all text-[11px] text-white/80">
            {modelLoadFailure.modelUrl}
          </code>
          <p className="mt-1 break-words text-xs text-white/70">
            {modelLoadFailure.details}
          </p>
          <p className="mt-2 text-[11px] text-amber-200/90">
            The mannequin is an error fallback, not the selected skin.
          </p>
        </div>
      )}

      {/* Concise on-screen notice surfaced ONLY when ?debug=1 and no visible meshes exist */}
      {isDebugMode && debugEmptyMessage && (
        <div
          role="status"
          className="fixed bottom-4 right-4 z-50 max-w-sm lobby-panel fn-chamfer-sm border-amber-300/60 px-3.5 py-2.5 text-amber-100 pointer-events-auto"
        >
          <div className="ui-label text-[10px] text-amber-300 tracking-widest">Debug Notice</div>
          <p className="text-xs text-amber-100/90 mt-1 font-sans">{debugEmptyMessage}</p>
        </div>
      )}
    </div>
  );
};

export default LobbyScene3D;
