import type { Project } from '../core/types';
import {
  deserializePortableComicProj,
  serializePortableComicProj,
} from '../storage/portableFormat';

export interface ElectronBridgeApi {
  isElectron: boolean;
  saveProjectDialog: (defaultName: string, projectJson: string) => Promise<{ canceled: boolean; filePath?: string; ok?: boolean; error?: string }>;
  saveProjectAtPath: (filePath: string, projectJson: string) => Promise<{ ok: boolean; error?: string }>;
  openProjectDialog: () => Promise<{ canceled: boolean; filePath?: string; isPortableZip?: boolean; base64?: string; projectJson?: string; error?: string }>;
  saveBinaryDialog: (defaultName: string, base64Data: string, ext: string) => Promise<{ canceled: boolean; filePath?: string; ok?: boolean }>;
  openExternalFile: (extensions: string[]) => Promise<{ canceled: boolean; filename?: string; ext?: string; base64?: string; error?: string }>;
  writeRecoveryAutosave: (projectJson: string) => Promise<{ ok: boolean }>;
  readRecoveryAutosave: () => Promise<{ found: boolean; savedAt?: string; projectJson?: string }>;
  clearRecoveryAutosave: () => Promise<{ ok: boolean }>;
  saveApiKey: (apiKey: string) => Promise<{ ok: boolean; hasKey: boolean }>;
  hasApiKey: () => Promise<{ hasKey: boolean }>;
  encodeMp4WithFfmpeg: (framePngBase64List: string[], fps: number) => Promise<{ ok: boolean; base64?: string; error?: string }>;
}

declare global {
  interface Window {
    comicDirectorApi?: ElectronBridgeApi;
  }
}

export function getElectronBridge(): ElectronBridgeApi | null {
  return typeof window !== 'undefined' && window.comicDirectorApi ? window.comicDirectorApi : null;
}

export function downloadBytesInBrowser(filename: string, bytes: Uint8Array, mimeType: string): void {
  if (typeof document === 'undefined') return;
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy.buffer], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 2500);
}

export function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export function base64ToUint8(base64: string): Uint8Array {
  const bin = atob(base64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function saveExportedBytes(
  filename: string,
  bytes: Uint8Array,
  ext: string,
  mimeType: string
): Promise<{ ok: boolean; savedPath?: string }> {
  const bridge = getElectronBridge();
  if (bridge) {
    const res = await bridge.saveBinaryDialog(filename, uint8ToBase64(bytes), ext);
    return { ok: !res.canceled && Boolean(res.ok), savedPath: res.filePath };
  }
  downloadBytesInBrowser(filename, bytes, mimeType);
  return { ok: true, savedPath: filename };
}

export async function saveProjectToFile(
  project: Project,
  existingPath: string | null
): Promise<{ ok: boolean; filePath?: string; error?: string }> {
  const bridge = getElectronBridge();
  const json = JSON.stringify(project);
  if (bridge) {
    if (existingPath) {
      const res = await bridge.saveProjectAtPath(existingPath, json);
      return { ok: res.ok, filePath: existingPath, error: res.error };
    }
    const res = await bridge.saveProjectDialog(`${project.metadata.title}.comicproj`, json);
    if (res.canceled) return { ok: false };
    return { ok: Boolean(res.ok), filePath: res.filePath, error: res.error };
  }
  const portable = serializePortableComicProj(project);
  downloadBytesInBrowser(`${project.metadata.title}.comicproj`, portable, 'application/zip');
  return { ok: true, filePath: `${project.metadata.title}.comicproj` };
}

export async function openProjectFromDialogOrBytes(
  bytes?: Uint8Array
): Promise<{ ok: boolean; project?: Project; filePath?: string; warnings?: string[]; error?: string }> {
  if (bytes) {
    const parsed = deserializePortableComicProj(bytes);
    if (!parsed.project) {
      return { ok: false, error: parsed.error };
    }
    return { ok: true, project: parsed.project, warnings: parsed.warnings };
  }
  const bridge = getElectronBridge();
  if (bridge) {
    const res = await bridge.openProjectDialog();
    if (res.canceled) return { ok: false };
    if (res.error) return { ok: false, error: res.error };
    if (res.isPortableZip && res.base64) {
      const parsed = deserializePortableComicProj(base64ToUint8(res.base64));
      if (!parsed.project) return { ok: false, error: parsed.error };
      return { ok: true, project: parsed.project, filePath: res.filePath, warnings: parsed.warnings };
    }
    if (res.projectJson) {
      const obj = JSON.parse(res.projectJson) as Project;
      return { ok: true, project: obj, filePath: res.filePath };
    }
  }
  return { ok: false, error: 'Диалог открытия файла требует выбора файла' };
}
