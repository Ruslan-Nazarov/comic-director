import type {
  CameraAnglePreset,
  CameraConfig,
  CharacterStageState,
  Point2D,
  ShotFraming,
  Vec3,
} from '../core/types';
import { createId } from '../core/ids';

const SENSOR_HEIGHT_MM = 24; // 35mm full-frame vertical height

export function focalLengthToFovDeg(focalLengthMm: number): number {
  const clamped = Math.max(12, Math.min(200, focalLengthMm));
  const fovRad = 2 * Math.atan(SENSOR_HEIGHT_MM / (2 * clamped));
  return Number(((fovRad * 180) / Math.PI).toFixed(2));
}

export function fovDegToFocalLength(fovDeg: number): number {
  const clamped = Math.max(10, Math.min(115, fovDeg));
  const fovRad = (clamped * Math.PI) / 180;
  return Number((SENSOR_HEIGHT_MM / (2 * Math.tan(fovRad / 2))).toFixed(1));
}

export function createCamera(name: string, partial: Partial<CameraConfig> = {}): CameraConfig {
  const focalLengthMm = partial.focalLengthMm ?? 35;
  return {
    id: partial.id ?? createId('cam'),
    name,
    position: partial.position ?? { x: 0, y: 1.65, z: 4.5 },
    target: partial.target ?? { x: 0, y: 1.2, z: 0 },
    rollDeg: partial.rollDeg ?? 0,
    focalLengthMm,
    fovDeg: partial.fovDeg ?? focalLengthToFovDeg(focalLengthMm),
    projection: partial.projection ?? 'perspective',
    orthoSize: partial.orthoSize ?? 3.5,
    framing: partial.framing ?? 'medium',
    anglePreset: partial.anglePreset ?? 'eye-level',
    dofEnabled: partial.dofEnabled ?? false,
    focusDistance: partial.focusDistance ?? 4.5,
    aperture: partial.aperture ?? 2.8,
    guide: partial.guide ?? 'thirds',
    attachedCharacterId: partial.attachedCharacterId,
  };
}

export function applyFramingAndAnglePreset(
  baseCam: CameraConfig,
  framing: ShotFraming,
  anglePreset: CameraAnglePreset,
  subject?: CharacterStageState,
  secondarySubject?: CharacterStageState
): CameraConfig {
  const anchor: Vec3 = subject
    ? { x: subject.position.x, y: subject.position.y, z: subject.position.z }
    : { x: 0, y: 0, z: 0 };
  const yawRad = subject ? (subject.rotation.y * Math.PI) / 180 : 0;
  const fwdX = Math.sin(yawRad);
  const fwdZ = Math.cos(yawRad);
  const rightX = Math.cos(yawRad);
  const rightZ = -Math.sin(yawRad);

  let dist = 3.2;
  let targetY = anchor.y + 1.15;
  let focal = 35;

  switch (framing) {
    case 'wide':
      dist = 5.8;
      targetY = anchor.y + 1.05;
      focal = 24;
      break;
    case 'medium':
      dist = 2.8;
      targetY = anchor.y + 1.22;
      focal = 40;
      break;
    case 'close-up':
      dist = 1.35;
      targetY = anchor.y + 1.54;
      focal = 58;
      break;
    case 'extreme-close-up':
      dist = 0.72;
      targetY = anchor.y + 1.58;
      focal = 85;
      break;
  }

  let pos: Vec3 = {
    x: anchor.x + fwdX * dist,
    y: targetY + 0.08,
    z: anchor.z + fwdZ * dist,
  };
  let target: Vec3 = { x: anchor.x, y: targetY, z: anchor.z };
  let rollDeg = baseCam.rollDeg;

  switch (anglePreset) {
    case 'eye-level':
      break;
    case 'high':
      pos = {
        x: anchor.x + fwdX * dist * 0.85,
        y: targetY + dist * 0.72,
        z: anchor.z + fwdZ * dist * 0.85,
      };
      break;
    case 'low':
      pos = {
        x: anchor.x + fwdX * dist * 0.9,
        y: Math.max(0.25, anchor.y + 0.35),
        z: anchor.z + fwdZ * dist * 0.9,
      };
      target = { x: anchor.x, y: targetY + 0.25, z: anchor.z };
      break;
    case 'side':
      pos = {
        x: anchor.x + rightX * dist,
        y: targetY + 0.05,
        z: anchor.z + rightZ * dist,
      };
      break;
    case 'over-the-shoulder':
      pos = {
        x: anchor.x - fwdX * 1.1 + rightX * 0.55,
        y: anchor.y + 1.58,
        z: anchor.z - fwdZ * 1.1 + rightZ * 0.55,
      };
      if (secondarySubject) {
        target = {
          x: secondarySubject.position.x,
          y: secondarySubject.position.y + 1.45,
          z: secondarySubject.position.z,
        };
      } else {
        target = {
          x: anchor.x + fwdX * 2.5,
          y: anchor.y + 1.45,
          z: anchor.z + fwdZ * 2.5,
        };
      }
      break;
    case 'pov':
      pos = {
        x: anchor.x + fwdX * 0.25,
        y: anchor.y + 1.62,
        z: anchor.z + fwdZ * 0.25,
      };
      target = secondarySubject
        ? {
            x: secondarySubject.position.x,
            y: secondarySubject.position.y + 1.48,
            z: secondarySubject.position.z,
          }
        : {
            x: anchor.x + fwdX * 4,
            y: anchor.y + 1.55,
            z: anchor.z + fwdZ * 4,
          };
      focal = 28;
      break;
  }

  return {
    ...baseCam,
    position: pos,
    target,
    rollDeg,
    focalLengthMm: focal,
    fovDeg: focalLengthToFovDeg(focal),
    framing,
    anglePreset,
    focusDistance: Number(
      Math.hypot(pos.x - target.x, pos.y - target.y, pos.z - target.z).toFixed(2)
    ),
  };
}

