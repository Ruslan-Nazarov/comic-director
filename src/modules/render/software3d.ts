import type {
  ArtStyleConfig,
  CameraConfig,
  CharacterStageState,
  CharacterTemplate,
  Project,
  Scene,
  SceneState,
  Vec3,
} from '../core/types';
import { projectWorldToCamera2D, resolveEffectiveCamera } from '../camera/cameraManager';
import { resolveCharacterForScene } from '../characters/consistency';
import { applyStylizationToRgbaBuffer, hexToRgb } from './stylizer';
import { encodeRgbaToPng, pngBytesToDataUrl } from './pngEncoder';

export interface RenderBufferResult {
  width: number;
  height: number;
  rgba: Uint8ClampedArray;
}

interface Triangle3D {
  p0: Vec3;
  p1: Vec3;
  p2: Vec3;
  color: [number, number, number];
  objectTag: number;
  isUnlit?: boolean;
}

function degToRad(d: number): number {
  return (d * Math.PI) / 180;
}

function rotatePointEuler(p: Vec3, rotDeg: Vec3): Vec3 {
  const rx = degToRad(rotDeg.x);
  const ry = degToRad(rotDeg.y);
  const rz = degToRad(rotDeg.z);

  // X
  let y1 = p.y * Math.cos(rx) - p.z * Math.sin(rx);
  let z1 = p.y * Math.sin(rx) + p.z * Math.cos(rx);
  let x1 = p.x;

  // Y
  let x2 = x1 * Math.cos(ry) + z1 * Math.sin(ry);
  let z2 = -x1 * Math.sin(ry) + z1 * Math.cos(ry);
  let y2 = y1;

  // Z
  let x3 = x2 * Math.cos(rz) - y2 * Math.sin(rz);
  let y3 = x2 * Math.sin(rz) + y2 * Math.cos(rz);
  let z3 = z2;

  return { x: x3, y: y3, z: z3 };
}

