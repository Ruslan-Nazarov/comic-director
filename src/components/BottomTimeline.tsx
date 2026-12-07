import React from 'react';
import { Camera, Copy, GitBranch, Music, Plus, Trash2 } from 'lucide-react';
import { useComicStore } from '../modules/desktop/projectStore';
import { duplicateSceneState } from '../modules/stage/stageManager';
import { createShotFromState } from '../modules/timeline/timelineEngine';
import { BUILTIN_AUDIO_ASSETS, bytesToWavDataUrl } from '../modules/assets/audioSfx';
import { createId } from '../modules/core/ids';
import { UI_LABELS } from '../i18n/locales';

export const BottomTimeline: React.FC<{ heightPx: number; onStatus: (msg: string) => void }> = ({
  heightPx,
  onStatus,
}) => {
  const {
    project,
    language,
    activeSceneId,
    activeStateId,
    activeShotId,
    selectState,
    selectShot,
    setMode,
    dispatchCommand,
  } = useComicStore();

  const t = UI_LABELS[language];
  const scene = project.scenes.find((s) => s.id === activeSceneId);
  const currentState = scene?.states.find((st) => st.id === activeStateId) ?? scene?.states[0];

  const handleDuplicateState = (branchName?: string) => {
    if (!scene || !currentState) return;
    const newName = branchName
      ? `${currentState.name} [${branchName}]`
      : `Состояние ${scene.states.length + 1}`;
    let createdId = '';
    dispatchCommand('Создать состояние сцены', 'Create scene state', (draft) => {
      const sc = draft.scenes.find((s) => s.id === scene.id);
      if (!sc) return;
      const dup = duplicateSceneState(currentState, newName, sc.states.length + 1, branchName);
      createdId = dup.id;
      sc.states.push(dup);
      if (branchName && !sc.alternativeBranches.includes(branchName)) {
        sc.alternativeBranches.push(branchName);
      }
    });
    if (createdId) selectState(createdId);
    onStatus(`Создано «${newName}»`);
  };

  const handleCaptureShot = () => {
    if (!scene || !currentState) return;
    let shotId = '';
    dispatchCommand('Снять кадр из состояния', 'Capture shot from state', (draft) => {
      const shot = createShotFromState(
        scene,
        currentState,
        draft.shots.length + 1,
        currentState.activeCameraId
      );
      shotId = shot.id;
      draft.shots.push(shot);
    });
    if (shotId) selectShot(shotId);
    onStatus(`Снят кадр из «${currentState.name}»`);
  };

  const handleAddAudioClip = () => {
    const sfx = BUILTIN_AUDIO_ASSETS[0];
    dispatchCommand('Добавить аудиодорожку в аниматик', 'Add audio track clip', (draft) => {
      const lastEnd = draft.animatic.audioClips.reduce(
        (m, c) => Math.max(m, c.startSec + c.durationSec),
        0
      );
      draft.animatic.audioClips.push({
        id: createId('aclip'),
        name: sfx.nameRu,
        trackType: 'sfx',
        assetId: sfx.id,
        startSec: lastEnd,
        durationSec: sfx.durationSec,
        volume: 0.7,
        dataUrl: bytesToWavDataUrl(sfx.generateWavBytes()),
      });
    });
    onStatus('Добавлен звуковой клип на шкалу аниматика');
  };

  return (
    <section className="bottom-timeline" style={{ height: heightPx }}>
      <div
        className="row"
        style={{
          padding: '5px 10px',
          borderBottom: '1px solid var(--border-subtle)',
          justifyContent: 'space-between',
        }}
      >
        <div className="row">
          <strong style={{ fontSize: 12 }}>{t.timeline}</strong>
          {scene && (
            <span className="badge">
              {scene.title} · {scene.states.length} сост.
            </span>
          )}
        </div>
        <div className="row">
          <button onClick={() => handleDuplicateState()} data-testid="btn-add-state">
            <Copy size={13} /> Новое состояние
          </button>
          <button onClick={() => handleDuplicateState('Ветка Б')}>
            <GitBranch size={13} /> Ветка постановки
          </button>
          <button className="primary" onClick={handleCaptureShot} data-testid="btn-capture-shot">
            <Camera size={13} /> {t.createShotFromState}
          </button>
          <button onClick={handleAddAudioClip}>
            <Music size={13} /> + Звук
          </button>
        </div>
      </div>

      <div className="panel-scroll" style={{ padding: '6px 10px', display: 'flex', flexDirection: 'column', gap: 6 }}>
        {/* Row 1: Scene States Track */}
        <div className="row" style={{ overflowX: 'auto', paddingBottom: 2 }}>
          <span style={{ fontSize: 11, color: 'var(--text-secondary)', minWidth: 80 }}>Состояния:</span>
          {scene?.states.map((st) => (
            <div
              key={st.id}
              className={`card ${st.id === currentState?.id ? 'selected' : ''}`}
              onClick={() => selectState(st.id)}
              style={{
                minWidth: 165,
                marginBottom: 0,
                padding: '5px 8px',
                cursor: 'pointer',
                borderColor: st.id === currentState?.id ? 'var(--accent)' : 'var(--border-subtle)',
                background: st.id === currentState?.id ? 'var(--accent-soft)' : 'var(--bg-elevated)',
              }}
            >
              <div style={{ fontWeight: 600, fontSize: 11, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {st.name}
              </div>
              <div style={{ fontSize: 10, color: 'var(--text-secondary)' }}>
                {st.durationSec}с · {st.branchName || 'Основная'} · {st.artStyle.name.slice(0, 14)}
              </div>
            </div>
          ))}
        </div>

        {/* Row 2: Storyboard Editing Strip */}
        <div className="row" style={{ overflowX: 'auto', paddingBottom: 2 }}>
          <span style={{ fontSize: 11, color: 'var(--text-secondary)', minWidth: 80 }}>
            Кадры ({project.shots.length}):
          </span>
          {[...project.shots]
            .sort((a, b) => a.order - b.order)
            .map((sh, idx) => (
              <div
                key={sh.id}
                className="card"
                onClick={() => {
                  selectShot(sh.id);
                  setMode('storyboard');
                }}
                style={{
                  minWidth: 150,
                  marginBottom: 0,
                  padding: '4px 8px',
                  cursor: 'pointer',
                  borderColor: sh.id === activeShotId ? 'var(--accent)' : 'var(--border-subtle)',
                }}
              >
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <span style={{ fontSize: 11, fontWeight: 600 }}>
                    #{idx + 1} {sh.title.slice(0, 16)}
                  </span>
                  <button
                    style={{ padding: 1, border: 'none', background: 'transparent' }}
                    title="Удалить кадр"
                    onClick={(e) => {
                      e.stopPropagation();
                      dispatchCommand('Удалить кадр', 'Delete shot', (d) => {
                        d.shots = d.shots.filter((x) => x.id !== sh.id);
                      });
                    }}
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
                <div style={{ fontSize: 10, color: 'var(--text-secondary)' }}>
                  {sh.durationSec}с · слоёв ретуши: {sh.retouchLayers.length}
                </div>
              </div>
            ))}
        </div>

        {/* Row 3: Audio Track */}
        <div className="row" style={{ overflowX: 'auto' }}>
          <span style={{ fontSize: 11, color: 'var(--text-secondary)', minWidth: 80 }}>
            Аудио ({project.animatic.audioClips.length}):
          </span>
          {project.animatic.audioClips.map((clip) => (
            <div
              key={clip.id}
              className="badge"
              style={{
                background: clip.trackType === 'music' ? 'rgba(56,189,248,0.16)' : 'var(--accent-soft)',
                color: clip.trackType === 'music' ? '#38bdf8' : 'var(--accent)',
              }}
            >
              ♪ {clip.name} ({clip.startSec.toFixed(1)}–{(clip.startSec + clip.durationSec).toFixed(1)}с)
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
