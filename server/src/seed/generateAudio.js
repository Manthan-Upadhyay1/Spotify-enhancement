import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const MEDIA_DIR = path.resolve(__dirname, '../../media');

const SAMPLE_RATE = 22050;
const DURATION_SEC = 16;

const GROOVES = [
  { name: 'groove-1.wav', bpm: 88, chords: [[220, 261.63, 329.63], [174.61, 220, 261.63], [196, 246.94, 293.66], [164.81, 196, 246.94]], bass: [110, 87.31, 98, 82.41] },
  { name: 'groove-2.wav', bpm: 96, chords: [[246.94, 293.66, 369.99], [220, 261.63, 329.63], [196, 246.94, 293.66], [185, 220, 277.18]], bass: [123.47, 110, 98, 92.5] },
  { name: 'groove-3.wav', bpm: 124, chords: [[261.63, 329.63, 392], [293.66, 349.23, 440], [220, 261.63, 329.63], [246.94, 293.66, 392]], bass: [130.81, 146.83, 110, 123.47] },
  { name: 'groove-4.wav', bpm: 78, chords: [[196, 246.94, 293.66], [164.81, 196, 246.94], [146.83, 196, 220], [174.61, 220, 261.63]], bass: [98, 82.41, 73.42, 87.31] },
  { name: 'groove-5.wav', bpm: 110, chords: [[293.66, 369.99, 440], [246.94, 293.66, 369.99], [220, 277.18, 329.63], [261.63, 329.63, 392]], bass: [146.83, 123.47, 110, 130.81] },
  { name: 'groove-6.wav', bpm: 132, chords: [[220, 277.18, 329.63], [246.94, 311.13, 369.99], [261.63, 329.63, 392], [196, 246.94, 293.66]], bass: [110, 123.47, 130.81, 98] },
  { name: 'groove-7.wav', bpm: 72, chords: [[174.61, 220, 261.63], [164.81, 196, 246.94], [146.83, 174.61, 220], [196, 246.94, 293.66]], bass: [87.31, 82.41, 73.42, 98] },
  { name: 'groove-8.wav', bpm: 118, chords: [[261.63, 311.13, 392], [233.08, 293.66, 349.23], [207.65, 261.63, 311.13], [196, 246.94, 293.66]], bass: [130.81, 116.54, 103.83, 98] },
];

function buildWavBuffer(groove) {
  const numSamples = SAMPLE_RATE * DURATION_SEC;
  const dataSize = numSamples * 2;
  const buf = Buffer.alloc(44 + dataSize);

  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); // PCM
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22); // Mono
  buf.writeUInt32LE(SAMPLE_RATE, 24);
  buf.writeUInt32LE(SAMPLE_RATE * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataSize, 40);

  const beatDur = 60 / groove.bpm;
  const chordDur = DURATION_SEC / groove.chords.length;

  for (let i = 0; i < numSamples; i += 1) {
    const t = i / SAMPLE_RATE;
    const barIdx = Math.min(groove.chords.length - 1, Math.floor(t / chordDur));
    const chord = groove.chords[barIdx];
    const bassFreq = groove.bass[barIdx];

    // Warm pad chord with slow shimmer
    let pad = 0;
    for (let c = 0; c < chord.length; c += 1) {
      const f = chord[c] * (1 + 0.002 * Math.sin(2 * Math.PI * 0.4 * t + c));
      pad += Math.sin(2 * Math.PI * f * t) * 0.16;
      pad += Math.sin(2 * Math.PI * f * 2 * t) * 0.03;
    }

    // Soft rhythmic pulse + bass
    const beatPhase = (t % beatDur) / beatDur;
    const pulseEnv = Math.exp(-beatPhase * 5.2);
    const bass = Math.sin(2 * Math.PI * bassFreq * t) * (0.2 + 0.18 * pulseEnv);
    const arpFreq = chord[Math.floor((t / (beatDur / 2)) % chord.length)] * 2;
    const arpEnv = Math.exp(-((t % (beatDur / 2)) / (beatDur / 2)) * 7.5);
    const arp = Math.sin(2 * Math.PI * arpFreq * t) * 0.11 * arpEnv;

    // Gentle fade in / fade out (0.8s)
    const fadeIn = Math.min(1, t / 0.8);
    const fadeOut = Math.min(1, (DURATION_SEC - t) / 0.8);
    const sample = Math.max(-0.95, Math.min(0.95, (pad + bass + arp) * fadeIn * fadeOut));
    buf.writeInt16LE(Math.round(sample * 32767), 44 + i * 2);
  }
  return buf;
}

export function generateAudio() {
  if (!fs.existsSync(MEDIA_DIR)) fs.mkdirSync(MEDIA_DIR, { recursive: true });
  let created = 0;
  for (const g of GROOVES) {
    const out = path.join(MEDIA_DIR, g.name);
    if (!fs.existsSync(out)) {
      fs.writeFileSync(out, buildWavBuffer(g));
      created += 1;
    }
  }
  return { total: GROOVES.length, created, dir: MEDIA_DIR };
}
