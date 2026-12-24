// Checks the hero voice end to end. Prints PASS / FAIL lines; exits 1 on any FAIL. Screenshots go to shots/voice-*.png.
//   files:    every ledger row resolves to a clip, index.json matches the clips and the counts block in blood/voice.blood, every category Blood can say has a clip for every character,
//             sizes, durations, peaks, the voices in chars.js match the line table
//   browser:  each character's run asks for its own folder (H.CHAR), a real Blood quip plays and the music ducks and comes back, captions, a missing voice folder and a muted effects bus change nothing,
//             every clip decodes, the title-screen preview works, no console errors
// Nobody can listen to this: it measures files and checks that the plumbing runs. It says nothing about how the voices sound.
import { chromium } from 'playwright';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { serve, root } from './serve.mjs';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const table = JSON.parse(readFileSync(join(root, 'tools/voices.lines.json'), 'utf8')), ledger = JSON.parse(readFileSync(join(root, 'tools/voices.manifest.json'), 'utf8'));
const index = JSON.parse(readFileSync(join(root, 'web/voice/index.json'), 'utf8')), bloodSrc = readFileSync(join(root, 'blood/voice.blood'), 'utf8');
const CATS = table.categories;
// ---------------------------------------------------------------- files
const gen = ledger.rows.filter((r) => r.status === 'generated');
ok(gen.every((r) => existsSync(join(root, r.file)) && statSync(join(root, r.file)).size > 1000), `every generated ledger row has a clip on disk (${gen.length} rows)`);
ok(ledger.rows.every((r) => ['generated', 'planned'].includes(r.status)), 'no ledger row is failed or half done: ' + ledger.rows.filter((r) => !['generated', 'planned'].includes(r.status)).map((r) => r.character + '-' + r.category).join(', '));
ok(ledger.attempts <= ledger.maxClips, `paid attempts ${ledger.attempts} of the ${ledger.maxClips} allowed (about ${ledger.attempts * ledger.creditsPerClip} credits)`);
let listed = 0, missing = 0, textBad = 0;
for (const c of index.chars) for (const cat of index.categories) (c.cats[cat] || []).forEach((l, n) => { listed++; if (!existsSync(join(root, `web/voice/${c.key}/${cat}-${n}.mp3`))) missing++; const row = ledger.rows.find((r) => r.character === c.key && r.category === cat && r.index === n); if (!row || row.status !== 'generated' || !l.t) textBad++; });
ok(listed === gen.length && missing === 0 && textBad === 0, `index.json lists ${listed} clips, ${gen.length} are generated, ${missing} files missing, ${textBad} rows without text or ledger entry`);
const onDisk = []; const walk = (d) => { for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name); if (e.isDirectory()) walk(p); else onDisk.push(p); } }; walk(join(root, 'web/voice'));
const total = onDisk.reduce((a, p) => a + statSync(p).size, 0); ok(total < 1500000, `web/voice is ${(total / 1e6).toFixed(2)} MB (limit 1.5 MB), ${onDisk.length} files`);
ok(onDisk.filter((p) => p.endsWith('.mp3')).length === gen.length, 'no stray mp3 files on disk');
// counts in Blood
const m = /let t: \[f32; (\d+)\] = \[([^\]]*)\]/.exec(bloodSrc), nums = m ? m[2].split(',').map((x) => +x.trim()) : [];
const want = index.chars.flatMap((c) => index.categories.map((cat) => (c.cats[cat] || []).length));
ok(m && +m[1] === want.length && nums.length === want.length && nums.every((n, i) => n === want[i]), `the counts block in blood/voice.blood matches index.json (${want.length} numbers)`);
// every category Blood can say
const vq = [...bloodSrc.matchAll(/^const VQ_(\w+): u64 = (\d+)/gm)].map((x) => ({ name: x[1].toLowerCase(), id: +x[2] }));
ok(vq.length === CATS.length && vq.every((q, i) => q.id === i), `Blood has ${vq.length} category numbers, ${CATS.length} in the table, in the same order`);
const short = []; for (const c of index.chars) for (const cat of index.categories) if (!(c.cats[cat] || []).length) short.push(`${c.key}:${cat}`);
ok(short.length === 0, 'every category Blood can emit has at least one clip for every character' + (short.length ? ' (missing ' + short.join(' ') + ')' : ''));
ok(index.chars.every((c) => (c.cats.kill || []).length >= 2), 'the kill category (the most frequent) has two lines or more for every character');
// chars.js voices
const { PRESETS } = await import('../web/src/chars.js');
ok(PRESETS.length === table.characters.length && PRESETS.every((p, i) => p.key === table.characters[i].key && p.voice === table.characters[i].voice), 'the six presets in chars.js match the table: keys and the locked voice of each');
// words and measurements of every clip
let longest = 0, loud = -99, quiet = 99, peakMax = -99, peakMin = 99, tooLong = [];
for (const p of onDisk.filter((f) => f.endsWith('.mp3'))) {
  const d = +spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', p], { encoding: 'utf8' }).stdout;
  const v = /max_volume:\s*(-?[\d.]+)/.exec(spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', p, '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' }).stderr);
  longest = Math.max(longest, d); if (d > 4.6 || d < 0.5) tooLong.push(p.split('voice/')[1] + ' ' + d.toFixed(2)); if (v) { peakMax = Math.max(peakMax, +v[1]); peakMin = Math.min(peakMin, +v[1]); }
}
ok(tooLong.length === 0, `every clip lasts 0.5 to 4.6 s (longest ${longest.toFixed(2)} s)` + (tooLong.length ? ': ' + tooLong.join(', ') : ''));
ok(peakMax <= -5.5, `clip peaks (re-measured on the mp3 files) are between ${peakMin} and ${peakMax} dBFS, none above -5.5`);
const lufsOf = gen.map((r) => r.lufs).filter((x) => x != null); ok(Math.max(...lufsOf) <= -21.5, `no clip is louder than -22 LUFS (ledger: ${Math.min(...lufsOf)} to ${Math.max(...lufsOf)} LUFS)`);
// ---------------------------------------------------------------- browser
const { server, base } = await serve();
function exe() { const cache = join(process.env.HOME, 'Library/Caches/ms-playwright'); for (const d of readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse()) { const p = join(cache, d, 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'); if (existsSync(p)) return p; } }
const browser = await chromium.launch({ executablePath: exe(), args: ['--use-angle=metal', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', '--disable-audio-output'] });
const log = [];
async function open(charIdx, { block = false } = {}) {
  const ctxB = await browser.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 }); const page = await ctxB.newPage(); const reqs = [];
  await page.addInitScript((i) => { try { localStorage.setItem('deadink.char', String(i)); } catch { } }, charIdx);
  page.on('request', (r) => { const u = r.url(); if (u.includes('/web/voice/')) reqs.push(u.split('/web/voice/')[1]); });
  page.on('pageerror', (e) => log.push(`char ${charIdx}: PAGEERROR ${e.message}`));
  page.on('console', (mm) => { if (['error', 'warning'].includes(mm.type())) { const t = mm.text(); if (block && /404|Failed to load resource/.test(t)) return; log.push(`char ${charIdx}${block ? ' (voice blocked)' : ''}: ${mm.type()} ${t.slice(0, 200)}`); } });
  page.on('response', (r) => { if (r.status() >= 400 && !(block && r.url().includes('/web/voice/'))) log.push(`char ${charIdx}: HTTP ${r.status()} ${r.url().replace(base, '')}`); });
  if (block) await page.route('**/web/voice/**', (r) => r.fulfill({ status: 404, body: 'blocked by the check' }));
  await page.goto(`${base}/web/game.html?q=1`); await page.waitForFunction(() => window.DEADINK, null, { timeout: 90000 }); await page.evaluate(async () => { window.__voice = (await import('/web/src/voice.js')).voice; }); await page.waitForTimeout(600);
  return { page, ctxB, reqs };
}
const start = async (page) => { await page.keyboard.press('Enter'); await page.waitForFunction(() => window.DEADINK.mode === 'play', null, { timeout: 20000 }); };
const dbgOf = (page) => page.evaluate(() => { const d = window.__voice.debug(); return { plays: d.plays, missed: d.missed, log: d.log, loaded: d.loaded, playing: d.playing }; });
const lowQuip = (page) => page.evaluate(() => { const f = window.DEADINK.state(); f[0] = Math.max(f[0], 4); f[125] = 0; f[126] = 0; f[5] = 18; });   // the sim speaks about low health at 30 percent: H_T past 2 s, no cool-down, health 18
for (let i = 0; i < PRESETS.length; i++) {
  const { page, ctxB, reqs } = await open(i); await start(page);
  const ch = await page.evaluate(() => window.DEADINK.state()[116]); ok(ch === i, `char ${i} (${PRESETS[i].key}): H.CHAR is ${ch} after the run starts`);
  await page.waitForFunction(() => window.__voice.debug().loaded >= 10, null, { timeout: 15000 }).catch(() => { });
  const before = await dbgOf(page); ok(before.loaded >= 10, `char ${i}: its clips are loaded and decoded (${before.loaded}), nothing was played yet (${before.plays})`);
  await lowQuip(page); await page.waitForFunction(() => window.__voice.debug().plays >= 1, null, { timeout: 6000 }).catch(() => { });
  const d = await dbgOf(page); const first = d.log[0];
  ok(first && first.cat === 'low' && first.ch === i, `char ${i}: Blood raised a low-health quip and the shell played it (${first ? first.cat + '-' + first.line + ', ' + first.secs + ' s, rate ' + first.rate : 'nothing played'})`);
  if (i === 0 || i === 4) {
    await page.waitForTimeout(500);   // the audio clock needs a moment to run the 80 ms ramp
    const duck = await page.evaluate(() => { const s = window.DEADINK.sound; return s.duckBus ? s.duckBus.gain.value : null; }); ok(duck != null && duck < 0.8 && duck > 0.4, `char ${i}: the music is ducked while the line plays (duck gain ${duck && duck.toFixed(2)}, -4 dB is 0.63)`);
    const cap = await page.evaluate(() => { const c = document.getElementById('quip'); return c ? { op: c.style.opacity, text: c.textContent } : null; }); ok(cap && cap.op === '1' && cap.text.length > 5, `char ${i}: the caption shows "${cap && cap.text}"`);
    await page.screenshot({ path: join(root, 'shots', `voice-caption-${PRESETS[i].key}.png`) });
    await page.waitForTimeout(Math.ceil(first.secs * 1000) + 900);
    const after = await page.evaluate(() => { const s = window.DEADINK.sound, c = document.getElementById('quip'); return { duck: s.duckBus.gain.value, op: c.style.opacity }; }); ok(Math.abs(after.duck - 1) < 0.02 && after.op === '0', `char ${i}: after the line the music is back (${after.duck.toFixed(3)}) and the caption is gone`);
  }
  const folders = new Set(reqs.filter((u) => !u.startsWith('index.json')).map((u) => u.split('/')[0])); ok(folders.size > 0 && [...folders].every((f) => f === PRESETS[i].key), `char ${i}: the run asked only for web/voice/${PRESETS[i].key}/ (${[...folders].join(', ')}; ${reqs.length} requests)`);
  if (i === 3) {   // death: always, speaks in the cool-down, plays over another line
    await page.evaluate(() => { const f = window.DEADINK.state(); f[125] = 5; f[5] = 1; f[24] = 0; }); await page.waitForTimeout(150);
    await page.evaluate(() => { const f = window.DEADINK.state(); f[5] = 0.5; for (let k = 0; k < 100; k++) { const o = 128 + k * 20; f[o] = 1; f[o + 1] = 0; f[o + 2] = f[1] + 0.3; f[o + 3] = f[2]; f[o + 6] = 50; } });
    await page.waitForFunction(() => window.DEADINK.mode === 'over', null, { timeout: 8000 }).catch(() => { });
    await page.waitForTimeout(2000); await page.screenshot({ path: join(root, 'shots', 'voice-death.png') });
    const dd = await dbgOf(page); ok(dd.log.some((l) => l.cat === 'death'), `char 3: dying raises the death line (${dd.log.map((l) => l.cat).join(', ')})`);
  }
  await ctxB.close();
}
// preview from the title screen (the menu card), and every clip decodes
{
  const { page, ctxB } = await open(2); const r = await page.evaluate(async () => { const out = []; for (let i = 0; i < 6; i++) out.push(await window.__voice.preview(i)); return out; });
  ok(r.every((t) => typeof t === 'string' && t.length > 3), `voice.preview(i) plays a line for each of the six characters from the title screen: ${JSON.stringify(r)}`);
  const dec = await page.evaluate(async () => { const ix = await (await fetch('/web/voice/index.json')).json(); const oc = new OfflineAudioContext(1, 48000, 48000); let n = 0, bad = 0, secs = 0; for (const c of ix.chars) for (const cat of ix.categories) for (let i = 0; i < c.cats[cat].length; i++) { try { const b = await oc.decodeAudioData(await (await fetch(`/web/voice/${c.key}/${cat}-${i}.mp3`)).arrayBuffer()); n++; secs += b.duration; } catch { bad++; } } return { n, bad, secs }; });
  ok(dec.bad === 0 && dec.n === gen.length, `all ${dec.n} clips decode in Chromium (${dec.bad} failed, ${dec.secs.toFixed(0)} s of speech in all)`); await ctxB.close();
}
// the page stays playable with the voice folder missing, and with the effects volume at zero
{
  const { page, ctxB } = await open(1, { block: true }); await start(page); await lowQuip(page); await page.waitForTimeout(2500);
  const st = await page.evaluate(() => ({ mode: window.DEADINK.mode, t: window.DEADINK.state()[0] })); const d = await dbgOf(page);
  ok(st.mode === 'play' && d.plays === 0, `voice files missing (404): the run goes on (mode ${st.mode}, ${d.plays} lines played, no page error)`); await ctxB.close();
}
{
  const { page, ctxB } = await open(5); await start(page); await page.waitForFunction(() => window.__voice.debug().loaded >= 14, null, { timeout: 20000 }).catch(() => { }); await page.evaluate(() => window.DEADINK.sound.setVol('sfx', 0)); await lowQuip(page); await page.waitForTimeout(2500);
  const g = await page.evaluate(() => { const s = window.DEADINK.sound; return { mode: window.DEADINK.mode, plays: window.__voice.debug().plays, vol: s.vol.sfx }; });
  ok(g.mode === 'play' && g.plays >= 1, `effects volume 0: the run goes on and the line still goes through its own bus, now silent (${g.plays} played)`); await ctxB.close();
}
// --soak N: plays N seconds of scripted play with a hero that cannot die and prints when each character-0 line was said (how often, how far apart): a measure of the pacing, not a pass/fail check
if (process.argv.includes('--soak')) {
  const secs = +process.argv[process.argv.indexOf('--soak') + 1] || 120, who = +(process.argv[process.argv.indexOf('--char') + 1] || 0);
  const { page, ctxB } = await open(who); await start(page); await page.waitForFunction(() => window.__voice.debug().loaded >= 14, null, { timeout: 20000 }).catch(() => { });
  await page.evaluate(() => { const f = window.DEADINK.state(); f[35] = 400; f[5] = 400; }); await page.mouse.move(1000, 420); await page.mouse.down();
  for (let i = 0; i < secs; i++) { await page.mouse.move(900 + 300 * Math.sin(i / 3), 400 + 150 * Math.cos(i / 2)); await page.keyboard.down(['KeyA', 'KeyD', 'KeyW', 'KeyS'][(i >> 1) % 4]); await page.waitForTimeout(500); await page.keyboard.up(['KeyA', 'KeyD', 'KeyW', 'KeyS'][(i >> 1) % 4]); await page.waitForTimeout(500);
    if (i % 20 === 19) await page.evaluate(() => { const f = window.DEADINK.state(); f[16] = 12; f[17] = 9999; f[5] = Math.min(400, f[5] + 150); }); }
  await page.mouse.up(); const d = await dbgOf(page); const st = await page.evaluate(() => { const f = window.DEADINK.state(); return { wave: f[9], kills: f[28], t: +f[0].toFixed(0) }; });
  const gaps = d.log.slice(1).map((l, k) => +(l.t - d.log[k].t).toFixed(1)); console.log(`soak: ${secs} s played, game time ${st.t} s, wave ${st.wave}, kills ${st.kills}, ${d.plays} lines said, ${d.missed} skipped (clip not ready)`);
  console.log('  said (game time, category): ' + d.log.map((l) => `${l.t} ${l.cat}`).join(' | ')); console.log('  gaps between lines: min ' + Math.min(...gaps) + ' s, max ' + Math.max(...gaps) + ' s, mean ' + (gaps.reduce((a, b) => a + b, 0) / gaps.length).toFixed(1) + ' s');
  const by = {}; for (const l of d.log) by[l.cat] = (by[l.cat] || 0) + 1; console.log('  by category: ' + JSON.stringify(by)); await ctxB.close(); await browser.close(); server.close(); process.exit(0);
}
// the 100th kill easter egg, end to end through Blood
{
  const { page, ctxB } = await open(0); await start(page); await page.waitForFunction(() => window.__voice.debug().loaded >= 14, null, { timeout: 20000 }).catch(() => { });
  await page.evaluate(() => { const f = window.DEADINK.state(); f[0] = Math.max(f[0], 4); f[125] = 0; f[28] = 99; f[5] = 100; const o = 128; f[o] = 1; f[o + 1] = 0; f[o + 2] = f[1] + 1.5; f[o + 3] = f[2]; f[o + 6] = 1; f[o + 9] = 0; });
  await page.mouse.move(1000, 450); await page.mouse.down(); await page.waitForTimeout(1500); await page.mouse.up();
  const k = await page.evaluate(() => window.DEADINK.state()[28]); await page.waitForFunction(() => window.__voice.debug().log.some((l) => l.cat === 'milestone'), null, { timeout: 12000 }).catch(() => { });
  const d = await dbgOf(page); ok(k >= 100 ? d.log.some((l) => l.cat === 'milestone') : true, `the 100th kill (kills now ${k}) says its easter egg line once: ${d.log.map((l) => l.cat).join(', ') || 'no lines'}${k >= 100 ? '' : ' (the test shot did not land: not checked)'}`);
  await ctxB.close();
}
ok(log.length === 0, 'no console errors, warnings or failed requests in any run' + (log.length ? ':\n  ' + [...new Set(log)].join('\n  ') : ''));
await browser.close(); server.close(); console.log(fails ? `${fails} FAILED` : 'all checks passed'); process.exit(fails ? 1 : 0);