export function resolveEffectiveCamera(
  cam: CameraConfig,
  characters: CharacterStageState[]
): CameraConfig {
  if (!cam.attachedCharacterId) return cam;
  const host = characters.find((c) => c.characterId === cam.attachedCharacterId);
  if (!host) return cam;

  if (cam.anglePreset === 'pov') {
    const yawRad = (host.rotation.y * Math.PI) / 180;
    const fwdX = Math.sin(yawRad);
    const fwdZ = Math.cos(yawRad);
    return {
      ...cam,
      position: { x: host.position.x + fwdX * 0.22, y: host.position.y + 1.62, z: host.position.z + fwdZ * 0.22 },
      target: { x: host.position.x + fwdX * 4, y: host.position.y + 1.55, z: host.position.z + fwdZ * 4 },
    };
  }
  return {
    ...cam,
    target: { x: host.position.x, y: host.position.y + 1.35, z: host.position.z },
  };
}

function sub(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

function dot(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function normalize(v: Vec3): Vec3 {
  const len = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

/**
 * Projects a 3D world point to normalized [0..1] screen coordinates and returns depth.
 */
export function projectWorldToCamera2D(
  worldPoint: Vec3,
  camera: CameraConfig,
  aspectRatio: number
): { x: number; y: number; depth: number; visible: boolean } {
  const forward = normalize(sub(camera.target, camera.position));
  const worldUp = Math.abs(forward.y) > 0.98 ? { x: 0, y: 0, z: 1 } : { x: 0, y: 1, z: 0 };
  const right0 = normalize(cross(forward, worldUp));
  const up0 = cross(right0, forward);

  const rollRad = (camera.rollDeg * Math.PI) / 180;
  const cosR = Math.cos(rollRad);
  const sinR = Math.sin(rollRad);
  const right = {
    x: right0.x * cosR - up0.x * sinR,
    y: right0.y * cosR - up0.y * sinR,
    z: right0.z * cosR - up0.z * sinR,
  };
  const up = {
    x: right0.x * sinR + up0.x * cosR,
    y: right0.y * sinR + up0.y * cosR,
    z: right0.z * sinR + up0.z * cosR,
  };

  const rel = sub(worldPoint, camera.position);
  const camX = dot(rel, right);
  const camY = dot(rel, up);
  const camZ = dot(rel, forward);

  if (camZ <= 0.05) {
    return { x: 0.5, y: 0.5, depth: camZ, visible: false };
  }

  let ndcX: number;
  let ndcY: number;

  if (camera.projection === 'orthographic') {
    const halfH = Math.max(0.2, camera.orthoSize * 0.5);
    const halfW = halfH * aspectRatio;
    ndcX = camX / halfW;
    ndcY = camY / halfH;
  } else {
    const tanHalfFov = Math.tan(((camera.fovDeg * Math.PI) / 180) / 2);
    ndcY = camY / (camZ * tanHalfFov);
    ndcX = camX / (camZ * tanHalfFov * aspectRatio);
  }

  const x = (ndcX + 1) * 0.5;
  const y = (1 - ndcY) * 0.5;
  return {
    x,
    y,
    depth: camZ,
    visible: x >= -0.25 && x <= 1.25 && y >= -0.25 && y <= 1.25,
  };
}

export function getCharacterHeadScreenPoint(
  charState: CharacterStageState,
  heightCm: number,
  camera: CameraConfig,
  aspectRatio: number
): Point2D & { visible: boolean } {
  const headY = charState.position.y + (heightCm / 100) * 0.88;
  const proj = projectWorldToCamera2D(
    { x: charState.position.x, y: headY, z: charState.position.z },
    camera,
    aspectRatio
  );
  return { x: proj.x, y: proj.y, visible: proj.visible };
}
