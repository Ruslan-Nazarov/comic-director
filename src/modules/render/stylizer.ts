import type { ArtStyleConfig, AtmosphereSettings } from '../core/types';

export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16) || 0;
    const g = parseInt(clean[1] + clean[1], 16) || 0;
    const b = parseInt(clean[2] + clean[2], 16) || 0;
    return [r, g, b];
  }
  const num = parseInt(clean.slice(0, 6), 16);
  if (Number.isNaN(num)) return [17, 24, 39];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function clamp255(n: number): number {
  return n < 0 ? 0 : n > 255 ? 255 : n | 0;
}

function pseudoRandom(x: number, y: number): number {
  const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return n - Math.floor(n);
}

/**
 * Applies full comic-book stylization & atmospheric post-processing onto an RGBA image buffer.
 * Operates in-place on `data` (length = width * height * 4).
 */
export function applyStylizationToRgbaBuffer(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  style: ArtStyleConfig,
  atmosphere: AtmosphereSettings,
  depthMask?: Uint8Array
): void {
  const pixelCount = width * height;
  if (data.length < pixelCount * 4) return;

  // Snapshot source luminance and RGB for Sobel edge detection before altering pixels
  const srcLum = new Float32Array(pixelCount);
  const srcCopy = new Uint8ClampedArray(data);
  for (let i = 0; i < pixelCount; i++) {
    const o = i * 4;
    srcLum[i] = (0.299 * srcCopy[o] + 0.587 * srcCopy[o + 1] + 0.114 * srcCopy[o + 2]) / 255;
  }

  const isBwManga = style.styleId === 'bw-manga';
  const isNoir = style.styleId === 'noir';
  const isMinimal = style.styleId === 'minimal-line';
  const isPencil = style.styleId === 'pencil-sketch';
  const isWatercolor = style.styleId === 'watercolor';
  const isMonochromeStyle = isBwManga || isNoir || isMinimal || isPencil;

  const [outlineR, outlineG, outlineB] = hexToRgb(style.outlineColor);
  const quantLevels = style.colorQuantization > 1 ? style.colorQuantization : 0;
  const edgeThreshold = isMinimal ? 0.14 : isPencil ? 0.16 : 0.22;
  const outlineRadius = Math.max(0, Math.round(style.outlineWidth));

  // Precompute edge map using Sobel on luminance (+ optional depth/object mask boundaries)
  const edgeMap = new Uint8Array(pixelCount);
  if (style.outlineWidth > 0.1) {
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const idx = y * width + x;
        const tl = srcLum[idx - width - 1];
        const tc = srcLum[idx - width];
        const tr = srcLum[idx - width + 1];
        const ml = srcLum[idx - 1];
        const mr = srcLum[idx + 1];
        const bl = srcLum[idx + width - 1];
        const bc = srcLum[idx + width];
        const br = srcLum[idx + width + 1];

        const gx = -tl - 2 * ml - bl + tr + 2 * mr + br;
        const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
        let mag = Math.hypot(gx, gy);

        if (depthMask) {
          const mC = depthMask[idx];
          if (
            mC !== depthMask[idx - 1] ||
            mC !== depthMask[idx + 1] ||
            mC !== depthMask[idx - width] ||
            mC !== depthMask[idx + width]
          ) {
            mag += 0.65;
          }
        }

        if (mag > edgeThreshold) {
          const rad = Math.min(3, Math.max(0, outlineRadius - 1));
          for (let dy = -rad; dy <= rad; dy++) {
            for (let dx = -rad; dx <= rad; dx++) {
              const nx = x + dx;
              const ny = y + dy;
              if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
                edgeMap[ny * width + nx] = 1;
              }
            }
          }
        }
      }
    }
  }

  const cx = width * 0.5;
  const cy = height * 0.5;
  const maxDist = Math.hypot(cx, cy) || 1;
  const halftonePeriod = Math.max(4, Math.round(6 * style.halftoneScale));

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      const o = idx * 4;

      // 1. Silhouette mode
      if (atmosphere.silhouetteMode && depthMask && depthMask[idx] > 0) {
        data[o] = 10;
        data[o + 1] = 10;
        data[o + 2] = 14;
        continue;
      }

      let r = srcCopy[o];
      let g = srcCopy[o + 1];
      let b = srcCopy[o + 2];

      // 2. Watercolor slight neighbor softening
      if (isWatercolor && x > 0 && x < width - 1 && y > 0 && y < height - 1) {
        const oL = (idx - 1) * 4;
        const oR = (idx + 1) * 4;
        const oU = (idx - width) * 4;
        const oD = (idx + width) * 4;
        r = (r * 2 + srcCopy[oL] + srcCopy[oR] + srcCopy[oU] + srcCopy[oD]) / 6;
        g = (g * 2 + srcCopy[oL + 1] + srcCopy[oR + 1] + srcCopy[oU + 1] + srcCopy[oD + 1]) / 6;
        b = (b * 2 + srcCopy[oL + 2] + srcCopy[oR + 2] + srcCopy[oU + 2] + srcCopy[oD + 2]) / 6;
      }

      // 3. Atmosphere color temperature & contrast & saturation
      const tempShift = atmosphere.colorTemperature * 28;
      r += tempShift;
      b -= tempShift;

      const contrast = atmosphere.contrast;
      r = (r - 128) * contrast + 128;
      g = (g - 128) * contrast + 128;
      b = (b - 128) * contrast + 128;

      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      const sat = isMonochromeStyle ? 0 : atmosphere.saturation;
      r = lum + (r - lum) * sat;
      g = lum + (g - lum) * sat;
      b = lum + (b - lum) * sat;

      // 4. Toon / color quantization
      if (quantLevels > 1) {
        const step = 255 / (quantLevels - 1);
        r = Math.round(r / step) * step;
        g = Math.round(g / step) * step;
        b = Math.round(b / step) * step;
      }

      const normLum = clamp255(0.299 * r + 0.587 * g + 0.114 * b) / 255;

      // 5. Minimal line art keeps light paper background + outlines
      if (isMinimal) {
        r = normLum > 0.35 ? 250 : 225;
        g = normLum > 0.35 ? 248 : 223;
        b = normLum > 0.35 ? 244 : 218;
      }

      // 5b. BW Manga tone lift so dark/night scenes stay bright and readable like manga paper
      if (isBwManga) {
        const isForegroundObj = depthMask ? depthMask[idx] >= 10 : false;
        const baseLifted = Math.pow(Math.max(0.08, normLum), 0.55) * 255;
        const paperVal = isForegroundObj ? baseLifted : Math.max(150, baseLifted);
        const step = 255 / 3;
        const q = Math.round(paperVal / step) * step;
        r = q;
        g = q;
        b = q;
      }

      // 6. Noir high-contrast chiaroscuro
      if (isNoir) {
        const ink = normLum < 0.36 ? 12 : normLum < 0.62 ? 120 : 242;
        r = ink;
        g = ink;
        b = ink;
      }

      // 7. Halftone dots / lines (Manga, Superhero, Retro)
      if (style.halftoneEnabled && normLum < 0.78) {
        if (style.halftoneMode === 'dots') {
          const cellX = (x % halftonePeriod) / halftonePeriod - 0.5;
          const cellY = (y % halftonePeriod) / halftonePeriod - 0.5;
          const dotRadius = (1 - normLum) * 0.46;
          if (Math.hypot(cellX, cellY) < dotRadius) {
            r *= 0.42;
            g *= 0.42;
            b *= 0.42;
          }
        } else {
          const diag = (x + y) % halftonePeriod;
          if (diag < Math.max(1, Math.round((1 - normLum) * halftonePeriod * 0.55))) {
            r *= 0.48;
            g *= 0.48;
            b *= 0.48;
          }
        }
      }

      // 8. Cross-hatching in dark shadows
      if (style.crossHatchEnabled && normLum < 0.52) {
        const spacing = Math.max(4, Math.round(9 - style.crossHatchDensity * 5));
        const hatch1 = (x + y) % spacing === 0;
        const hatch2 = normLum < 0.3 && (x - y + 1000) % spacing === 0;
        if (hatch1 || hatch2) {
          r *= 0.35;
          g *= 0.35;
          b *= 0.35;
        }
      }

      // 9. Paper texture & film grain
      if (style.paperTexture !== 'none' && style.paperOpacity > 0) {
        const n = pseudoRandom(x, y);
        const warmPaper = style.paperTexture === 'newsprint' || style.paperTexture === 'watercolor';
        const delta = (n - 0.5) * 45 * style.paperOpacity;
        r += delta + (warmPaper ? 10 * style.paperOpacity : 0);
        g += delta + (warmPaper ? 6 * style.paperOpacity : 0);
        b += delta - (warmPaper ? 8 * style.paperOpacity : 0);
      }

      if (atmosphere.filmGrain > 0) {
        const gNoise = (pseudoRandom(x * 1.3, y * 1.7) - 0.5) * 42 * atmosphere.filmGrain;
        r += gNoise;
        g += gNoise;
        b += gNoise;
      }

      // 10. Vignette
      if (atmosphere.vignette > 0) {
        const dist = Math.hypot(x - cx, y - cy) / maxDist;
        const vigFactor = 1 - Math.pow(dist, 2.1) * atmosphere.vignette * 0.85;
        r *= vigFactor;
        g *= vigFactor;
        b *= vigFactor;
      }

      // 11. Ink Outlines on top
      if (edgeMap[idx] === 1) {
        r = outlineR;
        g = outlineG;
        b = outlineB;
      }

      data[o] = clamp255(r);
      data[o + 1] = clamp255(g);
      data[o + 2] = clamp255(b);
    }
  }
}
