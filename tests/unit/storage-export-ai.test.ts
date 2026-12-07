import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { zipSync, strToU8 } from 'fflate';
import { createDemoProject } from '../../src/modules/desktop/demoProject';
import {
  deserializePortableComicProj,
  migrateProjectSchema,
  serializePortableComicProj,
} from '../../src/modules/storage/portableFormat';
import { loadProjectFromSqlite, saveProjectToSqliteAtomic } from '../../src/modules/storage/sqliteStore';
import { requestAIProposal } from '../../src/modules/ai/aiEngine';
import { createComicPage } from '../../src/modules/layout/pageLayout';

describe('Отказоустойчивость: повреждённые файлы, отсутствующие ресурсы, большие проекты, некорректный API', () => {
  it('корректно обрабатывает повреждённые архивы и отсутствующие связанные ресурсы без падения', () => {
    const proj = createDemoProject();
    const bytes = serializePortableComicProj(proj, [
      {
        id: 'missing_asset_1',
        filename: 'missing.png',
        mimeType: 'image/png',
        checksum: 'deadbeef',
        bytes: new Uint8Array([1, 2, 3, 4]),
      },
    ]);

    // Remove the asset from ZIP to simulate missing external resource
    const badZip = zipSync({
      'manifest.json': strToU8(
        JSON.stringify({
          format: 'comicproj-portable',
          formatVersion: 1,
          schemaVersion: 2,
          projectId: proj.metadata.id,
          title: proj.metadata.title,
          exportedAt: new Date().toISOString(),
          projectChecksum: '00000000',
          assets: [
            {
              id: 'missing_asset_1',
              filename: 'missing.png',
              mimeType: 'image/png',
              checksum: 'deadbeef',
              sizeBytes: 4,
            },
          ],
        })
      ),
      'project.json': strToU8(JSON.stringify(proj)),
    });

    const res = deserializePortableComicProj(badZip);
    expect(res.project).not.toBeNull();
    expect(res.warnings.some((w) => w.includes('Отсутствует связанный ресурс'))).toBe(true);
    expect(bytes.length).toBeGreaterThan(500);

    const corruptRes = deserializePortableComicProj(new Uint8Array([0, 1, 2, 3, 4]));
    expect(corruptRes.project).toBeNull();
    expect(corruptRes.error).toBeDefined();
  });

  it('мигрирует старую схему проекта v1 до v2 и восстанавливает состояние из резервной копии SQLite', () => {
    const proj = createDemoProject();
    const v1 = JSON.parse(JSON.stringify(proj));
    v1.metadata.schemaVersion = 1;
    delete v1.scriptVersions;
    delete v1.favoriteAssetIds;

    const migrated = migrateProjectSchema(v1);
    expect(migrated.project).not.toBeNull();
    expect(migrated.migratedFrom).toBe(1);
    expect(migrated.project?.metadata.schemaVersion).toBe(2);

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cd-large-'));
    try {
      // Large project stress test (30 pages)
      const largeProj = createDemoProject();
      for (let i = 3; i <= 30; i++) {
        largeProj.pages.push(createComicPage('chap_1', i));
      }
      const dbFile = path.join(tmpDir, 'large.comicproj');
      const save = saveProjectToSqliteAtomic(dbFile, largeProj);
      expect(save.ok).toBe(true);
      const loaded = loadProjectFromSqlite(dbFile);
      expect(loaded.project?.pages).toHaveLength(30);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('безопасно обрабатывает некорректный URL и сбой сети внешнего ИИ-адаптера', async () => {
    const proj = JSON.parse(JSON.stringify(createDemoProject()));
    proj.aiSettings.provider = 'openai-compatible';
    proj.aiSettings.externalApiConsent = true;
    proj.aiSettings.endpointUrl = 'invalid-url';

    const invalidUrlProp = await requestAIProposal('analyze-script', { project: proj });
    expect(invalidUrlProp.status).toBe('rejected');

    proj.aiSettings.endpointUrl = 'https://invalid.localhost.test/v1/chat';
    const failingFetch = async () => {
      throw new Error('Network unreachable');
    };
    const netFailProp = await requestAIProposal('analyze-script', {
      project: proj,
      customFetch: failingFetch as unknown as typeof fetch,
    });
    expect(netFailProp.status).toBe('rejected');
    expect(netFailProp.summaryRu).toContain('автономно');
  });
});
