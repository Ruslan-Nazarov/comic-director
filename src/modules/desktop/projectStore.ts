import { create } from 'zustand';
import type {
  LanguageCode,
  Project,
  ThemeMode,
  WorkspaceMode,
} from '../core/types';
import { CommandBus, type ProjectCommand } from '../core/commandBus';
import { createId, nowIso } from '../core/ids';
import { createDemoProject } from './demoProject';

export interface WorkspacePresetLayout {
  id: string;
  name: string;
  leftWidthPx: number;
  rightWidthPx: number;
  bottomHeightPx: number;
  showLeft: boolean;
  showRight: boolean;
  showBottom: boolean;
}

export interface ComicDirectorStore {
  project: Project;
  commandBus: CommandBus;
  canUndo: boolean;
  canRedo: boolean;
  lastActionLabel: string;

  // UI & Workspace State
  theme: ThemeMode;
  language: LanguageCode;
  mode: WorkspaceMode;
  activeChapterId: string;
  activeSceneId: string;
  activeStateId: string;
  activeCharacterId: string;
  activePropId: string | null;
  activeShotId: string;
  activePageId: string;
  activePanelId: string | null;
  activeBubbleId: string | null;
  selectedCameraCompareIds: string[];
  retouchModalShotId: string | null;
  fullscreenReaderOpen: boolean;
  commandPaletteOpen: boolean;
  aiDrawerOpen: boolean;
  projectFilePath: string | null;
  lastSavedAt: string | null;
  dirty: boolean;
  zoomPercent: number;

  // Panel Layout
  leftPanelWidth: number;
  rightPanelWidth: number;
  bottomPanelHeight: number;
  showLeftPanel: boolean;
  showRightPanel: boolean;
  showBottomPanel: boolean;
  savedWorkspaces: WorkspacePresetLayout[];

  // Actions
  dispatchCommand: (labelRu: string, labelEn: string, apply: (draft: Project) => void) => void;
  undo: () => void;
  redo: () => void;
  loadProject: (nextProject: Project, filePath?: string | null) => void;
  createBlankProject: (title?: string) => void;
  setTheme: (theme: ThemeMode) => void;
  setLanguage: (lang: LanguageCode) => void;
  setMode: (mode: WorkspaceMode) => void;
  selectScene: (sceneId: string) => void;
  selectState: (stateId: string) => void;
  selectCharacter: (characterId: string) => void;
  selectProp: (propId: string | null) => void;
  selectShot: (shotId: string) => void;
  selectPage: (pageId: string) => void;
  selectPanel: (panelId: string | null) => void;
  selectBubble: (bubbleId: string | null) => void;
  jumpFromPanelToScene: (panelId: string) => void;
  setRetouchModalShotId: (shotId: string | null) => void;
  setFullscreenReaderOpen: (open: boolean) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setAiDrawerOpen: (open: boolean) => void;
  setZoomPercent: (zoom: number) => void;
  updateLayoutDimensions: (partial: Partial<{
    leftPanelWidth: number;
    rightPanelWidth: number;
    bottomPanelHeight: number;
    showLeftPanel: boolean;
    showRightPanel: boolean;
    showBottomPanel: boolean;
  }>) => void;
  saveWorkspacePreset: (name: string) => void;
  applyWorkspacePreset: (id: string) => void;
  markSaved: (filePath?: string | null) => void;
}

const initialProject = createDemoProject();
const bus = new CommandBus();

const AUTOSAVE_LS_KEY = 'comic_director_autosave_v2';

export function persistBrowserAutosave(project: Project): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(AUTOSAVE_LS_KEY, JSON.stringify({ savedAt: nowIso(), project }));
    }
  } catch {
    // ignore storage quota errors
  }
}

export function loadBrowserAutosave(): { project: Project; savedAt: string } | null {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(AUTOSAVE_LS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { project?: Project; savedAt?: string };
        if (parsed.project && parsed.project.metadata?.id) {
          return { project: parsed.project, savedAt: parsed.savedAt ?? nowIso() };
        }
      }
    }
  } catch {
    // ignore
  }
  return null;
}

