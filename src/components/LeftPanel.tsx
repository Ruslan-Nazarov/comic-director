import React, { useState } from 'react';
import {
  ChevronRight,
  FolderTree,
  Library,
  Plus,
  Search,
  Star,
  UserPlus,
} from 'lucide-react';
import { useComicStore } from '../modules/desktop/projectStore';
import { assetLibrary, cloneBuiltInCharacter, type AssetKind } from '../modules/assets/library';
import { createCharacterStageState } from '../modules/characters/consistency';
import { createPropFromSpec, createSceneFromLocation } from '../modules/stage/stageManager';
import { createComicPage } from '../modules/layout/pageLayout';
import { UI_LABELS } from '../i18n/locales';
import type { PropAsset } from '../modules/assets/props';
import type { PoseAsset } from '../modules/assets/poses';
import type { LocationAsset } from '../modules/assets/locations';
import type { PageTemplateAsset } from '../modules/assets/pageTemplates';

export const LeftPanel: React.FC<{ widthPx: number; onStatus: (msg: string) => void }> = ({
  widthPx,
  onStatus,
}) => {
  const {
    project,
    language,
    activeSceneId,
    activeCharacterId,
    activePageId,
    activeStateId,
    selectScene,
    selectState,
    selectCharacter,
    selectPage,
    setMode,
    dispatchCommand,
  } = useComicStore();

  const [tab, setTab] = useState<'tree' | 'library'>('tree');
  const [libKind, setLibKind] = useState<AssetKind | 'all'>('all');
  const [search, setSearch] = useState('');
  const [onlyFav, setOnlyFav] = useState(false);

  const t = UI_LABELS[language];

  const results = assetLibrary.search(
    search,
    libKind === 'all' ? undefined : libKind,
    onlyFav ? project.favoriteAssetIds : undefined
  );

  const handleUseAsset = (assetId: string, kind: AssetKind, payload: unknown) => {
    if (kind === 'character') {
      const cloned = cloneBuiltInCharacter(assetId);
      if (!cloned) return;
      dispatchCommand(
        `Добавить персонажа ${cloned.name}`,
        `Add character ${cloned.name}`,
        (draft) => {
          if (!draft.characters.some((c) => c.id === cloned.id)) {
            draft.characters.push(cloned);
          }
          const sc = draft.scenes.find((s) => s.id === activeSceneId);
          const st = sc?.states.find((x) => x.id === activeStateId) ?? sc?.states[0];
          if (st && !st.characters.some((c) => c.characterId === cloned.id)) {
            st.characters.push(createCharacterStageState(cloned, { x: 0.4, y: 0, z: 0.4 }));
          }
        }
      );
      onStatus(`Персонаж «${cloned.name}» добавлен в проект и сцену`);
    } else if (kind === 'prop') {
      const pr = payload as PropAsset;
      dispatchCommand(`Добавить реквизит: ${pr.nameRu}`, `Add prop ${pr.nameEn}`, (draft) => {
        const sc = draft.scenes.find((s) => s.id === activeSceneId);
        if (!sc) return;
        const prop = createPropFromSpec(
          pr.nameRu,
          pr.geometry,
          { x: 0, y: 0, z: 0 },
          { ...pr.defaultScale },
          pr.color
        );
        prop.secondaryColor = pr.secondaryColor;
        sc.props.push(prop);
      });
      onStatus(`Реквизит «${pr.nameRu}» добавлен в сцену`);
    } else if (kind === 'pose') {
      const ps = payload as PoseAsset;
      dispatchCommand(`Применить позу: ${ps.nameRu}`, `Apply pose ${ps.nameEn}`, (draft) => {
        const sc = draft.scenes.find((s) => s.id === activeSceneId);
        const st = sc?.states.find((x) => x.id === activeStateId) ?? sc?.states[0];
        const ch = st?.characters.find((c) => c.characterId === activeCharacterId) ?? st?.characters[0];
        if (ch) {
          ch.poseId = ps.id;
          ch.pose = JSON.parse(JSON.stringify(ps.pose));
        }
      });
      onStatus(`Поза «${ps.nameRu}» применена`);
    } else if (kind === 'location') {
      const loc = payload as LocationAsset;
      dispatchCommand(`Создать сцену: ${loc.nameRu}`, `Create scene ${loc.nameEn}`, (draft) => {
        const chId = draft.chapters[0]?.id ?? 'chap_1';
        const newSc = createSceneFromLocation(chId, loc.nameRu, loc.id);
        draft.scenes.push(newSc);
        draft.chapters[0]?.sceneIds.push(newSc.id);
      });
      onStatus(`Локация «${loc.nameRu}» создана как новая сцена`);
    } else if (kind === 'page-template') {
      const tpl = payload as PageTemplateAsset;
      dispatchCommand(`Добавить страницу (${tpl.nameRu})`, `Add page (${tpl.nameEn})`, (draft) => {
        const pg = createComicPage(draft.chapters[0]?.id ?? 'chap_1', draft.pages.length + 1, {
          format: tpl.format,
          templateId: tpl.id,
        });
        draft.pages.push(pg);
      });
      onStatus(`Создана новая страница по шаблону «${tpl.nameRu}»`);
    }
  };

  const toggleFavorite = (assetId: string) => {
    dispatchCommand('Избранное библиотеки', 'Toggle favorite asset', (draft) => {
      const idx = draft.favoriteAssetIds.indexOf(assetId);
      if (idx >= 0) draft.favoriteAssetIds.splice(idx, 1);
      else draft.favoriteAssetIds.push(assetId);
    });
  };

  return (
    <aside className="side-panel" style={{ width: widthPx }}>
      <div className="row" style={{ padding: 8, borderBottom: '1px solid var(--border-subtle)' }}>
        <button
          style={{ flex: 1, justifyContent: 'center' }}
          className={tab === 'tree' ? 'active-tab' : ''}
          onClick={() => setTab('tree')}
        >
          <FolderTree size={14} />
          <span>{t.projectTree}</span>
        </button>
        <button
          style={{ flex: 1, justifyContent: 'center' }}
          className={tab === 'library' ? 'active-tab' : ''}
          onClick={() => setTab('library')}
          data-testid="btn-left-library"
        >
          <Library size={14} />
          <span>{t.assetsLibrary}</span>
        </button>
      </div>

      {tab === 'tree' ? (
        <div className="panel-scroll">
          <div className="section-title">Главы и сцены</div>
          {project.chapters.map((ch) => (
            <div key={ch.id} className="card">
              <div style={{ fontWeight: 700, fontSize: 12, marginBottom: 4 }}>{ch.title}</div>
              {project.scenes
                .filter((sc) => sc.chapterId === ch.id)
                .map((sc) => (
                  <div key={sc.id} style={{ marginBottom: 4 }}>
                    <div
                      className={`list-item ${sc.id === activeSceneId ? 'selected' : ''}`}
                      onClick={() => {
                        selectScene(sc.id);
                        setMode('stage');
                      }}
                    >
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {sc.title}
                      </span>
                      <ChevronRight size={13} />
                    </div>
                    {sc.id === activeSceneId &&
                      sc.states.map((st) => (
                        <div
                          key={st.id}
                          className={`list-item ${st.id === activeStateId ? 'selected' : ''}`}
                          style={{ marginLeft: 12, fontSize: 11, padding: '3px 6px' }}
                          onClick={() => selectState(st.id)}
                        >
                          <span>• {st.name}</span>
                        </div>
                      ))}
                  </div>
                ))}
            </div>
          ))}

          <div className="row" style={{ justifyContent: 'space-between' }}>
            <div className="section-title">Актёры ({project.characters.length})</div>
            <button
              style={{ padding: '2px 6px', fontSize: 11 }}
              onClick={() => {
                setTab('library');
                setLibKind('character');
              }}
            >
              <UserPlus size={12} />
            </button>
          </div>
          {project.characters.map((c) => (
            <div
              key={c.id}
              className={`list-item ${c.id === activeCharacterId ? 'selected' : ''}`}
              onClick={() => {
                selectCharacter(c.id);
                setMode('characters');
              }}
            >
              <span>{c.name}</span>
              <span style={{ fontSize: 10, color: 'var(--text-secondary)' }}>{c.role.slice(0, 14)}</span>
            </div>
          ))}

          <div className="row" style={{ justifyContent: 'space-between', marginTop: 8 }}>
            <div className="section-title">Страницы ({project.pages.length})</div>
            <button
              style={{ padding: '2px 6px', fontSize: 11 }}
              onClick={() =>
                dispatchCommand('Добавить страницу', 'Add page', (draft) => {
                  draft.pages.push(
                    createComicPage(draft.chapters[0]?.id ?? 'chap_1', draft.pages.length + 1)
                  );
                })
              }
            >
              <Plus size={12} />
            </button>
          </div>
          {project.pages.map((pg) => (
            <div
              key={pg.id}
              className={`list-item ${pg.id === activePageId ? 'selected' : ''}`}
              onClick={() => {
                selectPage(pg.id);
                setMode('pages');
              }}
            >
              <span>Стр. {pg.pageNumber}: {pg.title}</span>
              <span className="badge">{pg.format}</span>
            </div>
          ))}
        </div>
      ) : (
        <div className="panel-scroll">
          <div className="row" style={{ marginBottom: 6 }}>
            <Search size={14} style={{ color: 'var(--text-secondary)' }} />
            <input
              type="text"
              placeholder="Поиск ресурсов..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="row" style={{ marginBottom: 8 }}>
            <select
              value={libKind}
              onChange={(e) => setLibKind(e.target.value as AssetKind | 'all')}
            >
              <option value="all">Все категории ({assetLibrary.getAllBuiltIn().length})</option>
              <option value="character">Персонажи (13)</option>
              <option value="pose">Позы (115)</option>
              <option value="location">Локации (16)</option>
              <option value="prop">Реквизит (105)</option>
              <option value="page-template">Шаблоны страниц (10)</option>
              <option value="audio">Звуковые эффекты (6)</option>
            </select>
            <button
              className={onlyFav ? 'active-tab' : ''}
              onClick={() => setOnlyFav(!onlyFav)}
              title="Избранное"
            >
              <Star size={13} />
            </button>
          </div>

          <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginBottom: 6 }}>
            Найдено: {results.length} · Проверенные лицензии (CC0)
          </div>

          {results.slice(0, 60).map((item) => {
            const isFav = project.favoriteAssetIds.includes(item.id);
            return (
              <div key={item.id} className="card" style={{ padding: 7 }}>
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <strong style={{ fontSize: 12 }}>{item.nameRu}</strong>
                  <button
                    style={{ padding: '2px 4px', border: 'none', background: 'transparent' }}
                    onClick={() => toggleFavorite(item.id)}
                  >
                    <Star
                      size={12}
                      fill={isFav ? 'var(--accent)' : 'none'}
                      color={isFav ? 'var(--accent)' : 'var(--text-secondary)'}
                    />
                  </button>
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-secondary)', margin: '2px 0 5px' }}>
                  {item.kind} · {item.license}
                </div>
                <button
                  style={{ width: '100%', justifyContent: 'center', fontSize: 11 }}
                  onClick={() => handleUseAsset(item.id, item.kind, item.payload)}
                >
                  <Plus size={12} />
                  Применить / Добавить
                </button>
              </div>
            );
          })}
        </div>
      )}
    </aside>
  );
};
