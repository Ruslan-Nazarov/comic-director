export interface AudioAsset {
  id: string;
  nameRu: string;
  nameEn: string;
  category: 'sfx' | 'music' | 'ambience';
  durationSec: number;
  tags: string[];
  license: 'CC0-1.0';
  provenance: string;
  generateWavBytes: () => Uint8Array;
}

function encodeWavPCM16(samples: Float32Array, sampleRate = 22050): Uint8Array {
  const dataBytes = samples.length * 2;
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataBytes, true);

  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Uint8Array(buffer);
}

function synthesizeTone(durationSec: number, fn: (t: number, i: number) => number, sampleRate = 22050): Uint8Array {
  const count = Math.floor(durationSec * sampleRate);
  const samples = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const t = i / sampleRate;
    samples[i] = fn(t, i);
  }
  return encodeWavPCM16(samples, sampleRate);
}

export function bytesToWavDataUrl(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const base64 = typeof btoa === 'function' ? btoa(binary) : Buffer.from(bytes).toString('base64');
  return `data:audio/wav;base64,${base64}`;
}

export const BUILTIN_AUDIO_ASSETS: AudioAsset[] = [
  {
    id: 'sfx_footsteps',
    nameRu: 'Шаги по полу',
    nameEn: 'Footsteps',
    category: 'sfx',
    durationSec: 1.5,
    tags: ['шаги', 'движение'],
    license: 'CC0-1.0',
    provenance: 'Comic Director Procedural Audio',
    generateWavBytes: () =>
      synthesizeTone(1.5, (t) => {
        const beat = t % 0.5;
        const env = Math.exp(-beat * 28);
        return env * Math.sin(2 * Math.PI * 110 * beat) * 0.6;
      }),
  },
  {
    id: 'sfx_rain',
    nameRu: 'Шум ночного дождя',
    nameEn: 'Night Rain',
    category: 'ambience',
    durationSec: 2.0,
    tags: ['дождь', 'погода', 'улица'],
    license: 'CC0-1.0',
    provenance: 'Comic Director Procedural Audio',
    generateWavBytes: () =>
      synthesizeTone(2.0, (t, i) => {
        const pseudoNoise = Math.sin(i * 12.9898) * 43758.5453;
        const n = (pseudoNoise - Math.floor(pseudoNoise)) * 2 - 1;
        return n * 0.25 * (0.8 + 0.2 * Math.sin(t * 2));
      }),
  },
  {
    id: 'sfx_impact',
    nameRu: 'Драматический удар (Бум!)',
    nameEn: 'Dramatic Impact',
    category: 'sfx',
    durationSec: 1.0,
    tags: ['удар', 'экшен'],
    license: 'CC0-1.0',
    provenance: 'Comic Director Procedural Audio',
    generateWavBytes: () =>
      synthesizeTone(1.0, (t) => Math.exp(-t * 6) * Math.sin(2 * Math.PI * (140 - t * 90) * t) * 0.85),
  },
  {
    id: 'sfx_phone_ring',
    nameRu: 'Телефонный звонок',
    nameEn: 'Phone Ring',
    category: 'sfx',
    durationSec: 1.6,
    tags: ['телефон', 'звонок'],
    license: 'CC0-1.0',
    provenance: 'Comic Director Procedural Audio',
    generateWavBytes: () =>
      synthesizeTone(1.6, (t) => {
        const ring = t % 0.8 < 0.4 ? 1 : 0;
        return ring * 0.35 * (Math.sin(2 * Math.PI * 440 * t) + Math.sin(2 * Math.PI * 480 * t));
      }),
  },
  {
    id: 'sfx_noir_chord',
    nameRu: 'Аккорд напряжения (Нуар)',
    nameEn: 'Noir Tension Chord',
    category: 'music',
    durationSec: 2.5,
    tags: ['музыка', 'нуар', 'напряжение'],
    license: 'CC0-1.0',
    provenance: 'Comic Director Procedural Audio',
    generateWavBytes: () =>
      synthesizeTone(2.5, (t) => {
        const env = Math.min(1, t * 4) * Math.exp(-t * 0.8);
        return (
          env *
          0.25 *
          (Math.sin(2 * Math.PI * 220 * t) +
            Math.sin(2 * Math.PI * 261.63 * t) +
            Math.sin(2 * Math.PI * 311.13 * t))
        );
      }),
  },
  {
    id: 'sfx_door_knock',
    nameRu: 'Стук в дверь',
    nameEn: 'Door Knock',
    category: 'sfx',
    durationSec: 1.2,
    tags: ['дверь', 'стук'],
    license: 'CC0-1.0',
    provenance: 'Comic Director Procedural Audio',
    generateWavBytes: () =>
      synthesizeTone(1.2, (t) => {
        const k = t % 0.32;
        if (t > 0.96) return 0;
        return Math.exp(-k * 35) * Math.sin(2 * Math.PI * 165 * k) * 0.7;
      }),
  },
];
