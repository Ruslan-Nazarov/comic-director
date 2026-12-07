import * as THREE from 'three';
import type {
  ArtStyleConfig,
  CharacterStageState,
  CharacterTemplate,
  Scene,
  SceneState,
  StageProp,
} from '../core/types';
import { resolveCharacterForScene } from '../characters/consistency';
import { resolveEffectiveCamera } from '../camera/cameraManager';

function createToonGradientTexture(steps: number): THREE.DataTexture {
  const size = Math.max(2, Math.min(8, Math.round(steps)));
  const data = new Uint8Array(size * 4);
  for (let i = 0; i < size; i++) {
    const val = Math.round(((i + 1) / size) * 255);
    data[i * 4] = val;
    data[i * 4 + 1] = val;
    data[i * 4 + 2] = val;
    data[i * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, size, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

function makeMaterial(
  color: string,
  artStyle: ArtStyleConfig,
  gradientMap: THREE.DataTexture,
  isMonochrome: boolean
): THREE.Material {
  const c = new THREE.Color(color);
  if (isMonochrome) {
    const lum = 0.299 * c.r + 0.587 * c.g + 0.114 * c.b;
    c.setRGB(lum, lum, lum);
  }
  return new THREE.MeshToonMaterial({
    color: c,
    gradientMap,
  });
}

function addOutlineShell(
  mesh: THREE.Mesh,
  outlineWidth: number,
  outlineColor: string
): void {
  if (outlineWidth <= 0.1) return;
  const scaleFactor = 1 + Math.min(0.12, outlineWidth * 0.015);
  const outlineMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(outlineColor),
    side: THREE.BackSide,
  });
  const outline = new THREE.Mesh(mesh.geometry, outlineMat);
  outline.scale.setScalar(scaleFactor);
  mesh.add(outline);
}

function degRad(d: number): number {
  return (d * Math.PI) / 180;
}

function buildPropMesh(
  prop: StageProp,
  state: SceneState,
  artStyle: ArtStyleConfig,
  gradMap: THREE.DataTexture,
  isMono: boolean
): THREE.Group | null {
  const ov = state.propOverrides[prop.id];
  const visible = ov ? ov.visible : prop.visible;
  if (!visible) return null;
  const pos = ov ? ov.position : prop.position;
  const rot = ov ? ov.rotation : prop.rotation;
  const scale = ov ? ov.scale : prop.scale;

  const group = new THREE.Group();
  group.name = `prop:${prop.id}`;
  group.userData = { kind: 'prop', propId: prop.id };
  group.position.set(pos.x, pos.y, pos.z);
  group.rotation.set(degRad(rot.x), degRad(rot.y), degRad(rot.z));

  const mainMat = makeMaterial(prop.color, artStyle, gradMap, isMono);
  const secMat = prop.secondaryColor
    ? makeMaterial(prop.secondaryColor, artStyle, gradMap, isMono)
    : mainMat;

  let mainGeo: THREE.BufferGeometry;
  if (prop.geometry === 'cup' || prop.geometry === 'pillar' || prop.geometry === 'tree') {
    mainGeo = new THREE.CylinderGeometry(
      prop.geometry === 'tree' ? 0.15 : 0.45,
      0.45,
      1,
      12
    );
  } else {
    mainGeo = new THREE.BoxGeometry(1, 1, 1);
  }

  const body = new THREE.Mesh(mainGeo, mainMat);
  body.scale.set(scale.x, scale.y, scale.z);
  body.position.set(0, scale.y * 0.5, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  body.userData = { kind: 'prop', propId: prop.id };
  addOutlineShell(body, artStyle.outlineWidth, artStyle.outlineColor);
  group.add(body);

  if (prop.geometry === 'tree') {
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 10), mainMat);
    crown.scale.set(scale.x * 0.65, scale.y * 0.55, scale.z * 0.65);
    crown.position.set(0, scale.y * 0.72, 0);
    crown.userData = { kind: 'prop', propId: prop.id };
    addOutlineShell(crown, artStyle.outlineWidth, artStyle.outlineColor);
    group.add(crown);
  } else if (prop.geometry === 'lamp' || prop.geometry === 'streetlight') {
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.3, 12), secMat);
    shade.scale.set(scale.x * 1.1, scale.y * 0.25, scale.z * 1.1);
    shade.position.set(0, scale.y * 0.92, 0);
    shade.userData = { kind: 'prop', propId: prop.id };
    group.add(shade);
  } else if (prop.geometry === 'chair' || prop.geometry === 'sofa') {
    const back = new THREE.Mesh(new THREE.BoxGeometry(scale.x, scale.y * 0.55, scale.z * 0.22), secMat);
    back.position.set(0, scale.y * 0.72, -scale.z * 0.38);
    back.userData = { kind: 'prop', propId: prop.id };
    addOutlineShell(back, artStyle.outlineWidth, artStyle.outlineColor);
    group.add(back);
  } else if (prop.secondaryColor) {
    const topCap = new THREE.Mesh(new THREE.BoxGeometry(scale.x * 0.72, scale.y * 0.14, scale.z * 0.72), secMat);
    topCap.position.set(0, scale.y * 0.9, 0);
    topCap.userData = { kind: 'prop', propId: prop.id };
    group.add(topCap);
  }

  return group;
}

