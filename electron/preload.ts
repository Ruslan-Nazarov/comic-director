import { contextBridge, ipcRenderer } from 'electron';

export interface ComicDirectorElectronBridge {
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

const api: ComicDirectorElectronBridge = {
  isElectron: true,
  saveProjectDialog: (defaultName, projectJson) =>
    ipcRenderer.invoke('project:save-dialog', defaultName, projectJson),
  saveProjectAtPath: (filePath, projectJson) =>
    ipcRenderer.invoke('project:save-path', filePath, projectJson),
  openProjectDialog: () => ipcRenderer.invoke('project:open-dialog'),
  saveBinaryDialog: (defaultName, base64Data, ext) =>
    ipcRenderer.invoke('file:save-binary', defaultName, base64Data, ext),
  openExternalFile: (extensions) => ipcRenderer.invoke('file:open-external', extensions),
  writeRecoveryAutosave: (projectJson) => ipcRenderer.invoke('recovery:write', projectJson),
  readRecoveryAutosave: () => ipcRenderer.invoke('recovery:read'),
  clearRecoveryAutosave: () => ipcRenderer.invoke('recovery:clear'),
  saveApiKey: (apiKey) => ipcRenderer.invoke('ai:save-api-key', apiKey),
  hasApiKey: () => ipcRenderer.invoke('ai:has-api-key'),
  encodeMp4WithFfmpeg: (framePngBase64List, fps) =>
    ipcRenderer.invoke('export:mp4-ffmpeg', framePngBase64List, fps),
};

contextBridge.exposeInMainWorld('comicDirectorApi', api);
