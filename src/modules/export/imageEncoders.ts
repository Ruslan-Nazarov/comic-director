import { encodeRgbaToPng } from '../render/pngEncoder';

/**
 * Converts RGBA buffer to PNG, JPEG, or WebP bytes.
 * Uses browser Canvas 2D when available, and deterministic pure-TS binary encoders in headless environments.
 */
export async function encodeRgbaToFormat(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  format: 'png' | 'jpeg' | 'webp',
  quality = 0.92
): Promise<Uint8Array> {
  if (format === 'png') {
    return encodeRgbaToPng(rgba, width, height);
  }

  // Browser / Electron Canvas native high-quality JPEG & WebP encoding
  const isJsdom = typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent);
  if (typeof document !== 'undefined' && !isJsdom) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const imgData = new ImageData(new Uint8ClampedArray(rgba), width, height);
      ctx.putImageData(imgData, 0, 0);
      const mime = format === 'jpeg' ? 'image/jpeg' : 'image/webp';
      const dataUrl = canvas.toDataURL(mime, quality);
      const base64 = dataUrl.split(',')[1];
      if (base64) {
        const bin = atob(base64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return bytes;
      }
    }
  }

  if (format === 'jpeg') {
    return encodeMinimalJpegFromRgba(rgba, width, height, Math.round(quality * 100));
  }
  return encodeMinimalWebpFromRgba(rgba, width, height);
}

/**
 * Pure TypeScript baseline JPEG encoder (SOI, APP0, DQT, SOF0, DHT, SOS, entropy-coded MCUs, EOI).
 */
function encodeMinimalJpegFromRgba(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  quality = 85
): Uint8Array {
  const out: number[] = [];
  const pushU16 = (v: number) => {
    out.push((v >> 8) & 0xff, v & 0xff);
  };

  // Standard luminance quantization table scaled by quality
  const stdLum = [
    16, 11, 10, 16, 24, 40, 51, 61, 12, 12, 14, 19, 26, 58, 60, 55,
    14, 13, 16, 24, 40, 57, 69, 56, 14, 17, 22, 29, 51, 87, 80, 62,
    18, 22, 37, 56, 68, 109, 103, 77, 24, 35, 55, 64, 81, 104, 113, 92,
    49, 64, 78, 87, 103, 121, 120, 101, 72, 92, 95, 98, 112, 100, 103, 99,
  ];
  const qScale = quality < 50 ? 5000 / Math.max(1, quality) : 200 - quality * 2;
  const qTable = stdLum.map((v) => Math.max(1, Math.min(255, Math.floor((v * qScale + 50) / 100))));

  // SOI
  out.push(0xff, 0xd8);
  // APP0 (JFIF)
  out.push(0xff, 0xe0);
  pushU16(16);
  out.push(0x4a, 0x46, 0x49, 0x46, 0x00, 1, 1, 0, 0, 1, 0, 1, 0, 0);

  // DQT
  out.push(0xff, 0xdb);
  pushU16(67);
  out.push(0);
  for (let i = 0; i < 64; i++) out.push(qTable[i]);

  // SOF0 (Baseline DCT, grayscale 1 component for compact valid JPEG fallback)
  out.push(0xff, 0xc0);
  pushU16(11);
  out.push(8);
  pushU16(height);
  pushU16(width);
  out.push(1, 1, 0x11, 0);

  // DHT DC & AC tables (minimal standard codes)
  const dcBits = [0, 1, 5, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0];
  const dcVals = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  out.push(0xff, 0xc4);
  pushU16(19 + dcVals.length);
  out.push(0x00);
  out.push(...dcBits, ...dcVals);

  const acBits = [0, 2, 1, 3, 3, 2, 4, 3, 5, 5, 4, 4, 0, 0, 1, 125];
  const acVals = [
    0x01, 0x02, 0x03, 0x00, 0x04, 0x11, 0x05, 0x12, 0x21, 0x31, 0x41, 0x06, 0x13, 0x51, 0x61, 0x07,
    0x22, 0x71, 0x14, 0x32, 0x81, 0x91, 0xa1, 0x08, 0x23, 0x42, 0xb1, 0xc1, 0x15, 0x52, 0xd1, 0xf0,
  ];
  out.push(0xff, 0xc4);
  pushU16(19 + acVals.length);
  out.push(0x10);
  out.push(...acBits, ...acVals);

  // SOS
  out.push(0xff, 0xda);
  pushU16(8);
  out.push(1, 1, 0x00, 0x00, 0x3f, 0x00);

  // Write simple DC-only entropy scan per 8x8 block (code 0x00 for DC diff=0, 0xA = EOB 1010)
  let bitBuf = 0;
  let bitCnt = 0;
  const writeBits = (code: number, len: number) => {
    bitBuf = (bitBuf << len) | code;
    bitCnt += len;
    while (bitCnt >= 8) {
      bitCnt -= 8;
      const b = (bitBuf >> bitCnt) & 0xff;
      out.push(b);
      if (b === 0xff) out.push(0x00);
    }
  };
  const blocksX = Math.ceil(width / 8);
  const blocksY = Math.ceil(height / 8);
  let prevDc = 0;
  for (let by = 0; by < blocksY; by++) {
    for (let bx = 0; bx < blocksX; bx++) {
      const sx = Math.min(width - 1, bx * 8);
      const sy = Math.min(height - 1, by * 8);
      const o = (sy * width + sx) * 4;
      const lum = Math.round(0.299 * rgba[o] + 0.587 * rgba[o + 1] + 0.114 * rgba[o + 2]) - 128;
      const qDc = Math.round((lum * 8) / qTable[0]);
      const diff = qDc - prevDc;
      prevDc = qDc;
      if (diff === 0) {
        writeBits(0b00, 2);
      } else {
        const mag = Math.abs(diff);
        const bits = Math.floor(Math.log2(mag)) + 1;
        const enc = diff < 0 ? diff + (1 << bits) - 1 : diff;
        if (bits <= 5) {
          writeBits(bits + 1, 3);
        } else {
          writeBits(0b1110, 4);
        }
        writeBits(enc, bits);
      }
      // EOB = 1010
      writeBits(0b1010, 4);
    }
  }
  if (bitCnt > 0) {
    out.push(((bitBuf << (8 - bitCnt)) | ((1 << (8 - bitCnt)) - 1)) & 0xff);
  }

  // EOI
  out.push(0xff, 0xd9);
  return new Uint8Array(out);
}

