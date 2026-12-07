import React, { useRef } from 'react';
import {
  BookOpen,
  Camera,
  Clapperboard,
  Film,
  FolderOpen,
  LayoutGrid,
  Maximize2,
  Moon,
  Plus,
  Redo2,
  Save,
  Search,
  Share2,
  Sparkles,
  Sun,
  Undo2,
  Users,
  FileText,
} from 'lucide-react';
import type { WorkspaceMode } from '../modules/core/types';
import { useComicStore } from '../modules/desktop/projectStore';
import { openProjectFromDialogOrBytes, saveProjectToFile } from '../modules/desktop/electronBridge';
import { UI_LABELS } from '../i18n/locales';

const MODE_ORDER: Array<{ id: WorkspaceMode; icon: React.ReactNode }> = [
  { id: 'story', icon: <FileText size={14} /> },
  { id: 'characters', icon: <Users size={14} /> },
  { id: 'stage', icon: <Clapperboard size={14} /> },
  { id: 'camera', icon: <Camera size={14} /> },
  { id: 'storyboard', icon: <Film size={14} /> },
  { id: 'pages', icon: <LayoutGrid size={14} /> },
  { id: 'publish', icon: <Share2 size={14} /> },
];

export const TopBar: React.FC<{ onStatus: (msg: string) => void }> = ({ onStatus }) => {
  const {
    project,
    mode,
    setMode,
    theme,
    setTheme,
    language,
    setLanguage,
    canUndo,
    canRedo,
    undo,
    redo,
    dirty,
    projectFilePath,
    markSaved,
    loadProject,
    createBlankProject,
    setFullscreenReaderOpen,
    setCommandPaletteOpen,
    aiDrawerOpen,
    setAiDrawerOpen,
    savedWorkspaces,
    applyWorkspacePreset,
  } = useComicStore();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const t = UI_LABELS[language];

  const handleSave = async () => {
    const res = await saveProjectToFile(project, projectFilePath);
    if (res.ok) {
      markSaved(res.filePath);
      onStatus(`Проект сохранён: ${res.filePath ?? project.metadata.title}`);
    } else if (res.error) {
      onStatus(`Ошибка сохранения: ${res.error}`);
    }
  };

  const handleOpen = async () => {
    if (window.comicDirectorApi) {
      const res = await openProjectFromDialogOrBytes();
      if (res.ok && res.project) {
        loadProject(res.project, res.filePath ?? null);
        onStatus(`Открыт проект «${res.project.metadata.title}»`);
      } else if (res.error) {
        onStatus(`Ошибка открытия: ${res.error}`);
      }
    } else {
      fileInputRef.current?.click();
    }
  };

  const handleFileInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const buf = new Uint8Array(await file.arrayBuffer());
    const res = await openProjectFromDialogOrBytes(buf);
    if (res.ok && res.project) {
      loadProject(res.project, file.name);
      onStatus(`Загружен проект «${res.project.metadata.title}»`);
    } else {
      onStatus(`Ошибка чтения файла: ${res.error ?? 'некорректный формат'}`);
    }
    e.target.value = '';
  };

  return (
    <header className="top-bar">
      <div className="top-group">
        <span style={{ fontWeight: 800, color: 'var(--accent)', fontSize: 15, marginRight: 6 }}>
          ◆ {t.appName}
        </span>
        <button title={t.newProject} onClick={() => { createBlankProject('Новый проект комикса'); onStatus('Создан новый проект'); }}>
          <Plus size={14} />
        </button>
        <button title={t.open} onClick={handleOpen}>
          <FolderOpen size={14} />
        </button>
        <button
          title={t.save}
          className={dirty ? 'primary' : ''}
          onClick={handleSave}
        >
          <Save size={14} />
          <span style={{ fontSize: 12 }}>{dirty ? '*' : ''}</span>
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".comicproj,.zip"
          style={{ display: 'none' }}
          onChange={handleFileInputChange}
        />

        <span style={{ width: 1, height: 22, background: 'var(--border-subtle)', margin: '0 2px' }} />

        <button title={`${t.undo} (Ctrl+Z)`} disabled={!canUndo} onClick={undo} data-testid="btn-undo">
          <Undo2 size={14} />
        </button>
        <button title={`${t.redo} (Ctrl+Y)`} disabled={!canRedo} onClick={redo} data-testid="btn-redo">
          <Redo2 size={14} />
        </button>
      </div>

      <nav className="top-group" aria-label="Workspace modes">
        {MODE_ORDER.map((m) => (
          <button
            key={m.id}
            data-testid={`mode-tab-${m.id}`}
            className={mode === m.id ? 'active-tab' : ''}
            onClick={() => setMode(m.id)}
          >
            {m.icon}
            <span>{t.modes[m.id]}</span>
          </button>
        ))}
      </nav>

      <div className="top-group">
        <button
          title={t.commandSearch}
          onClick={() => setCommandPaletteOpen(true)}
        >
          <Search size={14} />
        </button>
        <button
          className={aiDrawerOpen ? 'active-tab' : ''}
          onClick={() => setAiDrawerOpen(!aiDrawerOpen)}
          data-testid="btn-ai-drawer"
        >
          <Sparkles size={14} />
          <span>{t.aiAssistant}</span>
        </button>
        <button
          onClick={() => setFullscreenReaderOpen(true)}
          title={t.fullscreenRead}
          data-testid="btn-fullscreen-reader"
        >
          <BookOpen size={14} />
        </button>

        <select
          aria-label="Рабочее пространство"
          style={{ width: 105, fontSize: 11, padding: '3px 5px' }}
          onChange={(e) => applyWorkspacePreset(e.target.value)}
          defaultValue={savedWorkspaces[0]?.id}
        >
          {savedWorkspaces.map((w) => (
            <option key={w.id} value={w.id}>
              {w.name}
            </option>
          ))}
        </select>

        <button
          title={theme === 'dark' ? t.themeLight : t.themeDark}
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          data-testid="btn-toggle-theme"
        >
          {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
        </button>
        <button
          title="Язык / Language"
          onClick={() => setLanguage(language === 'ru' ? 'en' : 'ru')}
          data-testid="btn-toggle-lang"
        >
          <Maximize2 size={12} style={{ display: 'none' }} />
          <span>{language.toUpperCase()}</span>
        </button>
      </div>
    </header>
  );
};
