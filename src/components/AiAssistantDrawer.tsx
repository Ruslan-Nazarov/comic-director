import React, { useState } from 'react';
import { AlertTriangle, Check, Sparkles, X } from 'lucide-react';
import { useComicStore } from '../modules/desktop/projectStore';
import { requestAIProposal, type AICapability, type AIProposal } from '../modules/ai/aiEngine';
import { createDefaultArtStyle } from '../modules/render/styles';
import { createExpression } from '../modules/characters/expressions';
import { BUILTIN_POSES } from '../modules/assets/poses';
import { createPropFromSpec, duplicateSceneState } from '../modules/stage/stageManager';
import type { ArtStyleId, EmotionPresetId } from '../modules/core/types';

const CAPABILITY_LIST: Array<{ id: AICapability; label: string }> = [
  { id: 'analyze-script', label: 'Анализ сценария' },
  { id: 'split-states', label: 'Разбить сцену на состояния' },
  { id: 'suggest-angles', label: 'Предложить ракурс камеры' },
  { id: 'suggest-poses-emotions', label: 'Подобрать позу и мимику' },
  { id: 'suggest-editing', label: 'Варианты монтажного ритма' },
  { id: 'generate-background', label: 'Сгенерировать фон заднего плана' },
  { id: 'generate-texture-prop', label: 'Создать реквизит для сцены' },
  { id: 'suggest-composition', label: 'Улучшить композицию кадра' },
  { id: 'detect-inconsistencies', label: 'Найти сюжетные и визуальные ошибки' },
  { id: 'analyze-dialogue-readability', label: 'Проверить читаемость реплик' },
  { id: 'suggest-art-styles', label: 'Вариант художественного стиля' },
  { id: 'describe-character', label: 'Сформировать описание персонажа' },
  { id: 'replace-character-with-image', label: 'Заменить 3D-персонажа картинкой (проверка защиты)' },
];

