import type {
  ComicPage,
  ComicPanel,
  PageFormatId,
  Point2D,
} from '../core/types';
import { createId } from '../core/ids';
import { BUILTIN_PAGE_TEMPLATES } from '../assets/pageTemplates';

export interface FormatSpec {
  id: PageFormatId;
  nameRu: string;
  widthMm: number;
  heightMm: number;
  defaultWidthPx: number;
  defaultHeightPx: number;
}

export const PAGE_FORMATS: Record<PageFormatId, FormatSpec> = {
  A4: {
    id: 'A4',
    nameRu: 'A4 (210×297 мм)',
    widthMm: 210,
    heightMm: 297,
    defaultWidthPx: 1240,
    defaultHeightPx: 1754,
  },
  A5: {
    id: 'A5',
    nameRu: 'A5 (148×210 мм)',
    widthMm: 148,
    heightMm: 210,
    defaultWidthPx: 874,
    defaultHeightPx: 1240,
  },
  Letter: {
    id: 'Letter',
    nameRu: 'Letter (216×279 мм)',
    widthMm: 215.9,
    heightMm: 279.4,
    defaultWidthPx: 1275,
    defaultHeightPx: 1650,
  },
  Webtoon: {
    id: 'Webtoon',
    nameRu: 'Вебтун (800×3200 пикс)',
    widthMm: 210,
    heightMm: 840,
    defaultWidthPx: 800,
    defaultHeightPx: 3200,
  },
  Custom: {
    id: 'Custom',
    nameRu: 'Пользовательский',
    widthMm: 200,
    heightMm: 280,
    defaultWidthPx: 1200,
    defaultHeightPx: 1680,
  },
};

export function getPrintDimensionsAtDpi(format: PageFormatId, dpi = 300): {
  widthPx: number;
  heightPx: number;
} {
  if (format === 'Webtoon') {
    return { widthPx: 800, heightPx: 3200 };
  }
  const spec = PAGE_FORMATS[format];
  const mmToInch = 1 / 25.4;
  return {
    widthPx: Math.round(spec.widthMm * mmToInch * dpi),
    heightPx: Math.round(spec.heightMm * mmToInch * dpi),
  };
}

export function createComicPage(
  chapterId: string,
  pageNumber: number,
  options: {
    format?: PageFormatId;
    templateId?: string;
    title?: string;
    isSpread?: boolean;
  } = {}
): ComicPage {
  const format = options.format ?? 'A4';
  const spec = PAGE_FORMATS[format];
  const tpl =
    BUILTIN_PAGE_TEMPLATES.find((t) => t.id === (options.templateId ?? 'tpl_classic_6')) ??
    BUILTIN_PAGE_TEMPLATES[0];

  const isSpread = options.isSpread ?? false;
  return {
    id: createId('page'),
    chapterId,
    pageNumber,
    title: options.title ?? `Страница ${pageNumber}`,
    format,
    widthPx: spec.defaultWidthPx * (isSpread ? 2 : 1),
    heightPx: spec.defaultHeightPx,
    dpi: 300,
    marginPx: 40,
    gutterPx: 20,
    bleedPx: 18,
    backgroundColor: '#ffffff',
    isSpread,
    templateId: tpl.id,
    panels: tpl.createPanels(),
    bubbles: [],
  };
}

export function createCustomPanel(
  x: number,
  y: number,
  width: number,
  height: number,
  shape: ComicPanel['shape'] = 'rect',
  vertices?: Point2D[]
): ComicPanel {
  return {
    id: createId('panel'),
    x,
    y,
    width,
    height,
    shape,
    vertices: vertices ?? [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 1, y: 1 },
      { x: 0, y: 1 },
    ],
    borderWidth: 3,
    borderColor: '#111827',
    backgroundColor: '#ffffff',
    zIndex: 1,
    popOutEnabled: false,
    cropZoom: 1,
    cropOffset: { x: 0, y: 0 },
    fullBleed: false,
  };
}

/**
 * Automatically snaps panels to clean normalized rows and columns respecting page margin & gutter.
 */
export function autoAlignPanels(page: ComicPage): ComicPanel[] {
  if (page.panels.length === 0) return [];
  const marginX = Math.min(0.08, page.marginPx / Math.max(400, page.widthPx));
  const marginY = Math.min(0.08, page.marginPx / Math.max(400, page.heightPx));
  const gutterX = Math.min(0.04, page.gutterPx / Math.max(400, page.widthPx));
  const gutterY = Math.min(0.04, page.gutterPx / Math.max(400, page.heightPx));

  const sorted = [...page.panels].sort((a, b) => a.y - b.y || a.x - b.x);
  const cols = page.format === 'Webtoon' ? 1 : sorted.length <= 3 ? 1 : 2;
  const rows = Math.ceil(sorted.length / cols);
  const availW = 1 - marginX * 2 - gutterX * (cols - 1);
  const availH = 1 - marginY * 2 - gutterY * (rows - 1);
  const cellW = availW / cols;
  const cellH = availH / rows;

  return sorted.map((panel, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    return {
      ...panel,
      x: Number((marginX + col * (cellW + gutterX)).toFixed(4)),
      y: Number((marginY + row * (cellH + gutterY)).toFixed(4)),
      width: Number(cellW.toFixed(4)),
      height: Number(cellH.toFixed(4)),
    };
  });
}

export function moveShotBetweenPages(
  pages: ComicPage[],
  fromPageId: string,
  fromPanelId: string,
  toPageId: string,
  toPanelId: string
): ComicPage[] {
  const fromPage = pages.find((p) => p.id === fromPageId);
  const fromPanel = fromPage?.panels.find((pl) => pl.id === fromPanelId);
  if (!fromPanel || !fromPanel.shotId) return pages;

  const shotId = fromPanel.shotId;
  return pages.map((p) => {
    if (p.id === fromPageId || p.id === toPageId) {
      return {
        ...p,
        panels: p.panels.map((pl) => {
          if (p.id === fromPageId && pl.id === fromPanelId) {
            return { ...pl, shotId: undefined };
          }
          if (p.id === toPageId && pl.id === toPanelId) {
            return { ...pl, shotId };
          }
          return pl;
        }),
      };
    }
    return p;
  });
}
