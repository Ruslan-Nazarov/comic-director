import React, { useRef, useState } from 'react';
import { Clapperboard, FileUp, History, Plus, Replace, Trash2 } from 'lucide-react';
import { useComicStore } from '../modules/desktop/projectStore';
import type { ScriptBlockType } from '../modules/core/types';
import { createId } from '../modules/core/ids';
import {
  createScriptSnapshot,
  generateDraftStoryboardFromScript,
  parseDocxToText,
  parsePlainTextOrMarkdownScript,
  searchAndReplaceScript,
} from '../modules/story/storyEngine';

export const StoryView: React.FC<{ onStatus: (msg: string) => void }> = ({ onStatus }) => {
  const {
    project,
    activeSceneId,
    selectScene,
    setMode,
    dispatchCommand,
  } = useComicStore();

  const [viewFormat, setViewFormat] = useState<'cards' | 'text'>('cards');
  const [searchTerm, setSearchTerm] = useState('');
  const [replaceTerm, setReplaceTerm] = useState('');
  const [newBlockType, setNewBlockType] = useState<ScriptBlockType>('dialogue');
  const [newBlockChar, setNewBlockChar] = useState(project.characters[0]?.id ?? '');
  const [newBlockText, setNewBlockText] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const scene = project.scenes.find((s) => s.id === activeSceneId) ?? project.scenes[0];
  const sceneBlocks = scene
    ? project.scriptBlocks
        .filter((b) => b.sceneId === scene.id)
        .sort((a, b) => a.order - b.order)
    : [];

  const handleAddBlock = () => {
    if (!scene || !newBlockText.trim()) return;
    dispatchCommand('Добавить блок сценария', 'Add script block', (d) => {
      d.scriptBlocks.push({
        id: createId('blk'),
        sceneId: scene.id,
        type: newBlockType,
        characterId: newBlockType === 'dialogue' ? newBlockChar : undefined,
        text: newBlockText.trim(),
        order: sceneBlocks.length + 1,
      });
    });
    setNewBlockText('');
    onStatus('Добавлена строка сценария');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !scene) return;
    let text = '';
    if (file.name.toLowerCase().endsWith('.docx')) {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const parsed = parseDocxToText(bytes);
      if (parsed.error) {
        onStatus(`Ошибка импорта DOCX: ${parsed.error}`);
        return;
      }
      text = parsed.text;
    } else {
      text = await file.text();
    }
    const blocks = parsePlainTextOrMarkdownScript(text, scene.id, project.characters);
    dispatchCommand(`Импорт сценария (${file.name})`, 'Import script file', (d) => {
      d.scriptVersions.push(createScriptSnapshot(d.scriptBlocks, `До импорта ${file.name}`));
      d.scriptBlocks.push(...blocks);
    });
    onStatus(`Импортировано блоков сценария: ${blocks.length}`);
    e.target.value = '';
  };

  const handleGenerateStoryboard = () => {
    if (!scene) return;
    const { generatedStates, generatedShots } = generateDraftStoryboardFromScript(
      scene,
      sceneBlocks,
      project.characters,
      project.shots.length + 1
    );
    if (generatedShots.length === 0) {
      onStatus('В сцене нет реплик или действий для раскадровки');
      return;
    }
    dispatchCommand('Сформировать черновую раскадровку из сценария', 'Generate draft storyboard', (d) => {
      const sc = d.scenes.find((s) => s.id === scene.id);
      if (sc) sc.states.push(...generatedStates);
      d.shots.push(...generatedShots);
    });
    setMode('storyboard');
    onStatus(`Сформировано кадров черновой раскадровки: ${generatedShots.length}`);
  };

  const handleSearchReplace = () => {
    if (!searchTerm) return;
    const res = searchAndReplaceScript(project.scriptBlocks, searchTerm, replaceTerm);
    if (res.replacementsCount === 0) {
      onStatus('Совпадений в сценарии не найдено');
      return;
    }
    dispatchCommand('Поиск и замена в сценарии', 'Search and replace in script', (d) => {
      d.scriptVersions.push(createScriptSnapshot(d.scriptBlocks, `Замена «${searchTerm}»`));
      d.scriptBlocks = res.updated;
    });
    onStatus(`Выполнено замен: ${res.replacementsCount}`);
  };

  return (
    <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <div className="row">
          <h2 style={{ margin: 0, fontSize: 16 }}>Сценарный редактор и карта эпизодов</h2>
          <span className="badge">{project.chapters.length} глав · {project.scenes.length} сцен</span>
        </div>
        <div className="row">
          <button className={viewFormat === 'cards' ? 'active-tab' : ''} onClick={() => setViewFormat('cards')}>
            Режим карточек
          </button>
          <button className={viewFormat === 'text' ? 'active-tab' : ''} onClick={() => setViewFormat('text')}>
            Свободный текст
          </button>
          <button onClick={() => fileInputRef.current?.click()}>
            <FileUp size={13} /> Импорт TXT/MD/DOCX
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.md,.markdown,.docx"
            style={{ display: 'none' }}
            onChange={handleImportFile}
          />
          <button
            onClick={() => {
              dispatchCommand('Сохранить версию сценария', 'Save script snapshot', (d) => {
                d.scriptVersions.push(
                  createScriptSnapshot(d.scriptBlocks, `Версия #${d.scriptVersions.length + 1}`)
                );
              });
              onStatus('Версия текста сценария сохранена');
            }}
          >
            <History size={13} /> Снимок версии ({project.scriptVersions.length})
          </button>
          <button className="primary" onClick={handleGenerateStoryboard} data-testid="btn-auto-storyboard">
            <Clapperboard size={13} /> Черновая раскадровка из сценария
          </button>
        </div>
      </div>

      {/* Storylines & Episode Map */}
      <div className="row" style={{ overflowX: 'auto' }}>
        {project.scenes.map((sc) => {
          const line = project.storylines.find((l) => l.id === sc.storylineId);
          return (
            <div
              key={sc.id}
              className="card"
              onClick={() => selectScene(sc.id)}
              style={{
                minWidth: 190,
                marginBottom: 0,
                cursor: 'pointer',
                borderColor: sc.id === scene?.id ? 'var(--accent)' : 'var(--border-subtle)',
              }}
            >
              <div style={{ fontWeight: 700, fontSize: 12 }}>{sc.title}</div>
              <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{sc.locationName}</div>
              {line && (
                <span className="badge" style={{ marginTop: 4 }}>
                  {line.name}
                </span>
              )}
            </div>
          );
        })}
      </div>

      {/* Search & Replace */}
      <div className="card row">
        <input
          type="text"
          placeholder="Найти в сценарии..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
        <input
          type="text"
          placeholder="Заменить на..."
          value={replaceTerm}
          onChange={(e) => setReplaceTerm(e.target.value)}
        />
        <button onClick={handleSearchReplace}>
          <Replace size={13} /> Заменить всё
        </button>
      </div>

      {/* Script Blocks */}
      {viewFormat === 'cards' ? (
        <div className="col">
          {sceneBlocks.map((b) => {
            const speaker = b.characterId
              ? project.characters.find((c) => c.id === b.characterId)
              : undefined;
            return (
              <div key={b.id} className="card row" style={{ alignItems: 'flex-start' }}>
                <span className="badge" style={{ minWidth: 74, justifyContent: 'center' }}>
                  {b.type.toUpperCase()}
                </span>
                {speaker && (
                  <strong style={{ minWidth: 110, fontSize: 12, color: 'var(--accent)' }}>
                    {speaker.name}
                  </strong>
                )}
                <textarea
                  rows={2}
                  value={b.text}
                  onChange={(e) =>
                    dispatchCommand('Редактировать сценарий', 'Edit script block', (d) => {
                      const blk = d.scriptBlocks.find((x) => x.id === b.id);
                      if (blk) blk.text = e.target.value;
                    })
                  }
                />
                <button
                  onClick={() =>
                    dispatchCommand('Удалить блок сценария', 'Delete script block', (d) => {
                      d.scriptBlocks = d.scriptBlocks.filter((x) => x.id !== b.id);
                    })
                  }
                >
                  <Trash2 size={13} />
                </button>
              </div>
            );
          })}
        </div>
      ) : (
        <textarea
          rows={14}
          value={sceneBlocks
            .map((b) => {
              const sp = project.characters.find((c) => c.id === b.characterId)?.name;
              return sp ? `${sp}: ${b.text}` : b.type === 'sfx' ? `[SFX] ${b.text}` : b.text;
            })
            .join('\n')}
          onChange={(e) => {
            if (!scene) return;
            const parsed = parsePlainTextOrMarkdownScript(
              e.target.value,
              scene.id,
              project.characters
            );
            dispatchCommand('Редактировать текст сценария', 'Edit freeform script', (d) => {
              d.scriptBlocks = [
                ...d.scriptBlocks.filter((b) => b.sceneId !== scene.id),
                ...parsed,
              ];
            });
          }}
        />
      )}

      {/* Add Script Block */}
      <div className="card row">
        <select
          style={{ width: 140 }}
          value={newBlockType}
          onChange={(e) => setNewBlockType(e.target.value as ScriptBlockType)}
        >
          <option value="dialogue">Реплика</option>
          <option value="action">Действие</option>
          <option value="heading">Заголовок</option>
          <option value="sfx">Звук (SFX)</option>
          <option value="note">Заметка режиссёра</option>
        </select>
        {newBlockType === 'dialogue' && (
          <select
            style={{ width: 170 }}
            value={newBlockChar}
            onChange={(e) => setNewBlockChar(e.target.value)}
          >
            {project.characters.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        )}
        <input
          type="text"
          placeholder="Введите текст действия или реплики..."
          value={newBlockText}
          onChange={(e) => setNewBlockText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleAddBlock()}
        />
        <button className="primary" onClick={handleAddBlock}>
          <Plus size={13} /> Добавить
        </button>
      </div>
    </div>
  );
};