export const AiAssistantDrawer: React.FC<{ onStatus: (msg: string) => void }> = ({ onStatus }) => {
  const {
    project,
    aiDrawerOpen,
    setAiDrawerOpen,
    activeSceneId,
    activeStateId,
    activeCharacterId,
    activePageId,
    dispatchCommand,
  } = useComicStore();

  const [capability, setCapability] = useState<AICapability>('analyze-script');
  const [prompt, setPrompt] = useState('');
  const [proposals, setProposals] = useState<AIProposal[]>([]);
  const [loading, setLoading] = useState(false);

  if (!aiDrawerOpen) return null;

  const handleRun = async () => {
    setLoading(true);
    try {
      const prop = await requestAIProposal(capability, {
        project,
        sceneId: activeSceneId,
        stateId: activeStateId,
        characterId: activeCharacterId,
        pageId: activePageId,
        prompt,
      });
      setProposals((prev) => [prop, ...prev]);
    } finally {
      setLoading(false);
    }
  };

  const applyProposal = (proposal: AIProposal) => {
    dispatchCommand(`Применить предложение ИИ: ${proposal.titleRu}`, 'Apply AI proposal', (draft) => {
      const sc = draft.scenes.find((s) => s.id === activeSceneId);
      const st = sc?.states.find((x) => x.id === activeStateId) ?? sc?.states[0];
      for (const act of proposal.actions) {
        if (act.type === 'add-state' && sc && st) {
          sc.states.push(
            duplicateSceneState(st, String(act.payload.name || 'Новое состояние ИИ'), sc.states.length + 1)
          );
        } else if (act.type === 'update-camera' && st) {
          const cam = st.cameras.find((c) => c.id === st.activeCameraId) ?? st.cameras[0];
          if (cam) {
            if (typeof act.payload.rollDeg === 'number') cam.rollDeg = act.payload.rollDeg;
            if (typeof act.payload.focalLengthMm === 'number') cam.focalLengthMm = act.payload.focalLengthMm;
            if (typeof act.payload.dofEnabled === 'boolean') cam.dofEnabled = act.payload.dofEnabled;
            if (act.payload.guide) cam.guide = act.payload.guide as never;
          }
        } else if (act.type === 'update-style' && st && act.payload.styleId) {
          st.artStyle = createDefaultArtStyle(act.payload.styleId as ArtStyleId);
        } else if (act.type === 'update-pose-emotion' && st) {
          const ch = st.characters.find((c) => c.characterId === activeCharacterId) ?? st.characters[0];
          const pose = BUILTIN_POSES.find((p) => p.id === act.payload.poseId);
          if (ch && pose) ch.pose = JSON.parse(JSON.stringify(pose.pose));
          if (ch && act.payload.emotionPreset) {
            ch.expression = createExpression(act.payload.emotionPreset as EmotionPresetId);
          }
        } else if (act.type === 'add-prop' && sc) {
          sc.props.push(
            createPropFromSpec(
              String(act.payload.name || 'Реквизит'),
              'monitor',
              { x: 0.6, y: 0, z: 0.6 },
              { x: 0.8, y: 0.6, z: 0.2 },
              String(act.payload.color || '#0284c7')
            )
          );
        } else if (act.type === 'update-character-bio') {
          const c = draft.characters.find((x) => x.id === activeCharacterId);
          if (c && act.payload.bio) c.bio = String(act.payload.bio);
        }
      }
    });
    setProposals((prev) =>
      prev.map((p) => (p.id === proposal.id ? { ...p, status: 'approved' } : p))
    );
    onStatus(`Предложение ИИ утверждено и применено: ${proposal.titleRu}`);
  };

  return (
    <div
      style={{
        position: 'fixed',
        right: 14,
        top: 56,
        bottom: 34,
        width: 370,
        background: 'var(--bg-panel)',
        border: '1px solid var(--border-subtle)',
        borderRadius: 10,
        boxShadow: '0 16px 40px rgba(0,0,0,0.45)',
        zIndex: 900,
        display: 'flex',
        flexDirection: 'column',
      }}
      data-testid="ai-assistant-drawer"
    >
      <div
        className="row"
        style={{
          padding: '10px 12px',
          borderBottom: '1px solid var(--border-subtle)',
          justifyContent: 'space-between',
        }}
      >
        <strong className="row">
          <Sparkles size={15} color="var(--accent)" /> ИИ-ассистент (необязательный)
        </strong>
        <button onClick={() => setAiDrawerOpen(false)}>
          <X size={14} />
        </button>
      </div>

      <div className="panel-scroll">
        <div className="card col">
          <label>Адаптер провайдера</label>
          <select
            value={project.aiSettings.provider}
            onChange={(e) =>
              dispatchCommand('Настроить провайдер ИИ', 'Update AI provider', (d) => {
                d.aiSettings.provider = e.target.value as never;
              })
            }
          >
            <option value="offline-director">Автономный режиссёр (без интернета)</option>
            <option value="test-mock">Тестовый провайдер (Test Mock)</option>
            <option value="local-ollama">Локальный сервис (Ollama / LM Studio)</option>
            <option value="openai-compatible">Внешний OpenAI-совместимый API</option>
          </select>

          {project.aiSettings.provider === 'openai-compatible' && (
            <>
              <label>URL эндпоинта API</label>
              <input
                type="text"
                value={project.aiSettings.endpointUrl}
                onChange={(e) =>
                  dispatchCommand('URL API ИИ', 'AI endpoint URL', (d) => {
                    d.aiSettings.endpointUrl = e.target.value;
                  })
                }
              />
              <label>
                <input
                  type="checkbox"
                  checked={project.aiSettings.externalApiConsent}
                  onChange={(e) =>
                    dispatchCommand('Согласие на передачу во внешний ИИ', 'External AI consent', (d) => {
                      d.aiSettings.externalApiConsent = e.target.checked;
                    })
                  }
                />{' '}
                Разрешить отправку сцены внешнему API
              </label>
            </>
          )}
        </div>

        <div className="card col">
          <label>Задача ассистента</label>
          <select value={capability} onChange={(e) => setCapability(e.target.value as AICapability)}>
            {CAPABILITY_LIST.map((cap) => (
              <option key={cap.id} value={cap.id}>
                {cap.label}
              </option>
            ))}
          </select>
          <input
            type="text"
            placeholder="Уточнение (необязательно)..."
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
          />
          <button className="primary" onClick={handleRun} disabled={loading} data-testid="btn-run-ai">
            <Sparkles size={13} /> {loading ? 'Анализ...' : 'Получить предложение'}
          </button>
        </div>

        <div className="section-title">Предложения для утверждения ({proposals.length})</div>
        {proposals.map((p) => (
          <div key={p.id} className="card col">
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <strong style={{ fontSize: 12 }}>{p.titleRu}</strong>
              <span className="badge">{p.providerUsed}</span>
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{p.summaryRu}</div>

            {p.requiresConsistencyWarning && (
              <div
                className="row"
                style={{
                  background: 'rgba(239,68,68,0.16)',
                  border: '1px solid var(--danger)',
                  padding: 6,
                  borderRadius: 5,
                  fontSize: 11,
                }}
              >
                <AlertTriangle size={14} color="var(--danger)" />
                <span>{p.consistencyWarningRu}</span>
              </div>
            )}

            {p.status === 'pending' && !p.requiresConsistencyWarning && (
              <div className="row">
                <button className="primary" style={{ flex: 1 }} onClick={() => applyProposal(p)}>
                  <Check size={13} /> Утвердить
                </button>
                <button
                  style={{ flex: 1 }}
                  onClick={() =>
                    setProposals((prev) =>
                      prev.map((x) => (x.id === p.id ? { ...x, status: 'rejected' } : x))
                    )
                  }
                >
                  Отклонить
                </button>
              </div>
            )}
            {p.status === 'approved' && <span style={{ color: 'var(--success)', fontSize: 11 }}>✓ Применено</span>}
            {p.status === 'rejected' && <span style={{ color: 'var(--text-muted)', fontSize: 11 }}>Отклонено</span>}
          </div>
        ))}
      </div>
    </div>
  );
};
