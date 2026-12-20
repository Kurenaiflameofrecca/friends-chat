// Generates crisp, lightweight in-memory PCM WAV Blob URLs for outgoing ringback and incoming ringtone

function encodeWavPcm16(samples: Float32Array, sampleRate: number): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i += 1) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, samples.length * 2, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i += 1) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

let cachedOutgoingUrl: string | null = null;
let cachedIncomingUrl: string | null = null;

// Classic US/Messenger-style outgoing ringback tone: 1.1s dual-tone (440Hz + 480Hz), 1.9s silence
export function getOutgoingRingbackUrl(): string {
  if (cachedOutgoingUrl) return cachedOutgoingUrl;
  const sampleRate = 22050;
  const durationSec = 3.0;
  const totalSamples = Math.floor(sampleRate * durationSec);
  const samples = new Float32Array(totalSamples);

  const toneEnd = Math.floor(sampleRate * 1.1);
  const fadeSamples = Math.floor(sampleRate * 0.03);

  for (let i = 0; i < toneEnd; i += 1) {
    const t = i / sampleRate;
    let env = 1;
    if (i < fadeSamples) env = i / fadeSamples;
    else if (i > toneEnd - fadeSamples) env = (toneEnd - i) / fadeSamples;
    const wave =
      0.5 * Math.sin(2 * Math.PI * 440 * t) +
      0.5 * Math.sin(2 * Math.PI * 480 * t);
    samples[i] = wave * env * 0.28;
  }

  cachedOutgoingUrl = URL.createObjectURL(encodeWavPcm16(samples, sampleRate));
  return cachedOutgoingUrl;
}

// Bright polyphonic incoming call ringtone: 4-note pleasant chime sequence + brief pause (2.6s loop)
export function getIncomingRingtoneUrl(): string {
  if (cachedIncomingUrl) return cachedIncomingUrl;
  const sampleRate = 22050;
  const durationSec = 2.6;
  const totalSamples = Math.floor(sampleRate * durationSec);
  const samples = new Float32Array(totalSamples);

  const notes: Array<{ start: number; dur: number; freq: number }> = [
    { start: 0.0, dur: 0.22, freq: 659.25 }, // E5
    { start: 0.16, dur: 0.22, freq: 830.61 }, // G#5
    { start: 0.32, dur: 0.24, freq: 987.77 }, // B5
    { start: 0.48, dur: 0.45, freq: 1318.51 }, // E6
    { start: 1.05, dur: 0.22, freq: 659.25 }, // E5
    { start: 1.21, dur: 0.22, freq: 830.61 }, // G#5
    { start: 1.37, dur: 0.42, freq: 987.77 }, // B5
  ];

  for (const note of notes) {
    const startIdx = Math.floor(note.start * sampleRate);
    const len = Math.floor(note.dur * sampleRate);
    const attack = Math.floor(0.015 * sampleRate);
    for (let i = 0; i < len && startIdx + i < totalSamples; i += 1) {
      const t = i / sampleRate;
      const env =
        i < attack
          ? i / attack
          : Math.pow(1 - (i - attack) / Math.max(1, len - attack), 1.6);
      // Fundamental + soft octave harmonic for clear phone speaker playback
      const tone =
        0.75 * Math.sin(2 * Math.PI * note.freq * t) +
        0.25 * Math.sin(2 * Math.PI * note.freq * 2 * t);
      samples[startIdx + i] = Math.max(
        -0.95,
        Math.min(0.95, samples[startIdx + i] + tone * env * 0.38)
      );
    }
  }

  cachedIncomingUrl = URL.createObjectURL(encodeWavPcm16(samples, sampleRate));
  return cachedIncomingUrl;
}
