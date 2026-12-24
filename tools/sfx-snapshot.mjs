// Proves that sound changes left the old sounds alone: renders sound effects and music tracks from the built wasm and compares them byte for byte.
//   node tools/sfx-snapshot.mjs write <dir> [maxSfxId]   renders effects 0..maxSfxId (default: every id in SFX) and music tracks 0-7 into <dir> (raw float32 files + manifest.json with sha256)
//   node tools/sfx-snapshot.mjs compare <dir>            renders again and compares every file in <dir> with the new render (Buffer.equals); exits 1 on any difference
// Typical use: build the wasm before a sound change, `write /tmp/snap-before`, change, build, `compare /tmp/snap-before`.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { loadBlood } from '../web/src/sim.js';
import { SFX } from '../web/src/layout.js';
const [mode, dir, maxArg] = process.argv.slice(2);
if (!['write', 'compare'].includes(mode) || !dir) { console.log('usage: node tools/sfx-snapshot.mjs write|compare <dir> [maxSfxId]'); process.exit(2); }
const wasm = await readFile(new URL('../web/wasm/deadink.wasm', import.meta.url));
globalThis.fetch = async () => ({ arrayBuffer: async () => wasm.buffer.slice(wasm.byteOffset, wasm.byteOffset + wasm.byteLength) });
const b = await loadBlood('x'), sc = b.scratch(48000 * 3), mc = b.scratch(4400000);
const bytes = (f32) => Buffer.from(f32.buffer, f32.byteOffset, f32.byteLength);
const sha = (buf) => createHash('sha256').update(buf).digest('hex');
const renders = (sfxIds, tracks) => [...sfxIds.map((id) => ({ key: `sfx${id}`, data: () => bytes(b.sfx(id, sc)) })), ...tracks.map((t) => ({ key: `music${t}`, data: () => bytes(b.music(mc, t)) }))];
if (mode === 'write') {
  await mkdir(dir, { recursive: true });
  const max = maxArg === undefined ? Math.max(...Object.values(SFX)) : +maxArg, manifest = {};
  for (const r of renders([...Array(max + 1).keys()], [0, 1, 2, 3, 4, 5, 6, 7])) { const d = r.data(); await writeFile(`${dir}/${r.key}.f32`, d); manifest[r.key] = { bytes: d.length, sha256: sha(d) }; }
  await writeFile(`${dir}/manifest.json`, JSON.stringify(manifest, null, 1));
  console.log(`wrote ${Object.keys(manifest).length} renders to ${dir}`);
} else {
  const manifest = JSON.parse(await readFile(`${dir}/manifest.json`, 'utf8')), keys = Object.keys(manifest);
  const sfxIds = keys.filter((k) => k.startsWith('sfx')).map((k) => +k.slice(3)), tracks = keys.filter((k) => k.startsWith('music')).map((k) => +k.slice(5));
  let same = 0, bad = 0;
  for (const r of renders(sfxIds, tracks)) { const now = r.data(), before = await readFile(`${dir}/${r.key}.f32`); if (before.equals(now)) same++; else { bad++; console.log(`DIFFERENT ${r.key}: ${before.length} bytes before, ${now.length} bytes now`); } }
  console.log(`${same} of ${keys.length} renders are byte-identical to ${dir} (effects ${Math.min(...sfxIds)}-${Math.max(...sfxIds)}, music tracks ${tracks.join(',')})${bad ? `, ${bad} DIFFER` : ''}`);
  process.exit(bad ? 1 : 0);
}
