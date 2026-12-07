import { BUILTIN_CHARACTERS } from './characters';
import { BUILTIN_LOCATIONS } from './locations';
import { BUILTIN_POSES } from './poses';
import { BUILTIN_PROPS } from './props';
import { BUILTIN_PAGE_TEMPLATES } from './pageTemplates';
import { BUILTIN_AUDIO_ASSETS } from './audioSfx';
import type { CharacterTemplate } from '../core/types';

export type AssetKind =
  | 'character'
  | 'pose'
  | 'location'
  | 'prop'
  | 'page-template'
  | 'audio'
  | 'custom';

export interface UnifiedAssetEntry {
  id: string;
  kind: AssetKind;
  nameRu: string;
  nameEn: string;
  category: string;
  tags: string[];
  license: string;
  provenance: string;
  payload?: unknown;
}

export interface CustomAssetLibraryBundle {
  format: 'comic-director-lib';
  version: 1;
  name: string;
  exportedAt: string;
  entries: UnifiedAssetEntry[];
}

export class AssetLibraryManager {
  private customEntries: UnifiedAssetEntry[] = [];
  private collections = new Map<string, Set<string>>();

  getAllBuiltIn(): UnifiedAssetEntry[] {
    const list: UnifiedAssetEntry[] = [];
    for (const c of BUILTIN_CHARACTERS) {
      list.push({
        id: c.id,
        kind: 'character',
        nameRu: c.name,
        nameEn: c.name,
        category: c.renderKind,
        tags: c.tags,
        license: 'CC0-1.0',
        provenance: 'Comic Director Built-in Character Pack',
        payload: c,
      });
    }
    for (const p of BUILTIN_POSES) {
      list.push({
        id: p.id,
        kind: 'pose',
        nameRu: p.nameRu,
        nameEn: p.nameEn,
        category: p.category,
        tags: p.tags,
        license: p.license,
        provenance: p.provenance,
        payload: p,
      });
    }
    for (const l of BUILTIN_LOCATIONS) {
      list.push({
        id: l.id,
        kind: 'location',
        nameRu: l.nameRu,
        nameEn: l.nameEn,
        category: l.category,
        tags: l.tags,
        license: l.license,
        provenance: l.provenance,
        payload: l,
      });
    }
    for (const pr of BUILTIN_PROPS) {
      list.push({
        id: pr.id,
        kind: 'prop',
        nameRu: pr.nameRu,
        nameEn: pr.nameEn,
        category: pr.category,
        tags: pr.tags,
        license: pr.license,
        provenance: pr.provenance,
        payload: pr,
      });
    }
    for (const tpl of BUILTIN_PAGE_TEMPLATES) {
      list.push({
        id: tpl.id,
        kind: 'page-template',
        nameRu: tpl.nameRu,
        nameEn: tpl.nameEn,
        category: tpl.format,
        tags: tpl.tags,
        license: tpl.license,
        provenance: tpl.provenance,
        payload: tpl,
      });
    }
    for (const aud of BUILTIN_AUDIO_ASSETS) {
      list.push({
        id: aud.id,
        kind: 'audio',
        nameRu: aud.nameRu,
        nameEn: aud.nameEn,
        category: aud.category,
        tags: aud.tags,
        license: aud.license,
        provenance: aud.provenance,
        payload: aud,
      });
    }
    return [...list, ...this.customEntries];
  }

  search(query: string, kind?: AssetKind, favorites?: string[]): UnifiedAssetEntry[] {
    const q = query.trim().toLowerCase();
    const favSet = favorites ? new Set(favorites) : null;
    return this.getAllBuiltIn().filter((item) => {
      if (kind && item.kind !== kind) return false;
      if (favSet && !favSet.has(item.id)) return false;
      if (!q) return true;
      return (
        item.nameRu.toLowerCase().includes(q) ||
        item.nameEn.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }

  addCustomEntry(entry: UnifiedAssetEntry): void {
    this.customEntries = [...this.customEntries.filter((e) => e.id !== entry.id), entry];
  }

  addToCollection(collectionName: string, assetId: string): void {
    if (!this.collections.has(collectionName)) {
      this.collections.set(collectionName, new Set());
    }
    this.collections.get(collectionName)!.add(assetId);
  }

  getCollectionIds(collectionName: string): string[] {
    return Array.from(this.collections.get(collectionName) ?? []);
  }

  exportCustomLibrary(name: string): string {
    const bundle: CustomAssetLibraryBundle = {
      format: 'comic-director-lib',
      version: 1,
      name,
      exportedAt: new Date().toISOString(),
      entries: this.customEntries,
    };
    return JSON.stringify(bundle, null, 2);
  }

  importCustomLibrary(jsonText: string): { importedCount: number; error?: string } {
    try {
      const parsed = JSON.parse(jsonText) as Partial<CustomAssetLibraryBundle>;
      if (parsed.format !== 'comic-director-lib' || !Array.isArray(parsed.entries)) {
        return { importedCount: 0, error: 'Некорректный формат библиотеки .comiclib' };
      }
      let count = 0;
      for (const entry of parsed.entries) {
        if (entry && typeof entry.id === 'string' && typeof entry.nameRu === 'string') {
          this.addCustomEntry(entry);
          count++;
        }
      }
      return { importedCount: count };
    } catch (err) {
      return { importedCount: 0, error: err instanceof Error ? err.message : 'Ошибка разбора JSON' };
    }
  }

  getLicenseSummary(): {
    characters: number;
    poses: number;
    locations: number;
    props: number;
    pageTemplates: number;
    audio: number;
    allLicensesVerified: boolean;
  } {
    const all = this.getAllBuiltIn();
    const allLicensesVerified = all.every(
      (item) => Boolean(item.license) && Boolean(item.provenance)
    );
    return {
      characters: BUILTIN_CHARACTERS.length,
      poses: BUILTIN_POSES.length,
      locations: BUILTIN_LOCATIONS.length,
      props: BUILTIN_PROPS.length,
      pageTemplates: BUILTIN_PAGE_TEMPLATES.length,
      audio: BUILTIN_AUDIO_ASSETS.length,
      allLicensesVerified,
    };
  }
}

export const assetLibrary = new AssetLibraryManager();

export function cloneBuiltInCharacter(id: string): CharacterTemplate | undefined {
  const found = BUILTIN_CHARACTERS.find((c) => c.id === id);
  return found ? JSON.parse(JSON.stringify(found)) : undefined;
}
