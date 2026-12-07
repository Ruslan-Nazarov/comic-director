import type {
  AudioClip,
  Project,
  Scene,
  SceneState,
  Shot,
  ShotFraming,
} from '../core/types';
import { createId } from '../core/ids';
import { interpolateSceneStates } from '../stage/stageManager';

export interface ContinuityIssue {
  id: string;
  shotIdA: string;
  shotIdB: string;
  severity: 'warning' | 'info';
  kind: '180-degree-axis' | 'gaze-mismatch' | 'framing-jump';
  messageRu: string;
  messageEn: string;
}

export interface PacingSuggestion {
  id: string;
  titleRu: string;
  descriptionRu: string;
  targetShotId: string;
  suggestedDurationSec?: number;
  suggestedFraming?: ShotFraming;
}

export function createShotFromState(
  scene: Scene,
  state: SceneState,
  order: number,
  cameraId?: string,
  title?: string
): Shot {
  return {
    id: createId('shot'),
    title: title ?? `${scene.title} — ${state.name}`,
    sceneId: scene.id,
    stateId: state.id,
    cameraId: cameraId ?? state.activeCameraId,
    variants: [],
    durationSec: state.durationSec || 2.5,
    storylineId: scene.storylineId,
    order,
    retouchLayers: [],
    audioCueIds: [],
  };
}

/**
 * Checks 180-degree spatial continuity rule and eye-line direction across consecutive shots of the same scene.
 */
export function checkSpatialContinuity(project: Project): ContinuityIssue[] {
  const issues: ContinuityIssue[] = [];
  const orderedShots = [...project.shots].sort((a, b) => a.order - b.order);

  for (let i = 0; i < orderedShots.length - 1; i++) {
    const shotA = orderedShots[i];
    const shotB = orderedShots[i + 1];
    if (shotA.sceneId !== shotB.sceneId) continue;

    const scene = project.scenes.find((s) => s.id === shotA.sceneId);
    if (!scene) continue;
    const stateA = scene.states.find((s) => s.id === shotA.stateId);
    const stateB = scene.states.find((s) => s.id === shotB.stateId);
    if (!stateA || !stateB) continue;

    const camA = stateA.cameras.find((c) => c.id === shotA.cameraId) ?? stateA.cameras[0];
    const camB = stateB.cameras.find((c) => c.id === shotB.cameraId) ?? stateB.cameras[0];
    if (!camA || !camB) continue;

    // If >= 2 characters, line of action is between char[0] and char[1]
    if (stateA.characters.length >= 2 && stateB.characters.length >= 2) {
      const c0 = stateA.characters[0].position;
      const c1 = stateA.characters[1].position;
      const axisX = c1.x - c0.x;
      const axisZ = c1.z - c0.z;
      const midX = (c0.x + c1.x) * 0.5;
      const midZ = (c0.z + c1.z) * 0.5;

      // Cross product sign indicates which side of the line of action the camera is on
      const sideA = axisX * (camA.position.z - midZ) - axisZ * (camA.position.x - midX);
      const sideB = axisX * (camB.position.z - midZ) - axisZ * (camB.position.x - midX);

      if (sideA * sideB < -0.25) {
        issues.push({
          id: createId('cont'),
          shotIdA: shotA.id,
          shotIdB: shotB.id,
          severity: 'warning',
          kind: '180-degree-axis',
          messageRu: `Нарушение правила 180° между кадрами «${shotA.title}» и «${shotB.title}»: камера пересекла ось взаимодействия персонажей.`,
          messageEn: `180-degree axis violation between "${shotA.title}" and "${shotB.title}".`,
        });
      }

      // Check gaze direction: if two characters have almost identical yaw while facing each other
      const cB0 = stateB.characters[0];
      const cB1 = stateB.characters[1];
      const yawDiff = Math.abs(((cB0.rotation.y - cB1.rotation.y + 540) % 360) - 180);
      if (yawDiff > 135) {
        issues.push({
          id: createId('cont'),
          shotIdA: shotA.id,
          shotIdB: shotB.id,
          severity: 'info',
          kind: 'gaze-mismatch',
          messageRu: `Проверьте направление взглядов в «${shotB.title}»: персонажи смотрят в одну сторону вместо взгляда друг на друга.`,
          messageEn: `Check eye-line direction in "${shotB.title}".`,
        });
      }
    }
  }

  return issues;
}

