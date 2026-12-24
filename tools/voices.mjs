// Makes the hero voice clips with a text-to-speech model and keeps the ledger of what was made, so nothing is generated twice.
//   node tools/voices.mjs --dry                 what it would do, and the credit estimate (no network, no credits)
//   node tools/voices.mjs                       generate every missing clip, then process, then rebuild web/voice/index.json and the counts in blood/voice.blood
//   node tools/voices.mjs --only hank           one character (or hank:kill, or hank:kill-1 for one clip); --skip milestone leaves a category out; --limit 5 stops after five new clips
//   node tools/voices.mjs --reprocess           redo the trim, normalise and mp3 step from the raw downloads (shots/voice-raw/), no credits
//   node tools/voices.mjs --index               only rebuild web/voice/index.json and the counts block in blood/voice.blood from the clips on disk
//   node tools/voices.mjs --force               regenerate clips that exist (spends credits again; counts against the clip budget)
// How it works: the line table is tools/voices.lines.json; the ledger is tools/voices.manifest.json (character, category, text, voice, file, status, measurements).
// One clip = `higgsfield generate create inworld_text_to_speech --prompt "<line>" --voice "<voice>" --wait --json`; the result URL is downloaded with curl to shots/voice-raw/ (git-ignored),
// then ffmpeg trims the silence (and tightens pauses longer than 0.15 s to 0.14 s), peaks the voice at -6 dBFS (and no louder than -22 LUFS, so the lines of one character match), makes it mono 24 kHz and writes an mp3 of about 48 kbps to web/voice/<key>/<category>-<n>.mp3.
// The tool reads no secrets and prints no account data: the CLI's JSON is parsed in memory and only the status and the clip URL are used; neither is printed or written.
// Hard budget: at most MAX_CLIPS paid attempts in total (failed ones included), counted in the ledger before each call. About 2 credits a clip.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync, readdirSync, statSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const LINES = join(root, 'tools/voices.lines.json'), MANIFEST = join(root, 'tools/voices.manifest.json'), OUT = join(root, 'web/voice'), RAW = join(root, 'shots/voice-raw'), BLOOD = join(root, 'blood/voice.blood');
const MAX_CLIPS = 84, CREDITS_EACH = 2, MAX_BYTES = 1500000, PEAK_DB = -6, TARGET_LUFS = -22, MP3_KBPS = 48, MP3_HZ = 24000;
const args = process.argv.slice(2), flag = (n) => args.includes('--' + n), opt = (n, d = '') => { const i = args.indexOf('--' + n); return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : d; };
const DRY = flag('dry'), FORCE = flag('force'), REPROCESS = flag('reprocess'), INDEX_ONLY = flag('index');
const only = opt('only'), skip = opt('skip').split(',').filter(Boolean), limit = +opt('limit', '1e9'), conc = Math.max(1, Math.min(4, +opt('concurrency', '2')));
const table = JSON.parse(readFileSync(LINES, 'utf8'));
const CATS = table.categories, CHARS = table.characters;
const fileOf = (key, cat, n) => `web/voice/${key}/${cat}-${n}.mp3`, rawOf = (key, cat, n) => join(RAW, `${key}-${cat}-${n}.wav`);
// ---------------------------------------------------------------- the ledger
const wanted = [];   // one row per line of the table, in table order
for (const c of CHARS) for (const cat of CATS) (c.lines[cat] || []).forEach((text, n) => wanted.push({ character: c.key, category: cat, index: n, text, voice: c.voice, file: fileOf(c.key, cat, n), status: 'planned' }));
let ledger = existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, 'utf8')) : null;
if (!ledger) {   // first run: every raw download already on disk was one paid attempt
  const had = existsSync(RAW) ? readdirSync(RAW).filter((f) => f.endsWith('.wav')).length : 0;
  ledger = { note: 'Ledger of the generated voice clips. tools/voices.mjs keeps it: a row that is generated is never generated again unless --force. attempts counts every paid call, failed ones too.', model: table.model, creditsPerClip: CREDITS_EACH, maxClips: MAX_CLIPS, attempts: had, rows: [] };
}
const byKey = new Map(ledger.rows.map((r) => [`${r.character}/${r.category}/${r.index}`, r]));
const rows = wanted.map((w) => {
  const old = byKey.get(`${w.character}/${w.category}/${w.index}`); if (!old) return w;
  const stale = old.status === 'generated' && (old.text !== w.text || old.voice !== w.voice);   // the table changed after the clip was made: keep the clip, say so
  return { ...old, text: stale ? old.text : w.text, voice: stale ? old.voice : w.voice, file: w.file, ...(stale ? { staleVs: w.text } : {}) };
});
for (const r of rows) if (r.staleVs && r.staleVs === r.text) delete r.staleVs;
ledger.rows = rows;
const save = () => { const tmp = MANIFEST + '.tmp'; writeFileSync(tmp, JSON.stringify(ledger, null, 2) + '\n'); renameSync(tmp, MANIFEST); };
const tag = (r) => `${r.character}-${r.category}-${r.index}`;
const sel = (r) => (!only || only === r.character || only === `${r.character}:${r.category}` || only === `${r.character}:${r.category}-${r.index}`) && !skip.includes(r.category);
// ---------------------------------------------------------------- ffmpeg
const run = (cmd, a) => spawnSync(cmd, a, { encoding: 'utf8', maxBuffer: 1 << 26 });
const probeDur = (f) => +run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', f]).stdout || 0;
const maxVol = (f) => { const o = run('ffmpeg', ['-hide_banner', '-nostats', '-i', f, '-af', 'volumedetect', '-f', 'null', '-']).stderr; const m = /max_volume:\s*(-?[\d.]+) dB/.exec(o); return m ? +m[1] : null; };
const lufs = (f) => { const o = run('ffmpeg', ['-hide_banner', '-nostats', '-i', f, '-af', 'ebur128=peak=true', '-f', 'null', '-']).stderr; const i = o.lastIndexOf('Summary:'); const m = i >= 0 && /I:\s*(-?[\d.]+) LUFS/.exec(o.slice(i)); return m ? +m[1] : null; };
/** raw wav -> trimmed, peak -6 dBFS, mono 24 kHz mp3. Returns the measurements of the file that was written. */
function process_(raw, out) {
  mkdirSync(dirname(out), { recursive: true });
  const tmp = out + '.trim.wav', trim = 'silenceremove=start_periods=1:start_duration=0.02:start_threshold=-48dB:start_silence=0.03';
  let r = run('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-i', raw, '-af', `highpass=f=70,${trim},areverse,${trim.replace('0.03', '0.06')},areverse,silenceremove=stop_periods=-1:stop_duration=0.15:stop_threshold=-42dB:stop_silence=0.14`, '-ac', '1', '-ar', String(MP3_HZ), tmp]);
  if (r.status !== 0) throw new Error('ffmpeg trim failed');
  const peak = maxVol(tmp), dur = probeDur(tmp); if (peak == null || dur < 0.15) { rmSync(tmp, { force: true }); throw new Error('clip is silent or too short after the trim'); }
  // Two limits, the stricter one wins: the peak at -6 dBFS and the loudness at TARGET_LUFS (so a loud, flat voice does not jump out of a quiet, peaky one). The mp3 encoder moves the peak by a few
  // tenths of a dB from one gain to the next, so the file is measured and the gain corrected in small steps; the pass that came closest to both limits is kept.
  const enc = (g) => { const x = run('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-i', tmp, '-af', `volume=${g.toFixed(2)}dB,afade=t=in:d=0.004,afade=t=out:st=${Math.max(0, dur - 0.05).toFixed(3)}:d=0.05`, '-ac', '1', '-ar', String(MP3_HZ), '-c:a', 'libmp3lame', '-b:a', MP3_KBPS + 'k', '-id3v2_version', '0', '-write_xing', '0', out]); if (x.status !== 0) { rmSync(tmp, { force: true }); throw new Error('ffmpeg encode failed'); } const pk = maxVol(out), ls = lufs(out); return { g, pk, ls, corr: pk == null ? 0 : Math.min(PEAK_DB - pk, ls == null ? 99 : TARGET_LUFS - ls) }; };
  const l0 = lufs(tmp); let gain = Math.min(PEAK_DB - peak, l0 == null ? 99 : TARGET_LUFS - l0), best = null;
  for (let pass = 0; pass < 6; pass++) {
    const t = enc(gain); if (!best || Math.abs(t.corr) < Math.abs(best.corr)) best = t; if (Math.abs(t.corr) < 0.2) break; gain += t.corr * 0.6;
  }
  if (Math.abs(best.g - gain) > 1e-9 || !existsSync(out)) enc(best.g);   // the file on disk must be the best pass, not the last
  rmSync(tmp, { force: true });
  return { bytes: statSync(out).size, durationS: +probeDur(out).toFixed(2), peakDb: maxVol(out), lufs: lufs(out) };
}
// ---------------------------------------------------------------- the CLI
const redact = (s) => String(s || '').replace(/[0-9a-f]{8}-[0-9a-f-]{27}/gi, '<id>').replace(/\S+@\S+/g, '<email>').replace(/https?:\/\/\S+/g, '<url>').replace(/\s+/g, ' ').trim().slice(0, 160);
const sh = (cmd, a, ms = 300000) => new Promise((res) => {
  const p = spawn(cmd, a, { stdio: ['ignore', 'pipe', 'pipe'] }); let out = '', err = '';
  const t = setTimeout(() => { p.kill(); }, ms); p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (err += d));
  p.on('close', (code) => { clearTimeout(t); res({ code, out, err }); }); p.on('error', (e) => { clearTimeout(t); res({ code: -1, out, err: String(e.message) }); });
});
/** Finds the first object with a result_url in the CLI's JSON. Only the status and the URL leave this function. */
function pick(json) {
  const walk = (v) => { if (v && typeof v === 'object') { if (typeof v.result_url === 'string') return v; for (const k of Object.keys(v)) { const f = walk(v[k]); if (f) return f; } } return null; };
  const o = walk(json); return o ? { status: String(o.status || ''), url: o.result_url } : null;
}
async function generate(r) {
  ledger.attempts++; r.attempts = (r.attempts || 0) + 1; save();   // count the paid call BEFORE making it
  const res = await sh('higgsfield', ['generate', 'create', table.model, '--prompt', r.text, '--voice', r.voice, '--wait', '--json']);
  if (res.code !== 0) { r.status = 'failed'; r.error = 'cli exit ' + res.code + ': ' + redact(res.err); save(); return false; }
  let info; try { info = pick(JSON.parse(res.out)); } catch { info = null; }
  if (!info || info.status !== 'completed') { r.status = 'failed'; r.error = 'no completed result (status: ' + redact(info && info.status) + ')'; save(); return false; }
  mkdirSync(RAW, { recursive: true });
  const dl = await sh('curl', ['-sSL', '--fail', '--max-time', '120', '-o', rawOf(r.character, r.category, r.index), info.url], 150000);
  if (dl.code !== 0) { r.status = 'paid-not-downloaded'; r.error = 'download failed (curl exit ' + dl.code + '): the job was paid for, do not regenerate without checking'; save(); return false; }
  return true;
}
// ---------------------------------------------------------------- the plan
const onDisk = (r) => existsSync(join(root, r.file)), hasRaw = (r) => existsSync(rawOf(r.character, r.category, r.index));
const todo = [], reprocess = [];
for (const r of rows) if (onDisk(r) && r.status !== 'generated') r.status = 'generated';   // a clip that is already there is done
for (const r of rows) {
  if (!sel(r)) continue;
  if (REPROCESS) { if (hasRaw(r)) reprocess.push(r); continue; }
  if (INDEX_ONLY) continue;
  if (onDisk(r) && !FORCE) continue;   // exists: never again
  if (hasRaw(r) && !FORCE) { reprocess.push(r); continue; }   // paid for already: only the ffmpeg step is missing
  todo.push(r);
}
const plan = todo.slice(0, limit);
const spent = ledger.attempts * CREDITS_EACH, left = ledger.maxClips - ledger.attempts;
const perChar = (list) => CHARS.map((c) => `${c.key} ${list.filter((r) => r.character === c.key).length}`).join(', ');
console.log(`ledger: ${ledger.attempts} of ${ledger.maxClips} paid attempts used (about ${spent} credits), ${left} left; ${rows.filter((r) => r.status === 'generated').length} of ${rows.length} lines have a clip`);
if (rows.some((r) => r.staleVs)) console.log('note: lines whose text changed after the clip was made (kept, use --force to regenerate): ' + rows.filter((r) => r.staleVs).map(tag).join(', '));
if (!INDEX_ONLY) console.log(`plan: ${plan.length} to generate (${perChar(plan)}), ${reprocess.length} to process from raw downloads; estimate ${plan.length * CREDITS_EACH} credits, ${ledger.attempts + plan.length} of ${ledger.maxClips} attempts after`);
if (DRY) { for (const r of plan) console.log(`  would generate ${tag(r).padEnd(22)} ${r.voice.padEnd(14)} "${r.text}"`); for (const r of reprocess) console.log(`  would process  ${tag(r)} from the raw download`); console.log('dry run: nothing was changed'); process.exit(0); }
if (plan.length > left) { console.error(`REFUSED: ${plan.length} clips would exceed the budget (${left} attempts left). Use --limit or --only.`); process.exit(2); }
if (plan.length) {   // confirm the price once: the cost command prints a number of credits and nothing else
  const c = spawnSync('higgsfield', ['generate', 'cost', table.model, '--prompt', 'x', '--voice', CHARS[0].voice], { encoding: 'utf8' });
  const m = /(\d+(?:\.\d+)?)\s*credits?/i.exec(c.stdout || ''); if (!m || +m[1] > CREDITS_EACH + 0.5) { console.error('REFUSED: the price of one clip is not the expected ~' + CREDITS_EACH + ' credits (got: ' + (m ? m[1] : 'unknown') + ')'); process.exit(2); }
}
// ---------------------------------------------------------------- run
const warn = (r, m) => { r.warn = r.warn ? r.warn + '; ' + m : m; };
function finish(r) {
  try {
    r.attempts = r.attempts || 1; const m = process_(rawOf(r.character, r.category, r.index), join(root, r.file)); Object.assign(r, m); r.status = 'generated'; delete r.error; delete r.warn;
    if (m.durationS > 3.6) warn(r, `long (${m.durationS} s)`); if (m.peakDb != null && m.peakDb > -5.5) warn(r, `peak ${m.peakDb} dB`);
    console.log(`  ${tag(r).padEnd(22)} ${String(m.durationS).padStart(5)} s  peak ${String(m.peakDb).padStart(5)} dB  ${String(m.lufs).padStart(6)} LUFS  ${String(m.bytes).padStart(6)} B${r.warn ? '  WARN ' + r.warn : ''}`);
  } catch (e) { r.status = 'paid-not-processed'; r.error = redact(e.message); console.log(`  ${tag(r)} processing failed: ${r.error}`); }
  save();
}
for (const r of reprocess) finish(r);
let next = 0, made = 0, failed = 0;
async function worker() { while (next < plan.length) { const r = plan[next++]; if (await generate(r)) { made++; finish(r); } else { failed++; console.log(`  ${tag(r)} FAILED: ${r.error}`); } } }
if (plan.length) await Promise.all(Array.from({ length: conc }, worker));
// ---------------------------------------------------------------- index.json and the counts in Blood
// A character's count for a category is the run of clips from 0 up: a gap would make Blood pick a line with no file.
const have = (c, cat, n) => { const r = rows.find((x) => x.character === c.key && x.category === cat && x.index === n); return r && r.status === 'generated' && onDisk(r); };
const counts = CHARS.map((c) => CATS.map((cat) => { let n = 0; while (have(c, cat, n)) n++; return n; }));
const index = { version: 1, note: 'Made by tools/voices.mjs. Clips are web/voice/<key>/<category>-<n>.mp3; t is the line as spoken (shown as a caption).', categories: CATS, chars: CHARS.map((c, i) => ({ key: c.key, name: c.name, voice: c.voice, cats: Object.fromEntries(CATS.map((cat, k) => [cat, Array.from({ length: counts[i][k] }, (_, n) => ({ t: rows.find((x) => x.character === c.key && x.category === cat && x.index === n).text, d: rows.find((x) => x.character === c.key && x.category === cat && x.index === n).durationS || 0 }))])) })) };
mkdirSync(OUT, { recursive: true }); writeFileSync(join(OUT, 'index.json'), JSON.stringify(index) + '\n');
const bloodBlock = (cnt) => [
  '// vcounts:begin (generated from the clips on disk by `node tools/voices.mjs --index`: do not edit by hand)',
  `/// How many clips character ch (0 to ${CHARS.length - 1}) has in category cat (${CATS.map((c, i) => i + ' ' + c).join(', ')}). 0 means: never say that category.`,
  'fn vc_n(ch: u64, cat: u64) -> u64 {',
  `    if ch >= ${CHARS.length} || cat >= ${CATS.length} { return 0 }`,
  `    let t: [f32; ${CHARS.length * CATS.length}] = [${cnt.flat().map((n) => n + '.0').join(', ')}]`,
  `    t[ch * ${CATS.length} + cat].to_u64()`,
  '}',
  '// vcounts:end',
].join('\n');
if (existsSync(BLOOD)) {
  const src = readFileSync(BLOOD, 'utf8'), a = src.indexOf('// vcounts:begin'), b = src.indexOf('// vcounts:end');
  if (a >= 0 && b > a) { const next_ = src.slice(0, a) + bloodBlock(counts) + src.slice(b + '// vcounts:end'.length); if (next_ !== src) { writeFileSync(BLOOD, next_); console.log('blood/voice.blood: counts block updated'); } }
}
save();
let total = 0, files = 0; const walk = (d) => { for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name); if (e.isDirectory()) walk(p); else { total += statSync(p).size; files++; } } }; walk(OUT);
console.log(`done: ${made} generated, ${failed} failed, ${reprocess.length} processed from raw. web/voice: ${files} files, ${(total / 1048576).toFixed(2)} MB (limit ${(MAX_BYTES / 1048576).toFixed(2)} MB). Ledger: ${ledger.attempts} of ${ledger.maxClips} attempts, about ${ledger.attempts * CREDITS_EACH} credits.`);
if (total > MAX_BYTES) { console.error('web/voice is over the size limit'); process.exit(1); }
if (failed) process.exit(1);
