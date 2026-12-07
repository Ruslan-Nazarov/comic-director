import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import type { Project } from '../core/types';
import { nowIso } from '../core/ids';
import {
  migrateProjectSchema,
  type PortableAssetEntry,
  serializePortableComicProj,
  deserializePortableComicProj,
} from './portableFormat';

function sha256Hex(data: Buffer | Uint8Array | string): string {
  return crypto.createHash('sha256').update(data).digest('hex');
}

function initDatabaseSchema(db: DatabaseSync): void {
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS project_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS project_state (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      schema_version INTEGER NOT NULL,
      checksum_sha256 TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      payload_json TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS assets (
      id TEXT PRIMARY KEY,
      filename TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      checksum_sha256 TEXT NOT NULL,
      data BLOB NOT NULL
    );
    CREATE TABLE IF NOT EXISTS backups (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      created_at TEXT NOT NULL,
      checksum_sha256 TEXT NOT NULL,
      payload_json TEXT NOT NULL
    );
  `);
}

/**
 * Atomically saves a .comicproj SQLite database file (write to .tmp -> fsync/close -> atomic rename)
 * plus optional embedded binary assets and automatic rotating backup inside the DB.
 */
export function saveProjectToSqliteAtomic(
  filePath: string,
  project: Project,
  assets: PortableAssetEntry[] = []
): { ok: true; checksum: string } | { ok: false; error: string } {
  try {
    const dir = path.dirname(filePath);
    fs.mkdirSync(dir, { recursive: true });
    const tmpPath = `${filePath}.${Date.now()}.tmp`;
    if (fs.existsSync(filePath)) {
      fs.copyFileSync(filePath, tmpPath);
    }

    const db = new DatabaseSync(tmpPath);
    try {
      initDatabaseSchema(db);
      const payloadJson = JSON.stringify(project);
      const checksum = sha256Hex(payloadJson);

      db.prepare(`INSERT OR REPLACE INTO project_meta (key, value) VALUES (?, ?)`).run(
        'project_id',
        project.metadata.id
      );
      db.prepare(`INSERT OR REPLACE INTO project_meta (key, value) VALUES (?, ?)`).run(
        'title',
        project.metadata.title
      );
      db.prepare(`INSERT OR REPLACE INTO project_meta (key, value) VALUES (?, ?)`).run(
        'format',
        'ComicDirector-SQLite-v1'
      );

      db.prepare(
        `INSERT OR REPLACE INTO project_state (id, schema_version, checksum_sha256, updated_at, payload_json)
         VALUES (1, ?, ?, ?, ?)`
      ).run(project.metadata.schemaVersion, checksum, nowIso(), payloadJson);

      if (assets.length > 0) {
        const stmt = db.prepare(
          `INSERT OR REPLACE INTO assets (id, filename, mime_type, checksum_sha256, data)
           VALUES (?, ?, ?, ?, ?)`
        );
        for (const asset of assets) {
          const sum = sha256Hex(asset.bytes);
          stmt.run(asset.id, asset.filename, asset.mimeType, sum, asset.bytes);
        }
      }

      // Store rotating backup (keep latest 5)
      db.prepare(
        `INSERT INTO backups (created_at, checksum_sha256, payload_json) VALUES (?, ?, ?)`
      ).run(nowIso(), checksum, payloadJson);
      db.exec(
        `DELETE FROM backups WHERE id NOT IN (SELECT id FROM backups ORDER BY id DESC LIMIT 5)`
      );
    } finally {
      db.close();
    }

    // Atomic swap
    fs.renameSync(tmpPath, filePath);
    // Clean up stray WAL/SHM on tmp if any
    for (const suffix of ['-wal', '-shm']) {
      if (fs.existsSync(`${tmpPath}${suffix}`)) {
        try {
          fs.unlinkSync(`${tmpPath}${suffix}`);
        } catch {
          // ignore
        }
      }
    }

    return { ok: true, checksum: sha256Hex(JSON.stringify(project)) };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export function loadProjectFromSqlite(filePath: string): {
  project: Project | null;
  assets: PortableAssetEntry[];
  warnings: string[];
  error?: string;
} {
  const warnings: string[] = [];
  if (!fs.existsSync(filePath)) {
    return { project: null, assets: [], warnings, error: `Файл не найден: ${filePath}` };
  }

  // Also support opening portable ZIP .comicproj directly!
  const header = fs.readFileSync(filePath, { encoding: null }).subarray(0, 4);
  if (header[0] === 0x50 && header[1] === 0x4b) {
    const raw = fs.readFileSync(filePath);
    return deserializePortableComicProj(new Uint8Array(raw));
  }

  let db: DatabaseSync | null = null;
  try {
    db = new DatabaseSync(filePath, { readOnly: true });
    const row = db
      .prepare(`SELECT schema_version, checksum_sha256, payload_json FROM project_state WHERE id = 1`)
      .get() as { schema_version: number; checksum_sha256: string; payload_json: string } | undefined;

    let jsonStr = row?.payload_json;
    if (row) {
      const actualSum = sha256Hex(row.payload_json);
      if (actualSum !== row.checksum_sha256) {
        warnings.push('Обнаружено несовпадение контрольной суммы основного состояния; проверяется резервная копия.');
        const backupRow = db
          .prepare(`SELECT payload_json, checksum_sha256 FROM backups ORDER BY id DESC LIMIT 1`)
          .get() as { payload_json: string; checksum_sha256: string } | undefined;
        if (backupRow && sha256Hex(backupRow.payload_json) === backupRow.checksum_sha256) {
          jsonStr = backupRow.payload_json;
          warnings.push('Состояние успешно восстановлено из внутренней резервной копии.');
        }
      }
    }

    if (!jsonStr) {
      return { project: null, assets: [], warnings, error: 'База данных не содержит состояния проекта.' };
    }

    const parsed = JSON.parse(jsonStr);
    const mig = migrateProjectSchema(parsed);
    warnings.push(...mig.warnings);
    if (!mig.project) {
      return { project: null, assets: [], warnings, error: mig.error };
    }

    const assetRows = db
      .prepare(`SELECT id, filename, mime_type, checksum_sha256, data FROM assets`)
      .all() as Array<{
      id: string;
      filename: string;
      mime_type: string;
      checksum_sha256: string;
      data: Uint8Array;
    }>;

    const assets: PortableAssetEntry[] = [];
    for (const a of assetRows) {
      const bytes = new Uint8Array(a.data);
      const sum = sha256Hex(bytes);
      if (sum !== a.checksum_sha256) {
        warnings.push(`Ресурс ${a.filename} имеет несовпадающую контрольную сумму.`);
      }
      assets.push({
        id: a.id,
        filename: a.filename,
        mimeType: a.mime_type,
        checksum: sum,
        bytes,
      });
    }

    return { project: mig.project, assets, warnings };
  } catch (err) {
    return {
      project: null,
      assets: [],
      warnings,
      error: `Ошибка открытия повреждённого файла проекта: ${err instanceof Error ? err.message : String(err)}`,
    };
  } finally {
    try {
      db?.close();
    } catch {
      // ignore
    }
  }
}

/**
 * Crash recovery autosave journal on disk.
 */
export function writeCrashRecoveryAutosave(journalPath: string, project: Project): void {
  const dir = path.dirname(journalPath);
  fs.mkdirSync(dir, { recursive: true });
  const tmp = `${journalPath}.tmp`;
  const envelope = {
    savedAt: nowIso(),
    checksum: sha256Hex(JSON.stringify(project)),
    project,
  };
  fs.writeFileSync(tmp, JSON.stringify(envelope), 'utf8');
  fs.renameSync(tmp, journalPath);
}

export function checkAndRecoverCrashAutosave(journalPath: string): {
  found: boolean;
  project: Project | null;
  savedAt?: string;
  error?: string;
} {
  if (!fs.existsSync(journalPath)) {
    return { found: false, project: null };
  }
  try {
    const raw = JSON.parse(fs.readFileSync(journalPath, 'utf8')) as {
      savedAt?: string;
      checksum?: string;
      project?: unknown;
    };
    const mig = migrateProjectSchema(raw.project);
    if (!mig.project) {
      return { found: true, project: null, error: mig.error };
    }
    return { found: true, project: mig.project, savedAt: raw.savedAt };
  } catch (err) {
    return {
      found: true,
      project: null,
      error: err instanceof Error ? err.message : 'Журнал восстановления повреждён',
    };
  }
}

export function clearCrashRecoveryAutosave(journalPath: string): void {
  if (fs.existsSync(journalPath)) {
    fs.unlinkSync(journalPath);
  }
}

export function exportPortablePackageToFile(
  outFilePath: string,
  project: Project,
  assets: PortableAssetEntry[] = []
): void {
  fs.mkdirSync(path.dirname(outFilePath), { recursive: true });
  const bytes = serializePortableComicProj(project, assets);
  const tmp = `${outFilePath}.tmp`;
  fs.writeFileSync(tmp, bytes);
  fs.renameSync(tmp, outFilePath);
}
