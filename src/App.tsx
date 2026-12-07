import React, { useEffect, useState } from 'react';
import {
  loadBrowserAutosave,
  useComicStore,
} from './modules/desktop/projectStore';
import { getElectronBridge } from './modules/desktop/electronBridge';
import { TopBar } from './components/TopBar';
import { LeftPanel } from './components/LeftPanel';
import { RightInspector } from './components/RightInspector';
import { BottomTimeline } from './components/BottomTimeline';
import { PaintRetouchOverlay } from './components/PaintRetouchOverlay';
import { CommandPalette } from './components/CommandPalette';
import { FullscreenReader } from './components/FullscreenReader';
import { AiAssistantDrawer } from './components/AiAssistantDrawer';
import { StoryView } from './views/StoryView';
import { CharactersView } from './views/CharactersView';
import { StageView } from './views/StageView';
import { CameraView } from './views/CameraView';
import { StoryboardView } from './views/StoryboardView';
import { PagesView } from './views/PagesView';
import { PublishView } from './views/PublishView';
import type { Project } from './modules/core/types';

export const App: React.FC = () => {
  const {
    project,
    theme,
    mode,
    dirty,
    lastSavedAt,
    leftPanelWidth,
    rightPanelWidth,
    bottomPanelHeight,
    showLeftPanel,
    showRightPanel,
    showBottomPanel,
    undo,
    redo,
    loadProject,
    setCommandPaletteOpen,
    updateLayoutDimensions,
  } = useComicStore();

  const [statusMessage, setStatusMessage] = useState(
    'Готово к работе. Загружен демонстрационный проект.'
  );
  const [recoveryBanner, setRecoveryBanner] = useState<{
    savedAt: string;
    project: Project;
  } | null>(null);

  // Apply theme attribute to document root
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  // Check crash recovery journal on startup
  useEffect(() => {
    const checkRecovery = async () => {
      const bridge = getElectronBridge();
      if (bridge) {
        const res = await bridge.readRecoveryAutosave();
        if (res.found && res.projectJson) {
          try {
            const parsed = JSON.parse(res.projectJson) as Project;
            setRecoveryBanner({ savedAt: res.savedAt ?? '', project: parsed });
          } catch {
            // ignore corrupted recovery
          }
        }
      } else {
        const ls = loadBrowserAutosave();
        if (ls && ls.project.metadata.id !== project.metadata.id) {
          setRecoveryBanner(ls);
        }
      }
    };
    checkRecovery();
  }, []);

  // Periodic Electron crash-recovery autosave every 20 seconds when dirty
  useEffect(() => {
    if (!dirty) return;
    const timer = setInterval(() => {
      const bridge = getElectronBridge();
      if (bridge) {
        bridge.writeRecoveryAutosave(JSON.stringify(project)).catch(() => {});
      }
    }, 20000);
    return () => clearInterval(timer);
  }, [dirty, project]);

  // Global Keyboard Shortcuts (Ctrl+Z, Ctrl+Y, Ctrl+K)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inText =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen(true);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !inText) {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y' && !inText) {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [undo, redo, setCommandPaletteOpen]);

  const startResizeLeft = (e: React.MouseEvent) => {
    const startX = e.clientX;
    const startW = leftPanelWidth;
    const onMove = (me: MouseEvent) => {
      updateLayoutDimensions({
        leftPanelWidth: Math.max(200, Math.min(440, startW + (me.clientX - startX))),
      });
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const startResizeRight = (e: React.MouseEvent) => {
    const startX = e.clientX;
    const startW = rightPanelWidth;
    const onMove = (me: MouseEvent) => {
      updateLayoutDimensions({
        rightPanelWidth: Math.max(220, Math.min(460, startW - (me.clientX - startX))),
      });
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const startResizeBottom = (e: React.MouseEvent) => {
    const startY = e.clientY;
    const startH = bottomPanelHeight;
    const onMove = (me: MouseEvent) => {
      updateLayoutDimensions({
        bottomPanelHeight: Math.max(120, Math.min(340, startH - (me.clientY - startY))),
      });
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  return (
    <div className="app-shell" data-testid="app-shell">
      <TopBar onStatus={setStatusMessage} />

      {recoveryBanner && (
        <div
          className="row"
          style={{
            background: 'var(--accent-soft)',
            borderBottom: '1px solid var(--accent)',
            padding: '5px 12px',
            justifyContent: 'space-between',
          }}
        >
          <span>
            Обнаружено автосохранение для восстановления ({recoveryBanner.savedAt.slice(0, 19).replace('T', ' ')}). Восстановить?
          </span>
          <div className="row">
            <button
              className="primary"
              onClick={() => {
                loadProject(recoveryBanner.project, null);
                setRecoveryBanner(null);
                setStatusMessage('Проект восстановлен из автосохранения');
              }}
            >
              Восстановить
            </button>
            <button
              onClick={() => {
                getElectronBridge()?.clearRecoveryAutosave();
                setRecoveryBanner(null);
              }}
            >
              Игнорировать
            </button>
          </div>
        </div>
      )}

      <div className="main-body">
        {showLeftPanel && (
          <>
            <LeftPanel widthPx={leftPanelWidth} onStatus={setStatusMessage} />
            <div className="resizer-v" onMouseDown={startResizeLeft} />
          </>
        )}

        <div className="center-column">
          <main className="center-workspace" data-testid={`workspace-${mode}`}>
            {mode === 'story' && <StoryView onStatus={setStatusMessage} />}
            {mode === 'characters' && <CharactersView onStatus={setStatusMessage} />}
            {mode === 'stage' && <StageView onStatus={setStatusMessage} />}
            {mode === 'camera' && <CameraView onStatus={setStatusMessage} />}
            {mode === 'storyboard' && <StoryboardView onStatus={setStatusMessage} />}
            {mode === 'pages' && <PagesView onStatus={setStatusMessage} />}
            {mode === 'publish' && <PublishView onStatus={setStatusMessage} />}
          </main>

          {showBottomPanel && (
            <>
              <div className="resizer-h" onMouseDown={startResizeBottom} />
              <BottomTimeline heightPx={bottomPanelHeight} onStatus={setStatusMessage} />
            </>
          )}
        </div>

        {showRightPanel && (
          <>
            <div className="resizer-v" onMouseDown={startResizeRight} />
            <RightInspector widthPx={rightPanelWidth} onStatus={setStatusMessage} />
          </>
        )}
      </div>

      <footer className="status-bar">
        <span>{statusMessage}</span>
        <span>
          {project.metadata.title} · {dirty ? 'Есть несохранённые изменения' : 'Сохранено'}
          {lastSavedAt ? ` (${lastSavedAt.slice(11, 19)})` : ''}
        </span>
      </footer>

      <PaintRetouchOverlay />
      <CommandPalette />
      <FullscreenReader />
      <AiAssistantDrawer onStatus={setStatusMessage} />
    </div>
  );
};
