import type {
  BubbleType,
  ComicPage,
  LetteringBubble,
  Point2D,
  Project,
  ReadingDirection,
} from '../core/types';
import { createId } from '../core/ids';
import { getCharacterHeadScreenPoint, resolveEffectiveCamera } from '../camera/cameraManager';

export interface LetteringDiagnostic {
  id: string;
  bubbleId: string;
  kind: 'overflow' | 'reading-order' | 'face-occlusion';
  severity: 'warning' | 'error';
  messageRu: string;
  messageEn: string;
}

export function createLetteringBubble(
  panelId: string,
  type: BubbleType,
  text: string,
  options: Partial<LetteringBubble> = {}
): LetteringBubble {
  const isSfx = type === 'sfx';
  const isCaption = type === 'caption';
  const isScream = type === 'scream';

  return {
    id: options.id ?? createId('bub'),
    panelId,
    type,
    text,
    x: options.x ?? 0.1,
    y: options.y ?? 0.1,
    width: options.width ?? (isSfx ? 0.22 : 0.28),
    height: options.height ?? (isSfx ? 0.1 : 0.12),
    rotationDeg: options.rotationDeg ?? (isSfx ? -8 : 0),
    tailEnabled: options.tailEnabled ?? (!isCaption && !isSfx),
    tailTarget: options.tailTarget ?? { x: (options.x ?? 0.1) + 0.14, y: (options.y ?? 0.1) + 0.18 },
    linkedCharacterId: options.linkedCharacterId,
    readingOrder: options.readingOrder ?? 1,
    typography: options.typography ?? {
      fontFamily: isSfx ? 'Impact, Arial Black, sans-serif' : 'Segoe UI, Arial, sans-serif',
      fontSize: isSfx ? 32 : isScream ? 20 : 16,
      lineHeight: 1.25,
      color: isSfx ? '#f97316' : '#0f172a',
      backgroundColor: isSfx
        ? 'transparent'
        : isCaption
          ? '#fef3c7'
          : isScream
            ? '#fff7ed'
            : '#ffffff',
      borderColor: isSfx ? '#0f172a' : '#0f172a',
      borderWidth: isSfx ? 0 : isScream ? 3 : 2,
      bold: isSfx || isScream,
      italic: type === 'thought' || type === 'whisper',
      align: 'center',
      letterSpacing: isSfx ? 2 : 0,
      outlineColor: isSfx ? '#ffffff' : undefined,
      outlineWidth: isSfx ? 3 : 0,
    },
  };
}

export function wrapBubbleText(
  text: string,
  maxWidthPx: number,
  fontSizePx: number
): string[] {
  const approxCharWidth = fontSizePx * 0.56;
  const maxChars = Math.max(4, Math.floor((maxWidthPx * 0.82) / approxCharWidth));
  const paragraphs = text.split(/\r?\n/);
  const lines: string[] = [];

  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push('');
      continue;
    }
    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      const next = words[i];
      if (current.length + 1 + next.length <= maxChars) {
        current += ' ' + next;
      } else {
        lines.push(current);
        current = next;
      }
    }
    lines.push(current);
  }
  return lines;
}

export function checkBubbleOverflow(
  bubble: LetteringBubble,
  page: ComicPage
): LetteringDiagnostic | null {
  const boxW = bubble.width * page.widthPx;
  const boxH = bubble.height * page.heightPx;
  const lines = wrapBubbleText(bubble.text, boxW, bubble.typography.fontSize);
  const requiredHeight =
    lines.length * bubble.typography.fontSize * bubble.typography.lineHeight + 18;

  if (requiredHeight > boxH) {
    return {
      id: createId('diag'),
      bubbleId: bubble.id,
      kind: 'overflow',
      severity: 'error',
      messageRu: `Переполнение текста в реплике «${bubble.text.slice(0, 20)}...»: требуется ${Math.round(requiredHeight)}px высоты, доступно ${Math.round(boxH)}px.`,
      messageEn: `Text overflow in bubble "${bubble.text.slice(0, 20)}...".`,
    };
  }
  return null;
}

