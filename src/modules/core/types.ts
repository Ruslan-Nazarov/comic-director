export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Point2D {
  x: number;
  y: number;
}

export type LanguageCode = 'ru' | 'en';
export type ThemeMode = 'dark' | 'light';
export type ReadingDirection = 'ltr' | 'rtl';

export type WorkspaceMode =
  | 'story'
  | 'characters'
  | 'stage'
  | 'camera'
  | 'storyboard'
  | 'pages'
  | 'publish';

export type JointId =
  | 'pelvis'
  | 'spine'
  | 'chest'
  | 'neck'
  | 'head'
  | 'leftShoulder'
  | 'leftUpperArm'
  | 'leftLowerArm'
  | 'leftHand'
  | 'leftFingers'
  | 'rightShoulder'
  | 'rightUpperArm'
  | 'rightLowerArm'
  | 'rightHand'
  | 'rightFingers'
  | 'leftThigh'
  | 'leftShin'
  | 'leftFoot'
  | 'rightThigh'
  | 'rightShin'
  | 'rightFoot';

export type SkeletonPose = Record<JointId, Vec3>;

export type EmotionPresetId =
  | 'neutral'
  | 'smile'
  | 'laugh'
  | 'anger'
  | 'rage'
  | 'surprise'
  | 'shock'
  | 'fear'
  | 'sadness'
  | 'cry'
  | 'embarrassed'
  | 'tired'
  | 'contempt'
  | 'thoughtful'
  | 'smirk'
  | 'pain';

export interface FacialExpression {
  presetId: EmotionPresetId;
  intensity: number; // 0..1
  asymmetry: number; // -1..1
  browLiftLeft: number; // -1..1
  browLiftRight: number; // -1..1
  eyeOpenLeft: number; // 0..1
  eyeOpenRight: number; // 0..1
  pupilLookX: number; // -1..1
  pupilLookY: number; // -1..1
  mouthSmile: number; // -1..1
  mouthOpen: number; // 0..1
  jawDrop: number; // 0..1
}

export type CharacterGender = 'female' | 'male' | 'neutral';
export type CharacterAgeGroup = 'child' | 'teen' | 'young' | 'adult' | 'elder';
export type CharacterBodyBuild = 'slim' | 'average' | 'athletic' | 'heavy';
export type CharacterRenderKind = '3d-procedural' | '3d-vrm' | '2d-layered';

export interface CharacterProportions {
  heightCm: number; // 120..220
  headScale: number; // 0.7..1.4
  shoulderWidth: number; // 0.7..1.4
  armLength: number; // 0.8..1.25
  legLength: number; // 0.8..1.25
  torsoThickness: number; // 0.7..1.4
}

export interface CharacterFaceFeatures {
  faceShape: 'oval' | 'square' | 'round' | 'angular' | 'heart';
  eyeStyle: 'expressive' | 'sharp' | 'gentle' | 'anime' | 'narrow';
  noseStyle: 'straight' | 'button' | 'aquiline' | 'broad';
  mouthStyle: 'balanced' | 'full' | 'thin' | 'wide';
  earStyle: 'normal' | 'pointed' | 'small';
  hairStyle: 'short' | 'bob' | 'long' | 'ponytail' | 'spiky' | 'curly' | 'bald' | 'undercut';
  distinctiveFeature: 'none' | 'scar' | 'freckles' | 'mole' | 'eyepatch' | 'tattoo';
}

export interface CostumePreset {
  id: string;
  name: string;
  topType: 'jacket' | 'coat' | 'shirt' | 'hoodie' | 'armor' | 'dress' | 'suit' | 'tshirt';
  bottomType: 'pants' | 'skirt' | 'shorts' | 'boots_pants' | 'armor_greaves';
  footwearType: 'sneakers' | 'boots' | 'shoes' | 'sandals';
  accessories: Array<'glasses' | 'hat' | 'scarf' | 'bag' | 'gloves' | 'cape' | 'headphones'>;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
}

export interface Character2DLayer {
  id: string;
  name: string;
  variantAngle: 'front' | 'three-quarter' | 'side' | 'back';
  emotionTag: EmotionPresetId;
  pivot: Point2D;
  offset: Point2D;
  scale: Point2D;
  dataUrl: string;
}