export function suggestPacingImprovements(project: Project): PacingSuggestion[] {
  const suggestions: PacingSuggestion[] = [];
  const ordered = [...project.shots].sort((a, b) => a.order - b.order);

  // Suggest framing variation if 3 consecutive shots share exact same framing
  for (let i = 0; i < ordered.length - 2; i++) {
    const getFraming = (shot: Shot): ShotFraming | undefined => {
      const sc = project.scenes.find((s) => s.id === shot.sceneId);
      const st = sc?.states.find((x) => x.id === shot.stateId);
      const cam = st?.cameras.find((c) => c.id === shot.cameraId);
      return cam?.framing;
    };
    const f0 = getFraming(ordered[i]);
    const f1 = getFraming(ordered[i + 1]);
    const f2 = getFraming(ordered[i + 2]);
    if (f0 && f0 === f1 && f1 === f2) {
      suggestions.push({
        id: createId('pace'),
        titleRu: 'Разнообразить крупность плана',
        descriptionRu: `Три кадра подряд имеют одинаковую крупность (${f0}). Рекомендуется переключить «${ordered[i + 1].title}» на крупный план для динамики.`,
        targetShotId: ordered[i + 1].id,
        suggestedFraming: f0 === 'close-up' ? 'medium' : 'close-up',
      });
    }
  }

  return suggestions;
}

export interface AnimaticSample {
  totalDurationSec: number;
  currentTimeSec: number;
  activeShot: Shot | null;
  scene: Scene | null;
  interpolatedState: SceneState | null;
  fadeAlpha: number; // 0 = full image, 1 = black transition
  activeAudioClips: AudioClip[];
}

export function getAnimaticTotalDuration(project: Project): number {
  return project.shots.reduce((sum, s) => sum + Math.max(0.2, s.durationSec), 0);
}

export function sampleAnimaticAtTime(project: Project, timeSec: number): AnimaticSample {
  const ordered = [...project.shots].sort((a, b) => a.order - b.order);
  const totalDurationSec = ordered.reduce((sum, s) => sum + Math.max(0.2, s.durationSec), 0);
  const clampedTime = Math.max(0, Math.min(totalDurationSec, timeSec));

  let cursor = 0;
  for (let i = 0; i < ordered.length; i++) {
    const shot = ordered[i];
    const dur = Math.max(0.2, shot.durationSec);
    if (clampedTime <= cursor + dur || i === ordered.length - 1) {
      const localT = (clampedTime - cursor) / dur;
      const scene = project.scenes.find((s) => s.id === shot.sceneId) ?? null;
      const stateA = scene?.states.find((st) => st.id === shot.stateId) ?? null;
      let interpolatedState = stateA;

      if (scene && stateA) {
        const nextShot = ordered[i + 1];
        if (nextShot && nextShot.sceneId === shot.sceneId) {
          const stateB = scene.states.find((st) => st.id === nextShot.stateId);
          if (stateB && stateB.id !== stateA.id) {
            interpolatedState = interpolateSceneStates(stateA, stateB, localT * 0.65);
          }
        }
        // Apply animatic pan & zoom if present
        if (stateA.animaticPanZoom && interpolatedState) {
          const pz = stateA.animaticPanZoom;
          const zoom = pz.startZoom + (pz.endZoom - pz.startZoom) * localT;
          const camIdx = interpolatedState.cameras.findIndex(
            (c) => c.id === shot.cameraId || c.id === interpolatedState!.activeCameraId
          );
          if (camIdx >= 0) {
            interpolatedState.cameras[camIdx] = {
              ...interpolatedState.cameras[camIdx],
              fovDeg: interpolatedState.cameras[camIdx].fovDeg / Math.max(0.5, zoom),
            };
          }
        }
      }

      let fadeAlpha = 0;
      if (stateA?.transition === 'fade') {
        if (localT < 0.12) fadeAlpha = 1 - localT / 0.12;
        else if (localT > 0.88) fadeAlpha = (localT - 0.88) / 0.12;
      }

      const activeAudioClips = project.animatic.audioClips.filter(
        (clip) => clampedTime >= clip.startSec && clampedTime <= clip.startSec + clip.durationSec
      );

      return {
        totalDurationSec,
        currentTimeSec: clampedTime,
        activeShot: shot,
        scene,
        interpolatedState,
        fadeAlpha,
        activeAudioClips,
      };
    }
    cursor += dur;
  }

  return {
    totalDurationSec: 0,
    currentTimeSec: 0,
    activeShot: null,
    scene: null,
    interpolatedState: null,
    fadeAlpha: 0,
    activeAudioClips: [],
  };
}