export function validateReadingOrder(
  page: ComicPage,
  direction: ReadingDirection
): LetteringDiagnostic[] {
  const diagnostics: LetteringDiagnostic[] = [];
  const sorted = [...page.bubbles].sort((a, b) => a.readingOrder - b.readingOrder);

  for (let i = 0; i < sorted.length - 1; i++) {
    const curr = sorted[i];
    const next = sorted[i + 1];
    // Flag if next bubble is substantially higher on page than current bubble
    if (next.y + 0.08 < curr.y) {
      diagnostics.push({
        id: createId('diag'),
        bubbleId: next.id,
        kind: 'reading-order',
        severity: 'warning',
        messageRu: `Нарушение порядка чтения (сверху вниз): реплика №${next.readingOrder} расположена выше реплики №${curr.readingOrder}.`,
        messageEn: `Reading order issue: bubble #${next.readingOrder} sits above #${curr.readingOrder}.`,
      });
    } else if (Math.abs(next.y - curr.y) < 0.05) {
      // Same row: check LTR vs RTL horizontal progression
      if (direction === 'ltr' && next.x + 0.05 < curr.x) {
        diagnostics.push({
          id: createId('diag'),
          bubbleId: next.id,
          kind: 'reading-order',
          severity: 'warning',
          messageRu: `Нарушение порядка чтения слева-направо: реплика №${next.readingOrder} левее реплики №${curr.readingOrder}.`,
          messageEn: `LTR reading order issue between #${curr.readingOrder} and #${next.readingOrder}.`,
        });
      }
      if (direction === 'rtl' && next.x > curr.x + 0.05) {
        diagnostics.push({
          id: createId('diag'),
          bubbleId: next.id,
          kind: 'reading-order',
          severity: 'warning',
          messageRu: `Нарушение порядка чтения справа-налево (манга): реплика №${next.readingOrder} правее реплики №${curr.readingOrder}.`,
          messageEn: `RTL reading order issue between #${curr.readingOrder} and #${next.readingOrder}.`,
        });
      }
    }
  }
  return diagnostics;
}

export function computeCharacterHeadInPageCoords(
  project: Project,
  page: ComicPage,
  panelId: string,
  characterId: string
): Point2D | null {
  const panel = page.panels.find((p) => p.id === panelId);
  if (!panel || !panel.shotId) return null;
  const shot = project.shots.find((s) => s.id === panel.shotId);
  if (!shot) return null;
  const scene = project.scenes.find((s) => s.id === shot.sceneId);
  if (!scene) return null;
  const state = scene.states.find((st) => st.id === shot.stateId);
  if (!state) return null;
  const charState = state.characters.find((c) => c.characterId === characterId);
  const charTpl = project.characters.find((c) => c.id === characterId);
  if (!charState || !charTpl) return null;
  const rawCam = state.cameras.find((c) => c.id === shot.cameraId) ?? state.cameras[0];
  if (!rawCam) return null;

  const cam = resolveEffectiveCamera(rawCam, state.characters);
  const panelAspect = (panel.width * page.widthPx) / Math.max(1, panel.height * page.heightPx);
  const head = getCharacterHeadScreenPoint(
    charState,
    charTpl.proportions.heightCm,
    cam,
    panelAspect
  );
  if (!head.visible) return null;
  return {
    x: panel.x + head.x * panel.width,
    y: panel.y + head.y * panel.height,
  };
}

export function detectFaceOcclusion(
  page: ComicPage,
  project: Project
): LetteringDiagnostic[] {
  const diagnostics: LetteringDiagnostic[] = [];
  for (const bubble of page.bubbles) {
    const panel = page.panels.find((p) => p.id === bubble.panelId);
    if (!panel || !panel.shotId) continue;
    const shot = project.shots.find((s) => s.id === panel.shotId);
    const scene = shot ? project.scenes.find((s) => s.id === shot.sceneId) : undefined;
    const state = scene?.states.find((st) => st.id === shot?.stateId);
    if (!state) continue;

    for (const cs of state.characters) {
      const headPt = computeCharacterHeadInPageCoords(project, page, panel.id, cs.characterId);
      if (!headPt) continue;
      // Check if head point lies inside bubble bounding box with small margin
      const pad = 0.015;
      if (
        headPt.x >= bubble.x - pad &&
        headPt.x <= bubble.x + bubble.width + pad &&
        headPt.y >= bubble.y - pad &&
        headPt.y <= bubble.y + bubble.height + pad
      ) {
        const charName = project.characters.find((c) => c.id === cs.characterId)?.name ?? 'Персонаж';
        diagnostics.push({
          id: createId('diag'),
          bubbleId: bubble.id,
          kind: 'face-occlusion',
          severity: 'warning',
          messageRu: `Реплика «${bubble.text.slice(0, 18)}...» перекрывает лицо персонажа (${charName}).`,
          messageEn: `Bubble "${bubble.text.slice(0, 18)}..." overlaps ${charName}'s face.`,
        });
      }
    }
  }
  return diagnostics;
}

export function analyzePageLettering(
  page: ComicPage,
  project: Project
): LetteringDiagnostic[] {
  const result: LetteringDiagnostic[] = [];
  for (const b of page.bubbles) {
    const ov = checkBubbleOverflow(b, page);
    if (ov) result.push(ov);
  }
  result.push(...validateReadingOrder(page, project.publication.readingDirection));
  result.push(...detectFaceOcclusion(page, project));
  return result;
}
