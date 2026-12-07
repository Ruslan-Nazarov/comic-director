import type {
  CharacterStageState,
  CharacterTemplate,
  CostumePreset,
  Project,
  Scene,
} from '../core/types';
import { createId } from '../core/ids';
import { createNeutralPose } from './skeleton';
import { createExpression } from './expressions';

export interface ResolvedCharacterInstance {
  template: CharacterTemplate;
  effectiveSkinColor: string;
  effectiveHairColor: string;
  effectiveHeightCm: number;
  effectiveCostume: CostumePreset;
  hasLocalOverride: boolean;
}

export function resolveCharacterForScene(
  template: CharacterTemplate,
  scene: Scene,
  stageState?: CharacterStageState
): ResolvedCharacterInstance {
  const override = scene.characterOverrides.find((o) => o.characterId === template.id);
  const costumeId =
    stageState?.costumeId || override?.costumeId || template.defaultCostumeId;
  const effectiveCostume =
    template.costumes.find((c) => c.id === costumeId) ??
    template.costumes[0] ?? {
      id: 'default_costume',
      name: 'Базовый',
      topType: 'jacket',
      bottomType: 'pants',
      footwearType: 'sneakers',
      accessories: [],
      primaryColor: '#334155',
      secondaryColor: '#1e293b',
      accentColor: '#f97316',
    };

  return {
    template,
    effectiveSkinColor: override?.skinColorOverride ?? template.skinColor,
    effectiveHairColor: override?.hairColorOverride ?? template.hairColor,
    effectiveHeightCm: template.proportions.heightCm * (override?.scaleOverride ?? 1),
    effectiveCostume,
    hasLocalOverride: Boolean(override),
  };
}

export function createCharacterTemplate(
  name: string,
  partial: Partial<CharacterTemplate> = {}
): CharacterTemplate {
  const id = partial.id ?? createId('char');
  const defaultCostume: CostumePreset = {
    id: createId('costume'),
    name: 'Повседневный',
    topType: 'jacket',
    bottomType: 'pants',
    footwearType: 'boots',
    accessories: [],
    primaryColor: '#334155',
    secondaryColor: '#0f172a',
    accentColor: '#f97316',
  };
  return {
    id,
    name,
    role: partial.role ?? 'Персонаж',
    bio: partial.bio ?? '',
    renderKind: partial.renderKind ?? '3d-procedural',
    externalModelAssetId: partial.externalModelAssetId,
    gender: partial.gender ?? 'neutral',
    ageGroup: partial.ageGroup ?? 'young',
    build: partial.build ?? 'average',
    proportions: partial.proportions ?? {
      heightCm: 175,
      headScale: 1,
      shoulderWidth: 1,
      armLength: 1,
      legLength: 1,
      torsoThickness: 1,
    },
    face: partial.face ?? {
      faceShape: 'oval',
      eyeStyle: 'expressive',
      noseStyle: 'straight',
      mouthStyle: 'balanced',
      earStyle: 'normal',
      hairStyle: 'short',
      distinctiveFeature: 'none',
    },
    skinColor: partial.skinColor ?? '#f2c6a0',
    hairColor: partial.hairColor ?? '#2b2118',
    eyeColor: partial.eyeColor ?? '#3b82f6',
    palette: partial.palette ?? ['#f2c6a0', '#2b2118', '#334155', '#f97316'],
    costumes: partial.costumes && partial.costumes.length > 0 ? partial.costumes : [defaultCostume],
    defaultCostumeId:
      partial.defaultCostumeId ??
      (partial.costumes && partial.costumes[0]?.id) ??
      defaultCostume.id,
    layers2d: partial.layers2d ?? [],
    defaultPoseId: partial.defaultPoseId ?? 'pose_001',
    tags: partial.tags ?? ['пользовательский'],
    isUserTemplate: partial.isUserTemplate ?? true,
  };
}

export function createCharacterStageState(
  character: CharacterTemplate,
  position = { x: 0, y: 0, z: 0 }
): CharacterStageState {
  return {
    characterId: character.id,
    position,
    rotation: { x: 0, y: 0, z: 0 },
    costumeId: character.defaultCostumeId,
    poseId: character.defaultPoseId,
    pose: createNeutralPose(),
    feetGrounded: true,
    expression: createExpression('neutral'),
  };
}

export function countCharacterAppearances(project: Project, characterId: string): {
  scenesCount: number;
  statesCount: number;
  shotsCount: number;
} {
  let scenesCount = 0;
  let statesCount = 0;
  for (const scene of project.scenes) {
    let inScene = false;
    for (const st of scene.states) {
      if (st.characters.some((c) => c.characterId === characterId)) {
        statesCount++;
        inScene = true;
      }
    }
    if (inScene) scenesCount++;
  }
  const shotsCount = project.shots.filter((shot) => {
    const scene = project.scenes.find((s) => s.id === shot.sceneId);
    const state = scene?.states.find((st) => st.id === shot.stateId);
    return state?.characters.some((c) => c.characterId === characterId) ?? false;
  }).length;
  return { scenesCount, statesCount, shotsCount };
}