export const useComicStore = create<ComicDirectorStore>((set, get) => ({
  project: initialProject,
  commandBus: bus,
  canUndo: false,
  canRedo: false,
  lastActionLabel: '',

  theme: 'dark',
  language: 'ru',
  mode: 'stage',
  activeChapterId: initialProject.chapters[0]?.id ?? '',
  activeSceneId: initialProject.scenes[0]?.id ?? '',
  activeStateId: initialProject.scenes[0]?.states[0]?.id ?? '',
  activeCharacterId: initialProject.characters[0]?.id ?? '',
  activePropId: null,
  activeShotId: initialProject.shots[0]?.id ?? '',
  activePageId: initialProject.pages[0]?.id ?? '',
  activePanelId: initialProject.pages[0]?.panels[0]?.id ?? null,
  activeBubbleId: null,
  selectedCameraCompareIds: [],
  retouchModalShotId: null,
  fullscreenReaderOpen: false,
  commandPaletteOpen: false,
  aiDrawerOpen: false,
  projectFilePath: null,
  lastSavedAt: null,
  dirty: false,
  zoomPercent: 100,

  leftPanelWidth: 270,
  rightPanelWidth: 310,
  bottomPanelHeight: 195,
  showLeftPanel: true,
  showRightPanel: true,
  showBottomPanel: true,
  savedWorkspaces: [
    {
      id: 'ws_default',
      name: 'Режиссёрская (стандарт)',
      leftWidthPx: 270,
      rightWidthPx: 310,
      bottomHeightPx: 195,
      showLeft: true,
      showRight: true,
      showBottom: true,
    },
    {
      id: 'ws_focus',
      name: 'Фокус на холсте',
      leftWidthPx: 220,
      rightWidthPx: 260,
      bottomHeightPx: 130,
      showLeft: false,
      showRight: true,
      showBottom: false,
    },
  ],

  dispatchCommand: (labelRu, labelEn, apply) => {
    const state = get();
    const cmd: ProjectCommand = {
      id: createId('cmd'),
      labelRu,
      labelEn,
      timestamp: nowIso(),
      apply,
    };
    const nextProject = state.commandBus.execute(state.project, cmd);
    if (nextProject === state.project) return;
    persistBrowserAutosave(nextProject);
    set({
      project: nextProject,
      canUndo: state.commandBus.canUndo(),
      canRedo: state.commandBus.canRedo(),
      lastActionLabel: state.language === 'ru' ? labelRu : labelEn,
      dirty: true,
    });
  },

  undo: () => {
    const state = get();
    const prev = state.commandBus.undo(state.project);
    if (prev === state.project) return;
    persistBrowserAutosave(prev);
    set({
      project: prev,
      canUndo: state.commandBus.canUndo(),
      canRedo: state.commandBus.canRedo(),
      dirty: true,
    });
  },

  redo: () => {
    const state = get();
    const next = state.commandBus.redo(state.project);
    if (next === state.project) return;
    persistBrowserAutosave(next);
    set({
      project: next,
      canUndo: state.commandBus.canUndo(),
      canRedo: state.commandBus.canRedo(),
      dirty: true,
    });
  },

  loadProject: (nextProject, filePath = null) => {
    const state = get();
    state.commandBus.clear();
    const firstScene = nextProject.scenes[0];
    const firstPage = nextProject.pages[0];
    set({
      project: nextProject,
      canUndo: false,
      canRedo: false,
      activeChapterId: nextProject.chapters[0]?.id ?? '',
      activeSceneId: firstScene?.id ?? '',
      activeStateId: firstScene?.states[0]?.id ?? '',
      activeCharacterId: nextProject.characters[0]?.id ?? '',
      activePropId: null,
      activeShotId: nextProject.shots[0]?.id ?? '',
      activePageId: firstPage?.id ?? '',
      activePanelId: firstPage?.panels[0]?.id ?? null,
      activeBubbleId: null,
      projectFilePath: filePath,
      lastSavedAt: nowIso(),
      dirty: false,
    });
  },

  createBlankProject: (title = 'Новый комикс') => {
    const demo = createDemoProject();
    demo.metadata.id = createId('proj');
    demo.metadata.title = title;
    demo.metadata.subtitle = 'Собственный проект';
    demo.metadata.createdAt = nowIso();
    demo.metadata.updatedAt = nowIso();
    get().loadProject(demo, null);
  },

  setTheme: (theme) => set({ theme }),
  setLanguage: (language) => set({ language }),
  setMode: (mode) => set({ mode }),

  selectScene: (sceneId) => {
    const sc = get().project.scenes.find((s) => s.id === sceneId);
    set({
      activeSceneId: sceneId,
      activeStateId: sc?.states[0]?.id ?? '',
      activePropId: null,
    });
  },

  selectState: (stateId) => set({ activeStateId: stateId }),
  selectCharacter: (characterId) => set({ activeCharacterId: characterId }),
  selectProp: (propId) => set({ activePropId: propId }),
  selectShot: (shotId) => set({ activeShotId: shotId }),
  selectPage: (pageId) => {
    const pg = get().project.pages.find((p) => p.id === pageId);
    set({
      activePageId: pageId,
      activePanelId: pg?.panels[0]?.id ?? null,
      activeBubbleId: null,
    });
  },
  selectPanel: (panelId) => set({ activePanelId: panelId }),
  selectBubble: (bubbleId) => set({ activeBubbleId: bubbleId }),

  jumpFromPanelToScene: (panelId) => {
    const { project, activePageId } = get();
    const page = project.pages.find((p) => p.id === activePageId);
    const panel = page?.panels.find((pl) => pl.id === panelId);
    if (!panel?.shotId) return;
    const shot = project.shots.find((s) => s.id === panel.shotId);
    if (!shot) return;
    set({
      mode: 'stage',
      activeSceneId: shot.sceneId,
      activeStateId: shot.stateId,
      activeShotId: shot.id,
      activePanelId: panelId,
    });
  },

  setRetouchModalShotId: (retouchModalShotId) => set({ retouchModalShotId }),
  setFullscreenReaderOpen: (fullscreenReaderOpen) => set({ fullscreenReaderOpen }),
  setCommandPaletteOpen: (commandPaletteOpen) => set({ commandPaletteOpen }),
  setAiDrawerOpen: (aiDrawerOpen) => set({ aiDrawerOpen }),
  setZoomPercent: (zoom) => set({ zoomPercent: Math.max(40, Math.min(250, zoom)) }),

  updateLayoutDimensions: (partial) => set(partial),

  saveWorkspacePreset: (name) => {
    const s = get();
    const preset: WorkspacePresetLayout = {
      id: createId('ws'),
      name,
      leftWidthPx: s.leftPanelWidth,
      rightWidthPx: s.rightPanelWidth,
      bottomHeightPx: s.bottomPanelHeight,
      showLeft: s.showLeftPanel,
      showRight: s.showRightPanel,
      showBottom: s.showBottomPanel,
    };
    set({ savedWorkspaces: [...s.savedWorkspaces, preset] });
  },

  applyWorkspacePreset: (id) => {
    const ws = get().savedWorkspaces.find((w) => w.id === id);
    if (!ws) return;
    set({
      leftPanelWidth: ws.leftWidthPx,
      rightPanelWidth: ws.rightWidthPx,
      bottomPanelHeight: ws.bottomHeightPx,
      showLeftPanel: ws.showLeft,
      showRightPanel: ws.showRight,
      showBottomPanel: ws.showBottom,
    });
  },

  markSaved: (filePath) =>
    set((s) => ({
      projectFilePath: filePath !== undefined ? filePath : s.projectFilePath,
      lastSavedAt: nowIso(),
      dirty: false,
    })),
}));
