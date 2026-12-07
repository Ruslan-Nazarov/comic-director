import type { Project } from '../core/types';
import { getAnimaticTotalDuration, sampleAnimaticAtTime } from '../timeline/timelineEngine';
import { renderSceneStateToRgba } from '../render/software3d';
import { encodeRgbaToPng } from '../render/pngEncoder';
import { encodeFramesToGif89a } from './gifEncoder';

export interface AnimaticFramePacket {
  index: number;
  timeSec: number;
  rgba: Uint8ClampedArray;
  pngBytes: Uint8Array;
}

export function renderAnimaticFrames(
  project: Project,
  width = 320,
  height = 180,
  fps = 6
): AnimaticFramePacket[] {
  const totalSec = Math.max(0.5, getAnimaticTotalDuration(project));
  const frameCount = Math.max(2, Math.min(180, Math.round(totalSec * fps)));
  const frames: AnimaticFramePacket[] = [];

  for (let i = 0; i < frameCount; i++) {
    const t = (i / Math.max(1, frameCount - 1)) * totalSec;
    const sample = sampleAnimaticAtTime(project, t);
    let rgba: Uint8ClampedArray;

    if (sample.scene && sample.interpolatedState && sample.activeShot) {
      const rendered = renderSceneStateToRgba(
        sample.scene,
        sample.interpolatedState,
        project.characters,
        width,
        height,
        {
          cameraId: sample.activeShot.cameraId,
          artStyleOverride: sample.activeShot.artStyleOverride,
        }
      );
      rgba = rendered.rgba;

      if (sample.fadeAlpha > 0) {
        const keep = 1 - sample.fadeAlpha;
        for (let p = 0; p < rgba.length; p += 4) {
          rgba[p] = Math.round(rgba[p] * keep);
          rgba[p + 1] = Math.round(rgba[p + 1] * keep);
          rgba[p + 2] = Math.round(rgba[p + 2] * keep);
        }
      }
    } else {
      rgba = new Uint8ClampedArray(width * height * 4);
    }

    frames.push({
      index: i,
      timeSec: t,
      rgba,
      pngBytes: encodeRgbaToPng(rgba, width, height),
    });
  }

  return frames;
}

export function exportAnimaticToGif(
  project: Project,
  width = 320,
  height = 180,
  fps = 6
): Uint8Array {
  const frames = renderAnimaticFrames(project, width, height, fps);
  const delayMs = Math.round(1000 / fps);
  return encodeFramesToGif89a(
    frames.map((f) => ({ rgba: f.rgba, delayMs })),
    width,
    height
  );
}

function makeIsoBox(type: string, payload: Uint8Array): Uint8Array {
  const box = new Uint8Array(8 + payload.length);
  const view = new DataView(box.buffer);
  view.setUint32(0, box.length, false);
  for (let i = 0; i < 4; i++) box[4 + i] = type.charCodeAt(i);
  box.set(payload, 8);
  return box;
}

function concatBytes(parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((s, p) => s + p.length, 0);
  const out = new Uint8Array(total);
  let off = 0;
  for (const p of parts) {
    out.set(p, off);
    off += p.length;
  }
  return out;
}

/**
 * Pure TypeScript fallback MP4 ISO-BMFF container builder (ftyp + moov + mdat)
 * when external ffmpeg binary is not invoked (e.g. in browser mode).
 */
export function buildFallbackIsoBmffMp4(
  frames: AnimaticFramePacket[],
  width: number,
  height: number,
  fps: number
): Uint8Array {
  const ftypPayload = new Uint8Array([
    0x69, 0x73, 0x6f, 0x6d, // isom
    0x00, 0x00, 0x02, 0x00, // minor version
    0x69, 0x73, 0x6f, 0x6d, // isom
    0x6d, 0x70, 0x34, 0x31, // mp41
  ]);
  const ftyp = makeIsoBox('ftyp', ftypPayload);

  const mdatPayload = concatBytes(frames.map((f) => f.pngBytes));
  const mdat = makeIsoBox('mdat', mdatPayload);

  const mvhdPayload = new Uint8Array(100);
  const mvhdView = new DataView(mvhdPayload.buffer);
  mvhdView.setUint32(12, fps * 1000, false); // timescale
  mvhdView.setUint32(16, frames.length * 1000, false); // duration
  mvhdView.setUint32(20, 0x00010000, false); // rate 1.0
  mvhdView.setUint16(24, 0x0100, false); // volume 1.0
  mvhdView.setUint32(96, 2, false); // next track ID
  const mvhd = makeIsoBox('mvhd', mvhdPayload);

  const tkhdPayload = new Uint8Array(84);
  const tkhdView = new DataView(tkhdPayload.buffer);
  tkhdView.setUint32(0, 0x00000007, false);
  tkhdView.setUint32(12, 1, false);
  tkhdView.setUint32(20, frames.length * 1000, false);
  tkhdView.setUint32(76, width << 16, false);
  tkhdView.setUint32(80, height << 16, false);
  const tkhd = makeIsoBox('tkhd', tkhdPayload);
  const trak = makeIsoBox('trak', tkhd);

  const moov = makeIsoBox('moov', concatBytes([mvhd, trak]));
  return concatBytes([ftyp, moov, mdat]);
}

export function exportAnimaticToMp4BrowserFallback(
  project: Project,
  width = 320,
  height = 180,
  fps = 6
): Uint8Array {
  const frames = renderAnimaticFrames(project, width, height, fps);
  return buildFallbackIsoBmffMp4(frames, width, height, fps);
}
