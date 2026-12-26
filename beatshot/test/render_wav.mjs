import { writeFileSync } from 'fs';
import { SONGS } from '../src/songs.js';
import { renderSong, renderSfx } from '../src/synth.js';
const dir = process.argv[2] || '/tmp';
for (const s of SONGS) {
  const t0 = Date.now(); const r = renderSong(s, 44100); const ms = Date.now() - t0;
  let sum = 0, clip = 0, nan = 0;
  for (let i = 0; i < r.L.length; i++) { sum += r.L[i] * r.L[i]; if (Math.abs(r.L[i]) > 0.99) clip++; if (!Number.isFinite(r.L[i])) nan++; }
  console.log(s.id, 'ms', ms, 'sec', r.duration.toFixed(1), 'rmsdB', (10 * Math.log10(sum / r.L.length)).toFixed(1), 'clip', clip, 'nan', nan);
  const n = r.L.length, b = Buffer.alloc(44 + n * 4);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(44100, 24); b.writeUInt32LE(176400, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) { b.writeInt16LE(Math.round(r.L[i] * 32767), 44 + i * 4); b.writeInt16LE(Math.round(r.R[i] * 32767), 46 + i * 4); }
  writeFileSync(`${dir}/${s.id}.wav`, b);
}
for (const [k, v] of Object.entries(renderSfx())) { let p = 0; for (const x of v) p = Math.max(p, Math.abs(x)); process.stdout.write(`${k}:${p.toFixed(2)} `); }
console.log();
