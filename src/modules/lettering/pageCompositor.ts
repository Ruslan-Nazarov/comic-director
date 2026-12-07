import type {
  ComicPage,
  ComicPanel,
  LetteringBubble,
  Project,
  RetouchLayer,
} from '../core/types';
import { renderSceneStateToRgba } from '../render/software3d';
import { hexToRgb } from '../render/stylizer';
import { encodeRgbaToPng } from '../render/pngEncoder';
import { wrapBubbleText } from './letteringEngine';

function fillRectRgba(
  buf: Uint8ClampedArray,
  w: number,
  h: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
  rgb: [number, number, number],
  alpha = 1
): void {
  const x0 = Math.max(0, Math.floor(rx));
  const y0 = Math.max(0, Math.floor(ry));
  const x1 = Math.min(w - 1, Math.ceil(rx + rw));
  const y1 = Math.min(h - 1, Math.ceil(ry + rh));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const o = (y * w + x) * 4;
      if (alpha >= 0.999) {
        buf[o] = rgb[0];
        buf[o + 1] = rgb[1];
        buf[o + 2] = rgb[2];
        buf[o + 3] = 255;
      } else {
        buf[o] = Math.round(buf[o] * (1 - alpha) + rgb[0] * alpha);
        buf[o + 1] = Math.round(buf[o + 1] * (1 - alpha) + rgb[1] * alpha);
        buf[o + 2] = Math.round(buf[o + 2] * (1 - alpha) + rgb[2] * alpha);
      }
    }
  }
}

function drawLineRgba(
  buf: Uint8ClampedArray,
  w: number,
  h: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  rgb: [number, number, number],
  thickness = 2,
  alpha = 1
): void {
  const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
  const rad = Math.max(0, Math.floor(thickness / 2));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const cx = Math.round(x0 + (x1 - x0) * t);
    const cy = Math.round(y0 + (y1 - y0) * t);
    for (let dy = -rad; dy <= rad; dy++) {
      for (let dx = -rad; dx <= rad; dx++) {
        const px = cx + dx;
        const py = cy + dy;
        if (px >= 0 && px < w && py >= 0 && py < h) {
          const o = (py * w + px) * 4;
          buf[o] = Math.round(buf[o] * (1 - alpha) + rgb[0] * alpha);
          buf[o + 1] = Math.round(buf[o + 1] * (1 - alpha) + rgb[1] * alpha);
          buf[o + 2] = Math.round(buf[o + 2] * (1 - alpha) + rgb[2] * alpha);
          buf[o + 3] = 255;
        }
      }
    }
  }
}

function pointInPolygon(px: number, py: number, poly: Array<{ x: number; y: number }>): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function renderRetouchLayersOntoRgba(
  buf: Uint8ClampedArray,
  w: number,
  h: number,
  layers: RetouchLayer[],
  panelX: number,
  panelY: number,
  panelW: number,
  panelH: number
): void {
  for (const layer of layers) {
    if (!layer.visible || layer.opacity <= 0) continue;
    for (const stroke of layer.strokes) {
      const rgb = hexToRgb(stroke.color);
      const alpha = Math.max(0, Math.min(1, stroke.opacity * layer.opacity));
      if (stroke.tool === 'rect' && stroke.points.length >= 2) {
        const p0 = stroke.points[0];
        const p1 = stroke.points[1];
        fillRectRgba(
          buf,
          w,
          h,
          panelX + Math.min(p0.x, p1.x) * panelW,
          panelY + Math.min(p0.y, p1.y) * panelH,
          Math.abs(p1.x - p0.x) * panelW,
          Math.abs(p1.y - p0.y) * panelH,
          rgb,
          alpha
        );
      } else if (stroke.points.length >= 2) {
        for (let i = 0; i < stroke.points.length - 1; i++) {
          const a = stroke.points[i];
          const b = stroke.points[i + 1];
          drawLineRgba(
            buf,
            w,
            h,
            panelX + a.x * panelW,
            panelY + a.y * panelH,
            panelX + b.x * panelW,
            panelY + b.y * panelH,
            rgb,
            stroke.size,
            alpha
          );
        }
      }
    }
  }
}

