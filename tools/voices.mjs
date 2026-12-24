// Makes the hero voice clips and the radio transmissions with a text-to-speech model and keeps the ledger of what was made, so nothing is generated twice.
//   node tools/voices.mjs --dry                 what it would do, and the credit estimate (no network, no credits)
//   node tools/voices.mjs                       generate every missing clip, then process, then rebuild web/voice/index.json and the counts in blood/voice.blood
//   node tools/voices.mjs --only hank           one character (or hank:kill, or hank:kill-1 for one clip); --skip milestone leaves a category out; --limit 5 stops after five new clips
//   node tools/voices.mjs --reprocess           redo the trim, normalise and mp3 step from the raw downloads (shots/voice-raw/), no credits
//   node tools/voices.mjs --index               only rebuild web/voice/index.json and the counts block in blood/voice.blood from the clips on disk
//   node tools/voices.mjs --force               regenerate clips that exist (spends credits again; counts against the clip budget)
//   node tools/voices.mjs --align               (no credits) transcribe every radio clip with reelkit (mlx-whisper) into tools/radio.timing.json: word times, used for caption chunks and for the cut-ins; also reports how many script words the speech recognition heard
// Round 6 (lore): tools/radio.lines.json adds the radio. Its `speakers` are four more voices (dispatch, okoye, brannigan, solace), its `transmissions` are the clips web/voice/radio/tx-<id>.mp3 (a second part of a transmission is tx-<id>b.mp3),
//   `loop` is web/voice/radio/loop.mp3 (the recording on the police cruiser's radio), and `hero` holds the heroes' replies to the radio (five more categories after the ones in tools/voices.lines.json).
//   `--only radio` (all radio clips), `--only dispatch` (one speaker), `--only tx-3` (one transmission) or `--only dispatch:tx-0` pick radio clips. --index also rewrites the radio block of web/voice/index.json (titles, caption chunks with times, the cut-in gates)
//   and, when blood/radio.blood has the lines `// radiotx:begin` and `// radiotx:end`, the table of clip seconds between them (`--radio-blood <file>` points the writer at another file).
// Budget: MAX_CLIPS counts every paid attempt of the whole project (84 before round 6); ROUND_CAP is the most this round may add (110, auditions and retries included). The ledger refuses a plan that goes past either.
// How it works: the line table is tools/voices.lines.json; the ledger is tools/voices.manifest.json (character, category, text, voice, file, status, measurements).
// One clip = `higgsfield generate create inworld_text_to_speech --prompt "<line>" --voice "<voice>" --wait --json`; the result URL is downloaded with curl to shots/voice-raw/ (git-ignored),
// then ffmpeg trims the silence (and tightens pauses longer than 0.15 s to 0.14 s), peaks the voice at -6 dBFS (and no louder than -22 LUFS, so the lines of one character match), makes it mono 24 kHz and writes an mp3 of about 48 kbps to web/voice/<key>/<category>-<n>.mp3.
// The tool reads no secrets and prints no account data: the CLI's JSON is parsed in memory and only the status and the clip URL are used; neither is printed or written.
// Hard budget: at most MAX_CLIPS paid attempts in total (failed ones included), counted in the ledger before each call. About 2 credits a clip.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync, readdirSync, statSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const LINES = join(root, 'tools/voices.lines.json'), MANIFEST = join(root, 'tools/voices.manifest.json'), OUT = join(root, 'web/voice'), RAW = join(root, 'shots/voice-raw'), BLOOD = join(root, 'blood/voice.blood');
const MAX_CLIPS = 194, BASE_ATTEMPTS = 84, ROUND_CAP = 110, CREDITS_EACH = 2, MAX_BYTES = 3000000, PEAK_DB = -6, TARGET_LUFS = -22, MP3_KBPS = 48, MP3_HZ = 24000;
// How a clip is encoded: the 84 clips of round 5 are 48 kbps at 24 kHz; the new hero lines are 24 kbps at 16 kHz; the radio clips are 16 kbps at 16 kHz (the radio chain in the browser band-limits them to 300 to 3400 Hz anyway; speech recognition hears the same words at 16 as at 24 kbps) and keep their pauses up to 0.7 s.
// The sizes are what lets web/voice stay under MAX_BYTES with the radio script in it.
const ENC = { old: { kbps: 48, hz: 24000, pause: 0.15, keep: 0.14 }, hero: { kbps: 24, hz: 16000, pause: 0.15, keep: 0.14 }, radio: { kbps: 16, hz: 16000, pause: 0.9, keep: 0.7 } };
const args = process.argv.slice(2), flag = (n) => args.includes('--' + n), opt = (n, d = '') => { const i = args.indexOf('--' + n); return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : d; };
const DRY = flag('dry'), FORCE = flag('force'), REPROCESS = flag('reprocess'), INDEX_ONLY = flag('index'), ALIGN = flag('align');
const only = opt('only'), skip = opt('skip').split(',').filter(Boolean), limit = +opt('limit', '1e9'), conc = Math.max(1, Math.min(4, +opt('concurrency', '2')));
const table = JSON.parse(readFileSync(LINES, 'utf8')), RADIO = join(root, 'tools/radio.lines.json'), TIMING = join(root, 'tools/radio.timing.json');
const radio = JSON.parse(readFileSync(RADIO, 'utf8'));
const CATS = table.categories, CHARS = table.characters;
const HERO_OLD = 13;   // the categories of round 5 (the first 13): their clips keep the old encoding
for (const cat of radio.hero.categories) if (!CATS.includes(cat)) CATS.push(cat);   // the hero replies to the radio come after the hints: category numbers 19 to 23
for (const c of CHARS) for (const cat of radio.hero.categories) c.lines[cat] = (radio.hero[c.key] || {})[cat] || [];
const strip = (t) => t.replace(/\s*\|\s*/g, ' ').replace(/\s+/g, ' ').trim();   // a script line without its caption bars
const ttsText = (t) => strip(t).replace(/\bSOLACE\b/g, 'Solace');   // what the voice is asked to say (the capitals are for the captions)
const fileOf = (key, cat, n) => `web/voice/${key}/${cat}-${n}.mp3`, rawOf = (key, cat, n) => join(RAW, `${key}-${cat}-${n}.wav`);
const partName = (id, k) => `tx-${id}${k ? 'bcdef'[k - 1] : ''}`;
// ---------------------------------------------------------------- the ledger
const wanted = [];   // one row per line of the table, in table order
for (const c of CHARS) for (const cat of CATS) (c.lines[cat] || []).forEach((text, n) => wanted.push({ character: c.key, category: cat, index: n, text, voice: c.voice, file: fileOf(c.key, cat, n), status: 'planned' }));
// the radio: one row per part of a transmission (character = who speaks, category tx, index = the transmission id) and one for the loop
for (const t of radio.transmissions) t.parts.forEach((p, k) => wanted.push({ character: p.speaker, category: 'tx', index: t.id, text: ttsText(p.text), voice: radio.speakers[p.speaker].voice, file: `web/voice/radio/${partName(t.id, k)}.mp3`, status: 'planned', radio: true, part: k }));
wanted.push({ character: radio.loop.speaker, category: 'loop', index: 0, text: ttsText(radio.loop.text), voice: radio.speakers[radio.loop.speaker].voice, file: 'web/voice/radio/loop.mp3', status: 'planned', radio: true, part: 0 });
let ledger = existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, 'utf8')) : null;
if (!ledger) {   // first run: every raw download already on disk was one paid attempt
  const had = existsSync(RAW) ? readdirSync(RAW).filter((f) => f.endsWith('.wav')).length : 0;
  ledger = { note: 'Ledger of the generated voice clips. tools/voices.mjs keeps it: a row that is generated is never generated again unless --force. attempts counts every paid call, failed ones too.', model: table.model, creditsPerClip: CREDITS_EACH, maxClips: MAX_CLIPS, attempts: had, rows: [] };
}
ledger.maxClips = MAX_CLIPS; ledger.baseAttempts = BASE_ATTEMPTS; ledger.roundCap = ROUND_CAP;   // 84 attempts before round 6, at most 110 more in it
const byKey = new Map(ledger.rows.map((r) => [`${r.character}/${r.category}/${r.index}`, r]));
const rows = wanted.map((w) => {
  const old = byKey.get(`${w.character}/${w.category}/${w.index}`); if (!old) return w;
  const stale = old.status === 'generated' && (old.text !== w.text || old.voice !== w.voice);   // the table changed after the clip was made: keep the clip, say so
  if (!stale) delete old.staleVs;   // the line matches its clip again
  return { ...old, text: stale ? old.text : w.text, voice: stale ? old.voice : w.voice, file: w.file, ...(w.radio ? { radio: true, part: w.part } : {}), ...(stale ? { staleVs: w.text } : {}) };
});
for (const r of rows) if (r.staleVs && r.staleVs === r.text) delete r.staleVs;
ledger.rows = rows;
const save = () => { const tmp = MANIFEST + '.tmp'; writeFileSync(tmp, JSON.stringify(ledger, null, 2) + '\n'); renameSync(tmp, MANIFEST); };
const tag = (r) => `${r.character}-${r.category}-${r.index}`;
const onlyAny = only.split(',').filter(Boolean);   // --only takes a comma list
const hit = (o, r) => o === r.character || o === `${r.character}:${r.category}` || o === `${r.character}:${r.category}-${r.index}` || (r.radio && (o === 'radio' || o === (r.category === 'tx' ? `tx-${r.index}` : r.category) || o === `${r.character}:${r.category === 'tx' ? 'tx-' + r.index : r.category}`));
const sel = (r) => (!onlyAny.length || onlyAny.some((o) => hit(o, r))) && !skip.includes(r.category);
const catNo = (r) => CATS.indexOf(r.category);
/** How a row is encoded: the round 5 hero lines, the new hero lines, the radio clips. */
const encOf = (r) => (r.radio ? ENC.radio : catNo(r) < HERO_OLD ? ENC.old : ENC.hero);
// ---------------------------------------------------------------- ffmpeg
const run = (cmd, a) => spawnSync(cmd, a, { encoding: 'utf8', maxBuffer: 1 << 26 });
const probeDur = (f) => +run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', f]).stdout || 0;
const maxVol = (f) => { const o = run('ffmpeg', ['-hide_banner', '-nostats', '-i', f, '-af', 'volumedetect', '-f', 'null', '-']).stderr; const m = /max_volume:\s*(-?[\d.]+) dB/.exec(o); return m ? +m[1] : null; };
const lufs = (f) => { const o = run('ffmpeg', ['-hide_banner', '-nostats', '-i', f, '-af', 'ebur128=peak=true', '-f', 'null', '-']).stderr; const i = o.lastIndexOf('Summary:'); const m = i >= 0 && /I:\s*(-?[\d.]+) LUFS/.exec(o.slice(i)); return m ? +m[1] : null; };
/** raw wav -> trimmed, peak -6 dBFS, mono mp3 (the encoding is the row's: ENC). Returns the measurements of the file that was written. */
function process_(raw, out, e = ENC.old) {
  mkdirSync(dirname(out), { recursive: true });
  const tmp = out + '.trim.wav', trim = 'silenceremove=start_periods=1:start_duration=0.02:start_threshold=-48dB:start_silence=0.03';
  let r = run('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-i', raw, '-af', `highpass=f=70,${trim},areverse,${trim.replace('0.03', '0.06')},areverse,silenceremove=stop_periods=-1:stop_duration=${e.pause}:stop_threshold=-42dB:stop_silence=${e.keep}`, '-ac', '1', '-ar', String(e.hz), tmp]);
  if (r.status !== 0) throw new Error('ffmpeg trim failed');
  const peak = maxVol(tmp), dur = probeDur(tmp); if (peak == null || dur < 0.15) { rmSync(tmp, { force: true }); throw new Error('clip is silent or too short after the trim'); }
  // Two limits, the stricter one wins: the peak at -6 dBFS and the loudness at TARGET_LUFS (so a loud, flat voice does not jump out of a quiet, peaky one). The mp3 encoder moves the peak by a few
  // tenths of a dB from one gain to the next, so the file is measured and the gain corrected in small steps; the pass that came closest to both limits is kept.
  const enc = (g) => { const x = run('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-i', tmp, '-af', `volume=${g.toFixed(2)}dB,afade=t=in:d=0.004,afade=t=out:st=${Math.max(0, dur - 0.05).toFixed(3)}:d=0.05`, '-ac', '1', '-ar', String(e.hz), '-c:a', 'libmp3lame', '-b:a', e.kbps + 'k', '-id3v2_version', '0', '-write_xing', '0', out]); if (x.status !== 0) { rmSync(tmp, { force: true }); throw new Error('ffmpeg encode failed'); } const pk = maxVol(out), ls = lufs(out); return { g, pk, ls, corr: pk == null ? 0 : Math.min(PEAK_DB - pk, ls == null ? 99 : TARGET_LUFS - ls) }; };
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
  if (FORCE && r.staleVs) { r.text = r.staleVs; delete r.staleVs; }   // regenerating a clip whose line was rewritten: say the new line
  if (hasRaw(r) && !FORCE) { reprocess.push(r); continue; }   // paid for already: only the ffmpeg step is missing
  todo.push(r);
}
const plan = todo.slice(0, limit);
const spent = ledger.attempts * CREDITS_EACH, roundUsed = ledger.attempts - BASE_ATTEMPTS, left = Math.min(ledger.maxClips - ledger.attempts, ROUND_CAP - roundUsed);
const perChar = (list) => [...CHARS.map((c) => c.key), ...Object.keys(radio.speakers)].map((k) => `${k} ${list.filter((r) => r.character === k).length}`).join(', ');
console.log(`ledger: ${ledger.attempts} of ${ledger.maxClips} paid attempts used (about ${spent} credits; round 6 used ${roundUsed} of its ${ROUND_CAP}), ${left} left; ${rows.filter((r) => r.status === 'generated').length} of ${rows.length} lines have a clip`);
if (rows.some((r) => r.staleVs)) console.log('note: lines whose text changed after the clip was made (kept, use --force to regenerate): ' + rows.filter((r) => r.staleVs).map(tag).join(', '));
if (!INDEX_ONLY) console.log(`plan: ${plan.length} to generate (${perChar(plan)}), ${reprocess.length} to process from raw downloads; estimate ${plan.length * CREDITS_EACH} credits, ${ledger.attempts + plan.length} of ${ledger.maxClips} attempts after`);
if (DRY) { for (const r of plan) console.log(`  would generate ${tag(r).padEnd(22)} ${r.voice.padEnd(14)} "${r.text}"`); for (const r of reprocess) console.log(`  would process  ${tag(r)} from the raw download`); console.log('dry run: nothing was changed'); process.exit(0); }
if (plan.length > left) { console.error(`REFUSED: ${plan.length} clips would exceed the budget (${left} attempts left this round). Use --limit or --only.`); process.exit(2); }
if (plan.length) {   // confirm the price once: the cost command prints a number of credits and nothing else
  const c = spawnSync('higgsfield', ['generate', 'cost', table.model, '--prompt', 'x', '--voice', CHARS[0].voice], { encoding: 'utf8' });
  const m = /(\d+(?:\.\d+)?)\s*credits?/i.exec(c.stdout || ''); if (!m || +m[1] > CREDITS_EACH + 0.5) { console.error('REFUSED: the price of one clip is not the expected ~' + CREDITS_EACH + ' credits (got: ' + (m ? m[1] : 'unknown') + ')'); process.exit(2); }
}
// ---------------------------------------------------------------- run
const warn = (r, m) => { r.warn = r.warn ? r.warn + '; ' + m : m; };
function finish(r) {
  try {
    r.attempts = r.attempts || 1; const m = process_(rawOf(r.character, r.category, r.index), join(root, r.file), encOf(r)); Object.assign(r, m); r.status = 'generated'; delete r.error; delete r.warn;
    if (m.durationS > 3.6 && !r.radio) warn(r, `long (${m.durationS} s)`); if (m.peakDb != null && m.peakDb > -5.5) warn(r, `peak ${m.peakDb} dB`);
    console.log(`  ${tag(r).padEnd(22)} ${String(m.durationS).padStart(5)} s  peak ${String(m.peakDb).padStart(5)} dB  ${String(m.lufs).padStart(6)} LUFS  ${String(m.bytes).padStart(6)} B${r.warn ? '  WARN ' + r.warn : ''}`);
  } catch (e) { r.status = 'paid-not-processed'; r.error = redact(e.message); console.log(`  ${tag(r)} processing failed: ${r.error}`); }
  save();
}
for (const r of reprocess) finish(r);
let next = 0, made = 0, failed = 0;
async function worker() { while (next < plan.length) { const r = plan[next++]; if (await generate(r)) { made++; finish(r); } else { failed++; console.log(`  ${tag(r)} FAILED: ${r.error}`); } } }
if (plan.length) await Promise.all(Array.from({ length: conc }, worker));
// ---------------------------------------------------------------- the radio: word times, caption chunks, cut-in gates
// tools/radio.timing.json holds the words the speech recognition heard in each radio clip (start, end, word). It is a measurement made by `--align` (reelkit transcribe, mlx-whisper), kept in git so the index can be rebuilt without it.
const timing = existsSync(TIMING) ? JSON.parse(readFileSync(TIMING, 'utf8')) : { note: 'Words heard by speech recognition in each radio clip (start s, end s, word), made by `node tools/voices.mjs --align`. tools/voices.mjs --index turns them into caption chunk times and cut-in gates.', clips: {} };
const radioKey = (r) => (r.category === 'loop' ? 'loop' : partName(r.index, r.part));
const words_ = (t) => strip(t).split(' ').filter(Boolean), norm = (w) => w.toLowerCase().replace(/[^a-z0-9']/g, '');
/** Longest common subsequence of two word lists: the pairs [i, j] that match. */
function lcs(A, B) {
  const n = A.length, m = B.length, d = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) d[i][j] = A[i] === B[j] ? d[i + 1][j + 1] + 1 : Math.max(d[i + 1][j], d[i][j + 1]);
  const out = []; let i = 0, j = 0; while (i < n && j < m) { if (A[i] === B[j]) { out.push([i, j]); i++; j++; } else if (d[i + 1][j] >= d[i][j + 1]) i++; else j++; }
  return out;
}
function align(r) {
  const key = radioKey(r), wav = join(tmpdir(), `lore-align-${key}.wav`), js = wav + '.json';
  let x = run('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-i', join(root, r.file), '-ar', '16000', '-ac', '1', wav]); if (x.status !== 0) { console.log(`  ${key}: ffmpeg failed`); return false; }
  x = run('reelkit', ['transcribe', wav, '--engine', 'mlx', '--prompt', 'Marlow, Halcyon, SOLACE, Okoye, Imani, Brannigan', '-o', js]); if (x.status !== 0 || !existsSync(js)) { console.log(`  ${key}: reelkit transcribe failed`); return false; }
  const j = JSON.parse(readFileSync(js, 'utf8')); rmSync(wav, { force: true }); rmSync(js, { force: true });
  const heard = (j.words || []).map((w) => [+w.s.toFixed(2), +w.e.toFixed(2), w.w.trim()]), script = words_(r.text);
  const pairs = lcs(script.map(norm), heard.map((h) => norm(h[2])));
  timing.clips[key] = { heard: heard.map((h) => h[2]).join(' '), match: +(pairs.length / script.length).toFixed(3), words: heard };
  console.log(`  ${key.padEnd(8)} ${heard.length} words heard, ${(pairs.length / script.length * 100).toFixed(0)}% of the ${script.length} script words matched`); return true;
}
const radioRows = rows.filter((r) => r.radio && r.status === 'generated' && onDisk(r));
if (ALIGN || made) {
  const need = radioRows.filter((r) => sel(r) && (ALIGN || !timing.clips[radioKey(r)]));
  if (need.length) { console.log(`aligning ${need.length} radio clips with speech recognition (no credits)`); for (const r of need) align(r); writeFileSync(TIMING, JSON.stringify(timing, null, 1) + '\n'); }
}
/** The script words of a part with a time each: the matched ones from the recognised words, the rest interpolated; falls back to even spacing by letters when there is no recognition. */
function wordTimes(r, text) {
  const script = words_(text), d = r.durationS, tm = timing.clips[radioKey(r)];
  if (!tm) { const tot = script.reduce((a, w) => a + w.length + 1, 0); let acc = 0; return script.map((w) => { const s0 = acc / tot * d; acc += w.length + 1; return [s0, acc / tot * d - 0.04]; }); }
  const pairs = lcs(script.map(norm), tm.words.map((h) => norm(h[2]))), at = new Array(script.length).fill(null);
  for (const [i, j] of pairs) at[i] = [tm.words[j][0], tm.words[j][1]];
  // the recogniser sometimes gives the first word the silence and the unrecognised name before it (a start of 0 and a long word): that word starts about its own length before it ends
  const f0 = pairs.length ? pairs[0] : null; if (f0) { const [i, j] = f0, len = 0.1 * norm(script[i]).length + 0.2, w = tm.words[j]; if (w[1] - w[0] > len + 0.35 && w[0] < 0.2) at[i] = [w[1] - len, w[1]]; }
  for (let i = 0; i < script.length; i++) if (!at[i]) {   // between the nearest matched neighbours
    let a = i - 1; while (a >= 0 && !at[a]) a--; let b = i + 1; while (b < script.length && !at[b]) b++;
    const t0 = a >= 0 ? at[a][1] : 0, t1 = b < script.length ? at[b][0] : d, slot = Math.max(0.05, (t1 - t0) / (b - a - 1));
    at[i] = [t0 + slot * (i - a - 1), Math.min(d, t0 + slot * (i - a - 1) + slot * 0.9)];
  }
  return at;
}
/** Caption chunks of a part: [start, end, text] each, from the bars in the script. */
function chunksOf(r, text) {
  const wt = wordTimes(r, text), out = []; let i = 0;
  for (const c of text.split('|').map((x) => x.trim()).filter(Boolean)) { const n = words_(c).length; out.push([+wt[i][0].toFixed(2), +wt[i + n - 1][1].toFixed(2), c]); i += n; }
  for (let k = 0; k < out.length; k++) { if (k && out[k][0] < out[k - 1][0]) out[k][0] = out[k - 1][0]; if (out[k][1] < out[k][0] + 0.12) out[k][1] = +(out[k][0] + 0.12).toFixed(2); }   // chunks run forward and last at least 0.12 s
  return out;
}
const STOPS = new Set('the a an and or but to of in on at it is was are for that this you your my me i we us he she they them be been as so if then than with from by not no do did does'.split(' '));
const rng = (a) => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
/** The cut-ins: [start, length] in seconds inside a part. Deterministic (seeded by the transmission id and the part), 80 to 400 ms long, about one every 3.4 s, never in the first second or the last 1.2 s, at least 1 s apart,
 *  and each one starts at the gap before a small word (the, a, to, and, ...) when there is one near, so what is lost is a filler and not a name or a number. */