function addVec(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

function pushBox(
  tris: Triangle3D[],
  center: Vec3,
  size: Vec3,
  rotDeg: Vec3,
  colorHex: string,
  objectTag: number,
  isUnlit = false
): void {
  const hx = size.x * 0.5;
  const hy = size.y * 0.5;
  const hz = size.z * 0.5;
  const localVerts: Vec3[] = [
    { x: -hx, y: -hy, z: -hz },
    { x: hx, y: -hy, z: -hz },
    { x: hx, y: hy, z: -hz },
    { x: -hx, y: hy, z: -hz },
    { x: -hx, y: -hy, z: hz },
    { x: hx, y: -hy, z: hz },
    { x: hx, y: hy, z: hz },
    { x: -hx, y: hy, z: hz },
  ];
  const world = localVerts.map((v) => addVec(rotatePointEuler(v, rotDeg), center));
  const c = hexToRgb(colorHex);
  const faces: Array<[number, number, number, number]> = [
    [0, 1, 2, 3],
    [4, 7, 6, 5],
    [0, 4, 5, 1],
    [2, 6, 7, 3],
    [0, 3, 7, 4],
    [1, 5, 6, 2],
  ];
  for (const [a, b, d, e] of faces) {
    tris.push({ p0: world[a], p1: world[b], p2: world[d], color: c, objectTag, isUnlit });
    tris.push({ p0: world[a], p1: world[d], p2: world[e], color: c, objectTag, isUnlit });
  }
}

function pushCharacterTriangles(
  tris: Triangle3D[],
  charState: CharacterStageState,
  template: CharacterTemplate,
  scene: Scene,
  tagBase: number
): void {
  const resolved = resolveCharacterForScene(template, scene, charState);
  const hScale = resolved.effectiveHeightCm / 175;
  const sW = template.proportions.shoulderWidth;
  const tThick = template.proportions.torsoThickness;
  const armL = template.proportions.armLength;
  const legL = template.proportions.legLength;
  const headS = template.proportions.headScale;

  const basePos = charState.position;
  const baseYaw = charState.rotation;
  const pose = charState.pose;

  const toWorld = (local: Vec3): Vec3 => addVec(rotatePointEuler(local, baseYaw), basePos);

  const skin = resolved.effectiveSkinColor;
  const hair = resolved.effectiveHairColor;
  const primary = resolved.effectiveCostume.primaryColor;
  const secondary = resolved.effectiveCostume.secondaryColor;
  const accent = resolved.effectiveCostume.accentColor;

  // Pelvis / Hips
  const pelvisCenter = toWorld({ x: 0, y: 0.92 * legL * hScale, z: 0 });
  pushBox(tris, pelvisCenter, { x: 0.32 * sW, y: 0.16, z: 0.2 * tThick }, baseYaw, secondary, tagBase);

  // Legs (left & right thighs + shins + shoes)
  const sides: Array<{ sign: -1 | 1; thigh: Vec3; shin: Vec3 }> = [
    { sign: -1, thigh: pose.leftThigh, shin: pose.leftShin },
    { sign: 1, thigh: pose.rightThigh, shin: pose.rightShin },
  ];
  for (const side of sides) {
    const hipLocal: Vec3 = { x: side.sign * 0.11 * sW, y: 0.86 * legL * hScale, z: 0 };
    const thighDir = rotatePointEuler({ x: 0, y: -0.21 * legL * hScale, z: 0 }, side.thigh);
    const thighMid = toWorld(addVec(hipLocal, thighDir));
    pushBox(
      tris,
      thighMid,
      { x: 0.13, y: 0.42 * legL * hScale, z: 0.14 },
      { x: baseYaw.x + side.thigh.x, y: baseYaw.y + side.thigh.y, z: baseYaw.z + side.thigh.z },
      secondary,
      tagBase
    );
    const kneeLocal = addVec(hipLocal, { x: thighDir.x * 2, y: thighDir.y * 2, z: thighDir.z * 2 });
    const shinRot = {
      x: side.thigh.x + side.shin.x,
      y: side.thigh.y + side.shin.y,
      z: side.thigh.z + side.shin.z,
    };
    const shinDir = rotatePointEuler({ x: 0, y: -0.2 * legL * hScale, z: 0 }, shinRot);
    const shinMid = toWorld(addVec(kneeLocal, shinDir));
    pushBox(
      tris,
      shinMid,
      { x: 0.11, y: 0.4 * legL * hScale, z: 0.12 },
      { x: baseYaw.x + shinRot.x, y: baseYaw.y + shinRot.y, z: baseYaw.z + shinRot.z },
      secondary,
      tagBase
    );
    const ankleLocal = addVec(kneeLocal, { x: shinDir.x * 2, y: shinDir.y * 2, z: shinDir.z * 2 });
    pushBox(
      tris,
      toWorld(addVec(ankleLocal, { x: 0, y: -0.04, z: 0.04 })),
      { x: 0.11, y: 0.09, z: 0.22 },
      baseYaw,
      '#18181b',
      tagBase
    );
  }

  // Torso (spine + chest tilt)
  const spineRot = {
    x: pose.spine.x * 0.5 + pose.chest.x * 0.5,
    y: pose.spine.y + pose.chest.y,
    z: pose.spine.z + pose.chest.z,
  };
  const torsoOffset = rotatePointEuler({ x: 0, y: 0.24 * hScale, z: 0 }, spineRot);
  const torsoLocal = addVec({ x: 0, y: 0.96 * legL * hScale, z: 0 }, torsoOffset);
  pushBox(
    tris,
    toWorld(torsoLocal),
    { x: 0.36 * sW, y: 0.48 * hScale, z: 0.22 * tThick },
    { x: baseYaw.x + spineRot.x, y: baseYaw.y + spineRot.y, z: baseYaw.z + spineRot.z },
    primary,
    tagBase
  );

  // Coat / accent collar detail
  pushBox(
    tris,
    toWorld(addVec(torsoLocal, { x: 0, y: 0.16 * hScale, z: 0.08 * tThick })),
    { x: 0.22 * sW, y: 0.16 * hScale, z: 0.08 },
    { x: baseYaw.x + spineRot.x, y: baseYaw.y + spineRot.y, z: baseYaw.z + spineRot.z },
    accent,
    tagBase
  );

  // Arms
  const armSides: Array<{ sign: -1 | 1; upper: Vec3; lower: Vec3 }> = [
    { sign: -1, upper: pose.leftUpperArm, lower: pose.leftLowerArm },
    { sign: 1, upper: pose.rightUpperArm, lower: pose.rightLowerArm },
  ];
  for (const arm of armSides) {
    const shLocal = addVec(torsoLocal, {
      x: arm.sign * 0.24 * sW,
      y: 0.19 * hScale,
      z: 0,
    });
    const upperRot = {
      x: spineRot.x + arm.upper.x,
      y: spineRot.y + arm.upper.y,
      z: spineRot.z + arm.upper.z,
    };
    const uDir = rotatePointEuler({ x: 0, y: -0.14 * armL * hScale, z: 0 }, upperRot);
    pushBox(
      tris,
      toWorld(addVec(shLocal, uDir)),
      { x: 0.1, y: 0.28 * armL * hScale, z: 0.1 },
      { x: baseYaw.x + upperRot.x, y: baseYaw.y + upperRot.y, z: baseYaw.z + upperRot.z },
      primary,
      tagBase
    );
    const elbowLocal = addVec(shLocal, { x: uDir.x * 2, y: uDir.y * 2, z: uDir.z * 2 });
    const lowerRot = {
      x: upperRot.x + arm.lower.x,
      y: upperRot.y + arm.lower.y,
      z: upperRot.z + arm.lower.z,
    };
    const lDir = rotatePointEuler({ x: 0, y: -0.13 * armL * hScale, z: 0 }, lowerRot);
    pushBox(
      tris,
      toWorld(addVec(elbowLocal, lDir)),
      { x: 0.085, y: 0.26 * armL * hScale, z: 0.085 },
      { x: baseYaw.x + lowerRot.x, y: baseYaw.y + lowerRot.y, z: baseYaw.z + lowerRot.z },
      primary,
      tagBase
    );
    const handLocal = addVec(elbowLocal, { x: lDir.x * 2, y: lDir.y * 2, z: lDir.z * 2 });
    pushBox(tris, toWorld(handLocal), { x: 0.08, y: 0.09, z: 0.08 }, baseYaw, skin, tagBase);
  }

  // Head + Hair + Facial features reflecting expression
  const headRot = {
    x: spineRot.x + pose.neck.x + pose.head.x,
    y: spineRot.y + pose.neck.y + pose.head.y,
    z: spineRot.z + pose.neck.z + pose.head.z,
  };
  const headCenterLocal = addVec(torsoLocal, { x: 0, y: 0.38 * hScale, z: 0 });
  const headWorld = toWorld(headCenterLocal);
  const fullHeadRot = {
    x: baseYaw.x + headRot.x,
    y: baseYaw.y + headRot.y,
    z: baseYaw.z + headRot.z,
  };
  pushBox(
    tris,
    headWorld,
    { x: 0.22 * headS, y: 0.25 * headS, z: 0.22 * headS },
    fullHeadRot,
    skin,
    tagBase
  );

  // Hair cap
  pushBox(
    tris,
    toWorld(addVec(headCenterLocal, { x: 0, y: 0.1 * headS, z: -0.01 })),
    { x: 0.24 * headS, y: 0.11 * headS, z: 0.24 * headS },
    fullHeadRot,
    hair,
    tagBase
  );

  // Eyes & Mouth driven by FacialExpression
  const eyeH = Math.max(0.012, 0.03 * charState.expression.eyeOpenLeft) * headS;
  const eyeZ = 0.115 * headS;
  const eyeOffX = charState.expression.pupilLookX * 0.015;
  pushBox(
    tris,
    addVec(headWorld, rotatePointEuler({ x: -0.048 * headS + eyeOffX, y: 0.02 * headS, z: eyeZ }, fullHeadRot)),
    { x: 0.032 * headS, y: eyeH, z: 0.02 },
    fullHeadRot,
    '#0f172a',
    tagBase,
    true
  );
  pushBox(
    tris,
    addVec(headWorld, rotatePointEuler({ x: 0.048 * headS + eyeOffX, y: 0.02 * headS, z: eyeZ }, fullHeadRot)),
    { x: 0.032 * headS, y: eyeH, z: 0.02 },
    fullHeadRot,
    '#0f172a',
    tagBase,
    true
  );
  const mouthH = Math.max(0.012, 0.02 + charState.expression.mouthOpen * 0.045) * headS;
  const mouthColor = charState.expression.mouthSmile > 0.3 ? '#be123c' : '#3f1d1d';
  pushBox(
    tris,
    addVec(headWorld, rotatePointEuler({ x: 0, y: -0.058 * headS, z: eyeZ }, fullHeadRot)),
    { x: 0.075 * headS, y: mouthH, z: 0.02 },
    fullHeadRot,
    mouthColor,
    tagBase,
    true
  );
}

export function renderSceneStateToRgba(
  scene: Scene,
  state: SceneState,
  characters: CharacterTemplate[],
  width: number,
  height: number,
  options: { cameraId?: string; artStyleOverride?: ArtStyleConfig } = {}
): RenderBufferResult {
  const rgba = new Uint8ClampedArray(width * height * 4);
  const depthBuf = new Float32Array(width * height);
  depthBuf.fill(Infinity);
  const maskBuf = new Uint8Array(width * height);

  const atmosphere = state.atmosphere;
  const artStyle = options.artStyleOverride ?? state.artStyle;
  const rawCam =
    state.cameras.find((c) => c.id === (options.cameraId ?? state.activeCameraId)) ??
    state.cameras[0];
  const camera: CameraConfig = resolveEffectiveCamera(rawCam, state.characters);
  const aspect = width / Math.max(1, height);

  // 1. Sky / Horizon vertical gradient background
  const [skyR, skyG, skyB] = hexToRgb(atmosphere.skyColor);
  const [horR, horG, horB] = hexToRgb(atmosphere.horizonColor);
  for (let y = 0; y < height; y++) {
    const t = y / Math.max(1, height - 1);
    const r = Math.round(skyR + (horR - skyR) * t);
    const g = Math.round(skyG + (horG - skyG) * t);
    const b = Math.round(skyB + (horB - skyB) * t);
    for (let x = 0; x < width; x++) {
      const o = (y * width + x) * 4;
      rgba[o] = r;
      rgba[o + 1] = g;
      rgba[o + 2] = b;
      rgba[o + 3] = 255;
    }
  }

  // 2. Build triangles for floor, back wall, props, and articulated characters
  const tris: Triangle3D[] = [];
  const rw = scene.roomDimensions.x;
  const rh = scene.roomDimensions.y;
  const rd = scene.roomDimensions.z;

  // Floor slab
  pushBox(tris, { x: 0, y: -0.05, z: 0 }, { x: rw, y: 0.1, z: rd }, { x: 0, y: 0, z: 0 }, scene.floorColor, 1);
  // Back wall
  pushBox(tris, { x: 0, y: rh * 0.5, z: -rd * 0.5 }, { x: rw, y: rh, z: 0.15 }, { x: 0, y: 0, z: 0 }, scene.wallColor, 2);

  // Props
  scene.props.forEach((prop, idx) => {
    const ov = state.propOverrides[prop.id];
    const visible = ov ? ov.visible : prop.visible;
    if (!visible) return;
    const pos = ov ? ov.position : prop.position;
    const rot = ov ? ov.rotation : prop.rotation;
    const scale = ov ? ov.scale : prop.scale;
    const center = { x: pos.x, y: pos.y + scale.y * 0.5, z: pos.z };
    pushBox(tris, center, scale, rot, prop.color, 10 + idx);
    if (prop.secondaryColor) {
      pushBox(
        tris,
        { x: pos.x, y: pos.y + scale.y * 0.85, z: pos.z },
        { x: scale.x * 0.65, y: scale.y * 0.2, z: scale.z * 0.65 },
        rot,
        prop.secondaryColor,
        10 + idx
      );
    }
  });

  // Characters
  state.characters.forEach((cs, idx) => {
    const tpl = characters.find((c) => c.id === cs.characterId);
    if (!tpl) return;
    pushCharacterTriangles(tris, cs, tpl, scene, 100 + idx);
  });

  // Compute primary directional light direction + ambient intensity
  const keyLight = state.lights.find((l) => l.enabled && l.type === 'directional') ?? state.lights[0];
  const ambLight = state.lights.find((l) => l.enabled && l.type === 'ambient');
  const ambLevel = ambLight ? Math.max(0.45, Math.min(0.9, ambLight.intensity * 0.95)) : 0.48;
  const lightDir = keyLight
    ? (() => {
        const lx = keyLight.position.x - keyLight.target.x;
        const ly = keyLight.position.y - keyLight.target.y;
        const lz = keyLight.position.z - keyLight.target.z;
        const len = Math.hypot(lx, ly, lz) || 1;
        return { x: lx / len, y: ly / len, z: lz / len };
      })()
    : { x: 0.4, y: 0.8, z: 0.4 };
  const [lightR, lightG, lightB] = keyLight ? hexToRgb(keyLight.color) : [255, 255, 255];
  const [fogR, fogG, fogB] = hexToRgb(atmosphere.fogColor);

  // 3. Rasterize triangles with z-buffer & toon shading
  for (const tri of tris) {
    const s0 = projectWorldToCamera2D(tri.p0, camera, aspect);
    const s1 = projectWorldToCamera2D(tri.p1, camera, aspect);
    const s2 = projectWorldToCamera2D(tri.p2, camera, aspect);
    if (s0.depth <= 0.1 || s1.depth <= 0.1 || s2.depth <= 0.1) continue;

    // Face normal for shading
    const u = { x: tri.p1.x - tri.p0.x, y: tri.p1.y - tri.p0.y, z: tri.p1.z - tri.p0.z };
    const v = { x: tri.p2.x - tri.p0.x, y: tri.p2.y - tri.p0.y, z: tri.p2.z - tri.p0.z };
    const nx = u.y * v.z - u.z * v.y;
    const ny = u.z * v.x - u.x * v.z;
    const nz = u.x * v.y - u.y * v.x;
    const nLen = Math.hypot(nx, ny, nz) || 1;
    const nDotL = Math.max(0, (nx * lightDir.x + ny * lightDir.y + nz * lightDir.z) / nLen);

    let shade = 1;
    if (!tri.isUnlit) {
      const steps = Math.max(2, artStyle.toonSteps);
      const quantizedNdotL = Math.floor(nDotL * steps) / Math.max(1, steps - 1);
      shade = Math.max(0.38, Math.min(1.35, ambLevel + quantizedNdotL * (keyLight?.intensity ?? 1.0) * 0.72));
    }

    const x0 = s0.x * width;
    const y0 = s0.y * height;
    const x1 = s1.x * width;
    const y1 = s1.y * height;
    const x2 = s2.x * width;
    const y2 = s2.y * height;

    const minX = Math.max(0, Math.floor(Math.min(x0, x1, x2)));
    const maxX = Math.min(width - 1, Math.ceil(Math.max(x0, x1, x2)));
    const minY = Math.max(0, Math.floor(Math.min(y0, y1, y2)));
    const maxY = Math.min(height - 1, Math.ceil(Math.max(y0, y1, y2)));

    const area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
    if (Math.abs(area) < 0.001) continue;

    for (let py = minY; py <= maxY; py++) {
      for (let px = minX; px <= maxX; px++) {
        const w0 = ((x1 - px) * (y2 - py) - (x2 - px) * (y1 - py)) / area;
        const w1 = ((x2 - px) * (y0 - py) - (x0 - px) * (y2 - py)) / area;
        const w2 = 1 - w0 - w1;
        if (w0 < -0.001 || w1 < -0.001 || w2 < -0.001) continue;

        const z = w0 * s0.depth + w1 * s1.depth + w2 * s2.depth;
        const idx = py * width + px;
        if (z < depthBuf[idx]) {
          depthBuf[idx] = z;
          maskBuf[idx] = tri.objectTag;
          let r = tri.color[0] * shade * (lightR / 255);
          let g = tri.color[1] * shade * (lightG / 255);
          let b = tri.color[2] * shade * (lightB / 255);

          if (atmosphere.fogEnabled && atmosphere.fogDensity > 0) {
            const fogAmt = Math.min(0.85, (z / 18) * atmosphere.fogDensity);
            r = r + (fogR - r) * fogAmt;
            g = g + (fogG - g) * fogAmt;
            b = b + (fogB - b) * fogAmt;
          }

          const o = idx * 4;
          rgba[o] = Math.min(255, Math.max(0, r | 0));
          rgba[o + 1] = Math.min(255, Math.max(0, g | 0));
          rgba[o + 2] = Math.min(255, Math.max(0, b | 0));
          rgba[o + 3] = 255;
        }
      }
    }
  }

  // 4. Weather overlay (rain / snow streaks)
  if (atmosphere.weather !== 'none' && atmosphere.weatherIntensity > 0) {
    const count = Math.round(atmosphere.weatherIntensity * 140);
    const isRain = atmosphere.weather === 'rain';
    for (let i = 0; i < count; i++) {
      const rx: number = Math.floor((((Math.sin(i * 91.7) * 43758.5453) % 1 + 1) % 1) * width);
      const ry: number = Math.floor((((Math.sin(i * 37.3) * 19384.213) % 1 + 1) % 1) * height);
      const len = isRain ? 14 : 3;
      for (let d = 0; d < len; d++) {
        const dx = isRain ? Math.floor(d / 4) : 0;
        const wx: number = (rx + dx) % width;
        const wy: number = (ry + d) % height;
        const o = (wy * width + wx) * 4;
        rgba[o] = Math.min(255, rgba[o] + 95);
        rgba[o + 1] = Math.min(255, rgba[o + 1] + 105);
        rgba[o + 2] = Math.min(255, rgba[o + 2] + 120);
      }
    }
  }

  // 5. Apply comic stylization & post-processing
  applyStylizationToRgbaBuffer(rgba, width, height, artStyle, atmosphere, maskBuf);

  return { width, height, rgba };
}

export function renderProjectShotToPng(
  project: Project,
  shotId: string,
  width = 480,
  height = 320
): { pngBytes: Uint8Array; dataUrl: string; rgba: Uint8ClampedArray } | null {
  const shot = project.shots.find((s) => s.id === shotId);
  if (!shot) return null;
  const scene = project.scenes.find((s) => s.id === shot.sceneId);
  if (!scene) return null;
  const state = scene.states.find((st) => st.id === shot.stateId) ?? scene.states[0];
  if (!state) return null;

  const buf = renderSceneStateToRgba(scene, state, project.characters, width, height, {
    cameraId: shot.cameraId,
    artStyleOverride: shot.artStyleOverride,
  });
  const pngBytes = encodeRgbaToPng(buf.rgba, width, height);
  return { pngBytes, dataUrl: pngBytesToDataUrl(pngBytes), rgba: buf.rgba };
}
