import { PDFDocument, rgb } from 'pdf-lib';
import { zipSync, strToU8, type Zippable } from 'fflate';
import type { ComicPage, Project } from '../core/types';
import {
  extractRetouchLayerPng,
  renderComicPageToPng,
  renderComicPageToRgba,
} from '../lettering/pageCompositor';
import { renderProjectShotToPng } from '../render/software3d';
import { encodeRgbaToPng, pngBytesToDataUrl } from '../render/pngEncoder';
import { encodeRgbaToFormat } from './imageEncoders';

export async function exportPageImage(
  project: Project,
  page: ComicPage,
  format: 'png' | 'jpeg' | 'webp',
  scale = 0.75
): Promise<Uint8Array> {
  const { width, height, rgba } = renderComicPageToRgba(project, page, scale);
  return encodeRgbaToFormat(rgba, width, height, format, project.publication.quality / 100);
}

export async function exportProjectToPdf(
  project: Project,
  scale = 0.65
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(project.publication.title || project.metadata.title);
  pdfDoc.setAuthor(project.publication.author || project.metadata.author);
  pdfDoc.setCreator('Comic Director Desktop');

  const orderedPages = [...project.pages].sort((a, b) => a.pageNumber - b.pageNumber);

  for (const page of orderedPages) {
    const dpi = project.publication.dpi || page.dpi || 300;
    const ptPerPx = 72 / dpi;
    const bleedPt = (project.publication.bleedMm || 0) * (72 / 25.4);
    const contentW = page.widthPx * ptPerPx;
    const contentH = page.heightPx * ptPerPx;
    const totalW = contentW + bleedPt * 2;
    const totalH = contentH + bleedPt * 2;

    const pdfPage = pdfDoc.addPage([totalW, totalH]);
    const rendered = renderComicPageToPng(project, page, scale);
    const pngImg = await pdfDoc.embedPng(rendered.pngBytes);

    pdfPage.drawImage(pngImg, {
      x: bleedPt,
      y: bleedPt,
      width: contentW,
      height: contentH,
    });

    if (project.publication.includeTrimMarks && bleedPt > 2) {
      const m = bleedPt;
      const markColor = rgb(0.2, 0.2, 0.2);
      // Top-left & bottom-right corner crop marks
      pdfPage.drawLine({ start: { x: 0, y: totalH - m }, end: { x: m * 0.75, y: totalH - m }, color: markColor, thickness: 0.5 });
      pdfPage.drawLine({ start: { x: m, y: totalH }, end: { x: m, y: totalH - m * 0.75 }, color: markColor, thickness: 0.5 });
      pdfPage.drawLine({ start: { x: totalW - m * 0.75, y: m }, end: { x: totalW, y: m }, color: markColor, thickness: 0.5 });
      pdfPage.drawLine({ start: { x: totalW - m, y: 0 }, end: { x: totalW - m, y: m * 0.75 }, color: markColor, thickness: 0.5 });
    }
  }

  return pdfDoc.save();
}

export function exportProjectToCbz(project: Project, scale = 0.65): Uint8Array {
  const orderedPages = [...project.pages].sort((a, b) => a.pageNumber - b.pageNumber);
  const files: Zippable = {};

  orderedPages.forEach((page, idx) => {
    const fileName = `${String(idx + 1).padStart(3, '0')}.png`;
    const rendered = renderComicPageToPng(project, page, scale);
    files[fileName] = rendered.pngBytes;
  });

  const isManga = project.publication.readingDirection === 'rtl';
  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const comicInfoXml = `<?xml version="1.0" encoding="utf-8"?>
<ComicInfo xmlns:xsd="http://www.w3.org/2001/XMLSchema" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <Title>${esc(project.publication.title || project.metadata.title)}</Title>
  <Writer>${esc(project.publication.author || project.metadata.author)}</Writer>
  <LanguageISO>${project.publication.language}</LanguageISO>
  <PageCount>${orderedPages.length}</PageCount>
  <Manga>${isManga ? 'YesAndRightToLeft' : 'No'}</Manga>
  <Notes>Exported with Comic Director</Notes>
</ComicInfo>`;
  files['ComicInfo.xml'] = strToU8(comicInfoXml);

  return zipSync(files, { level: 6 });
}

export function exportProjectToWebtoonSlices(
  project: Project,
  sliceWidth = 800,
  sliceHeight = 1280
): Array<{ filename: string; pngBytes: Uint8Array }> {
  const orderedPages = [...project.pages].sort((a, b) => a.pageNumber - b.pageNumber);
  const slices: Array<{ filename: string; pngBytes: Uint8Array }> = [];

  // Render each page scaled to sliceWidth and slice vertically if taller than sliceHeight
  let sliceCounter = 1;
  for (const page of orderedPages) {
    const scale = sliceWidth / page.widthPx;
    const { width, height, rgba } = renderComicPageToRgba(project, page, scale);
    for (let y = 0; y < height; y += sliceHeight) {
      const h = Math.min(sliceHeight, height - y);
      const chunk = rgba.subarray(y * width * 4, (y + h) * width * 4);
      const pngBytes = encodeRgbaToPng(chunk, width, h);
      slices.push({
        filename: `webtoon_${String(sliceCounter++).padStart(3, '0')}.png`,
        pngBytes,
      });
    }
  }
  return slices;
}

