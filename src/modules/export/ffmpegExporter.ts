import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import type { Project } from '../core/types';
import { buildFallbackIsoBmffMp4, renderAnimaticFrames } from './animaticExporters';

export function findFfmpegExecutable(): string | null {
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

export function exportAnimaticToMp4Node(
  project: Project,
  outMp4Path?: string,
  width = 640,
  height = 360,
  fps = 6
): { bytes: Uint8Array; usedFfmpeg: boolean } {
  const frames = renderAnimaticFrames(project, width, height, fps);
  const ffmpegExe = findFfmpegExecutable();

  if (ffmpegExe && frames.length >= 2) {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'comic-dir-mp4-'));
    try {
      for (const f of frames) {
        const framePath = path.join(tmpDir, `frame_${String(f.index).padStart(4, '0')}.png`);
        fs.writeFileSync(framePath, f.pngBytes);
      }
      const targetOut = outMp4Path ?? path.join(tmpDir, 'out.mp4');
      fs.mkdirSync(path.dirname(targetOut), { recursive: true });
      execFileSync(
        ffmpegExe,
        [
          '-y',
          '-framerate',
          String(fps),
          '-i',
          path.join(tmpDir, 'frame_%04d.png'),
          '-c:v',
          'libx264',
          '-pix_fmt',
          'yuv420p',
          '-movflags',
          '+faststart',
          targetOut,
        ],
        { stdio: 'ignore', timeout: 30000 }
      );
      const bytes = new Uint8Array(fs.readFileSync(targetOut));
      return { bytes, usedFfmpeg: true };
    } catch {
      // Fallback below
    } finally {
      try {
        fs.rmSync(tmpDir, { recursive: true, force: true });
      } catch {
        // ignore
      }
    }
  }

  const fallbackBytes = buildFallbackIsoBmffMp4(frames, width, height, fps);
  if (outMp4Path) {
    fs.mkdirSync(path.dirname(outMp4Path), { recursive: true });
    fs.writeFileSync(outMp4Path, fallbackBytes);
  }
  return { bytes: fallbackBytes, usedFfmpeg: false };
}