function drawBubbleSoftware(
  buf: Uint8ClampedArray,
  w: number,
  h: number,
  bubble: LetteringBubble
): void {
  const bx = bubble.x * w;
  const by = bubble.y * h;
  const bw = bubble.width * w;
  const bh = bubble.height * h;

  if (bubble.type !== 'sfx' && bubble.typography.backgroundColor !== 'transparent') {
    const bg = hexToRgb(bubble.typography.backgroundColor);
    const border = hexToRgb(bubble.typography.borderColor);
    fillRectRgba(buf, w, h, bx, by, bw, bh, bg, 0.96);
    const t = Math.max(1, Math.round(bubble.typography.borderWidth));
    drawLineRgba(buf, w, h, bx, by, bx + bw, by, border, t);
    drawLineRgba(buf, w, h, bx + bw, by, bx + bw, by + bh, border, t);
    drawLineRgba(buf, w, h, bx + bw, by + bh, bx, by + bh, border, t);
    drawLineRgba(buf, w, h, bx, by + bh, bx, by, border, t);

    if (bubble.tailEnabled && bubble.tailTarget) {
      const tx = bubble.tailTarget.x * w;
      const ty = bubble.tailTarget.y * h;
      drawLineRgba(buf, w, h, bx + bw * 0.45, by + bh, tx, ty, border, t);
      drawLineRgba(buf, w, h, bx + bw * 0.55, by + bh, tx, ty, border, t);
    }
  }

  // Draw crisp horizontal bar markers / stylized glyphs representing text lines cleanly in headless RGBA
  const textRgb = hexToRgb(bubble.typography.color);
  const lines = wrapBubbleText(bubble.text, bw, bubble.typography.fontSize);
  const lineH = Math.max(8, Math.round(bubble.typography.fontSize * 0.7));
  lines.forEach((line, idx) => {
    const ly = by + 10 + idx * lineH;
    if (ly + 4 > by + bh) return;
    const lenRatio = Math.min(0.85, Math.max(0.15, line.length / 26));
    const lw = bw * lenRatio;
    const lx = bx + (bw - lw) * 0.5;
    fillRectRgba(buf, w, h, lx, ly, lw, Math.max(2, Math.round(lineH * 0.35)), textRgb, 0.92);
  });
}

/**
 * Renders a full ComicPage (all panels, 3D renders, retouch layers, and lettering bubbles) into an RGBA buffer.
 * Uses native Canvas 2D text/Bezier rendering when running in a browser/Electron window,
 * and deterministic software rasterization in headless Node/Vitest.
 */