export function exportPageToSvg(project: Project, page: ComicPage): string {
  const w = page.widthPx;
  const h = page.heightPx;
  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">`,
    `<rect width="${w}" height="${h}" fill="${esc(page.backgroundColor)}"/>`,
  ];

  const sortedPanels = [...page.panels].sort((a, b) => a.zIndex - b.zIndex);
  sortedPanels.forEach((panel, idx) => {
    const px = Math.round(panel.x * w);
    const py = Math.round(panel.y * h);
    const pw = Math.round(panel.width * w);
    const ph = Math.round(panel.height * h);
    const clipId = `clip_panel_${idx}`;

    const polyPoints = panel.vertices
      .map((v) => `${Math.round(px + v.x * pw)},${Math.round(py + v.y * ph)}`)
      .join(' ');

    parts.push(`<defs><clipPath id="${clipId}"><polygon points="${polyPoints}"/></clipPath></defs>`);

    if (panel.shotId) {
      const rendered = renderProjectShotToPng(project, panel.shotId, Math.max(240, Math.round(pw * 0.5)), Math.max(180, Math.round(ph * 0.5)));
      if (rendered) {
        parts.push(
          `<image href="${rendered.dataUrl}" x="${px}" y="${py}" width="${pw}" height="${ph}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${clipId})"/>`
        );
      }
    }

    parts.push(
      `<polygon points="${polyPoints}" fill="none" stroke="${esc(panel.borderColor)}" stroke-width="${panel.borderWidth}"/>`
    );
  });

  // Vector lettering bubbles preserving Cyrillic text
  for (const b of page.bubbles) {
    const bx = Math.round(b.x * w);
    const by = Math.round(b.y * h);
    const bw = Math.round(b.width * w);
    const bh = Math.round(b.height * h);
    if (b.type !== 'sfx' && b.typography.backgroundColor !== 'transparent') {
      const rx = b.type === 'caption' ? 0 : Math.min(24, Math.round(Math.min(bw, bh) * 0.35));
      parts.push(
        `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="${rx}" fill="${esc(b.typography.backgroundColor)}" stroke="${esc(b.typography.borderColor)}" stroke-width="${b.typography.borderWidth}"/>`
      );
      if (b.tailEnabled && b.tailTarget) {
        const tx = Math.round(b.tailTarget.x * w);
        const ty = Math.round(b.tailTarget.y * h);
        parts.push(
          `<polygon points="${bx + Math.round(bw * 0.42)},${by + bh} ${tx},${ty} ${bx + Math.round(bw * 0.58)},${by + bh}" fill="${esc(b.typography.backgroundColor)}" stroke="${esc(b.typography.borderColor)}" stroke-width="${b.typography.borderWidth}"/>`
        );
      }
    }
    parts.push(
      `<text x="${bx + Math.round(bw / 2)}" y="${by + Math.round(bh / 2)}" text-anchor="middle" dominant-baseline="central" font-family="${esc(b.typography.fontFamily)}" font-size="${b.typography.fontSize}" font-weight="${b.typography.bold ? 'bold' : 'normal'}" fill="${esc(b.typography.color)}">${esc(b.text)}</text>`
    );
  }

  parts.push('</svg>');
  return parts.join('\n');
}

/**
 * Exports a ComicPage as a multi-layer OpenRaster (.ora) archive according to the OpenRaster specification.
 */
export function exportPageToOra(project: Project, page: ComicPage, scale = 0.5): Uint8Array {
  const width = Math.max(240, Math.round(page.widthPx * scale));
  const height = Math.max(300, Math.round(page.heightPx * scale));

  // Layer 1: Merged preview
  const merged = renderComicPageToPng(project, page, scale);

  // Layer 2: Base 3D composite (without retouch/lettering)
  const pageNoBubbles: ComicPage = { ...page, bubbles: [] };
  const baseRender = renderComicPageToPng(project, pageNoBubbles, scale);

  // Layer 3: Retouch composite layer
  const firstShotWithRetouch = page.panels
    .map((p) => project.shots.find((s) => s.id === p.shotId))
    .find((s) => s && s.retouchLayers.length > 0);
  const retouchBytes = firstShotWithRetouch
    ? extractRetouchLayerPng(page.panels[0], firstShotWithRetouch.retouchLayers, width, height)
    : encodeRgbaToPng(new Uint8ClampedArray(width * height * 4), width, height);

  // Layer 4: Transparent lettering placeholder / raster layer
  const letteringBytes = encodeRgbaToPng(new Uint8ClampedArray(width * height * 4), width, height);

  // Thumbnail (max 256x256)
  const thumbScale = Math.min(256 / page.widthPx, 256 / page.heightPx);
  const thumb = renderComicPageToPng(project, page, thumbScale);

  const stackXml = `<?xml version='1.0' encoding='UTF-8'?>
<image version="0.0.3" w="${width}" h="${height}">
  <stack name="root">
    <layer name="Реплики и типографика" src="data/layer_lettering.png" x="0" y="0" opacity="1.0" visibility="visible" composite-op="svg:src-over"/>
    <layer name="2D Ретушь и правки" src="data/layer_retouch.png" x="0" y="0" opacity="1.0" visibility="visible" composite-op="svg:src-over"/>
    <layer name="3D Сцена и панели" src="data/layer_3d.png" x="0" y="0" opacity="1.0" visibility="visible" composite-op="svg:src-over"/>
  </stack>
</image>`;

  // Note: OpenRaster requires `mimetype` as the first entry stored uncompressed (level: 0)
  const files: Zippable = {
    mimetype: [strToU8('image/openraster'), { level: 0 }],
    'stack.xml': strToU8(stackXml),
    'mergedimage.png': merged.pngBytes,
    'Thumbnails/thumbnail.png': thumb.pngBytes,
    'data/layer_3d.png': baseRender.pngBytes,
    'data/layer_retouch.png': retouchBytes,
    'data/layer_lettering.png': letteringBytes,
  };

  return zipSync(files);
}

export { pngBytesToDataUrl };
