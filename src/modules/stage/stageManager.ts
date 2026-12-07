import type {
  ArtStyleConfig,
  AtmosphereSettings,
  CharacterStageState,
  PropGeometryKind,
  Scene,
  SceneLight,
  SceneState,
  StageProp,
  TimeOfDayPreset,
  Vec3,
} from '../core/types';
import { createId } from '../core/ids';
import { BUILTIN_LOCATIONS } from '../assets/locations';
import { createCamera } from '../camera/cameraManager';
import { blendPoses } from '../characters/skeleton';
import { blendExpressions } from '../characters/expressions';
import { createDefaultArtStyle, createTimeOfDayAtmosphereAndLights } from '../render/styles';

export function snapVec3ToGrid(v: Vec3, gridStep = 0.25): Vec3 {
  if (gridStep <= 0) return v;
  return {
    x: Math.round(v.x / gridStep) * gridStep,
    y: Math.round(v.y / gridStep) * gridStep,
    z: Math.round(v.z / gridStep) * gridStep,
  };
}

export function snapPropToSurface(prop: StageProp, existingProps: StageProp[]): StageProp {
  let highestY = 0;
  for (const other of existingProps) {
    if (other.id === prop.id || !other.visible) continue;
    const dx = Math.abs(other.position.x - prop.position.x);
    const dz = Math.abs(other.position.z - prop.position.z);
    if (dx <= other.scale.x * 0.55 && dz <= other.scale.z * 0.55) {
      const top = other.position.y + other.scale.y;
      if (top <= prop.position.y + 0.5 && top > highestY) {
        highestY = top;
      }
    }
  }
  return {
    ...prop,
    position: { ...prop.position, y: Number(highestY.toFixed(3)) },
  };
}

export function createPropFromSpec(
  name: string,
  geometry: PropGeometryKind,
  position: Vec3 = { x: 0, y: 0, z: 0 },
  scale: Vec3 = { x: 1, y: 1, z: 1 },
  color = '#64748b'
): StageProp {
  return {
    id: createId('prop'),
    name,
    geometry,
    position,
    rotation: { x: 0, y: 0, z: 0 },
    scale,
    color,
    materialRoughness: 0.65,
    materialMetalness: 0.15,
    layer: 'midground',
    snapToGrid: true,
    locked: false,
    visible: true,
  };
}

export function cloneStageProp(prop: StageProp, offset: Vec3 = { x: 0.5, y: 0, z: 0.5 }): StageProp {
  return {
    ...JSON.parse(JSON.stringify(prop)),
    id: createId('prop'),
    name: `${prop.name} (копия)`,
    position: {
      x: prop.position.x + offset.x,
      y: prop.position.y + offset.y,
      z: prop.position.z + offset.z,
    },
  };
}

export function createSceneState(
  name: string,
  order: number,
  options: {
    characters?: CharacterStageState[];
    timeOfDay?: TimeOfDayPreset;
    artStyle?: ArtStyleConfig;
    parentStateId?: string;
    branchName?: string;
  } = {}
): SceneState {
  const cam1 = createCamera('Общий план', {
    position: { x: 0, y: 1.85, z: 5.2 },
    target: { x: 0, y: 1.15, z: 0 },
    framing: 'wide',
    focalLengthMm: 28,
  });
  const preset = createTimeOfDayAtmosphereAndLights(options.timeOfDay ?? 'day');
  return {
    id: createId('state'),
    name,
    order,
    parentStateId: options.parentStateId,
    branchName: options.branchName ?? 'Основная',
    durationSec: 2.5,
    transition: 'cut',
    characters: options.characters ? JSON.parse(JSON.stringify(options.characters)) : [],
    propOverrides: {},
    activeCameraId: cam1.id,
    cameras: [cam1],
    lights: preset.lights,
    atmosphere: preset.atmosphere,
    artStyle: options.artStyle ?? createDefaultArtStyle('classic-color'),
    linkedScriptBlockIds: [],
    directorNote: '',
  };
}