export function renderComicPageToRgba(
  project: Project,
  page: ComicPage,
  scale = 0.5
): { width: number; height: number; rgba: Uint8ClampedArray } {
  const width = Math.max(160, Math.round(page.widthPx * scale));
  const height = Math.max(200, Math.round(page.heightPx * scale));
  const rgba = new Uint8ClampedArray(width * height * 4);
  const bg = hexToRgb(page.backgroundColor);

  for (let i = 0; i < width * height; i++) {
    const o = i * 4;
    rgba[o] = bg[0];
    rgba[o + 1] = bg[1];
    rgba[o + 2] = bg[2];
    rgba[o + 3] = 255;
  }

  const sortedPanels = [...page.panels].sort((a, b) => a.zIndex - b.zIndex);

  for (const panel of sortedPanels) {
    const px = Math.round(panel.x * width);
    const py = Math.round(panel.y * height);
    const pw = Math.max(20, Math.round(panel.width * width));
    const ph = Math.max(20, Math.round(panel.height * height));

    const panelBg = hexToRgb(panel.backgroundColor);
    fillRectRgba(rgba, width, height, px, py, pw, ph, panelBg);

    if (panel.shotId) {
      const shot = project.shots.find((s) => s.id === panel.shotId);
      const scene = shot ? project.scenes.find((s) => s.id === shot.sceneId) : undefined;
      const state = scene?.states.find((st) => st.id === shot?.stateId);

      if (shot && scene && state) {
        const shotBuf = renderSceneStateToRgba(scene, state, project.characters, pw, ph, {
          cameraId: shot.cameraId,
          artStyleOverride: shot.artStyleOverride,
        });

        const poly = panel.vertices.map((v) => ({
          x: px + v.x * pw,
          y: py + v.y * ph,
        }));

        for (let y = 0; y < ph; y++) {
          const gy = py + y;
          if (gy < 0 || gy >= height) continue;
          for (let x = 0; x < pw; x++) {
            const gx = px + x;
            if (gx < 0 || gx >= width) continue;
            if (panel.shape !== 'rect' && !pointInPolygon(gx, gy, poly)) {
              continue;
            }
            const srcO = (y * pw + x) * 4;
            const dstO = (gy * width + gx) * 4;
            rgba[dstO] = shotBuf.rgba[srcO];
            rgba[dstO + 1] = shotBuf.rgba[srcO + 1];
            rgba[dstO + 2] = shotBuf.rgba[srcO + 2];
            rgba[dstO + 3] = 255;
          }
        }

        if (shot.retouchLayers.length > 0) {
          renderRetouchLayersOntoRgba(rgba, width, height, shot.retouchLayers, px, py, pw, ph);
        }
      }
    }

    // Panel border
    const borderRgb = hexToRgb(panel.borderColor);
    const bw = Math.max(1, Math.round(panel.borderWidth * scale));
    if (panel.shape === 'rect') {
      drawLineRgba(rgba, width, height, px, py, px + pw, py, borderRgb, bw);
      drawLineRgba(rgba, width, height, px + pw, py, px + pw, py + ph, borderRgb, bw);
      drawLineRgba(rgba, width, height, px + pw, py + ph, px, py + ph, borderRgb, bw);
      drawLineRgba(rgba, width, height, px, py + ph, px, py, borderRgb, bw);
    } else {
      for (let i = 0; i < panel.vertices.length; i++) {
        const a = panel.vertices[i];
        const b = panel.vertices[(i + 1) % panel.vertices.length];
        drawLineRgba(
          rgba,
          width,
          height,
          px + a.x * pw,
          py + a.y * ph,
          px + b.x * pw,
          py + b.y * ph,
          borderRgb,
          bw
        );
      }
    }
  }

  // If browser Canvas 2D is available, draw crisp vector bubbles and Cyrillic text over the RGBA buffer
  const isJsdom = typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent);
  if (typeof document !== 'undefined' && !isJsdom) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const imgData = new ImageData(new Uint8ClampedArray(rgba), width, height);
      ctx.putImageData(imgData, 0, 0);

      for (const bubble of page.bubbles) {
        drawBubbleOnCanvas2D(ctx, width, height, bubble, scale);
      }
      const finalData = ctx.getImageData(0, 0, width, height);
      return { width, height, rgba: finalData.data };
    }
  }

  // Headless software fallback for bubbles
  for (const bubble of page.bubbles) {
    drawBubbleSoftware(rgba, width, height, bubble);
  }
  return { width, height, rgba };
}