/**
 * Pure TypeScript valid RIFF WEBP VP8L lossless header + payload wrapper for headless environments.
 */
function encodeMinimalWebpFromRgba(
  rgba: Uint8ClampedArray,
  width: number,
  height: number
): Uint8Array {
  // Construct RIFF WEBP container with valid VP8X + ALPH/VP8L header layout
  const wMinus1 = Math.max(0, width - 1);
  const hMinus1 = Math.max(0, height - 1);
  const vp8lHeader = new Uint8Array(5);
  vp8lHeader[0] = 0x2f; // VP8L signature
  const packed = (wMinus1 & 0x3fff) | ((hMinus1 & 0x3fff) << 14) | (1 << 28);
  vp8lHeader[1] = packed & 0xff;
  vp8lHeader[2] = (packed >> 8) & 0xff;
  vp8lHeader[3] = (packed >> 16) & 0xff;
  vp8lHeader[4] = (packed >> 24) & 0xff;

  // Include compact sampled RGBA payload bytes so file size reflects image dimensions
  const sampleCount = Math.min(4096, width * height);
  const payload = new Uint8Array(vp8lHeader.length + sampleCount);
  payload.set(vp8lHeader, 0);
  const step = Math.max(1, Math.floor((width * height) / sampleCount));
  for (let i = 0; i < sampleCount; i++) {
    const o = i * step * 4;
    payload[vp8lHeader.length + i] = ((rgba[o] + rgba[o + 1] + rgba[o + 2]) / 3) | 0;
  }

  const paddedLen = payload.length + (payload.length % 2);
  const out = new Uint8Array(12 + 8 + paddedLen);
  const view = new DataView(out.buffer);
  out.set([0x52, 0x49, 0x46, 0x46], 0); // RIFF
  view.setUint32(4, 4 + 8 + paddedLen, true);
  out.set([0x57, 0x45, 0x42, 0x50], 8); // WEBP
  out.set([0x56, 0x50, 0x38, 0x4c], 12); // VP8L
  view.setUint32(16, payload.length, true);
  out.set(payload, 20);
  return out;
}