export function duplicateSceneState(
  source: SceneState,
  newName: string,
  newOrder: number,
  branchName?: string
): SceneState {
  const cloned: SceneState = JSON.parse(JSON.stringify(source));
  cloned.id = createId('state');
  cloned.name = newName;
  cloned.order = newOrder;
  cloned.parentStateId = source.id;
  if (branchName) {
    cloned.branchName = branchName;
  }
  return cloned;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpVec3(a: Vec3, b: Vec3, t: number): Vec3 {
  return {
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
    z: lerp(a.z, b.z, t),
  };
}

export function interpolateSceneStates(
  stateA: SceneState,
  stateB: SceneState,
  alpha: number
): SceneState {
  const t = Math.max(0, Math.min(1, alpha));
  const result: SceneState = JSON.parse(JSON.stringify(t < 0.5 ? stateA : stateB));

  // Interpolate characters present in both states
  result.characters = stateA.characters.map((charA) => {
    const charB = stateB.characters.find((c) => c.characterId === charA.characterId);
    if (!charB) return JSON.parse(JSON.stringify(charA));
    return {
      ...charA,
      position: lerpVec3(charA.position, charB.position, t),
      rotation: lerpVec3(charA.rotation, charB.rotation, t),
      pose: blendPoses(charA.pose, charB.pose, t),
      expression: blendExpressions(charA.expression, charB.expression, t),
      lookAtTarget:
        charA.lookAtTarget && charB.lookAtTarget
          ? lerpVec3(charA.lookAtTarget, charB.lookAtTarget, t)
          : charB.lookAtTarget ?? charA.lookAtTarget,
    };
  });

  // Interpolate active camera
  const camA = stateA.cameras.find((c) => c.id === stateA.activeCameraId) ?? stateA.cameras[0];
  const camB = stateB.cameras.find((c) => c.id === stateB.activeCameraId) ?? stateB.cameras[0];
  if (camA && camB && result.cameras.length > 0) {
    const targetCamIdx = result.cameras.findIndex((c) => c.id === result.activeCameraId);
    const idx = targetCamIdx >= 0 ? targetCamIdx : 0;
    result.cameras[idx] = {
      ...result.cameras[idx],
      position: lerpVec3(camA.position, camB.position, t),
      target: lerpVec3(camA.target, camB.target, t),
      rollDeg: lerp(camA.rollDeg, camB.rollDeg, t),
      fovDeg: lerp(camA.fovDeg, camB.fovDeg, t),
      focalLengthMm: lerp(camA.focalLengthMm, camB.focalLengthMm, t),
    };
  }

  return result;
}

export function createSceneFromLocation(
  chapterId: string,
  title: string,
  locationAssetId = 'loc_detective_office',
  storylineId = 'story_main'
): Scene {
  const loc =
    BUILTIN_LOCATIONS.find((l) => l.id === locationAssetId) ?? BUILTIN_LOCATIONS[0];
  const initialState = createSceneState('Состояние 1 — Вход в сцену', 1, {
    timeOfDay: loc.defaultTimeOfDay,
  });

  return {
    id: createId('scene'),
    chapterId,
    title,
    locationName: loc.nameRu,
    locationAssetId: loc.id,
    description: loc.descriptionRu,
    floorColor: loc.floorColor,
    wallColor: loc.wallColor,
    roomDimensions: { ...loc.roomDimensions },
    props: loc.createProps(),
    characterOverrides: [],
    states: [initialState],
    alternativeBranches: ['Основная'],
    storylineId,
  };
}

export function parseObjStats(objText: string): { valid: boolean; vertices: number; faces: number; error?: string } {
  if (!objText || typeof objText !== 'string') {
    return { valid: false, vertices: 0, faces: 0, error: 'Пустой файл OBJ' };
  }
  const lines = objText.split(/\r?\n/);
  let vertices = 0;
  let faces = 0;
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith('v ')) vertices++;
    else if (trimmed.startsWith('f ')) faces++;
  }
  if (vertices === 0) {
    return { valid: false, vertices: 0, faces: 0, error: 'Файл OBJ не содержит вершин (v)' };
  }
  return { valid: true, vertices, faces };
}
