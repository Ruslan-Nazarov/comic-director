import { zipSync, unzipSync, strToU8, strFromU8 } from 'fflate';
import type { Project } from '../core/types';
import { CURRENT_SCHEMA_VERSION, validateProject } from '../core/schemas';
import { nowIso } from '../core/ids';

export interface PortableAssetEntry {
  id: string;
  filename: string;
  mimeType: string;
  checksum: string;
  bytes: Uint8Array;
}

export interface PortableManifest {
  format: 'comicproj-portable';
  formatVersion: number;
  schemaVersion: number;
  projectId: string;
  title: string;
  exportedAt: string;
  projectChecksum: string;
  assets: Array<{
    id: string;
    filename: string;
    mimeType: string;
    checksum: string;
    sizeBytes: number;
  }>;
}

export function computeFnv1aHex(bytes: Uint8Array): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < bytes.length; i++) {
    hash ^= bytes[i];
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

/**
 * Migrates older project schema versions (e.g. v1) cleanly up to CURRENT_SCHEMA_VERSION (v2).
 */
export function migrateProjectSchema(raw: unknown): {
  project: Project | null;
  migratedFrom?: number;
  warnings: string[];
  error?: string;
} {
  const warnings: string[] = [];
  if (!raw || typeof raw !== 'object') {
    return { project: null, warnings, error: 'Повреждённая структура проекта (не объект JSON).' };
  }

  const clone = JSON.parse(JSON.stringify(raw)) as Record<string, unknown>;
  const meta = (clone.metadata ?? {}) as Record<string, unknown>;
  const version = typeof meta.schemaVersion === 'number' ? meta.schemaVersion : 1;

  if (version < 2) {
    meta.schemaVersion = CURRENT_SCHEMA_VERSION;
    if (!meta.language) meta.language = 'ru';
    if (!meta.subtitle) meta.subtitle = '';
    clone.metadata = meta;
    if (!Array.isArray(clone.scriptVersions)) clone.scriptVersions = [];
    if (!Array.isArray(clone.savedPoses)) clone.savedPoses = [];
    if (!Array.isArray(clone.savedLightingSchemes)) clone.savedLightingSchemes = [];
    if (!Array.isArray(clone.savedArtStyles)) clone.savedArtStyles = [];
    if (!Array.isArray(clone.favoriteAssetIds)) clone.favoriteAssetIds = [];
    warnings.push(`Проект автоматически мигрирован со схемы v${version} до v${CURRENT_SCHEMA_VERSION}.`);
  }

  const check = validateProject(clone);
  if (!check.ok) {
    return {
      project: null,
      warnings,
      error: `Ошибка валидации схемы проекта: ${check.error}`,
    };
  }

  return {
    project: check.data as Project,
    migratedFrom: version < CURRENT_SCHEMA_VERSION ? version : undefined,
    warnings,
  };
}

export function serializePortableComicProj(
  project: Project,
  assets: PortableAssetEntry[] = []
): Uint8Array {
  const projectJson = JSON.stringify(project, null, 2);
  const projectBytes = strToU8(projectJson);
  const projectChecksum = computeFnv1aHex(projectBytes);

  const manifest: PortableManifest = {
    format: 'comicproj-portable',
    formatVersion: 1,
    schemaVersion: project.metadata.schemaVersion,
    projectId: project.metadata.id,
    title: project.metadata.title,
    exportedAt: nowIso(),
    projectChecksum,
    assets: assets.map((a) => ({
      id: a.id,
      filename: a.filename,
      mimeType: a.mimeType,
      checksum: a.checksum || computeFnv1aHex(a.bytes),
      sizeBytes: a.bytes.length,
    })),
  };

  const files: Record<string, Uint8Array> = {
    'manifest.json': strToU8(JSON.stringify(manifest, null, 2)),
    'project.json': projectBytes,
  };

  for (const a of assets) {
    files[`assets/${a.filename}`] = a.bytes;
  }

  return zipSync(files, { level: 6 });
}

export function deserializePortableComicProj(bytes: Uint8Array): {
  project: Project | null;
  assets: PortableAssetEntry[];
  warnings: string[];
  error?: string;
} {
  const warnings: string[] = [];
  try {
    const files = unzipSync(bytes);
    const projectBytes = files['project.json'];
    if (!projectBytes) {
      return {
        project: null,
        assets: [],
        warnings,
        error: 'Архив .comicproj повреждён: отсутствует project.json.',
      };
    }

    const manifestBytes = files['manifest.json'];
    let manifest: PortableManifest | null = null;
    if (manifestBytes) {
      try {
        manifest = JSON.parse(strFromU8(manifestBytes)) as PortableManifest;
        const actualChecksum = computeFnv1aHex(projectBytes);
        if (manifest.projectChecksum && manifest.projectChecksum !== actualChecksum) {
          warnings.push('Контрольная сумма project.json отличается от манифеста (возможна ручная правка).');
        }
      } catch {
        warnings.push('Манифест повреждён, выполняется прямое чтение project.json.');
      }
    }

    const parsedJson = JSON.parse(strFromU8(projectBytes));
    const mig = migrateProjectSchema(parsedJson);
    warnings.push(...mig.warnings);
    if (!mig.project) {
      return { project: null, assets: [], warnings, error: mig.error };
    }

    const loadedAssets: PortableAssetEntry[] = [];
    if (manifest) {
      for (const aMeta of manifest.assets) {
        const assetBytes = files[`assets/${aMeta.filename}`];
        if (!assetBytes) {
          warnings.push(`Отсутствует связанный ресурс: ${aMeta.filename} (${aMeta.id}).`);
          continue;
        }
        const sum = computeFnv1aHex(assetBytes);
        if (aMeta.checksum && sum !== aMeta.checksum) {
          warnings.push(`Нарушена целостность ресурса ${aMeta.filename}: контрольная сумма не совпадает.`);
        }
        loadedAssets.push({
          id: aMeta.id,
          filename: aMeta.filename,
          mimeType: aMeta.mimeType,
          checksum: sum,
          bytes: assetBytes,
        });
      }
    }

    return {
      project: mig.project,
      assets: loadedAssets,
      warnings,
    };
  } catch (err) {
    return {
      project: null,
      assets: [],
      warnings,
      error: `Не удалось открыть повреждённый проект: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}