export interface CharacterTemplate {
  id: string;
  name: string;
  role: string;
  bio: string;
  renderKind: CharacterRenderKind;
  externalModelAssetId?: string;
  gender: CharacterGender;
  ageGroup: CharacterAgeGroup;
  build: CharacterBodyBuild;
  proportions: CharacterProportions;
  face: CharacterFaceFeatures;
  skinColor: string;
  hairColor: string;
  eyeColor: string;
  palette: string[];
  costumes: CostumePreset[];
  defaultCostumeId: string;
  layers2d: Character2DLayer[];
  defaultPoseId: string;
  tags: string[];
  isUserTemplate: boolean;
}

export interface SceneCharacterOverride {
  characterId: string;
  costumeId?: string;
  scaleOverride?: number;
  skinColorOverride?: string;
  hairColorOverride?: string;
  visibleInScene: boolean;
}

export interface CharacterStageState {
  characterId: string;
  position: Vec3;
  rotation: Vec3;
  costumeId: string;
  poseId?: string;
  pose: SkeletonPose;
  ikTargets?: {
    leftHand?: Vec3;
    rightHand?: Vec3;
    leftFoot?: Vec3;
    rightFoot?: Vec3;
  };
  feetGrounded: boolean;
  lookAtTarget?: Vec3;
  attachedPropId?: string;
  attachedHand?: 'left' | 'right';
  expression: FacialExpression;
  gestureNote?: string;
}

export type StagePlaneLayer = 'foreground' | 'midground' | 'background';

export type PropGeometryKind =
  | 'box'
  | 'desk'
  | 'chair'
  | 'sofa'
  | 'lamp'
  | 'bed'
  | 'bookshelf'
  | 'door'
  | 'window'
  | 'stairs'
  | 'table'
  | 'monitor'
  | 'cup'
  | 'book'
  | 'tree'
  | 'streetlight'
  | 'car'
  | 'pillar'
  | 'wall'
  | 'floor'
  | 'crate'
  | 'weapon'
  | 'custom-mesh'
  | 'image-plane';

export interface StageProp {
  id: string;
  name: string;
  assetId?: string;
  geometry: PropGeometryKind;
  position: Vec3;
  rotation: Vec3;
  scale: Vec3;
  color: string;
  secondaryColor?: string;
  materialRoughness: number;
  materialMetalness: number;
  layer: StagePlaneLayer;
  groupId?: string;
  snapToGrid: boolean;
  locked: boolean;
  visible: boolean;
  externalAssetUrl?: string;
}

export type ShotFraming = 'wide' | 'medium' | 'close-up' | 'extreme-close-up';
export type CameraAnglePreset =
  | 'eye-level'
  | 'high'
  | 'low'
  | 'side'
  | 'over-the-shoulder'
  | 'pov';
export type CompositionGuide = 'none' | 'thirds' | 'golden' | 'diagonals' | 'center';

export interface CameraConfig {
  id: string;
  name: string;
  position: Vec3;
  target: Vec3;
  rollDeg: number; // Dutch angle
  focalLengthMm: number; // 18..135mm
  fovDeg: number; // derived or explicit
  projection: 'perspective' | 'orthographic';
  orthoSize: number;
  framing: ShotFraming;
  anglePreset: CameraAnglePreset;
  dofEnabled: boolean;
  focusDistance: number;
  aperture: number;
  guide: CompositionGuide;
  attachedCharacterId?: string;
}

export type LightType = 'directional' | 'point' | 'spot' | 'ambient';

export interface SceneLight {
  id: string;
  name: string;
  type: LightType;
  color: string;
  intensity: number;
  position: Vec3;
  target: Vec3;
  castShadow: boolean;
  angleDeg?: number;
  enabled: boolean;
}

export type TimeOfDayPreset =
  | 'morning'
  | 'day'
  | 'golden-hour'
  | 'sunset'
  | 'night'
  | 'studio'
  | 'noir'
  | 'neon';

export interface AtmosphereSettings {
  timeOfDay: TimeOfDayPreset;
  skyColor: string;
  horizonColor: string;
  fogEnabled: boolean;
  fogColor: string;
  fogDensity: number; // 0..1
  weather: 'none' | 'rain' | 'snow' | 'smoke' | 'dust';
  weatherIntensity: number; // 0..1
  rimLightEnabled: boolean;
  rimLightColor: string;
  silhouetteMode: boolean;
  motionBlur: number; // 0..1
  vignette: number; // 0..1
  filmGrain: number; // 0..1
  contrast: number; // 0.5..2
  saturation: number; // 0..2
  colorTemperature: number; // -1..1 (cool..warm)
}

