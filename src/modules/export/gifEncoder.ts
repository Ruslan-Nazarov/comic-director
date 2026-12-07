/**
 * Pure TypeScript GIF89a animated encoder with 6x6x6 global palette & LZW compression.
 */

function buildWebPalette216(): Uint8Array {
  const pal = new Uint8Array(256 * 3);
  let idx = 0;
  for (let r = 0; r < 6; r++) {
    for (let g = 0; g < 6; g++) {
      for (let b = 0; b < 6; b++) {
        pal[idx++] = r * 51;
        pal[idx++] = g * 51;
        pal[idx++] = b * 51;
      }
    }
  }
  return pal;
}

function mapRgbaToPaletteIndices(rgba: Uint8ClampedArray, width: number, height: number): Uint8Array {
  const indices = new Uint8Array(width * height);
  for (let i = 0; i < width * height; i++) {
    const o = i * 4;
    const r = Math.min(5, Math.round(rgba[o] / 51));
    const g = Math.min(5, Math.round(rgba[o + 1] / 51));
    const b = Math.min(5, Math.round(rgba[o + 2] / 51));
    indices[i] = r * 36 + g * 6 + b;
  }
  return indices;
}

function lzwEncodeGif(indices: Uint8Array, minCodeSize = 8): Uint8Array {
  const clearCode = 1 << minCodeSize;
  const eoiCode = clearCode + 1;
  let codeSize = minCodeSize + 1;
  let nextCode = eoiCode + 1;

  const outBytes: number[] = [];
  let bitBuf = 0;
  let bitCount = 0;

  const emitCode = (code: number) => {
    bitBuf |= code << bitCount;
    bitCount += codeSize;
    while (bitCount >= 8) {
      outBytes.push(bitBuf & 0xff);
      bitBuf >>= 8;
      bitCount -= 8;
    }
  };

  let dict = new Map<string, number>();
  const resetDict = () => {
    dict = new Map<string, number>();
    codeSize = minCodeSize + 1;
    nextCode = eoiCode + 1;
  };

  emitCode(clearCode);
  let prefix = String(indices[0] ?? 0);

  for (let i = 1; i < indices.length; i++) {
    const k = indices[i];
    const combined = `${prefix},${k}`;
    if (dict.has(combined)) {
      prefix = combined;
    } else {
      const code = prefix.includes(',') ? dict.get(prefix)! : Number(prefix);
      emitCode(code);

      if (nextCode < 4096) {
        dict.set(combined, nextCode++);
        if (nextCode > 1 << codeSize && codeSize < 12) {
          codeSize++;
        }
      } else {
        emitCode(clearCode);
        resetDict();
      }
      prefix = String(k);
    }
  }

  const lastCode = prefix.includes(',') ? dict.get(prefix)! : Number(prefix);
  emitCode(lastCode);
  emitCode(eoiCode);

  if (bitCount > 0) {
    outBytes.push(bitBuf & 0xff);
  }

  // Package into GIF sub-blocks (max 255 bytes each)
  const subBlocks: number[] = [minCodeSize];
  for (let i = 0; i < outBytes.length; i += 255) {
    const slice = outBytes.slice(i, i + 255);
    subBlocks.push(slice.length, ...slice);
  }
  subBlocks.push(0); // block terminator
  return new Uint8Array(subBlocks);
}

export interface GifFrameInput {
  rgba: Uint8ClampedArray;
  delayMs: number;
}

export function encodeFramesToGif89a(
  frames: GifFrameInput[],
  width: number,
  height: number
): Uint8Array {
  const chunks: number[] = [];
  const pushU16LE = (v: number) => {
    chunks.push(v & 0xff, (v >> 8) & 0xff);
  };

  // Header "GIF89a"
  chunks.push(0x47, 0x49, 0x46, 0x38, 0x39, 0x61);
  // Logical Screen Descriptor
  pushU16LE(width);
  pushU16LE(height);
  chunks.push(0xf7, 0x00, 0x00); // GCT flag=1, color res=7, size=7 (256 colors)

  // Global Color Table (256 * 3 = 768 bytes)
  const pal = buildWebPalette216();
  for (let i = 0; i < pal.length; i++) chunks.push(pal[i]);

  // Netscape 2.0 Application Extension for infinite loop
  chunks.push(
    0x21, 0xff, 0x0b,
    0x4e, 0x45, 0x54, 0x53, 0x43, 0x41, 0x50, 0x45, 0x32, 0x2e, 0x30,
    0x03, 0x01, 0x00, 0x00, 0x00
  );

  for (const frame of frames) {
    const delayCs = Math.max(2, Math.round(frame.delayMs / 10));
    // Graphic Control Extension
    chunks.push(0x21, 0xf9, 0x04, 0x00);
    pushU16LE(delayCs);
    chunks.push(0x00, 0x00);

    // Image Descriptor
    chunks.push(0x2c);
    pushU16LE(0);
    pushU16LE(0);
    pushU16LE(width);
    pushU16LE(height);
    chunks.push(0x00); // no local color table

    const indices = mapRgbaToPaletteIndices(frame.rgba, width, height);
    const lzw = lzwEncodeGif(indices, 8);
    for (let i = 0; i < lzw.length; i++) chunks.push(lzw[i]);
  }

  // Trailer ';'
  chunks.push(0x3b);
  return new Uint8Array(chunks);
}