function buildCharacterGroup(
  charState: CharacterStageState,
  template: CharacterTemplate,
  scene: Scene,
  artStyle: ArtStyleConfig,
  gradMap: THREE.DataTexture,
  isMono: boolean
): THREE.Group {
  const resolved = resolveCharacterForScene(template, scene, charState);
  const hScale = resolved.effectiveHeightCm / 175;
  const sW = template.proportions.shoulderWidth;
  const armL = template.proportions.armLength;
  const legL = template.proportions.legLength;
  const headS = template.proportions.headScale;
  const tThick = template.proportions.torsoThickness;
  const pose = charState.pose;

  const root = new THREE.Group();
  root.name = `char:${charState.characterId}`;
  root.userData = { kind: 'character', characterId: charState.characterId };
  root.position.set(charState.position.x, charState.position.y, charState.position.z);
  root.rotation.set(degRad(charState.rotation.x), degRad(charState.rotation.y), degRad(charState.rotation.z));

  const skinMat = makeMaterial(resolved.effectiveSkinColor, artStyle, gradMap, isMono);
  const hairMat = makeMaterial(resolved.effectiveHairColor, artStyle, gradMap, isMono);
  const priMat = makeMaterial(resolved.effectiveCostume.primaryColor, artStyle, gradMap, isMono);
  const secMat = makeMaterial(resolved.effectiveCostume.secondaryColor, artStyle, gradMap, isMono);
  const accMat = makeMaterial(resolved.effectiveCostume.accentColor, artStyle, gradMap, isMono);

  const attachTag = (obj: THREE.Object3D, joint?: string) => {
    obj.userData = { kind: 'character', characterId: charState.characterId, joint };
  };

  // Pelvis pivot
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 0.9 * legL * hScale, 0);
  pelvis.rotation.set(degRad(pose.pelvis.x), degRad(pose.pelvis.y), degRad(pose.pelvis.z));
  attachTag(pelvis, 'pelvis');
  root.add(pelvis);

  const pelvisMesh = new THREE.Mesh(new THREE.BoxGeometry(0.32 * sW, 0.16, 0.2 * tThick), secMat);
  pelvisMesh.castShadow = true;
  attachTag(pelvisMesh, 'pelvis');
  addOutlineShell(pelvisMesh, artStyle.outlineWidth, artStyle.outlineColor);
  pelvis.add(pelvisMesh);

  // Legs
  const legs = [
    { side: -1, thigh: pose.leftThigh, shin: pose.leftShin, foot: pose.leftFoot, name: 'left' },
    { side: 1, thigh: pose.rightThigh, shin: pose.rightShin, foot: pose.rightFoot, name: 'right' },
  ];
  for (const leg of legs) {
    const thighGroup = new THREE.Group();
    thighGroup.position.set(leg.side * 0.11 * sW, -0.05, 0);
    thighGroup.rotation.set(degRad(leg.thigh.x), degRad(leg.thigh.y), degRad(leg.thigh.z));
    pelvis.add(thighGroup);

    const thighMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.058, 0.42 * legL * hScale, 10), secMat);
    thighMesh.position.set(0, -0.21 * legL * hScale, 0);
    thighMesh.castShadow = true;
    attachTag(thighMesh, `${leg.name}Thigh`);
    addOutlineShell(thighMesh, artStyle.outlineWidth, artStyle.outlineColor);
    thighGroup.add(thighMesh);

    const shinGroup = new THREE.Group();
    shinGroup.position.set(0, -0.42 * legL * hScale, 0);
    shinGroup.rotation.set(degRad(leg.shin.x), degRad(leg.shin.y), degRad(leg.shin.z));
    thighGroup.add(shinGroup);

    const shinMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.045, 0.4 * legL * hScale, 10), secMat);
    shinMesh.position.set(0, -0.2 * legL * hScale, 0);
    shinMesh.castShadow = true;
    attachTag(shinMesh, `${leg.name}Shin`);
    addOutlineShell(shinMesh, artStyle.outlineWidth, artStyle.outlineColor);
    shinGroup.add(shinMesh);

    const footMesh = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.22), new THREE.MeshToonMaterial({ color: 0x18181b, gradientMap: gradMap }));
    footMesh.position.set(0, -0.42 * legL * hScale, 0.04);
    footMesh.rotation.set(degRad(leg.foot.x), degRad(leg.foot.y), degRad(leg.foot.z));
    attachTag(footMesh, `${leg.name}Foot`);
    shinGroup.add(footMesh);
  }

  // Spine + Chest
  const spineGroup = new THREE.Group();
  spineGroup.position.set(0, 0.08, 0);
  spineGroup.rotation.set(degRad(pose.spine.x), degRad(pose.spine.y), degRad(pose.spine.z));
  pelvis.add(spineGroup);

  const chestGroup = new THREE.Group();
  chestGroup.position.set(0, 0.22 * hScale, 0);
  chestGroup.rotation.set(degRad(pose.chest.x), degRad(pose.chest.y), degRad(pose.chest.z));
  spineGroup.add(chestGroup);

  const torsoMesh = new THREE.Mesh(new THREE.BoxGeometry(0.36 * sW, 0.48 * hScale, 0.22 * tThick), priMat);
  torsoMesh.position.set(0, 0.02 * hScale, 0);
  torsoMesh.castShadow = true;
  attachTag(torsoMesh, 'chest');
  addOutlineShell(torsoMesh, artStyle.outlineWidth, artStyle.outlineColor);
  chestGroup.add(torsoMesh);

  const accentMesh = new THREE.Mesh(new THREE.BoxGeometry(0.22 * sW, 0.18 * hScale, 0.24 * tThick), accMat);
  accentMesh.position.set(0, 0.14 * hScale, 0);
  attachTag(accentMesh, 'chest');
  chestGroup.add(accentMesh);

  // Arms
  const arms = [
    { side: -1, upper: pose.leftUpperArm, lower: pose.leftLowerArm, hand: pose.leftHand, name: 'left' },
    { side: 1, upper: pose.rightUpperArm, lower: pose.rightLowerArm, hand: pose.rightHand, name: 'right' },
  ];
  for (const arm of arms) {
    const upperGroup = new THREE.Group();
    upperGroup.position.set(arm.side * 0.23 * sW, 0.2 * hScale, 0);
    upperGroup.rotation.set(degRad(arm.upper.x), degRad(arm.upper.y), degRad(arm.upper.z));
    chestGroup.add(upperGroup);

    const upperMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.044, 0.28 * armL * hScale, 10), priMat);
    upperMesh.position.set(0, -0.14 * armL * hScale, 0);
    upperMesh.castShadow = true;
    attachTag(upperMesh, `${arm.name}UpperArm`);
    addOutlineShell(upperMesh, artStyle.outlineWidth, artStyle.outlineColor);
    upperGroup.add(upperMesh);

    const lowerGroup = new THREE.Group();
    lowerGroup.position.set(0, -0.28 * armL * hScale, 0);
    lowerGroup.rotation.set(degRad(arm.lower.x), degRad(arm.lower.y), degRad(arm.lower.z));
    upperGroup.add(lowerGroup);

    const lowerMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.043, 0.036, 0.26 * armL * hScale, 10), priMat);
    lowerMesh.position.set(0, -0.13 * armL * hScale, 0);
    lowerMesh.castShadow = true;
    attachTag(lowerMesh, `${arm.name}LowerArm`);
    addOutlineShell(lowerMesh, artStyle.outlineWidth, artStyle.outlineColor);
    lowerGroup.add(lowerMesh);

    const handMesh = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), skinMat);
    handMesh.position.set(0, -0.28 * armL * hScale, 0);
    handMesh.rotation.set(degRad(arm.hand.x), degRad(arm.hand.y), degRad(arm.hand.z));
    attachTag(handMesh, `${arm.name}Hand`);
    lowerGroup.add(handMesh);
  }

  // Neck + Head + Facial Expression
  const neckGroup = new THREE.Group();
  neckGroup.position.set(0, 0.28 * hScale, 0);
  neckGroup.rotation.set(degRad(pose.neck.x), degRad(pose.neck.y), degRad(pose.neck.z));
  chestGroup.add(neckGroup);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.15 * headS, 0);
  headGroup.rotation.set(degRad(pose.head.x), degRad(pose.head.y), degRad(pose.head.z));
  neckGroup.add(headGroup);

  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.135 * headS, 16, 14), skinMat);
  headMesh.scale.set(0.92, 1.08, 0.96);
  headMesh.castShadow = true;
  attachTag(headMesh, 'head');
  addOutlineShell(headMesh, artStyle.outlineWidth, artStyle.outlineColor);
  headGroup.add(headMesh);

  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.145 * headS, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
  hairCap.position.set(0, 0.02 * headS, -0.01 * headS);
  attachTag(hairCap, 'head');
  addOutlineShell(hairCap, artStyle.outlineWidth, artStyle.outlineColor);
  headGroup.add(hairCap);

  // Eyes & Mouth
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  const eyeScaleY = Math.max(0.15, charState.expression.eyeOpenLeft);
  const eyeLeft = new THREE.Mesh(new THREE.SphereGeometry(0.018 * headS, 8, 8), eyeMat);
  eyeLeft.scale.set(1, eyeScaleY, 0.5);
  eyeLeft.position.set((-0.045 + charState.expression.pupilLookX * 0.012) * headS, 0.02 * headS, 0.122 * headS);
  headGroup.add(eyeLeft);

  const eyeRight = new THREE.Mesh(new THREE.SphereGeometry(0.018 * headS, 8, 8), eyeMat);
  eyeRight.scale.set(1, Math.max(0.15, charState.expression.eyeOpenRight), 0.5);
  eyeRight.position.set((0.045 + charState.expression.pupilLookX * 0.012) * headS, 0.02 * headS, 0.122 * headS);
  headGroup.add(eyeRight);

  const mouthMat = new THREE.MeshBasicMaterial({
    color: charState.expression.mouthSmile > 0.25 ? 0xbe123c : 0x3f1d1d,
  });
  const mouthMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.06 * headS, (0.014 + charState.expression.mouthOpen * 0.038) * headS, 0.015),
    mouthMat
  );
  mouthMesh.position.set(0, -0.055 * headS, 0.122 * headS);
  mouthMesh.rotation.z = charState.expression.mouthSmile * 0.18;
  headGroup.add(mouthMesh);

  return root;
}

