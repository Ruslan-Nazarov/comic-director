import type {
  AISettings,
  ArtStyleId,
  CameraAnglePreset,
  EmotionPresetId,
  Project,
  ShotFraming,
} from '../core/types';
import { createId, nowIso } from '../core/ids';
import { checkSpatialContinuity } from '../timeline/timelineEngine';
import { analyzePageLettering } from '../lettering/letteringEngine';

export type AICapability =
  | 'analyze-script'
  | 'split-states'
  | 'suggest-angles'
  | 'suggest-poses-emotions'
  | 'suggest-editing'
  | 'generate-background'
  | 'generate-texture-prop'
  | 'suggest-composition'
  | 'detect-inconsistencies'
  | 'analyze-dialogue-readability'
  | 'suggest-art-styles'
  | 'describe-character'
  | 'replace-character-with-image';

export interface AIProposalAction {
  type:
    | 'add-state'
    | 'update-camera'
    | 'update-pose-emotion'
    | 'update-style'
    | 'add-background-image'
    | 'add-prop'
    | 'update-character-bio'
    | 'reorder-shots'
    | 'info-only';
  payload: Record<string, unknown>;
}

export interface AIProposal {
  id: string;
  capability: AICapability;
  providerUsed: string;
  createdAt: string;
  titleRu: string;
  summaryRu: string;
  confidence: number; // 0..1
  requiresConsistencyWarning: boolean;
  consistencyWarningRu?: string;
  requiresExternalConsentError?: string;
  status: 'pending' | 'approved' | 'rejected';
  actions: AIProposalAction[];
}

export interface AIRequestContext {
  project: Project;
  sceneId?: string;
  stateId?: string;
  characterId?: string;
  pageId?: string;
  prompt?: string;
  apiKey?: string;
  customFetch?: typeof fetch;
}

