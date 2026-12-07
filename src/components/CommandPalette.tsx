import React, { useState } from 'react';
import { Search, X } from 'lucide-react';
import { useComicStore } from '../modules/desktop/projectStore';
import type { WorkspaceMode } from '../modules/core/types';

export const CommandPalette: React.FC = () => {
  const {
    commandPaletteOpen,
    setCommandPaletteOpen,
    setMode,
    undo,
    redo,
    setFullscreenReaderOpen,
    setAiDrawerOpen,
    theme,
    setTheme,
  } = useComicStore();
  const [query, setQuery] = useState('');

  if (!commandPaletteOpen) return null;

  const commands: Array<{ id: string; label: string; run: () => void }> = [
    { id: 'm_story', label: 'Перейти в режим: Сценарий', run: () => setMode('story') },
    { id: 'm_chars', label: 'Перейти в режим: Персонажи', run: () => setMode('characters') },
    { id: 'm_stage', label: 'Перейти в режим: Постановка', run: () => setMode('stage') },
    { id: 'm_cam', label: 'Перейти в режим: Камера', run: () => setMode('camera') },
    { id: 'm_board', label: 'Перейти в режим: Раскадровка', run: () => setMode('storyboard') },
    { id: 'm_pages', label: 'Перейти в режим: Страницы', run: () => setMode('pages') },
    { id: 'm_pub', label: 'Перейти в режим: Публикация и Экспорт', run: () => setMode('publish') },
    { id: 'undo', label: 'Отменить действие (Undo)', run: undo },
    { id: 'redo', label: 'Повторить действие (Redo)', run: redo },
    { id: 'reader', label: 'Открыть полноэкранный просмотр комикса', run: () => setFullscreenReaderOpen(true) },
    { id: 'ai', label: 'Открыть ИИ-ассистент', run: () => setAiDrawerOpen(true) },
    { id: 'theme', label: 'Переключить светлую/тёмную тему', run: () => setTheme(theme === 'dark' ? 'light' : 'dark') },
  ];

  const filtered = commands.filter((c) =>
    c.label.toLowerCase().includes(query.trim().toLowerCase())
  );

  return (
    <div className="modal-backdrop" onClick={() => setCommandPaletteOpen(false)}>
      <div className="modal-box" style={{ width: 460 }} onClick={(e) => e.stopPropagation()}>
        <div className="row" style={{ padding: 10, borderBottom: '1px solid var(--border-subtle)' }}>
          <Search size={15} />
          <input
            type="text"
            autoFocus
            placeholder="Поиск команды или режима..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button onClick={() => setCommandPaletteOpen(false)}>
            <X size={14} />
          </button>
        </div>
        <div style={{ maxHeight: 300, overflowY: 'auto', padding: 8 }}>
          {filtered.map((cmd) => (
            <div
              key={cmd.id}
              className="list-item"
              onClick={() => {
                cmd.run();
                setCommandPaletteOpen(false);
              }}
            >
              <span>{cmd.label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