export type ArtStyleId =
  | 'classic-color'
  | 'bw-manga'
  | 'ligne-claire'
  | 'american-superhero'
  | 'noir'
  | 'watercolor'
  | 'retro-halftone'
  | 'minimal-line'
  | 'pencil-sketch'
  | 'custom';

export interface ArtStyleConfig {
  styleId: ArtStyleId;
  name: string;
  toonSteps: number; // 2..6
  outlineWidth: number; // 0..6
  outlineColor: string;
  colorQuantization: number; // 0 (off) or 2..32
  halftoneEnabled: boolean;
  halftoneMode: 'dots' | 'lines';
  halftoneScale: number; // 0.5..3
  crossHatchEnabled: boolean;
  crossHatchDensity: number; // 0..1
  paperTexture: 'none' | 'newsprint' | 'watercolor' | 'sketchpad' | 'manga-tone';
  paperOpacity: number; // 0..1
  characterStyleOverride?: {
    outlineWidth?: number;
    toonSteps?: number;
    saturation?: number;
  };
  environmentStyleOverride?: {
    outlineWidth?: number;
    toonSteps?: number;
    saturation?: number;
  };
}

export interface SceneState {
  id: string;
  name: string;
  order: number;
  parentStateId?: string;
  branchName?: string;
  durationSec: number;
  transition: 'cut' | 'fade' | 'dissolve';
  characters: CharacterStageState[];
  propOverrides: Record<string, { position: Vec3; rotation: Vec3; scale: Vec3; visible: boolean }>;
  activeCameraId: string;
  cameras: CameraConfig[];
  lights: SceneLight[];
  atmosphere: AtmosphereSettings;
  artStyle: ArtStyleConfig;
  linkedScriptBlockIds: string[];
  directorNote: string;
  animaticPanZoom?: {
    startZoom: number;
    endZoom: number;
    startOffset: Point2D;
    endOffset: Point2D;
  };
}

export interface Scene {
  id: string;
  chapterId: string;
  title: string;
  locationName: string;
  locationAssetId?: string;
  description: string;
  floorColor: string;
  wallColor: string;
  roomDimensions: Vec3; // width, height, depth
  props: StageProp[];
  characterOverrides: SceneCharacterOverride[];
  states: SceneState[];
  alternativeBranches: string[];
  storylineId: string;
}

export type ScriptBlockType = 'heading' | 'action' | 'dialogue' | 'sfx' | 'note';

export interface ScriptBlock {
  id: string;
  sceneId: string;
  type: ScriptBlockType;
  characterId?: string;
  text: string;
  linkedStateId?: string;
  order: number;
}

export interface ScriptVersionSnapshot {
  id: string;
  timestamp: string;
  label: string;
  blocks: ScriptBlock[];
}

export interface Chapter {
  id: string;
  title: string;
  order: number;
  summary: string;
  sceneIds: string[];
}

export interface Storyline {
  id: string;
  name: string;
  color: string;
  description: string;
}

export type RetouchBlendMode = 'normal' | 'multiply' | 'screen' | 'overlay';

export interface RetouchStroke {
  id: string;
  tool: 'brush' | 'pencil' | 'eraser' | 'line' | 'bezier' | 'rect' | 'ellipse' | 'fill' | 'text';
  color: string;
  size: number;
  opacity: number;
  points: Point2D[];
  text?: string;
  fontSize?: number;
}

export interface RetouchLayer {
  id: string;
  name: string;
  visible: boolean;
  opacity: number; // 0..1
  blendMode: RetouchBlendMode;
  maskedToPanel: boolean;
  strokes: RetouchStroke[];
  importedImageDataUrl?: string;
  importedSvg?: string;
  offset: Point2D;
  scale: Point2D;
}

export interface ShotVariant {
  id: string;
  name: string;
  cameraId: string;
  artStyleOverride?: ArtStyleConfig;
}