export function populateThreeScene(
  threeScene: THREE.Scene,
  scene: Scene,
  state: SceneState,
  characters: CharacterTemplate[]
): void {
  while (threeScene.children.length > 0) {
    threeScene.remove(threeScene.children[0]);
  }

  const artStyle = state.artStyle;
  const isMono =
    artStyle.styleId === 'bw-manga' ||
    artStyle.styleId === 'noir' ||
    artStyle.styleId === 'minimal-line' ||
    artStyle.styleId === 'pencil-sketch';
  const gradMap = createToonGradientTexture(artStyle.toonSteps);

  threeScene.background = new THREE.Color(state.atmosphere.skyColor);
  if (state.atmosphere.fogEnabled) {
    threeScene.fog = new THREE.FogExp2(
      state.atmosphere.fogColor,
      state.atmosphere.fogDensity * 0.08
    );
  } else {
    threeScene.fog = null;
  }

  // Room Floor & Back Wall
  const rw = scene.roomDimensions.x;
  const rh = scene.roomDimensions.y;
  const rd = scene.roomDimensions.z;
  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(rw, 0.1, rd),
    makeMaterial(scene.floorColor, artStyle, gradMap, isMono)
  );
  floor.position.set(0, -0.05, 0);
  floor.receiveShadow = true;
  threeScene.add(floor);

  const backWall = new THREE.Mesh(
    new THREE.BoxGeometry(rw, rh, 0.15),
    makeMaterial(scene.wallColor, artStyle, gradMap, isMono)
  );
  backWall.position.set(0, rh * 0.5, -rd * 0.5);
  backWall.receiveShadow = true;
  threeScene.add(backWall);

  // Grid helper
  const grid = new THREE.GridHelper(Math.max(rw, rd), Math.max(8, Math.round(rw)), 0x64748b, 0x334155);
  grid.position.y = 0.002;
  threeScene.add(grid);

  // Lights
  for (const light of state.lights) {
    if (!light.enabled) continue;
    const c = new THREE.Color(light.color);
    if (light.type === 'ambient') {
      threeScene.add(new THREE.AmbientLight(c, light.intensity));
    } else if (light.type === 'directional') {
      const dl = new THREE.DirectionalLight(c, light.intensity);
      dl.position.set(light.position.x, light.position.y, light.position.z);
      dl.target.position.set(light.target.x, light.target.y, light.target.z);
      dl.castShadow = light.castShadow;
      threeScene.add(dl);
      threeScene.add(dl.target);
    } else if (light.type === 'point') {
      const pl = new THREE.PointLight(c, light.intensity, 18);
      pl.position.set(light.position.x, light.position.y, light.position.z);
      threeScene.add(pl);
    } else if (light.type === 'spot') {
      const sl = new THREE.SpotLight(c, light.intensity, 24, degRad(light.angleDeg ?? 45));
      sl.position.set(light.position.x, light.position.y, light.position.z);
      sl.target.position.set(light.target.x, light.target.y, light.target.z);
      threeScene.add(sl);
      threeScene.add(sl.target);
    }
  }

  // Props
  for (const prop of scene.props) {
    const mesh = buildPropMesh(prop, state, artStyle, gradMap, isMono);
    if (mesh) threeScene.add(mesh);
  }

  // Characters
  for (const cs of state.characters) {
    const tpl = characters.find((c) => c.id === cs.characterId);
    if (!tpl) continue;
    threeScene.add(buildCharacterGroup(cs, tpl, scene, artStyle, gradMap, isMono));
  }

  // Weather particles (rain / snow)
  if (state.atmosphere.weather !== 'none' && state.atmosphere.weatherIntensity > 0) {
    const count = Math.round(state.atmosphere.weatherIntensity * 300);
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (((Math.sin(i * 19.3) * 1000) % 1 + 1) % 1 - 0.5) * rw;
      positions[i * 3 + 1] = (((Math.sin(i * 47.1) * 1000) % 1 + 1) % 1) * rh;
      positions[i * 3 + 2] = (((Math.sin(i * 83.7) * 1000) % 1 + 1) % 1 - 0.5) * rd;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const pMat = new THREE.PointsMaterial({
      color: state.atmosphere.weather === 'rain' ? 0x93c5fd : 0xf8fafc,
      size: state.atmosphere.weather === 'rain' ? 0.08 : 0.12,
    });
    threeScene.add(new THREE.Points(pGeo, pMat));
  }
}

export function buildThreeCamera(
  state: SceneState,
  aspect: number,
  cameraId?: string
): THREE.PerspectiveCamera | THREE.OrthographicCamera {
  const rawCam =
    state.cameras.find((c) => c.id === (cameraId ?? state.activeCameraId)) ??
    state.cameras[0];
  const camCfg = resolveEffectiveCamera(rawCam, state.characters);
  let cam: THREE.PerspectiveCamera | THREE.OrthographicCamera;
  if (camCfg.projection === 'orthographic') {
    const halfH = camCfg.orthoSize * 0.5;
    const halfW = halfH * aspect;
    cam = new THREE.OrthographicCamera(-halfW, halfW, halfH, -halfH, 0.1, 100);
  } else {
    cam = new THREE.PerspectiveCamera(camCfg.fovDeg, aspect, 0.1, 100);
  }
  cam.position.set(camCfg.position.x, camCfg.position.y, camCfg.position.z);
  cam.lookAt(camCfg.target.x, camCfg.target.y, camCfg.target.z);
  if (camCfg.rollDeg !== 0) {
    cam.rotateZ(degRad(camCfg.rollDeg));
  }
  cam.updateProjectionMatrix();
  return cam;
}