function gatesOf(r, text, seed) {
  const d = r.durationS, wt = wordTimes(r, text), sw = words_(text), rnd = rng(seed), n = Math.max(2, Math.min(6, Math.round((d - 2.5) / 3.4))), lo = 1.0, hi = d - 1.2, out = [];
  if (hi <= lo + 1) return out;
  const gaps = sw.map((w, i) => ({ t: i ? wt[i - 1][1] : 0, small: STOPS.has(norm(w)), next: i })).filter((g, i) => i > 0);
  for (let k = 0; k < n; k++) {
    const ideal = lo + (k + 0.2 + rnd() * 0.6) * (hi - lo) / n, len = 0.08 + 0.32 * Math.pow(rnd(), 1.4);
    let best = null, bs = 9; for (const g of gaps) { const sc = Math.abs(g.t - ideal) + (g.small ? 0 : 0.6); if (Math.abs(g.t - ideal) < 0.9 && sc < bs) { bs = sc; best = g; } }
    let t0 = best ? best.t + 0.02 : ideal; if (best && best.small) { const w = wt[best.next]; t0 = Math.max(t0, w[0] - 0.03); }
    if (t0 < lo || t0 + len > hi || out.some((g) => Math.abs(g[0] - t0) < 1.0)) continue; out.push([+t0.toFixed(2), +len.toFixed(2)]);
  }
  return out.sort((a, b) => a[0] - b[0]);
}
/** The radio block of index.json, and the seconds of every transmission for blood/radio.blood. A transmission is listed only when all its parts have a clip. */
function radioIndex() {
  const rowOf = (ch, cat, n) => rows.find((x) => x.character === ch && x.category === cat && x.index === n), okRow = (x) => x && x.status === 'generated' && onDisk(x);
  const spk = Object.fromEntries(Object.entries(radio.speakers).map(([k, v]) => [k, { name: v.name, color: v.color }]));
  const tx = [], secs = [];
  for (const t of radio.transmissions) {
    const rs = t.parts.map((p) => rowOf(p.speaker, 'tx', t.id)); if (!rs.every(okRow)) { secs.push(null); continue; }
    let end = 0; const parts = t.parts.map((p, k) => { const r = rs[k], at = k ? Math.max(0, end - (p.overlap || 0)) : 0; end = at + r.durationS; return { f: `radio/${partName(t.id, k)}.mp3`, sp: p.speaker, d: r.durationS, at: +at.toFixed(2), t: strip(p.text), ch: chunksOf(r, p.text), g: p.cutEnd ? [] : gatesOf(r, p.text, 1000 + t.id * 31 + k * 7), ...(p.cutEnd ? { cut: p.cutEnd, g: gatesOf(r, p.text, 1000 + t.id * 31 + k * 7).filter((g) => g[0] + g[1] < r.durationS - p.cutEnd - 0.8) } : {}) }; });
    const tail = t.tail === 'lost' ? 3.0 : 1.0; tx.push({ id: t.id, title: t.title, d: +end.toFixed(2), tail: t.tail || '', parts }); secs.push(Math.ceil((end + tail) * 2) / 2);
  }
  const lr = rowOf(radio.loop.speaker, 'loop', 0), loop = okRow(lr) ? { f: 'radio/loop.mp3', sp: radio.loop.speaker, d: lr.durationS, t: strip(radio.loop.text), ch: chunksOf(lr, radio.loop.text) } : null;
  return { block: { note: 'Made by tools/voices.mjs --index from tools/radio.lines.json. A transmission is the clips of its parts (at = start offset in seconds, f = file under web/voice/, ch = caption chunks [start, end, text] in seconds inside the part, g = cut-ins [start, length] inside the part, cut = seconds the end of the part is cut off by the next speaker). d is the length of the whole transmission; the radio chain adds a tail of 1 s (3 s for the signal-lost ending).', speakers: spk, loop, tx }, secs };
}
// ---------------------------------------------------------------- index.json and the counts in Blood
// A character's count for a category is the run of clips from 0 up: a gap would make Blood pick a line with no file.
const have = (c, cat, n) => { const r = rows.find((x) => x.character === c.key && x.category === cat && x.index === n); return r && r.status === 'generated' && onDisk(r); };
const counts = CHARS.map((c) => CATS.map((cat) => { let n = 0; while (have(c, cat, n)) n++; return n; }));
const index = { version: 1, note: 'Made by tools/voices.mjs. Clips are web/voice/<key>/<category>-<n>.mp3; t is the line as spoken (shown as a caption).', categories: CATS, chars: CHARS.map((c, i) => ({ key: c.key, name: c.name, voice: c.voice, cats: Object.fromEntries(CATS.map((cat, k) => [cat, Array.from({ length: counts[i][k] }, (_, n) => ({ t: rows.find((x) => x.character === c.key && x.category === cat && x.index === n).text, d: rows.find((x) => x.character === c.key && x.category === cat && x.index === n).durationS || 0 }))])) })) };
const ri = radioIndex(); index.radio = ri.block;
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
// the clip seconds of every transmission for blood/radio.blood (the radio package keeps the lines `// radiotx:begin` and `// radiotx:end` around the table; E_RTX c is this number)
{
  const RB = opt('radio-blood', join(root, 'blood/radio.blood'));
  if (existsSync(RB)) {
    const src = readFileSync(RB, 'utf8'), a = src.indexOf('// radiotx:begin'), b = src.indexOf('// radiotx:end');
    if (a < 0 || b < a) console.log('note: blood/radio.blood has no radiotx markers yet (the radio package adds them): run `node tools/voices.mjs --index` again after the merge');
    else if (ri.secs.some((x) => x == null)) console.log(`note: the radiotx table was left alone: ${ri.secs.filter((x) => x == null).length} transmissions have no clip yet`);
    else {
      const arms = ri.secs.slice(0, -1).map((v, i) => `${i} => ${v.toFixed(1)}`).join(', ') + `, _ => ${ri.secs[ri.secs.length - 1].toFixed(1)}`;
      const blk = ['// radiotx:begin (written by `node tools/voices.mjs --index` from the clips web/voice/radio/tx-<id>.mp3: transmission id -> seconds the radio chain is busy: the clip, a tail of 1 s, 3 s for the last one; do not edit by hand)', 'fn rd_tx_secs(id: u64) -> f32 {', `    match id { ${arms} }`, '}', '// radiotx:end'].join('\n');
      const next_ = src.slice(0, a) + blk + src.slice(b + '// radiotx:end'.length); if (next_ !== src) { writeFileSync(RB, next_); console.log('radio.blood: the radiotx table was updated (' + ri.secs.join(', ') + ')'); }
    }
  } else console.log('note: ' + RB + ' does not exist: the radiotx table was not written');
}
save();
let total = 0, files = 0; const walk = (d) => { for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name); if (e.isDirectory()) walk(p); else { total += statSync(p).size; files++; } } }; walk(OUT);
console.log(`done: ${made} generated, ${failed} failed, ${reprocess.length} processed from raw. web/voice: ${files} files, ${(total / 1e6).toFixed(2)} MB (limit ${(MAX_BYTES / 1e6).toFixed(2)} MB). Ledger: ${ledger.attempts} of ${ledger.maxClips} attempts, about ${ledger.attempts * CREDITS_EACH} credits.`);
if (total > MAX_BYTES) { console.error('web/voice is over the size limit'); process.exit(1); }
if (failed) process.exit(1);
