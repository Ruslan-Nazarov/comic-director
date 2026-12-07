import React from 'react';
import { Copy, Eye, FlipHorizontal2, Paintbrush, Trash2, Wand2 } from 'lucide-react';
import type {
  ArtStyleId,
  BubbleType,
  EmotionPresetId,
  StagePlaneLayer,
  TimeOfDayPreset,
} from '../modules/core/types';
import { useComicStore } from '../modules/desktop/projectStore';
import { ART_STYLE_PRESETS, createDefaultArtStyle, createTimeOfDayAtmosphereAndLights } from '../modules/render/styles';
import { EMOTION_PRESETS, createExpression } from '../modules/characters/expressions';
import { mirrorPose } from '../modules/characters/skeleton';
import { BUILTIN_POSES } from '../modules/assets/poses';
import { cloneStageProp, snapPropToSurface, snapVec3ToGrid } from '../modules/stage/stageManager';
import { UI_LABELS } from '../i18n/locales';

export const RightInspector: React.FC<{ widthPx: number; onStatus: (msg: string) => void }> = ({
  widthPx,
  onStatus,
}) => {
  const {
    project,
    language,
    mode,
    activeSceneId,
    activeStateId,
    activeCharacterId,
    activePropId,
    activePageId,
    activePanelId,
    activeBubbleId,
    activeShotId,
    selectProp,
    jumpFromPanelToScene,
    setRetouchModalShotId,
    dispatchCommand,
  } = useComicStore();

  const t = UI_LABELS[language];
  const scene = project.scenes.find((s) => s.id === activeSceneId);
  const state = scene?.states.find((st) => st.id === activeStateId) ?? scene?.states[0];
  const charInState = state?.characters.find((c) => c.characterId === activeCharacterId);
  const charTpl = project.characters.find((c) => c.id === activeCharacterId);
  const prop = scene?.props.find((p) => p.id === activePropId);
  const page = project.pages.find((p) => p.id === activePageId);
  const panel = page?.panels.find((pl) => pl.id === activePanelId);
  const bubble = page?.bubbles.find((b) => b.id === activeBubbleId);
  const shot = project.shots.find((s) => s.id === activeShotId);

  return (
    <aside className="side-panel right" style={{ width: widthPx }}>
      <div
        style={{
          padding: '8px 10px',
          borderBottom: '1px solid var(--border-subtle)',
          fontWeight: 700,
          fontSize: 12,
        }}
      >
        {t.inspector}
      </div>
      <div className="panel-scroll">
        {/* PAGES MODE INSPECTOR */}
        {mode === 'pages' && page && (
          <>
            {bubble ? (
              <div className="card col">
                <div className="section-title" style={{ marginTop: 0 }}>
                  Реплика / Пузырь
                </div>
                <label>Тип пузыря</label>
                <select
                  value={bubble.type}
                  onChange={(e) =>
                    dispatchCommand('Изменить тип пузыря', 'Change bubble type', (d) => {
                      const b = d.pages.find((p) => p.id === page.id)?.bubbles.find((x) => x.id === bubble.id);
                      if (b) b.type = e.target.value as BubbleType;
                    })
                  }
                >
                  <option value="speech">Обычная речь</option>
                  <option value="thought">Мысли</option>
                  <option value="whisper">Шёпот (пунктир)</option>
                  <option value="scream">Крик (взрыв)</option>
                  <option value="phone">Телефон / Радио</option>
                  <option value="caption">Авторская вставка</option>
                  <option value="sfx">Звуковой эффект (SFX)</option>
                </select>
                <label>Текст (кириллица / Unicode)</label>
                <textarea
                  rows={3}
                  value={bubble.text}
                  onChange={(e) =>
                    dispatchCommand('Редактировать текст реплики', 'Edit bubble text', (d) => {
                      const b = d.pages.find((p) => p.id === page.id)?.bubbles.find((x) => x.id === bubble.id);
                      if (b) b.text = e.target.value;
                    })
                  }
                />
                <div className="field-grid">
                  <div>
                    <label>Кегль (px)</label>
                    <input
                      type="number"
                      min={10}
                      max={64}
                      value={bubble.typography.fontSize}
                      onChange={(e) =>
                        dispatchCommand('Размер шрифта', 'Font size', (d) => {
                          const b = d.pages.find((p) => p.id === page.id)?.bubbles.find((x) => x.id === bubble.id);
                          if (b) b.typography.fontSize = Number(e.target.value) || 16;
                        })
                      }
                    />
                  </div>
                  <div>
                    <label>Порядок чтения</label>
                    <input
                      type="number"
                      min={1}
                      value={bubble.readingOrder}
                      onChange={(e) =>
                        dispatchCommand('Порядок чтения', 'Reading order', (d) => {
                          const b = d.pages.find((p) => p.id === page.id)?.bubbles.find((x) => x.id === bubble.id);
                          if (b) b.readingOrder = Number(e.target.value) || 1;
                        })
                      }
                    />
                  </div>
                </div>
                <div className="row">
                  <label style={{ flex: 1 }}>
                    <input
                      type="checkbox"
                      checked={bubble.tailEnabled}
                      onChange={(e) =>
                        dispatchCommand('Хвостик пузыря', 'Toggle bubble tail', (d) => {
                          const b = d.pages.find((p) => p.id === page.id)?.bubbles.find((x) => x.id === bubble.id);
                          if (b) b.tailEnabled = e.target.checked;
                        })
                      }
                    />{' '}
                    Хвостик
                  </label>
                  <button
                    onClick={() =>
                      dispatchCommand('Удалить пузырь', 'Delete bubble', (d) => {
                        const pg = d.pages.find((p) => p.id === page.id);
                        if (pg) pg.bubbles = pg.bubbles.filter((x) => x.id !== bubble.id);
                      })
                    }
                  >
                    <Trash2 size={13} /> Удалить
                  </button>
                </div>
              </div>
            ) : null}

            {panel && (
              <div className="card col">
                <div className="section-title" style={{ marginTop: 0 }}>
                  Панель комикса
                </div>
                <label>Привязанный кадр</label>
                <select
                  value={panel.shotId ?? ''}
                  onChange={(e) =>
                    dispatchCommand('Назначить кадр в панель', 'Assign shot to panel', (d) => {
                      const pl = d.pages.find((p) => p.id === page.id)?.panels.find((x) => x.id === panel.id);
                      if (pl) pl.shotId = e.target.value || undefined;
                    })
                  }
                >
                  <option value="">(Пустая панель)</option>
                  {project.shots.map((sh) => (
                    <option key={sh.id} value={sh.id}>
                      {sh.title}
                    </option>
                  ))}
                </select>

                <div className="field-grid">
                  <div>
                    <label>Форма</label>
                    <select
                      value={panel.shape}
                      onChange={(e) =>
                        dispatchCommand('Форма панели', 'Panel shape', (d) => {
                          const pl = d.pages.find((p) => p.id === page.id)?.panels.find((x) => x.id === panel.id);
                          if (pl) {
                            pl.shape = e.target.value as 'rect' | 'diagonal' | 'polygon';
                            if (pl.shape === 'diagonal') {
                              pl.vertices = [
                                { x: 0, y: 0 },
                                { x: 1, y: 0 },
                                { x: 0.85, y: 1 },
                                { x: 0, y: 1 },
                              ];
                            } else {
                              pl.vertices = [
                                { x: 0, y: 0 },
                                { x: 1, y: 0 },
                                { x: 1, y: 1 },
                                { x: 0, y: 1 },
                              ];
                            }
                          }
                        })
                      }
                    >
                      <option value="rect">Прямоугольная</option>
                      <option value="diagonal">Диагональная</option>
                      <option value="polygon">Многоугольная</option>
                    </select>
                  </div>
                  <div>
                    <label>Слой (Z-index)</label>
                    <input
                      type="number"
                      value={panel.zIndex}
                      onChange={(e) =>
                        dispatchCommand('Порядок наложения панели', 'Panel zIndex', (d) => {
                          const pl = d.pages.find((p) => p.id === page.id)?.panels.find((x) => x.id === panel.id);
                          if (pl) pl.zIndex = Number(e.target.value) || 1;
                        })
                      }
                    />
                  </div>
                </div>

                <label>
                  <input
                    type="checkbox"
                    checked={panel.popOutEnabled}
                    onChange={(e) =>
                      dispatchCommand('Выход за границы панели', 'Toggle pop-out', (d) => {
                        const pl = d.pages.find((p) => p.id === page.id)?.panels.find((x) => x.id === panel.id);
                        if (pl) pl.popOutEnabled = e.target.checked;
                      })
                    }
                  />{' '}
                  Выход элементов за границу рамки
                </label>

                {panel.shotId && (
                  <div className="col" style={{ marginTop: 4 }}>
                    <button
                      className="primary"
                      onClick={() => jumpFromPanelToScene(panel.id)}
                      data-testid="btn-jump-to-scene"
                    >
                      <Eye size={13} /> {t.openInStage}
                    </button>
                    <button onClick={() => setRetouchModalShotId(panel.shotId!)}>
                      <Paintbrush size={13} /> {t.retouchShot}
                    </button>
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {/* STAGE / CAMERA / CHARACTERS INSPECTOR */}
        {(mode === 'stage' || mode === 'camera') && scene && state && (
          <>
            {prop && (
              <div className="card col">
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <strong>Реквизит: {prop.name}</strong>
                  <button style={{ padding: '2px 6px' }} onClick={() => selectProp(null)}>
                    ×
                  </button>
                </div>
                <div className="field-grid">
                  <div>
                    <label>X</label>
                    <input
                      type="number"
                      step={0.1}
                      value={prop.position.x}
                      onChange={(e) =>
                        dispatchCommand('Переместить реквизит', 'Move prop', (d) => {
                          const pr = d.scenes.find((s) => s.id === scene.id)?.props.find((p) => p.id === prop.id);
                          if (pr) pr.position.x = Number(e.target.value);
                        })
                      }
                    />
                  </div>
                  <div>
                    <label>Z</label>
                    <input
                      type="number"
                      step={0.1}
                      value={prop.position.z}
                      onChange={(e) =>
                        dispatchCommand('Переместить реквизит', 'Move prop', (d) => {
                          const pr = d.scenes.find((s) => s.id === scene.id)?.props.find((p) => p.id === prop.id);
                          if (pr) pr.position.z = Number(e.target.value);
                        })
                      }
                    />
                  </div>
                </div>
                <label>План глубины</label>
                <select
                  value={prop.layer}
                  onChange={(e) =>
                    dispatchCommand('План реквизита', 'Prop depth layer', (d) => {
                      const pr = d.scenes.find((s) => s.id === scene.id)?.props.find((p) => p.id === prop.id);
                      if (pr) pr.layer = e.target.value as StagePlaneLayer;
                    })
                  }
                >
                  <option value="foreground">Передний план</option>
                  <option value="midground">Средний план</option>
                  <option value="background">Задний план</option>
                </select>
                <div className="row">
                  <button
                    onClick={() =>
                      dispatchCommand('Привязать к сетке и опоре', 'Snap prop', (d) => {
                        const sc = d.scenes.find((s) => s.id === scene.id);
                        const pr = sc?.props.find((p) => p.id === prop.id);
                        if (sc && pr) {
                          pr.position = snapVec3ToGrid(pr.position, 0.25);
                          const snapped = snapPropToSurface(pr, sc.props);
                          pr.position = snapped.position;
                        }
                      })
                    }
                  >
                    Привязать
                  </button>
                  <button
                    onClick={() =>
                      dispatchCommand('Клонировать реквизит', 'Clone prop', (d) => {
                        const sc = d.scenes.find((s) => s.id === scene.id);
                        const pr = sc?.props.find((p) => p.id === prop.id);
                        if (sc && pr) sc.props.push(cloneStageProp(pr));
                      })
                    }
                  >
                    <Copy size={12} /> Клон
                  </button>
                  <button
                    onClick={() => {
                      dispatchCommand('Удалить реквизит', 'Delete prop', (d) => {
                        const sc = d.scenes.find((s) => s.id === scene.id);
                        if (sc) sc.props = sc.props.filter((p) => p.id !== prop.id);
                      });
                      selectProp(null);
                    }}
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            )}

            {charInState && charTpl && (
              <div className="card col">
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <strong>Актёр: {charTpl.name}</strong>
                  <span className="badge">{charInState.expression.presetId}</span>
                </div>

                <div className="field-grid">
                  <div>
                    <label>Позиция X</label>
                    <input
                      type="number"
                      step={0.1}
                      value={charInState.position.x}
                      onChange={(e) =>
                        dispatchCommand('Сдвинуть актёра', 'Move actor', (d) => {
                          const st = d.scenes.find((s) => s.id === scene.id)?.states.find((x) => x.id === state.id);
                          const ch = st?.characters.find((c) => c.characterId === charInState.characterId);
                          if (ch) ch.position.x = Number(e.target.value);
                        })
                      }
                    />
                  </div>
                  <div>
                    <label>Поворот Y (°)</label>
                    <input
                      type="number"
                      step={5}
                      value={charInState.rotation.y}
                      onChange={(e) =>
                        dispatchCommand('Повернуть актёра', 'Rotate actor', (d) => {
                          const st = d.scenes.find((s) => s.id === scene.id)?.states.find((x) => x.id === state.id);
                          const ch = st?.characters.find((c) => c.characterId === charInState.characterId);
                          if (ch) ch.rotation.y = Number(e.target.value);
                        })
                      }
                    />
                  </div>
                </div>

                <label>Костюм в сцене</label>
                <select
                  value={charInState.costumeId}
                  onChange={(e) =>
                    dispatchCommand('Сменить костюм актёра', 'Change costume', (d) => {
                      const st = d.scenes.find((s) => s.id === scene.id)?.states.find((x) => x.id === state.id);
                      const ch = st?.characters.find((c) => c.characterId === charInState.characterId);
                      if (ch) ch.costumeId = e.target.value;
                    })
                  }
                >
                  {charTpl.costumes.map((cos) => (
                    <option key={cos.id} value={cos.id}>
                      {cos.name}
                    </option>
                  ))}
                </select>

                <label>Поза (библиотека)</label>
                <div className="row">
                  <select
                    value={charInState.poseId ?? ''}
                    onChange={(e) => {
                      const poseAsset = BUILTIN_POSES.find((p) => p.id === e.target.value);
                      if (!poseAsset) return;
                      dispatchCommand(`Поза: ${poseAsset.nameRu}`, 'Apply pose', (d) => {
                        const st = d.scenes.find((s) => s.id === scene.id)?.states.find((x) => x.id === state.id);
                        const ch = st?.characters.find((c) => c.characterId === charInState.characterId);
                        if (ch) {
                          ch.poseId = poseAsset.id;
                          ch.pose = JSON.parse(JSON.stringify(poseAsset.pose));
                        }
                      });
                    }}
                  >
                    {BUILTIN_POSES.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nameRu}
                      </option>
                    ))}
                  </select>
                  <button
                    title="Отзеркалить позу"
                    onClick={() =>
                      dispatchCommand('Отзеркалить позу', 'Mirror pose', (d) => {
                        const st = d.scenes.find((s) => s.id === scene.id)?.states.find((x) => x.id === state.id);
                        const ch = st?.characters.find((c) => c.characterId === charInState.characterId);
                        if (ch) ch.pose = mirrorPose(ch.pose);
                      })
                    }
                  >
                    <FlipHorizontal2 size={13} />
                  </button>
                </div>

                <label>Мимика и эмоция</label>
                <select
                  value={charInState.expression.presetId}
                  onChange={(e) =>
                    dispatchCommand('Изменить мимику', 'Change facial expression', (d) => {
                      const st = d.scenes.find((s) => s.id === scene.id)?.states.find((x) => x.id === state.id);
                      const ch = st?.characters.find((c) => c.characterId === charInState.characterId);
                      if (ch) ch.expression = createExpression(e.target.value as EmotionPresetId);
                    })
                  }
                >
                  {Object.values(EMOTION_PRESETS).map((em) => (
                    <option key={em.id} value={em.id}>
                      {em.nameRu}
                    </option>
                  ))}
                </select>

                <label>Взгляд (зрачки X): {charInState.expression.pupilLookX.toFixed(2)}</label>
                <input
                  type="range"
                  min={-1}
                  max={1}
                  step={0.05}
                  value={charInState.expression.pupilLookX}
                  onChange={(e) =>
                    dispatchCommand('Направление взгляда', 'Eye gaze', (d) => {
                      const st = d.scenes.find((s) => s.id === scene.id)?.states.find((x) => x.id === state.id);
                      const ch = st?.characters.find((c) => c.characterId === charInState.characterId);
                      if (ch) ch.expression.pupilLookX = Number(e.target.value);
                    })
                  }
                />
              </div>
            )}

            {/* ARTISTIC STYLE & LIGHTING */}
            <div className="card col">
              <div className="section-title" style={{ marginTop: 0 }}>
                <Wand2 size={12} /> Художественный стиль (без перестройки сцены)
              </div>
              <select
                data-testid="select-art-style"
                value={state.artStyle.styleId}
                onChange={(e) => {
                  const sid = e.target.value as ArtStyleId;
                  dispatchCommand(`Стиль: ${ART_STYLE_PRESETS[sid].nameRu}`, 'Change art style', (d) => {
                    const st = d.scenes.find((s) => s.id === scene.id)?.states.find((x) => x.id === state.id);
                    if (st) st.artStyle = createDefaultArtStyle(sid);
                  });
                  onStatus(`Применён стиль «${ART_STYLE_PRESETS[sid].nameRu}»`);
                }}
              >
                {Object.values(ART_STYLE_PRESETS).map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.nameRu}
                  </option>
                ))}
              </select>

              <label>Толщина контура: {state.artStyle.outlineWidth.toFixed(1)}</label>
              <input
                type="range"
                min={0}
                max={6}
                step={0.2}
                value={state.artStyle.outlineWidth}
                onChange={(e) =>
                  dispatchCommand('Толщина контура', 'Outline width', (d) => {
                    const st = d.scenes.find((s) => s.id === scene.id)?.states.find((x) => x.id === state.id);
                    if (st) st.artStyle.outlineWidth = Number(e.target.value);
                  })
                }
              />

              <label>Время суток / Световая схема</label>
              <select
                value={state.atmosphere.timeOfDay}
                onChange={(e) => {
                  const tod = e.target.value as TimeOfDayPreset;
                  const scheme = createTimeOfDayAtmosphereAndLights(tod);
                  dispatchCommand(`Свет: ${tod}`, 'Change lighting preset', (d) => {
                    const st = d.scenes.find((s) => s.id === scene.id)?.states.find((x) => x.id === state.id);
                    if (st) {
                      st.atmosphere = scheme.atmosphere;
                      st.lights = scheme.lights;
                    }
                  });
                }}
              >
                <option value="morning">Утро</option>
                <option value="day">День</option>
                <option value="golden-hour">Золотой час</option>
                <option value="sunset">Закат</option>
                <option value="night">Ночь (Дождь)</option>
                <option value="studio">Студия</option>
                <option value="noir">Нуар (Кьяроскуро)</option>
                <option value="neon">Неон</option>
              </select>

              <label>Погода / Эффекты</label>
              <select
                value={state.atmosphere.weather}
                onChange={(e) =>
                  dispatchCommand('Погодный эффект', 'Weather effect', (d) => {
                    const st = d.scenes.find((s) => s.id === scene.id)?.states.find((x) => x.id === state.id);
                    if (st) {
                      st.atmosphere.weather = e.target.value as 'none' | 'rain' | 'snow' | 'smoke' | 'dust';
                      st.atmosphere.weatherIntensity = st.atmosphere.weather === 'none' ? 0 : 0.45;
                    }
                  })
                }
              >
                <option value="none">Ясно</option>
                <option value="rain">Дождь</option>
                <option value="snow">Снег</option>
                <option value="smoke">Дым / Туман</option>
                <option value="dust">Пыль в лучах</option>
              </select>

              <label>
                <input
                  type="checkbox"
                  checked={state.atmosphere.silhouetteMode}
                  onChange={(e) =>
                    dispatchCommand('Режим силуэта', 'Silhouette mode', (d) => {
                      const st = d.scenes.find((s) => s.id === scene.id)?.states.find((x) => x.id === state.id);
                      if (st) st.atmosphere.silhouetteMode = e.target.checked;
                    })
                  }
                />{' '}
                Контровой силуэт
              </label>
            </div>
          </>
        )}

        {/* STORYBOARD MODE INSPECTOR */}
        {mode === 'storyboard' && shot && (
          <div className="card col">
            <div className="section-title" style={{ marginTop: 0 }}>
              Свойства кадра
            </div>
            <label>Название кадра</label>
            <input
              type="text"
              value={shot.title}
              onChange={(e) =>
                dispatchCommand('Переименовать кадр', 'Rename shot', (d) => {
                  const s = d.shots.find((x) => x.id === shot.id);
                  if (s) s.title = e.target.value;
                })
              }
            />
            <label>Длительность в аниматике (сек)</label>
            <input
              type="number"
              min={0.5}
              max={20}
              step={0.1}
              value={shot.durationSec}
              onChange={(e) =>
                dispatchCommand('Длительность кадра', 'Shot duration', (d) => {
                  const s = d.shots.find((x) => x.id === shot.id);
                  if (s) s.durationSec = Number(e.target.value) || 2;
                })
              }
            />
            <button onClick={() => setRetouchModalShotId(shot.id)}>
              <Paintbrush size={13} /> {t.retouchShot} ({shot.retouchLayers.length} слоёв)
            </button>
          </div>
        )}
      </div>
    </aside>
  );
};
