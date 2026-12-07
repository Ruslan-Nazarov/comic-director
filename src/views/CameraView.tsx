import React, { useState } from 'react';
import { Columns, Plus } from 'lucide-react';
import type {
  CameraAnglePreset,
  CompositionGuide,
  ShotFraming,
} from '../modules/core/types';
import { useComicStore } from '../modules/desktop/projectStore';
import {
  applyFramingAndAnglePreset,
  createCamera,
  focalLengthToFovDeg,
} from '../modules/camera/cameraManager';
import { StageViewport } from '../components/StageViewport';

export const CameraView: React.FC<{ onStatus: (msg: string) => void }> = ({ onStatus }) => {
  const { project, activeSceneId, activeStateId, activeCharacterId, dispatchCommand } =
    useComicStore();

  const [compareMode, setCompareMode] = useState(false);
  const [compareCamId, setCompareCamId] = useState('');

  const scene = project.scenes.find((s) => s.id === activeSceneId) ?? project.scenes[0];
  const state = scene?.states.find((st) => st.id === activeStateId) ?? scene?.states[0];
  if (!scene || !state) return null;

  const activeCam =
    state.cameras.find((c) => c.id === state.activeCameraId) ?? state.cameras[0];
  const secondCam =
    state.cameras.find((c) => c.id === compareCamId) ??
    state.cameras.find((c) => c.id !== activeCam?.id) ??
    activeCam;

  const subject =
    state.characters.find((c) => c.characterId === activeCharacterId) ??
    state.characters[0];
  const other = state.characters.find((c) => c.characterId !== subject?.characterId);

  const updateActiveCam = (label: string, mutator: (cam: typeof activeCam) => void) => {
    if (!activeCam) return;
    dispatchCommand(label, label, (d) => {
      const st = d.scenes
        .find((s) => s.id === scene.id)
        ?.states.find((x) => x.id === state.id);
      const c = st?.cameras.find((x) => x.id === activeCam.id);
      if (c) mutator(c);
    });
  };

  const handleAddCamera = () => {
    const cam = createCamera(`Камера ${state.cameras.length + 1}`, {
      position: {
        x: (state.cameras.length % 2 === 0 ? 1 : -1) * 2.5,
        y: 1.7,
        z: 3.8,
      },
    });
    dispatchCommand('Добавить камеру в сцену', 'Add camera', (d) => {
      const st = d.scenes
        .find((s) => s.id === scene.id)
        ?.states.find((x) => x.id === state.id);
      if (st) {
        st.cameras.push(cam);
        st.activeCameraId = cam.id;
      }
    });
    onStatus(`Добавлена новая камера «${cam.name}»`);
  };

  const applyPreset = (framing: ShotFraming, angle: CameraAnglePreset) => {
    if (!activeCam) return;
    const nextCam = applyFramingAndAnglePreset(activeCam, framing, angle, subject, other);
    dispatchCommand(`Ракурс камеры: ${framing} / ${angle}`, 'Apply camera preset', (d) => {
      const st = d.scenes
        .find((s) => s.id === scene.id)
        ?.states.find((x) => x.id === state.id);
      if (st) {
        const idx = st.cameras.findIndex((c) => c.id === activeCam.id);
        if (idx >= 0) st.cameras[idx] = nextCam;
      }
    });
    onStatus(`Применён ракурс: ${framing} · ${angle}`);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', padding: 10, gap: 8 }}>
      <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <div className="row">
          <select
            style={{ width: 200 }}
            value={activeCam?.id ?? ''}
            onChange={(e) =>
              dispatchCommand('Переключить активную камеру', 'Switch active camera', (d) => {
                const st = d.scenes
                  .find((s) => s.id === scene.id)
                  ?.states.find((x) => x.id === state.id);
                if (st) st.activeCameraId = e.target.value;
              })
            }
          >
            {state.cameras.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.focalLengthMm}мм)
              </option>
            ))}
          </select>
          <button onClick={handleAddCamera} data-testid="btn-add-camera">
            <Plus size={13} /> Новая камера
          </button>
          <button
            className={compareMode ? 'active-tab' : ''}
            onClick={() => setCompareMode(!compareMode)}
          >
            <Columns size={13} /> Сравнение ракурсов
          </button>
        </div>

        {activeCam && (
          <div className="row" style={{ flexWrap: 'wrap' }}>
            <select
              style={{ width: 145 }}
              value={activeCam.framing}
              onChange={(e) =>
                applyPreset(e.target.value as ShotFraming, activeCam.anglePreset)
              }
            >
              <option value="wide">Общий план</option>
              <option value="medium">Средний план</option>
              <option value="close-up">Крупный план</option>
              <option value="extreme-close-up">Сверхкрупный</option>
            </select>

            <select
              style={{ width: 155 }}
              value={activeCam.anglePreset}
              onChange={(e) =>
                applyPreset(activeCam.framing, e.target.value as CameraAnglePreset)
              }
            >
              <option value="eye-level">На уровне глаз</option>
              <option value="high">Вид сверху</option>
              <option value="low">Вид снизу</option>
              <option value="side">Вид сбоку</option>
              <option value="over-the-shoulder">Из-за плеча</option>
              <option value="pov">Субъективная (POV)</option>
            </select>

            <select
              style={{ width: 130 }}
              value={activeCam.guide}
              onChange={(e) =>
                updateActiveCam('Сетка композиции', (c) => {
                  c.guide = e.target.value as CompositionGuide;
                })
              }
            >
              <option value="thirds">Правило третей</option>
              <option value="golden">Золотое сечение</option>
              <option value="diagonals">Диагонали</option>
              <option value="center">Центр</option>
              <option value="none">Без сетки</option>
            </select>
          </div>
        )}
      </div>

      {/* Camera Parameters Bar */}
      {activeCam && (
        <div className="card row" style={{ marginBottom: 0, flexWrap: 'wrap' }}>
          <div style={{ width: 165 }}>
            <label style={{ fontSize: 11 }}>Фокусное: {activeCam.focalLengthMm}мм (FOV {activeCam.fovDeg}°)</label>
            <input
              type="range"
              min={18}
              max={135}
              value={activeCam.focalLengthMm}
              onChange={(e) => {
                const fl = Number(e.target.value);
                updateActiveCam('Фокусное расстояние', (c) => {
                  c.focalLengthMm = fl;
                  c.fovDeg = focalLengthToFovDeg(fl);
                });
              }}
            />
          </div>
          <div style={{ width: 140 }}>
            <label style={{ fontSize: 11 }}>Наклон (Roll): {activeCam.rollDeg}°</label>
            <input
              type="range"
              min={-35}
              max={35}
              value={activeCam.rollDeg}
              onChange={(e) =>
                updateActiveCam('Наклон камеры', (c) => {
                  c.rollDeg = Number(e.target.value);
                })
              }
            />
          </div>
          <select
            style={{ width: 140 }}
            value={activeCam.projection}
            onChange={(e) =>
              updateActiveCam('Тип проекции', (c) => {
                c.projection = e.target.value as 'perspective' | 'orthographic';
              })
            }
          >
            <option value="perspective">Перспектива</option>
            <option value="orthographic">Ортография</option>
          </select>
          <label>
            <input
              type="checkbox"
              checked={activeCam.dofEnabled}
              onChange={(e) =>
                updateActiveCam('Глубина резкости', (c) => {
                  c.dofEnabled = e.target.checked;
                })
              }
            />{' '}
            DOF (f/{activeCam.aperture})
          </label>
          <select
            style={{ width: 165 }}
            value={activeCam.attachedCharacterId ?? ''}
            onChange={(e) =>
              updateActiveCam('Привязка камеры к персонажу', (c) => {
                c.attachedCharacterId = e.target.value || undefined;
              })
            }
          >
            <option value="">Свободная камера</option>
            {project.characters.map((ch) => (
              <option key={ch.id} value={ch.id}>
                Привязка: {ch.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Viewports */}
      <div style={{ flex: 1, minHeight: 0, display: 'flex', gap: 10 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <StageViewport
            project={project}
            scene={scene}
            state={state}
            cameraIdOverride={activeCam?.id}
            onOrbitCamera={(camId, pos) =>
              dispatchCommand('Двигать камеру', 'Move camera', (d) => {
                const st = d.scenes
                  .find((s) => s.id === scene.id)
                  ?.states.find((x) => x.id === state.id);
                const c = st?.cameras.find((x) => x.id === camId);
                if (c) c.position = pos;
              })
            }
          />
        </div>
        {compareMode && secondCam && (
          <div className="col" style={{ flex: 1, minWidth: 0 }}>
            <select
              value={secondCam.id}
              onChange={(e) => setCompareCamId(e.target.value)}
            >
              {state.cameras.map((c) => (
                <option key={c.id} value={c.id}>
                  Сравнение: {c.name}
                </option>
              ))}
            </select>
            <div style={{ flex: 1, minHeight: 0 }}>
              <StageViewport
                project={project}
                scene={scene}
                state={state}
                cameraIdOverride={secondCam.id}
                interactive={false}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
