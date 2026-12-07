import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  AlignJustify,
  Eye,
  MessageSquarePlus,
  Plus,
  Sparkles,
} from 'lucide-react';
import type { BubbleType, PageFormatId } from '../modules/core/types';
import { useComicStore } from '../modules/desktop/projectStore';
import { BUILTIN_PAGE_TEMPLATES } from '../modules/assets/pageTemplates';
import {
  autoAlignPanels,
  createComicPage,
  createCustomPanel,
  PAGE_FORMATS,
} from '../modules/layout/pageLayout';
import {
  analyzePageLettering,
  computeCharacterHeadInPageCoords,
  createLetteringBubble,
} from '../modules/lettering/letteringEngine';
import { renderComicPageToPng } from '../modules/lettering/pageCompositor';
import { pngBytesToDataUrl } from '../modules/render/pngEncoder';

export const PagesView: React.FC<{ onStatus: (msg: string) => void }> = ({ onStatus }) => {
  const {
    project,
    activePageId,
    activePanelId,
    activeBubbleId,
    selectPage,
    selectPanel,
    selectBubble,
    jumpFromPanelToScene,
    dispatchCommand,
  } = useComicStore();

  const [newBubbleType, setNewBubbleType] = useState<BubbleType>('speech');
  const [newBubbleText, setNewBubbleText] = useState('Новая реплика персонажа!');

  const page = project.pages.find((p) => p.id === activePageId) ?? project.pages[0];

  const pagePreviewUrl = useMemo(() => {
    if (!page) return '';
    const rendered = renderComicPageToPng(project, page, 0.52);
    return pngBytesToDataUrl(rendered.pngBytes);
  }, [project, page]);

  const diagnostics = useMemo(() => {
    if (!page) return [];
    return analyzePageLettering(page, project);
  }, [page, project]);

  if (!page) return null;

  const aspect = page.widthPx / Math.max(1, page.heightPx);
  const canvasH = Math.min(620, page.format === 'Webtoon' ? 760 : 590);
  const canvasW = Math.round(canvasH * aspect);

  const handleAddPage = (format: PageFormatId = 'A4') => {
    let createdId = '';
    dispatchCommand('Добавить страницу комикса', 'Add comic page', (d) => {
      const next = createComicPage(d.chapters[0]?.id ?? 'chap_1', d.pages.length + 1, { format });
      createdId = next.id;
      d.pages.push(next);
    });
    if (createdId) selectPage(createdId);
    onStatus(`Добавлена страница формата ${format}`);
  };

  const handleAddBubble = () => {
    const targetPanel =
      page.panels.find((pl) => pl.id === activePanelId) ?? page.panels[0];
    if (!targetPanel || !newBubbleText.trim()) return;

    const charHead = project.characters[0]
      ? computeCharacterHeadInPageCoords(project, page, targetPanel.id, project.characters[0].id)
      : null;

    const bubble = createLetteringBubble(targetPanel.id, newBubbleType, newBubbleText.trim(), {
      x: Number((targetPanel.x + 0.03).toFixed(3)),
      y: Number((targetPanel.y + 0.03).toFixed(3)),
      width: Math.min(0.32, targetPanel.width * 0.8),
      height: 0.09,
      readingOrder: page.bubbles.length + 1,
      tailTarget: charHead ?? {
        x: targetPanel.x + targetPanel.width * 0.45,
        y: targetPanel.y + targetPanel.height * 0.45,
      },
    });

    dispatchCommand('Добавить реплику / звук на страницу', 'Add lettering bubble', (d) => {
      const pg = d.pages.find((p) => p.id === page.id);
      if (pg) pg.bubbles.push(bubble);
    });
    selectBubble(bubble.id);
    onStatus(`Добавлена надпись: «${bubble.text.slice(0, 24)}»`);
  };

  return (
    <div style={{ padding: 10, display: 'flex', flexDirection: 'column', height: '100%', gap: 8 }}>
      {/* Toolbar */}
      <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <div className="row">
          <select
            style={{ width: 190 }}
            value={page.id}
            onChange={(e) => selectPage(e.target.value)}
          >
            {project.pages.map((p) => (
              <option key={p.id} value={p.id}>
                Стр. {p.pageNumber} — {p.title} ({p.format})
              </option>
            ))}
          </select>

          <button onClick={() => handleAddPage('A4')} data-testid="btn-add-page">
            <Plus size={13} /> + Страница
          </button>

          <select
            style={{ width: 150 }}
            value={page.format}
            onChange={(e) => {
              const fmt = e.target.value as PageFormatId;
              const spec = PAGE_FORMATS[fmt];
              dispatchCommand(`Формат страницы: ${fmt}`, 'Change page format', (d) => {
                const pg = d.pages.find((p) => p.id === page.id);
                if (pg) {
                  pg.format = fmt;
                  pg.widthPx = spec.defaultWidthPx;
                  pg.heightPx = spec.defaultHeightPx;
                }
              });
            }}
          >
            {Object.values(PAGE_FORMATS).map((f) => (
              <option key={f.id} value={f.id}>
                {f.nameRu}
              </option>
            ))}
          </select>

          <select
            style={{ width: 170 }}
            value={page.templateId ?? ''}
            onChange={(e) => {
              const tpl = BUILTIN_PAGE_TEMPLATES.find((t) => t.id === e.target.value);
              if (!tpl) return;
              dispatchCommand(`Применить шаблон: ${tpl.nameRu}`, 'Apply page template', (d) => {
                const pg = d.pages.find((p) => p.id === page.id);
                if (pg) {
                  pg.templateId = tpl.id;
                  const existingShots = pg.panels.map((p) => p.shotId);
                  pg.panels = tpl.createPanels().map((np, i) => ({
                    ...np,
                    shotId: existingShots[i],
                  }));
                }
              });
              onStatus(`Применён шаблон «${tpl.nameRu}»`);
            }}
          >
            {BUILTIN_PAGE_TEMPLATES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.nameRu}
              </option>
            ))}
          </select>
        </div>

        <div className="row">
          <select
            style={{ width: 145 }}
            value={project.publication.readingDirection}
            onChange={(e) =>
              dispatchCommand('Направление чтения', 'Reading direction', (d) => {
                d.publication.readingDirection = e.target.value as 'ltr' | 'rtl';
              })
            }
          >
            <option value="ltr">Слева направо (LTR)</option>
            <option value="rtl">Справа налево (Манга)</option>
          </select>

          <button
            onClick={() =>
              dispatchCommand('Выровнять панели сеткой', 'Auto-align panels', (d) => {
                const pg = d.pages.find((p) => p.id === page.id);
                if (pg) pg.panels = autoAlignPanels(pg);
              })
            }
          >
            <AlignJustify size={13} /> Выровнять
          </button>

          <button
            onClick={() =>
              dispatchCommand('Добавить произвольную панель', 'Add custom panel', (d) => {
                const pg = d.pages.find((p) => p.id === page.id);
                if (pg) {
                  pg.panels.push(
                    createCustomPanel(0.28, 0.28, 0.42, 0.34, 'diagonal', [
                      { x: 0.08, y: 0 },
                      { x: 1, y: 0 },
                      { x: 0.92, y: 1 },
                      { x: 0, y: 1 },
                    ])
                  );
                }
              })
            }
          >
            + Панель
          </button>
        </div>
      </div>

      {/* Add Lettering Bar */}
      <div className="card row" style={{ marginBottom: 0 }}>
        <select
          style={{ width: 140 }}
          value={newBubbleType}
          onChange={(e) => setNewBubbleType(e.target.value as BubbleType)}
        >
          <option value="speech">Речь</option>
          <option value="thought">Мысли</option>
          <option value="whisper">Шёпот</option>
          <option value="scream">Крик</option>
          <option value="phone">Телефон</option>
          <option value="caption">Авторская вставка</option>
          <option value="sfx">Звук (SFX)</option>
        </select>
        <input
          type="text"
          value={newBubbleText}
          onChange={(e) => setNewBubbleText(e.target.value)}
          placeholder="Текст реплики или звукового эффекта..."
          data-testid="input-bubble-text"
        />
        <button className="primary" onClick={handleAddBubble} data-testid="btn-add-bubble">
          <MessageSquarePlus size={13} /> Добавить реплику
        </button>
        {activePanelId && page.panels.find((p) => p.id === activePanelId)?.shotId && (
          <button onClick={() => jumpFromPanelToScene(activePanelId)}>
            <Eye size={13} /> Открыть 3D-сцену панели
          </button>
        )}
      </div>

      {/* Main Page Canvas + Diagnostics */}
      <div style={{ flex: 1, minHeight: 0, display: 'flex', gap: 12, overflow: 'auto', padding: 6 }}>
        <div
          style={{
            position: 'relative',
            width: canvasW,
            height: canvasH,
            flexShrink: 0,
            margin: '0 auto',
            boxShadow: '0 10px 30px rgba(0,0,0,0.45)',
            background: '#ffffff',
          }}
        >
          {pagePreviewUrl && (
            <img
              src={pagePreviewUrl}
              alt={page.title}
              style={{ width: '100%', height: '100%', display: 'block', pointerEvents: 'none' }}
            />
          )}

          {/* Interactive overlay boxes for selecting panels & bubbles */}
          {page.panels.map((pl) => (
            <div
              key={pl.id}
              onClick={() => {
                selectBubble(null);
                selectPanel(pl.id);
              }}
              style={{
                position: 'absolute',
                left: `${pl.x * 100}%`,
                top: `${pl.y * 100}%`,
                width: `${pl.width * 100}%`,
                height: `${pl.height * 100}%`,
                border:
                  pl.id === activePanelId
                    ? '2px dashed var(--accent)'
                    : '1px solid transparent',
                cursor: 'pointer',
                zIndex: pl.zIndex,
              }}
            />
          ))}

          {page.bubbles.map((b) => (
            <div
              key={b.id}
              onClick={(e) => {
                e.stopPropagation();
                selectBubble(b.id);
              }}
              style={{
                position: 'absolute',
                left: `${b.x * 100}%`,
                top: `${b.y * 100}%`,
                width: `${b.width * 100}%`,
                height: `${b.height * 100}%`,
                border:
                  b.id === activeBubbleId
                    ? '2px solid var(--accent)'
                    : '1px dashed rgba(249,115,22,0.35)',
                cursor: 'pointer',
                zIndex: 50,
              }}
            />
          ))}
        </div>

        <div className="col" style={{ width: 250, flexShrink: 0 }}>
          <div className="card col">
            <div className="row">
              <AlertTriangle
                size={14}
                color={diagnostics.length > 0 ? 'var(--warning)' : 'var(--success)'}
              />
              <strong style={{ fontSize: 12 }}>
                Проверка типографики ({diagnostics.length})
              </strong>
            </div>
            {diagnostics.length === 0 ? (
              <div style={{ fontSize: 11, color: 'var(--success)' }}>
                ✓ Переполнения текста, ошибок порядка чтения и перекрытий лиц не обнаружено.
              </div>
            ) : (
              diagnostics.map((d) => (
                <div key={d.id} style={{ fontSize: 11, color: 'var(--warning)' }}>
                  • {d.messageRu}
                </div>
              ))
            )}
          </div>

          <div className="card col">
            <strong style={{ fontSize: 12 }}>
              <Sparkles size={12} /> Панели ({page.panels.length})
            </strong>
            {page.panels.map((pl, idx) => (
              <div
                key={pl.id}
                className={`list-item ${pl.id === activePanelId ? 'selected' : ''}`}
                onClick={() => {
                  selectBubble(null);
                  selectPanel(pl.id);
                }}
              >
                <span style={{ fontSize: 11 }}>
                  Панель #{idx + 1} ({pl.shape})
                </span>
                <span style={{ fontSize: 10, color: 'var(--text-secondary)' }}>
                  {pl.shotId ? 'Кадр привязан' : 'Пусто'}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
