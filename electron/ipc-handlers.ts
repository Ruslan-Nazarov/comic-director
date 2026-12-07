import { app, dialog, ipcMain, safeStorage, type BrowserWindow } from 'electron';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';

function sha256(data: string | Uint8Array): string {
  return crypto.createHash('sha256').update(data).digest('hex');
}

function getRecoveryDir(): string {
  const dir = path.join(app.getPath('userData'), 'recovery');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function getRecoveryPath(): string {
  return path.join(getRecoveryDir(), 'autosave_journal.json');
}

function getKeysPath(): string {
  return path.join(getRecoveryDir(), 'ai_credentials.enc');
}

function findFfmpeg(): string | null {
  try {
    const out = execFileSync('where.exe', ['ffmpeg'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    const first = out.split(/\r?\n/).find((l) => l.trim().length > 0);
    if (first && fs.existsSync(first.trim())) return first.trim();
  } catch {
    // ignore
  }
  const localAppData = process.env.LOCALAPPDATA ?? '';
  if (localAppData) {
    const wingetDir = path.join(localAppData, 'Microsoft', 'WinGet', 'Packages');
    if (fs.existsSync(wingetDir)) {
      const walk = (dir: string): string | null => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          const full = path.join(dir, entry.name);
          if (entry.isDirectory()) {
            const found = walk(full);
            if (found) return found;
          } else if (entry.name.toLowerCase() === 'ffmpeg.exe') {
            return full;
          }
        }
        return null;
      };
      const found = walk(wingetDir);
      if (found) return found;
    }
  }
  return null;
}

function ensureSqliteSchema(db: DatabaseSync): void {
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

function saveAtomicSqlite(filePath: string, projectJson: string): { ok: boolean; error?: string } {
  try {
    const parsed = JSON.parse(projectJson) as { metadata?: { id?: string; title?: string; schemaVersion?: number } };
    const dir = path.dirname(filePath);
    fs.mkdirSync(dir, { recursive: true });
    const tmpPath = `${filePath}.${Date.now()}.tmp`;
    if (fs.existsSync(filePath)) {
      fs.copyFileSync(filePath, tmpPath);
    }
    const db = new DatabaseSync(tmpPath);
    try {
      ensureSqliteSchema(db);
      const sum = sha256(projectJson);
      const now = new Date().toISOString();
      db.prepare(`INSERT OR REPLACE INTO project_meta (key, value) VALUES (?, ?)`).run(
        'project_id',
        parsed.metadata?.id ?? 'unknown'
      );
      db.prepare(`INSERT OR REPLACE INTO project_meta (key, value) VALUES (?, ?)`).run(
        'title',
        parsed.metadata?.title ?? 'Comic Director'
      );
      db.prepare(
        `INSERT OR REPLACE INTO project_state (id, schema_version, checksum_sha256, updated_at, payload_json)
         VALUES (1, ?, ?, ?, ?)`
      ).run(parsed.metadata?.schemaVersion ?? 2, sum, now, projectJson);
      db.prepare(`INSERT INTO backups (created_at, checksum_sha256, payload_json) VALUES (?, ?, ?)`).run(
        now,
        sum,
        projectJson
      );
      db.exec(`DELETE FROM backups WHERE id NOT IN (SELECT id FROM backups ORDER BY id DESC LIMIT 5)`);
    } finally {
      db.close();
    }
    fs.renameSync(tmpPath, filePath);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export function registerIpcHandlers(getMainWindow: () => BrowserWindow | null): void {
  ipcMain.handle('project:save-dialog', async (_evt, defaultName: string, projectJson: string) => {
    const win = getMainWindow();
    const res = await dialog.showSaveDialog(win ?? undefined as never, {
      title: 'Сохранить проект Comic Director',
      defaultPath: defaultName || 'comic-project.comicproj',
      filters: [{ name: 'Comic Director Project', extensions: ['comicproj'] }],
    });
    if (res.canceled || !res.filePath) return { canceled: true };
    const result = saveAtomicSqlite(res.filePath, projectJson);
    return { canceled: false, filePath: res.filePath, ...result };
  });

  ipcMain.handle('project:save-path', async (_evt, filePath: string, projectJson: string) => {
    if (!filePath || typeof filePath !== 'string') return { ok: false, error: 'Некорректный путь' };
    return saveAtomicSqlite(filePath, projectJson);
  });

  ipcMain.handle('project:open-dialog', async () => {
    const win = getMainWindow();
    const res = await dialog.showOpenDialog(win ?? undefined as never, {
      title: 'Открыть проект Comic Director',
      filters: [{ name: 'Comic Director Project', extensions: ['comicproj'] }],
      properties: ['openFile'],
    });
    if (res.canceled || res.filePaths.length === 0) return { canceled: true };
    const filePath = res.filePaths[0];
    try {
      const header = fs.readFileSync(filePath).subarray(0, 4);
      if (header[0] === 0x50 && header[1] === 0x4b) {
        const bytes = fs.readFileSync(filePath);
        return { canceled: false, filePath, isPortableZip: true, base64: bytes.toString('base64') };
      }
      const db = new DatabaseSync(filePath, { readOnly: true });
      try {
        const row = db
          .prepare(`SELECT payload_json FROM project_state WHERE id = 1`)
          .get() as { payload_json: string } | undefined;
        if (!row) return { canceled: false, error: 'Файл не содержит данных проекта.' };
        return { canceled: false, filePath, isPortableZip: false, projectJson: row.payload_json };
      } finally {
        db.close();
      }
    } catch (err) {
      return {
        canceled: false,
        error: err instanceof Error ? err.message : 'Ошибка чтения файла проекта',
      };
    }
  });

  ipcMain.handle('file:save-binary', async (_evt, defaultName: string, base64Data: string, ext: string) => {
    const win = getMainWindow();
    const res = await dialog.showSaveDialog(win ?? undefined as never, {
      title: 'Экспорт файла',
      defaultPath: defaultName,
      filters: [{ name: ext.toUpperCase(), extensions: [ext] }],
    });
    if (res.canceled || !res.filePath) return { canceled: true };
    const tmp = `${res.filePath}.tmp`;
    fs.writeFileSync(tmp, Buffer.from(base64Data, 'base64'));
    fs.renameSync(tmp, res.filePath);
    return { canceled: false, filePath: res.filePath, ok: true };
  });

  ipcMain.handle('file:open-external', async (_evt, extensions: string[]) => {
    const win = getMainWindow();
    const res = await dialog.showOpenDialog(win ?? undefined as never, {
      title: 'Импорт файла',
      filters: [{ name: 'Поддерживаемые файлы', extensions }],
      properties: ['openFile'],
    });
    if (res.canceled || res.filePaths.length === 0) return { canceled: true };
    const fp = res.filePaths[0];
    const stat = fs.statSync(fp);
    if (stat.size > 150 * 1024 * 1024) {
      return { canceled: false, error: 'Файл превышает безопасный лимит 150 МБ' };
    }
    const bytes = fs.readFileSync(fp);
    return {
      canceled: false,
      filename: path.basename(fp),
      ext: path.extname(fp).toLowerCase(),
      base64: bytes.toString('base64'),
    };
  });

  ipcMain.handle('recovery:write', async (_evt, projectJson: string) => {
    const p = getRecoveryPath();
    const tmp = `${p}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify({ savedAt: new Date().toISOString(), projectJson }), 'utf8');
    fs.renameSync(tmp, p);
    return { ok: true };
  });

  ipcMain.handle('recovery:read', async () => {
    const p = getRecoveryPath();
    if (!fs.existsSync(p)) return { found: false };
    try {
      const raw = JSON.parse(fs.readFileSync(p, 'utf8')) as { savedAt: string; projectJson: string };
      return { found: true, savedAt: raw.savedAt, projectJson: raw.projectJson };
    } catch {
      return { found: false };
    }
  });

  ipcMain.handle('recovery:clear', async () => {
    const p = getRecoveryPath();
    if (fs.existsSync(p)) fs.unlinkSync(p);
    return { ok: true };
  });

  ipcMain.handle('ai:save-api-key', async (_evt, apiKey: string) => {
    const kp = getKeysPath();
    if (!apiKey) {
      if (fs.existsSync(kp)) fs.unlinkSync(kp);
      return { ok: true, hasKey: false };
    }
    if (safeStorage.isEncryptionAvailable()) {
      const encrypted = safeStorage.encryptString(apiKey);
      fs.writeFileSync(kp, encrypted);
    } else {
      fs.writeFileSync(kp, Buffer.from(apiKey, 'utf8'));
    }
    return { ok: true, hasKey: true };
  });

  ipcMain.handle('ai:has-api-key', async () => {
    return { hasKey: fs.existsSync(getKeysPath()) };
  });

  ipcMain.handle('export:mp4-ffmpeg', async (_evt, framePngBase64List: string[], fps: number) => {
    const ffmpeg = findFfmpeg();
    if (!ffmpeg) {
      return { ok: false, error: 'FFmpeg не обнаружен в системе' };
    }
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cd-mp4-'));
    try {
      framePngBase64List.forEach((b64, idx) => {
        fs.writeFileSync(
          path.join(tmpDir, `f_${String(idx).padStart(4, '0')}.png`),
          Buffer.from(b64, 'base64')
        );
      });
      const outPath = path.join(tmpDir, 'animatic.mp4');
      execFileSync(
        ffmpeg,
        [
          '-y',
          '-framerate',
          String(fps || 12),
          '-i',
          path.join(tmpDir, 'f_%04d.png'),
          '-c:v',
          'libx264',
          '-pix_fmt',
          'yuv420p',
          '-movflags',
          '+faststart',
          outPath,
        ],
        { stdio: 'ignore', timeout: 45000 }
      );
      const mp4 = fs.readFileSync(outPath);
      return { ok: true, base64: mp4.toString('base64') };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Ошибка FFmpeg' };
    } finally {
      try {
        fs.rmSync(tmpDir, { recursive: true, force: true });
      } catch {
        // ignore
      }
    }
  });
}