export interface Shot {
  id: string;
  title: string;
  sceneId: string;
  stateId: string;
  cameraId: string;
  variantId?: string;
  variants: ShotVariant[];
  artStyleOverride?: ArtStyleConfig;
  durationSec: number;
  storylineId?: string;
  order: number;
  retouchLayers: RetouchLayer[];
  cachedPreviewDataUrl?: string;
  lastRenderedAt?: string;
  audioCueIds: string[];
}

export type BubbleType =
  | 'speech'
  | 'thought'
  | 'whisper'
  | 'scream'
  | 'phone'
  | 'caption'
  | 'sfx';

export interface BubbleTypography {
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  color: string;
  backgroundColor: string;
  borderColor: string;
  borderWidth: number;
  bold: boolean;
  italic: boolean;
  align: 'left' | 'center' | 'right';
  letterSpacing: number;
  outlineColor?: string;
  outlineWidth?: number;
}

export interface LetteringBubble {
  id: string;
  panelId: string;
  type: BubbleType;
  text: string;
  x: number; // normalized 0..1 relative to page or panel? relative to page 0..1
  y: number;
  width: number;
  height: number;
  rotationDeg: number;
  tailTarget?: Point2D; // normalized 0..1 on page
  tailEnabled: boolean;
  linkedCharacterId?: string;
  readingOrder: number;
  typography: BubbleTypography;
}

export interface ComicPanel {
  id: string;
  shotId?: string;
  x: number; // normalized 0..1 on page
  y: number;
  width: number;
  height: number;
  shape: 'rect' | 'diagonal' | 'polygon';
  vertices: Point2D[]; // normalized 0..1 inside panel box
  borderWidth: number;
  borderColor: string;
  backgroundColor: string;
  zIndex: number;
  popOutEnabled: boolean;
  cropZoom: number;
  cropOffset: Point2D;
  fullBleed: boolean;
}

export type PageFormatId = 'A4' | 'A5' | 'Letter' | 'Webtoon' | 'Custom';

export interface ComicPage {
  id: string;
  chapterId: string;
  pageNumber: number;
  title: string;
  format: PageFormatId;
  widthPx: number;
  heightPx: number;
  dpi: number;
  marginPx: number;
  gutterPx: number;
  bleedPx: number;
  backgroundColor: string;
  isSpread: boolean;
  templateId?: string;
  panels: ComicPanel[];
  bubbles: LetteringBubble[];
}

export interface AudioClip {
  id: string;
  name: string;
  trackType: 'music' | 'sfx' | 'voice';
  assetId?: string;
  startSec: number;
  durationSec: number;
  volume: number; // 0..1
  dataUrl?: string;
}

export interface AnimaticConfig {
  fps: number;
  resolutionWidth: number;
  resolutionHeight: number;
  audioClips: AudioClip[];
}

export interface PublicationSettings {
  title: string;
  author: string;
  language: LanguageCode;
  readingDirection: ReadingDirection;
  dpi: number;
  quality: number; // 1..100
  bleedMm: number;
  marginMm: number;
  colorProfile: 'sRGB' | 'CMYK-simulated' | 'Grayscale';
  embedFonts: boolean;
  includeTrimMarks: boolean;
}

export interface AISettings {
  provider: 'offline-director' | 'test-mock' | 'openai-compatible' | 'local-ollama';
  endpointUrl: string;
  modelName: string;
  imageModelName: string;
  hasApiKey: boolean;
  externalApiConsent: boolean;
}

export interface ProjectMetadata {
  id: string;
  title: string;
  subtitle: string;
  author: string;
  createdAt: string;
  updatedAt: string;
  schemaVersion: number;
  language: LanguageCode;
}

export interface Project {
  metadata: ProjectMetadata;
  storylines: Storyline[];
  chapters: Chapter[];
  scenes: Scene[];
  characters: CharacterTemplate[];
  scriptBlocks: ScriptBlock[];
  scriptVersions: ScriptVersionSnapshot[];
  shots: Shot[];
  pages: ComicPage[];
  animatic: AnimaticConfig;
  publication: PublicationSettings;
  aiSettings: AISettings;
  savedPoses: Array<{ id: string; name: string; category: string; pose: SkeletonPose; tags: string[] }>;
  savedLightingSchemes: Array<{ id: string; name: string; lights: SceneLight[]; atmosphere: AtmosphereSettings }>;
  savedArtStyles: ArtStyleConfig[];
  favoriteAssetIds: string[];
}
