import type { ComicPanel, PageFormatId, Point2D } from '../core/types';
import { createId } from '../core/ids';

export interface PageTemplateAsset {
  id: string;
  nameRu: string;
  nameEn: string;
  descriptionRu: string;
  format: PageFormatId;
  tags: string[];
  license: 'CC0-1.0';
  provenance: string;
  createPanels: () => ComicPanel[];
}

function rectPanel(x: number, y: number, w: number, h: number, zIndex = 1): ComicPanel {
  return {
    id: createId('panel'),
    x,
    y,
    width: w,
    height: h,
    shape: 'rect',
    vertices: [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 1, y: 1 },
      { x: 0, y: 1 },
    ],
    borderWidth: 3,
    borderColor: '#111827',
    backgroundColor: '#ffffff',
    zIndex,
    popOutEnabled: false,
    cropZoom: 1,
    cropOffset: { x: 0, y: 0 },
    fullBleed: false,
  };
}

function polyPanel(
  x: number,
  y: number,
  w: number,
  h: number,
  vertices: Point2D[],
  zIndex = 1,
  popOutEnabled = false
): ComicPanel {
  return {
    ...rectPanel(x, y, w, h, zIndex),
    shape: 'diagonal',
    vertices,
    popOutEnabled,
  };
}

export const BUILTIN_PAGE_TEMPLATES: PageTemplateAsset[] = [
  {
    id: 'tpl_classic_6',
    nameRu: 'Классика 6 кадров (2×3)',
    nameEn: 'Classic 6-Panel Grid',
    descriptionRu: 'Сбалансированная сетка из 6 прямоугольных панелей для последовательного повествования.',
    format: 'A4',
    tags: ['классика', '6 кадров'],
    license: 'CC0-1.0',
    provenance: 'Comic Director Page Templates',
    createPanels: () => [
      rectPanel(0.04, 0.04, 0.44, 0.29),
      rectPanel(0.52, 0.04, 0.44, 0.29),
      rectPanel(0.04, 0.355, 0.44, 0.29),
      rectPanel(0.52, 0.355, 0.44, 0.29),
      rectPanel(0.04, 0.67, 0.44, 0.29),
      rectPanel(0.52, 0.67, 0.44, 0.29),
    ],
  },
  {
    id: 'tpl_manga_4koma',
    nameRu: 'Манга 4-кома (вертикальные полосы)',
    nameEn: 'Manga 4-Koma',
    descriptionRu: 'Четыре равных горизонтальных кадра сверху вниз.',
    format: 'A5',
    tags: ['манга', '4 кадра'],
    license: 'CC0-1.0',
    provenance: 'Comic Director Page Templates',
    createPanels: () => [
      rectPanel(0.08, 0.04, 0.84, 0.21),
      rectPanel(0.08, 0.275, 0.84, 0.21),
      rectPanel(0.08, 0.51, 0.84, 0.21),
      rectPanel(0.08, 0.745, 0.84, 0.21),
    ],
  },
  {
    id: 'tpl_action_diagonal',
    nameRu: 'Динамичный диагональный экшен',
    nameEn: 'Dynamic Diagonal Action',
    descriptionRu: 'Скошенные угловые панели для боевых сцен и погонь.',
    format: 'A4',
    tags: ['экшен', 'диагональ'],
    license: 'CC0-1.0',
    provenance: 'Comic Director Page Templates',
    createPanels: () => [
      rectPanel(0.04, 0.04, 0.92, 0.26),
      polyPanel(0.04, 0.32, 0.48, 0.34, [
        { x: 0, y: 0 },
        { x: 1, y: 0 },
        { x: 0.82, y: 1 },
        { x: 0, y: 1 },
      ]),
      polyPanel(0.47, 0.32, 0.49, 0.34, [
        { x: 0.18, y: 0 },
        { x: 1, y: 0 },
        { x: 1, y: 1 },
        { x: 0, y: 1 },
      ]),
      rectPanel(0.04, 0.68, 0.92, 0.28),
    ],
  },
  {
    id: 'tpl_cinematic_wide',
    nameRu: 'Кинематографический широкий (3 кадра)',
    nameEn: 'Cinematic Widescreen (3-Panel)',
    descriptionRu: 'Три панорамные полосы формата 2.39:1 для глубокой режиссуры.',
    format: 'Letter',
    tags: ['кино', 'широкий'],
    license: 'CC0-1.0',
    provenance: 'Comic Director Page Templates',
    createPanels: () => [
      rectPanel(0.04, 0.05, 0.92, 0.28),
      rectPanel(0.04, 0.36, 0.92, 0.28),
      rectPanel(0.04, 0.67, 0.92, 0.28),
    ],
  },
  {
    id: 'tpl_webtoon_vertical',
    nameRu: 'Вертикальный вебтун (5 длинных блоков)',
    nameEn: 'Webtoon Vertical Flow',
    descriptionRu: 'Лента для чтения скроллингом на экране смартфона с интервалами воздуха.',
    format: 'Webtoon',
    tags: ['вебтун', 'вертикальный'],
    license: 'CC0-1.0',
    provenance: 'Comic Director Page Templates',
    createPanels: () => [
      rectPanel(0.05, 0.02, 0.9, 0.16),
      rectPanel(0.05, 0.21, 0.9, 0.17),
      rectPanel(0.05, 0.41, 0.9, 0.17),
      rectPanel(0.05, 0.61, 0.9, 0.17),
      rectPanel(0.05, 0.81, 0.9, 0.17),
    ],
  },
  {
    id: 'tpl_splash_inset',
    nameRu: 'Полностраничный сплэш с врезкой',
    nameEn: 'Full Splash with Inset',
    descriptionRu: 'Большой главный кадр на всю страницу и два врезанных акцента.',
    format: 'A4',
    tags: ['сплэш', 'наложение'],
    license: 'CC0-1.0',
    provenance: 'Comic Director Page Templates',
    createPanels: () => [
      { ...rectPanel(0.02, 0.02, 0.96, 0.96, 1), fullBleed: true },
      rectPanel(0.07, 0.07, 0.36, 0.24, 2),
      rectPanel(0.57, 0.69, 0.36, 0.24, 3),
    ],
  },
  {
    id: 'tpl_dialogue_2x2',
    nameRu: 'Диалоговая сетка (2×2)',
    nameEn: 'Dialogue 2x2 Grid',
    descriptionRu: 'Четыре крупные панели для спокойного или напряжённого диалога.',
    format: 'A4',
    tags: ['диалог', 'крупно'],
    license: 'CC0-1.0',
    provenance: 'Comic Director Page Templates',
    createPanels: () => [
      rectPanel(0.04, 0.04, 0.44, 0.44),
      rectPanel(0.52, 0.04, 0.44, 0.44),
      rectPanel(0.04, 0.52, 0.44, 0.44),
      rectPanel(0.52, 0.52, 0.44, 0.44),
    ],
  },
  {
    id: 'tpl_crosscut_5',
    nameRu: 'Перекрёстный монтаж (5 кадров)',
    nameEn: 'Cross-Cut 5 Panels',
    descriptionRu: 'Сочетание общего установочного кадра, тройки реакций и финала.',
    format: 'A4',
    tags: ['монтаж', '5 кадров'],
    license: 'CC0-1.0',
    provenance: 'Comic Director Page Templates',
    createPanels: () => [
      rectPanel(0.04, 0.04, 0.92, 0.3),
      rectPanel(0.04, 0.365, 0.29, 0.28),
      rectPanel(0.355, 0.365, 0.29, 0.28),
      rectPanel(0.67, 0.365, 0.29, 0.28),
      rectPanel(0.04, 0.67, 0.92, 0.29),
    ],
  },
  {
    id: 'tpl_climax_overlap',
    nameRu: 'Кульминация с выходом за рамку',
    nameEn: 'Climax Pop-Out Overlap',
    descriptionRu: 'Центральный драматический кадр с перекрытием и вылетом персонажа за границы.',
    format: 'A4',
    tags: ['кульминация', 'вылет'],
    license: 'CC0-1.0',
    provenance: 'Comic Director Page Templates',
    createPanels: () => [
      rectPanel(0.04, 0.04, 0.58, 0.32, 1),
      rectPanel(0.65, 0.04, 0.31, 0.32, 1),
      { ...rectPanel(0.08, 0.33, 0.84, 0.36, 3), popOutEnabled: true },
      rectPanel(0.04, 0.71, 0.44, 0.25, 2),
      rectPanel(0.52, 0.71, 0.44, 0.25, 2),
    ],
  },
  {
    id: 'tpl_asymmetric_noir',
    nameRu: 'Асимметричный нуар (5 кадров)',
    nameEn: 'Asymmetric Noir',
    descriptionRu: 'Вертикальный акцент слева и ритмичные горизонтальные кадры справа.',
    format: 'A4',
    tags: ['нуар', 'асимметрия'],
    license: 'CC0-1.0',
    provenance: 'Comic Director Page Templates',
    createPanels: () => [
      rectPanel(0.04, 0.04, 0.35, 0.6),
      rectPanel(0.42, 0.04, 0.54, 0.28),
      rectPanel(0.42, 0.35, 0.54, 0.29),
      rectPanel(0.04, 0.67, 0.54, 0.29),
      rectPanel(0.61, 0.67, 0.35, 0.29),
    ],
  },
];
