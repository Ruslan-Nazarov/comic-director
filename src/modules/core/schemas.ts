import { z } from 'zod';

export const CURRENT_SCHEMA_VERSION = 2;

export const Vec3Schema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
  z: z.number().finite(),
});

export const Point2DSchema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
});

export const SkeletonPoseSchema = z.record(z.string(), Vec3Schema);

export const FacialExpressionSchema = z.object({
  presetId: z.string(),
  intensity: z.number().min(0).max(1),
  asymmetry: z.number().min(-1).max(1),
  browLiftLeft: z.number().min(-1).max(1),
  browLiftRight: z.number().min(-1).max(1),
  eyeOpenLeft: z.number().min(0).max(1),
  eyeOpenRight: z.number().min(0).max(1),
  pupilLookX: z.number().min(-1).max(1),
  pupilLookY: z.number().min(-1).max(1),
  mouthSmile: z.number().min(-1).max(1),
  mouthOpen: z.number().min(0).max(1),
  jawDrop: z.number().min(0).max(1),
});

export const ProjectMetadataSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  subtitle: z.string().default(''),
  author: z.string().default('Режиссёр'),
  createdAt: z.string(),
  updatedAt: z.string(),
  schemaVersion: z.number().int().min(1),
  language: z.enum(['ru', 'en']).default('ru'),
});

export const CharacterTemplateSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  role: z.string().default(''),
  bio: z.string().default(''),
  renderKind: z.enum(['3d-procedural', '3d-vrm', '2d-layered']).default('3d-procedural'),
  externalModelAssetId: z.string().optional(),
  gender: z.enum(['female', 'male', 'neutral']),
  ageGroup: z.enum(['child', 'teen', 'young', 'adult', 'elder']),
  build: z.enum(['slim', 'average', 'athletic', 'heavy']),
  proportions: z.object({
    heightCm: z.number().min(100).max(250),
    headScale: z.number().min(0.5).max(2),
    shoulderWidth: z.number().min(0.5).max(2),
    armLength: z.number().min(0.5).max(2),
    legLength: z.number().min(0.5).max(2),
    torsoThickness: z.number().min(0.5).max(2),
  }),
  face: z.object({
    faceShape: z.enum(['oval', 'square', 'round', 'angular', 'heart']),
    eyeStyle: z.enum(['expressive', 'sharp', 'gentle', 'anime', 'narrow']),
    noseStyle: z.enum(['straight', 'button', 'aquiline', 'broad']),
    mouthStyle: z.enum(['balanced', 'full', 'thin', 'wide']),
    earStyle: z.enum(['normal', 'pointed', 'small']),
    hairStyle: z.enum(['short', 'bob', 'long', 'ponytail', 'spiky', 'curly', 'bald', 'undercut']),
    distinctiveFeature: z.enum(['none', 'scar', 'freckles', 'mole', 'eyepatch', 'tattoo']),
  }),
  skinColor: z.string(),
  hairColor: z.string(),
  eyeColor: z.string(),
  palette: z.array(z.string()),
  costumes: z.array(z.any()),
  defaultCostumeId: z.string(),
  layers2d: z.array(z.any()).default([]),
  defaultPoseId: z.string().default('pose_idle_stand'),
  tags: z.array(z.string()).default([]),
  isUserTemplate: z.boolean().default(false),
});

export const ProjectSchema = z.object({
  metadata: ProjectMetadataSchema,
  storylines: z.array(z.any()),
  chapters: z.array(z.any()),
  scenes: z.array(z.any()),
  characters: z.array(CharacterTemplateSchema),
  scriptBlocks: z.array(z.any()),
  scriptVersions: z.array(z.any()).default([]),
  shots: z.array(z.any()),
  pages: z.array(z.any()),
  animatic: z.object({
    fps: z.number().min(1).max(60),
    resolutionWidth: z.number().int().min(160),
    resolutionHeight: z.number().int().min(120),
    audioClips: z.array(z.any()).default([]),
  }),
  publication: z.object({
    title: z.string(),
    author: z.string(),
    language: z.enum(['ru', 'en']),
    readingDirection: z.enum(['ltr', 'rtl']),
    dpi: z.number().int().min(72).max(1200),
    quality: z.number().int().min(1).max(100),
    bleedMm: z.number().min(0),
    marginMm: z.number().min(0),
    colorProfile: z.enum(['sRGB', 'CMYK-simulated', 'Grayscale']),
    embedFonts: z.boolean(),
    includeTrimMarks: z.boolean(),
  }),
  aiSettings: z.object({
    provider: z.enum(['offline-director', 'test-mock', 'openai-compatible', 'local-ollama']),
    endpointUrl: z.string(),
    modelName: z.string(),
    imageModelName: z.string(),
    hasApiKey: z.boolean(),
    externalApiConsent: z.boolean(),
  }),
  savedPoses: z.array(z.any()).default([]),
  savedLightingSchemes: z.array(z.any()).default([]),
  savedArtStyles: z.array(z.any()).default([]),
  favoriteAssetIds: z.array(z.string()).default([]),
});

export function validateProject(raw: unknown): { ok: true; data: z.infer<typeof ProjectSchema> } | { ok: false; error: string } {
  const result = ProjectSchema.safeParse(raw);
  if (result.success) {
    return { ok: true, data: result.data };
  }
  const issues = result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
  return { ok: false, error: issues };
}