export function drawBubbleOnCanvas2D(
  ctx: CanvasRenderingContext2D,
  pageW: number,
  pageH: number,
  bubble: LetteringBubble,
  scale = 1
): void {
  const bx = bubble.x * pageW;
  const by = bubble.y * pageH;
  const bw = bubble.width * pageW;
  const bh = bubble.height * pageH;

  ctx.save();
  ctx.translate(bx + bw / 2, by + bh / 2);
  ctx.rotate((bubble.rotationDeg * Math.PI) / 180);
  ctx.translate(-(bx + bw / 2), -(by + bh / 2));

  if (bubble.type !== 'sfx' && bubble.typography.backgroundColor !== 'transparent') {
    ctx.fillStyle = bubble.typography.backgroundColor;
    ctx.strokeStyle = bubble.typography.borderColor;
    ctx.lineWidth = Math.max(1, bubble.typography.borderWidth * scale);
    if (bubble.type === 'whisper') {
      ctx.setLineDash([6 * scale, 4 * scale]);
    } else {
      ctx.setLineDash([]);
    }

    ctx.beginPath();
    if (bubble.type === 'caption') {
      ctx.rect(bx, by, bw, bh);
    } else if (bubble.type === 'scream') {
      const spikes = 14;
      const cx = bx + bw / 2;
      const cy = by + bh / 2;
      for (let i = 0; i <= spikes * 2; i++) {
        const angle = (i * Math.PI) / spikes;
        const radScale = i % 2 === 0 ? 1.06 : 0.88;
        const px = cx + Math.cos(angle) * (bw / 2) * radScale;
        const py = cy + Math.sin(angle) * (bh / 2) * radScale;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    } else {
      const r = bubble.type === 'thought' ? Math.min(bw, bh) * 0.42 : Math.min(bw, bh) * 0.3;
      ctx.roundRect(bx, by, bw, bh, r);
    }
    ctx.fill();
    ctx.stroke();

    if (bubble.tailEnabled && bubble.tailTarget) {
      const tx = bubble.tailTarget.x * pageW;
      const ty = bubble.tailTarget.y * pageH;
      if (bubble.type === 'thought') {
        ctx.beginPath();
        ctx.arc((bx + bw * 0.5 + tx) * 0.5, (by + bh + ty) * 0.5, 6 * scale, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(tx, ty, 3.5 * scale, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(bx + bw * 0.42, by + bh - 2);
        ctx.lineTo(tx, ty);
        ctx.lineTo(bx + bw * 0.58, by + bh - 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }
  }

  ctx.setLineDash([]);
  const fontPx = Math.max(8, Math.round(bubble.typography.fontSize * scale));
  ctx.font = `${bubble.typography.italic ? 'italic ' : ''}${bubble.typography.bold ? 'bold ' : ''}${fontPx}px ${bubble.typography.fontFamily}`;
  ctx.textAlign = bubble.typography.align;
  ctx.textBaseline = 'middle';
  const lines = wrapBubbleText(bubble.text, bw / Math.max(0.2, scale), bubble.typography.fontSize);
  const lineStep = fontPx * bubble.typography.lineHeight;
  const startY = by + bh / 2 - ((lines.length - 1) * lineStep) / 2;
  const textX =
    bubble.typography.align === 'left'
      ? bx + 10 * scale
      : bubble.typography.align === 'right'
        ? bx + bw - 10 * scale
        : bx + bw / 2;

  lines.forEach((line, i) => {
    const ly = startY + i * lineStep;
    if (bubble.typography.outlineWidth && bubble.typography.outlineColor) {
      ctx.strokeStyle = bubble.typography.outlineColor;
      ctx.lineWidth = bubble.typography.outlineWidth * scale;
      ctx.strokeText(line, textX, ly);
    }
    ctx.fillStyle = bubble.typography.color;
    ctx.fillText(line, textX, ly);
  });

  ctx.restore();
}

export function renderComicPageToPng(
  project: Project,
  page: ComicPage,
  scale = 0.5
): { pngBytes: Uint8Array; width: number; height: number; rgba: Uint8ClampedArray } {
  const { width, height, rgba } = renderComicPageToRgba(project, page, scale);
  const pngBytes = encodeRgbaToPng(rgba, width, height);
  return { pngBytes, width, height, rgba };
}

export function extractRetouchLayerPng(
  panel: ComicPanel,
  layers: RetouchLayer[],
  width = 480,
  height = 320
): Uint8Array {
  const rgba = new Uint8ClampedArray(width * height * 4);
  renderRetouchLayersOntoRgba(rgba, width, height, layers, 0, 0, width, height);
  return encodeRgbaToPng(rgba, width, height);
}
