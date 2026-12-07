import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Copy,
  Paintbrush,
  Pause,
  Play,
  Sparkles,
} from 'lucide-react';
import { useComicStore } from '../modules/desktop/projectStore';
import {
  checkSpatialContinuity,
  getAnimaticTotalDuration,
  sampleAnimaticAtTime,
  suggestPacingImprovements,
} from '../modules/timeline/timelineEngine';
import { renderProjectShotToPng, renderSceneStateToRgba } from '../modules/render/software3d';
import { encodeRgbaToPng, pngBytesToDataUrl } from '../modules/render/pngEncoder';
import { createId } from '../modules/core/ids';
import { applyFramingAndAnglePreset } from '../modules/camera/cameraManager';

export const StoryboardView: React.FC<{ onStatus: (msg: string) => void }> = ({ onStatus }) => {
  const {
    project,
    activeShotId,
    selectShot,
    selectScene,
    selectState,
    setMode,
    setRetouchModalShotId,
    dispatchCommand,
  } = useComicStore();

  const [playing, setPlaying] = useState(false);
  const [playheadSec, setPlayheadSec] = useState(0);
  const [compareIndex, setCompareIndex] = useState<number | null>(null);

  const orderedShots = useMemo(
    () => [...project.shots].sort((a, b) => a.order - b.order),
    [project.shots]
  );
  const totalDur = getAnimaticTotalDuration(project);
  const continuityIssues = useMemo(() => checkSpatialContinuity(project), [project]);
  const pacingSuggestions = useMemo(() => suggestPacingImprovements(project), [project]);

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      setPlayheadSec((prev) => {
        const next = prev + 0.15;
        return next > totalDur ? 0 : next;
      });
    }, 150);
    return () => clearInterval(timer);
  }, [playing, totalDur]);

  const animaticPreviewUrl = useMemo(() => {
    const sample = sampleAnimaticAtTime(project, playheadSec);
    if (!sample.scene || !sample.interpolatedState || !sample.activeShot) return '';
    const buf = renderSceneStateToRgba(
      sample.scene,
      sample.interpolatedState,
      project.characters,
      400,
      225,
      {
        cameraId: sample.activeShot.cameraId,
        artStyleOverride: sample.activeShot.artStyleOverride,
      }
    );
    return pngBytesToDataUrl(encodeRgbaToPng(buf.rgba, 400, 225));
  }, [project, playheadSec]);

  const moveShotOrder = (shotId: string, dir: -1 | 1) => {
    const idx = orderedShots.findIndex((s) => s.id === shotId);
    const swapIdx = idx + dir;
    if (idx < 0 || swapIdx < 0 || swapIdx >= orderedShots.length) return;
    dispatchCommand('Переставить кадр в монтаже', 'Reorder shot', (d) => {
      const a = d.shots.find((x) => x.id === orderedShots[idx].id);
      const b = d.shots.find((x) => x.id === orderedShots[swapIdx].id);
      if (a && b) {
        const tmp = a.order;
        a.order = b.order;
        b.order = tmp;
      }
    });
  };

  return (
    <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
      {/* Animatic Player */}
      <div className="card row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <div className="row" style={{ gap: 12 }}>
          <div
            style={{
              width: 240,
              height: 135,
              background: '#090d16',
              borderRadius: 6,
              overflow: 'hidden',
              border: '1px solid var(--border-subtle)',
            }}
          >
            {animaticPreviewUrl && (
              <img
                src={animaticPreviewUrl}
                alt="Animatic Preview"
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            )}
          </div>
          <div className="col">
            <strong>Плеер аниматика и монтажная проверка</strong>
            <div className="row">
              <button
                className="primary"
                onClick={() => setPlaying(!playing)}
                data-testid="btn-play-animatic"
              >
                {playing ? <Pause size={14} /> : <Play size={14} />}
                {playing ? 'Пауза' : 'Воспроизвести аниматик'}
              </button>
              <span style={{ fontSize: 12 }}>
                {playheadSec.toFixed(1)}с / {totalDur.toFixed(1)}с
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={Math.max(0.5, totalDur)}
              step={0.1}
              value={playheadSec}
              onChange={(e) => setPlayheadSec(Number(e.target.value))}
            />
          </div>
        </div>

        <div className="col" style={{ maxWidth: 360 }}>
          <div className="row">
            <AlertTriangle
              size={14}
              color={continuityIssues.length > 0 ? 'var(--warning)' : 'var(--success)'}
            />
            <strong style={{ fontSize: 12 }}>
              Проверка 180° и взглядов: {continuityIssues.length} замечаний
            </strong>
          </div>
          {continuityIssues.slice(0, 2).map((iss) => (
            <div key={iss.id} style={{ fontSize: 11, color: 'var(--warning)' }}>
              • {iss.messageRu}
            </div>
          ))}
          {pacingSuggestions.slice(0, 1).map((sug) => (
            <div key={sug.id} className="row" style={{ fontSize: 11 }}>
              <Sparkles size={12} color="var(--accent)" />
              <span style={{ flex: 1 }}>{sug.titleRu}</span>
              <button
                style={{ fontSize: 10, padding: '2px 6px' }}
                onClick={() => {
                  dispatchCommand('Применить совет по ритму', 'Apply pacing suggestion', (d) => {
                    const sh = d.shots.find((x) => x.id === sug.targetShotId);
                    const sc = d.scenes.find((s) => s.id === sh?.sceneId);
                    const st = sc?.states.find((x) => x.id === sh?.stateId);
                    const cam = st?.cameras.find((c) => c.id === sh?.cameraId);
                    if (st && cam && sug.suggestedFraming) {
                      const next = applyFramingAndAnglePreset(
                        cam,
                        sug.suggestedFraming,
                        cam.anglePreset,
                        st.characters[0],
                        st.characters[1]
                      );
                      const idx = st.cameras.findIndex((c) => c.id === cam.id);
                      if (idx >= 0) st.cameras[idx] = next;
                    }
                  });
                  onStatus('Предложение по ритму применено после вашего подтверждения');
                }}
              >
                Применить
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Shots Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))',
          gap: 10,
        }}
      >
        {orderedShots.map((shot, idx) => {
          const thumb = renderProjectShotToPng(project, shot.id, 280, 170);
          const scene = project.scenes.find((s) => s.id === shot.sceneId);
          const state = scene?.states.find((st) => st.id === shot.stateId);
          const cam = state?.cameras.find((c) => c.id === shot.cameraId);

          return (
            <div
              key={shot.id}
              className="card col"
              onClick={() => selectShot(shot.id)}
              style={{
                marginBottom: 0,
                cursor: 'pointer',
                borderColor: shot.id === activeShotId ? 'var(--accent)' : 'var(--border-subtle)',
              }}
            >
              {thumb && (
                <img
                  src={thumb.dataUrl}
                  alt={shot.title}
                  style={{ width: '100%', height: 125, objectFit: 'cover', borderRadius: 4 }}
                />
              )}
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <strong style={{ fontSize: 12 }}>
                  #{idx + 1} {shot.title}
                </strong>
                <span className="badge">{cam?.framing ?? 'shot'}</span>
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                {shot.durationSec}с · {state?.artStyle.name}
              </div>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <div className="row">
                  <button
                    title="Влево"
                    onClick={(e) => {
                      e.stopPropagation();
                      moveShotOrder(shot.id, -1);
                    }}
                  >
                    <ArrowLeft size={12} />
                  </button>
                  <button
                    title="Вправо"
                    onClick={(e) => {
                      e.stopPropagation();
                      moveShotOrder(shot.id, 1);
                    }}
                  >
                    <ArrowRight size={12} />
                  </button>
                  <button
                    title="Дублировать кадр"
                    onClick={(e) => {
                      e.stopPropagation();
                      dispatchCommand('Дублировать кадр', 'Duplicate shot', (d) => {
                        const copy = JSON.parse(JSON.stringify(shot));
                        copy.id = createId('shot');
                        copy.title = `${shot.title} (вар.)`;
                        copy.order = d.shots.length + 1;
                        d.shots.push(copy);
                      });
                    }}
                  >
                    <Copy size={12} />
                  </button>
                </div>
                <div className="row">
                  <button
                    title="2D-ретушь"
                    onClick={(e) => {
                      e.stopPropagation();
                      setRetouchModalShotId(shot.id);
                    }}
                  >
                    <Paintbrush size={12} />
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      selectScene(shot.sceneId);
                      selectState(shot.stateId);
                      setMode('stage');
                    }}
                  >
                    Сцена
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Neighbor Comparison Toggle */}
      {orderedShots.length >= 2 && (
        <div className="card row" style={{ justifyContent: 'space-between' }}>
          <span>Сравнить соседние кадры:</span>
          <div className="row">
            <select
              style={{ width: 220 }}
              value={compareIndex ?? 0}
              onChange={(e) => setCompareIndex(Number(e.target.value))}
            >
              {orderedShots.slice(0, -1).map((sh, i) => (
                <option key={sh.id} value={i}>
                  Кадры #{i + 1} и #{i + 2}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}
    </div>
  );
};
