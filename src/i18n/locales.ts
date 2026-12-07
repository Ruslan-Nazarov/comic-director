import type { LanguageCode, WorkspaceMode } from '../modules/core/types';

export const UI_LABELS: Record<LanguageCode, {
  appName: string;
  modes: Record<WorkspaceMode, string>;
  undo: string;
  redo: string;
  save: string;
  open: string;
  newProject: string;
  exportLabel: string;
  fullscreenRead: string;
  commandSearch: string;
  aiAssistant: string;
  themeDark: string;
  themeLight: string;
  projectTree: string;
  assetsLibrary: string;
  inspector: string;
  timeline: string;
  noSelection: string;
  createShotFromState: string;
  openInStage: string;
  retouchShot: string;
}> = {
  ru: {
    appName: 'Comic Director',
    modes: {
      story: 'Сценарий',
      characters: 'Персонажи',
      stage: 'Постановка',
      camera: 'Камера',
      storyboard: 'Раскадровка',
      pages: 'Страницы',
      publish: 'Публикация',
    },
    undo: 'Отменить',
    redo: 'Повторить',
    save: 'Сохранить',
    open: 'Открыть',
    newProject: 'Новый проект',
    exportLabel: 'Экспорт',
    fullscreenRead: 'Просмотр комикса',
    commandSearch: 'Поиск команд (Ctrl+K)',
    aiAssistant: 'ИИ-ассистент',
    themeDark: 'Тёмная',
    themeLight: 'Светлая',
    projectTree: 'Дерево проекта',
    assetsLibrary: 'Библиотека',
    inspector: 'Свойства объекта',
    timeline: 'Шкала состояний и монтажная лента',
    noSelection: 'Выберите объект в сцене или на странице',
    createShotFromState: 'Снять кадр из состояния',
    openInStage: 'Редактировать сцену кадра',
    retouchShot: '2D-ретушь поверх кадра',
  },
  en: {
    appName: 'Comic Director',
    modes: {
      story: 'Script',
      characters: 'Characters',
      stage: 'Stage',
      camera: 'Camera',
      storyboard: 'Storyboard',
      pages: 'Pages',
      publish: 'Publish',
    },
    undo: 'Undo',
    redo: 'Redo',
    save: 'Save',
    open: 'Open',
    newProject: 'New Project',
    exportLabel: 'Export',
    fullscreenRead: 'Fullscreen Reader',
    commandSearch: 'Command Search (Ctrl+K)',
    aiAssistant: 'AI Assistant',
    themeDark: 'Dark',
    themeLight: 'Light',
    projectTree: 'Project Tree',
    assetsLibrary: 'Assets',
    inspector: 'Inspector',
    timeline: 'States & Animatic Timeline',
    noSelection: 'Select an object in the stage or page',
    createShotFromState: 'Capture Shot from State',
    openInStage: 'Edit Source Stage',
    retouchShot: '2D Retouch Overlay',
  },
};