function generateSvgBackgroundDataUrl(prompt: string): string {
  const safePrompt = prompt.slice(0, 42).replace(/[<>&"']/g, '');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360">
    <defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#0f172a"/><stop offset="100%" stop-color="#ea580c"/></linearGradient></defs>
    <rect width="640" height="360" fill="url(#bg)"/>
    <rect x="40" y="140" width="90" height="220" fill="#1e293b"/>
    <rect x="160" y="100" width="120" height="260" fill="#0f172a"/>
    <rect x="330" y="130" width="110" height="230" fill="#1e293b"/>
    <rect x="480" y="90" width="100" height="270" fill="#09090b"/>
    <text x="320" y="340" text-anchor="middle" fill="#f8fafc" font-family="sans-serif" font-size="14">${safePrompt || 'Сгенерированный фон'}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function validateExternalPrivacy(settings: AISettings): string | null {
  const isExternal = settings.provider === 'openai-compatible';
  if (isExternal && !settings.externalApiConsent) {
    return 'Передача материалов проекта во внешний ИИ-сервис заблокирована: требуется явное согласие пользователя в настройках ИИ.';
  }
  if (isExternal && !settings.endpointUrl.startsWith('http')) {
    return 'Некорректный URL адаптера API ИИ.';
  }
  return null;
}

export async function requestAIProposal(
  capability: AICapability,
  ctx: AIRequestContext
): Promise<AIProposal> {
  const settings = ctx.project.aiSettings;

  // Enforce privacy consent check for external providers
  const privacyError = validateExternalPrivacy(settings);
  if (privacyError) {
    return {
      id: createId('aiprop'),
      capability,
      providerUsed: settings.provider,
      createdAt: nowIso(),
      titleRu: 'Требуется разрешение на внешний API',
      summaryRu: privacyError,
      confidence: 0,
      requiresConsistencyWarning: false,
      requiresExternalConsentError: privacyError,
      status: 'rejected',
      actions: [],
    };
  }

  // Consistency warning rule (ТЗ Section 14)
  if (
    capability === 'replace-character-with-image' ||
    (capability === 'generate-background' &&
      (ctx.prompt ?? '').toLowerCase().match(/персонаж|герой|лицо|character|portrait/))
  ) {
    return {
      id: createId('aiprop'),
      capability,
      providerUsed: settings.provider,
      createdAt: nowIso(),
      titleRu: 'Предупреждение о потере согласованности персонажа',
      summaryRu:
        'Замена устойчивого 3D-персонажа новой сгенерированной картинкой приведёт к потере единой внешности, костюма и ракурсов между кадрами. Рекомендуется менять позу/мимику и стиль на 3D-риге.',
      confidence: 0.95,
      requiresConsistencyWarning: true,
      consistencyWarningRu:
        'ВНИМАНИЕ: запрещено без предупреждения заменять устойчивого 3D-персонажа генеративной картинкой. Подтвердите только если действительно нужен одноразовый эскиз.',
      status: 'pending',
      actions: [{ type: 'info-only', payload: { warningConfirmedRequired: true } }],
    };
  }

  // OpenAI-compatible or local Ollama network call if configured
  if (
    (settings.provider === 'openai-compatible' || settings.provider === 'local-ollama') &&
    settings.endpointUrl &&
    ctx.customFetch
  ) {
    try {
      const resp = await ctx.customFetch(settings.endpointUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(ctx.apiKey ? { Authorization: `Bearer ${ctx.apiKey}` } : {}),
        },
        body: JSON.stringify({
          model: settings.modelName,
          messages: [
            { role: 'system', content: 'You are Comic Director assistant. Return structured Russian suggestions.' },
            { role: 'user', content: `${capability}: ${ctx.prompt ?? ''}` },
          ],
        }),
      });
      if (resp.ok) {
        const json = (await resp.json()) as { choices?: Array<{ message?: { content?: string } }> };
        const text = json.choices?.[0]?.message?.content ?? 'Предложение сформировано внешним адаптером.';
        return {
          id: createId('aiprop'),
          capability,
          providerUsed: settings.provider,
          createdAt: nowIso(),
          titleRu: `Предложение (${settings.modelName})`,
          summaryRu: text,
          confidence: 0.88,
          requiresConsistencyWarning: false,
          status: 'pending',
          actions: [{ type: 'info-only', payload: { rawResponse: text } }],
        };
      }
    } catch {
      return {
        id: createId('aiprop'),
        capability,
        providerUsed: settings.provider,
        createdAt: nowIso(),
        titleRu: 'Ошибка подключения к ИИ-адаптеру',
        summaryRu:
          'Не удалось связаться с указанным API-адаптером. Программа продолжает работать полностью автономно.',
        confidence: 0,
        requiresConsistencyWarning: false,
        status: 'rejected',
        actions: [],
      };
    }
  }

  // Deterministic Offline Director & Test-Mock Engine
  const providerLabel =
    settings.provider === 'test-mock' ? 'test-mock-provider' : 'offline-director';
  const scene =
    ctx.project.scenes.find((s) => s.id === ctx.sceneId) ?? ctx.project.scenes[0];
  const char =
    ctx.project.characters.find((c) => c.id === ctx.characterId) ??
    ctx.project.characters[0];
  const page =
    ctx.project.pages.find((p) => p.id === ctx.pageId) ?? ctx.project.pages[0];

  switch (capability) {
    case 'analyze-script': {
      const sceneBlocks = scene
        ? ctx.project.scriptBlocks.filter((b) => b.sceneId === scene.id)
        : ctx.project.scriptBlocks;
      const dialogues = sceneBlocks.filter((b) => b.type === 'dialogue').length;
      const actions = sceneBlocks.filter((b) => b.type === 'action').length;
      return {
        id: createId('aiprop'),
        capability,
        providerUsed: providerLabel,
        createdAt: nowIso(),
        titleRu: 'Анализ сценария сцены',
        summaryRu: `Обнаружено ${actions} описаний действия и ${dialogues} реплик. Рекомендуется выделить не менее ${Math.max(2, dialogues)} постановочных состояний со сменой крупности планов.`,
        confidence: 0.92,
        requiresConsistencyWarning: false,
        status: 'pending',
        actions: [{ type: 'info-only', payload: { recommendedStates: Math.max(2, dialogues) } }],
      };
    }

    case 'split-states':
      return {
        id: createId('aiprop'),
        capability,
        providerUsed: providerLabel,
        createdAt: nowIso(),
        titleRu: 'Разделение сцены на ключевые состояния',
        summaryRu:
          'Предлагается добавить промежуточное состояние «Реакция и крупный план» для усиления ритма диалога.',
        confidence: 0.89,
        requiresConsistencyWarning: false,
        status: 'pending',
        actions: [
          {
            type: 'add-state',
            payload: {
              sceneId: scene?.id,
              name: 'ИИ-предложение: Реакция (Крупный план)',
            },
          },
        ],
      };

    case 'suggest-angles':
      return {
        id: createId('aiprop'),
        capability,
        providerUsed: providerLabel,
        createdAt: nowIso(),
        titleRu: 'Режиссёрский ракурс: Нижний драматический + 58мм',
        summaryRu:
          'Съёмка чуть снизу с фокусным расстоянием 58 мм и углом голландского наклона -6° подчеркнёт напряжение момента.',
        confidence: 0.91,
        requiresConsistencyWarning: false,
        status: 'pending',
        actions: [
          {
            type: 'update-camera',
            payload: {
              framing: 'medium' as ShotFraming,
              anglePreset: 'low' as CameraAnglePreset,
              rollDeg: -6,
              focalLengthMm: 58,
            },
          },
        ],
      };

    case 'suggest-poses-emotions':
      return {
        id: createId('aiprop'),
        capability,
        providerUsed: providerLabel,
        createdAt: nowIso(),
        titleRu: 'Поза и мимика: Напряжённый жест + удивление',
        summaryRu:
          'Предлагается применить позу «Активный спор» и эмоцию «Удивление» (интенсивность 85%).',
        confidence: 0.9,
        requiresConsistencyWarning: false,
        status: 'pending',
        actions: [
          {
            type: 'update-pose-emotion',
            payload: {
              poseId: 'pose_042',
              emotionPreset: 'surprise' as EmotionPresetId,
            },
          },
        ],
      };

    case 'suggest-editing':
      return {
        id: createId('aiprop'),
        capability,
        providerUsed: providerLabel,
        createdAt: nowIso(),
        titleRu: 'Оптимизация монтажного ритма',
        summaryRu:
          'Рекомендуется чередовать длинные установочные кадры (3.0с) с короткими реакциями (1.6с) для повышения вовлечённости.',
        confidence: 0.86,
        requiresConsistencyWarning: false,
        status: 'pending',
        actions: [{ type: 'info-only', payload: { rhythmPattern: [3.0, 1.8, 1.6, 2.5] } }],
      };

    case 'generate-background':
      return {
        id: createId('aiprop'),
        capability,
        providerUsed: providerLabel,
        createdAt: nowIso(),
        titleRu: 'Сгенерированный фон заднего плана',
        summaryRu: 'Подготовлен стилизованный фон для заднего плана (не затрагивает 3D-персонажей).',
        confidence: 0.84,
        requiresConsistencyWarning: false,
        status: 'pending',
        actions: [
          {
            type: 'add-background-image',
            payload: {
              name: `Фон: ${ctx.prompt || 'Городской закат'}`,
              dataUrl: generateSvgBackgroundDataUrl(ctx.prompt || 'Городской горизонт'),
            },
          },
        ],
      };

    case 'generate-texture-prop':
      return {
        id: createId('aiprop'),
        capability,
        providerUsed: providerLabel,
        createdAt: nowIso(),
        titleRu: 'Новый предмет реквизита для сцены',
        summaryRu: `Добавить акцентный реквизит «${ctx.prompt || 'Голографический терминал'}» на передний план.`,
        confidence: 0.85,
        requiresConsistencyWarning: false,
        status: 'pending',
        actions: [
          {
            type: 'add-prop',
            payload: {
              name: ctx.prompt || 'Голографический терминал',
              geometry: 'monitor',
              color: '#0284c7',
            },
          },
        ],
      };

    case 'suggest-composition':
      return {
        id: createId('aiprop'),
        capability,
        providerUsed: providerLabel,
        createdAt: nowIso(),
        titleRu: 'Композиция: Правило третей и глубина резкости',
        summaryRu:
          'Сместите главного персонажа в правую треть кадра и включите глубину резкости f/2.2 для выделения героя.',
        confidence: 0.89,
        requiresConsistencyWarning: false,
        status: 'pending',
        actions: [
          {
            type: 'update-camera',
            payload: { guide: 'thirds', dofEnabled: true, aperture: 2.2 },
          },
        ],
      };

    case 'detect-inconsistencies': {
      const continuity = checkSpatialContinuity(ctx.project);
      const letteringIssues = page ? analyzePageLettering(page, ctx.project) : [];
      const total = continuity.length + letteringIssues.length;
      return {
        id: createId('aiprop'),
        capability,
        providerUsed: providerLabel,
        createdAt: nowIso(),
        titleRu: `Проверка несоответствий (найдено: ${total})`,
        summaryRu:
          total === 0
            ? 'Пространственная непрерывность (правило 180°), порядок чтения и расположение реплик в норме.'
            : [
                ...continuity.map((c) => c.messageRu),
                ...letteringIssues.map((l) => l.messageRu),
              ].join(' '),
        confidence: 0.96,
        requiresConsistencyWarning: false,
        status: 'pending',
        actions: [{ type: 'info-only', payload: { issuesCount: total } }],
      };
    }

    case 'analyze-dialogue-readability': {
      const issues = page ? analyzePageLettering(page, ctx.project) : [];
      return {
        id: createId('aiprop'),
        capability,
        providerUsed: providerLabel,
        createdAt: nowIso(),
        titleRu: 'Анализ читаемости реплик и пузырей',
        summaryRu:
          issues.length === 0
            ? 'Все текстовые пузыри вмещают реплики без переполнения и не перекрывают лица персонажей.'
            : issues.map((i) => i.messageRu).join(' '),
        confidence: 0.94,
        requiresConsistencyWarning: false,
        status: 'pending',
        actions: [{ type: 'info-only', payload: { issues } }],
      };
    }

    case 'suggest-art-styles':
      return {
        id: createId('aiprop'),
        capability,
        providerUsed: providerLabel,
        createdAt: nowIso(),
        titleRu: 'Вариант художественной стилизации: Нуар с акцентом',
        summaryRu:
          'Для текущей сцены рекомендуется применить стиль «Нуар» или «Ретрокомикс с растром» без перестройки 3D-постановки.',
        confidence: 0.87,
        requiresConsistencyWarning: false,
        status: 'pending',
        actions: [
          {
            type: 'update-style',
            payload: { styleId: 'noir' as ArtStyleId },
          },
        ],
      };

    case 'describe-character':
      return {
        id: createId('aiprop'),
        capability,
        providerUsed: providerLabel,
        createdAt: nowIso(),
        titleRu: `Сформировать литературное описание: ${char?.name ?? 'Персонаж'}`,
        summaryRu: `Сгенерирована развёрнутая карточка персонажа «${char?.name ?? 'Герой'}» с учётом роли, костюма и ключевых черт.`,
        confidence: 0.9,
        requiresConsistencyWarning: false,
        status: 'pending',
        actions: [
          {
            type: 'update-character-bio',
            payload: {
              characterId: char?.id,
              bio: `${char?.name ?? 'Герой'} — ${char?.role ?? 'ключевой участник событий'}. Выделяется характерной внешностью (${char?.face.hairStyle ?? 'стильная причёска'}), продуманной цветовой палитрой и решительным взглядом.`,
            },
          },
        ],
      };

    default:
      return {
        id: createId('aiprop'),
        capability,
        providerUsed: providerLabel,
        createdAt: nowIso(),
        titleRu: 'Предложение ИИ-ассистента',
        summaryRu: 'Готово к просмотру.',
        confidence: 0.8,
        requiresConsistencyWarning: false,
        status: 'pending',
        actions: [],
      };
  }
}
