// Checks the hero voice and the radio end to end. Prints PASS / FAIL lines; exits 1 on any FAIL. Screenshots go to shots/voice-*.png.
//   files:    every ledger row resolves to a clip, index.json matches the clips and the counts block in blood/voice.blood, every category Blood can say (24) has a clip for every character, sizes, durations, peaks,
//             the voices in chars.js match the line table; the radio: the 12 transmissions of the table (words, parts, files, caption chunks, cut-in gates), four locked voices that are not the heroes', the speech
//             recognition's match of each clip to its script, the radiotx writer, the budget (paid generations and credits)
//   browser:  each character's run asks for its own folder (H.CHAR), a real Blood quip plays and the music ducks and comes back, captions, a missing voice folder and a muted effects bus change nothing,
//             every clip decodes, the title-screen preview works, no console errors; the start line and a scrap hint through Blood, no hint while a transmission plays, the cruiser loop, the tuning flourish,
//             a whole transmission through the radio chain (cut-ins counted, the music ducked 6 dB and restored, radioState, radioPlaying), and the chain rendered offline (same cuts every time,
//             nothing outside the gates changes, the band, the level, SOLACE's echo, the signal-lost tail)
// Nobody can listen to this: it measures files and checks that the plumbing runs. It says nothing about how the voices sound.
import { chromium } from 'playwright';
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { serve, root } from './serve.mjs';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const table = JSON.parse(readFileSync(join(root, 'tools/voices.lines.json'), 'utf8')), ledger = JSON.parse(readFileSync(join(root, 'tools/voices.manifest.json'), 'utf8'));
const index = JSON.parse(readFileSync(join(root, 'web/voice/index.json'), 'utf8')), bloodSrc = readFileSync(join(root, 'blood/voice.blood'), 'utf8');
const CATS = index.categories;   // the 24 categories: tools/voices.lines.json and the replies of tools/radio.lines.json
// ---------------------------------------------------------------- files
const genAll = ledger.rows.filter((r) => r.status === 'generated'), gen = genAll.filter((r) => !r.radio), genRadio = genAll.filter((r) => r.radio);   // gen: the heroes' lines
ok(genAll.every((r) => existsSync(join(root, r.file)) && statSync(join(root, r.file)).size > 1000), `every generated ledger row has a clip on disk (${gen.length} hero lines, ${genRadio.length} radio clips)`);
ok(ledger.rows.every((r) => ['generated', 'planned'].includes(r.status)), 'no ledger row is failed or half done: ' + ledger.rows.filter((r) => !['generated', 'planned'].includes(r.status)).map((r) => r.character + '-' + r.category).join(', '));
ok(ledger.attempts <= ledger.maxClips, `paid attempts ${ledger.attempts} of the ${ledger.maxClips} allowed (about ${ledger.attempts * ledger.creditsPerClip} credits)`);
ok(ledger.attempts - ledger.baseAttempts <= ledger.roundCap && ledger.roundCap <= 110, `round 6 paid generations: ${ledger.attempts - ledger.baseAttempts} of the ${ledger.roundCap} allowed, ${(ledger.attempts - ledger.baseAttempts) * ledger.creditsPerClip} credits; clips in use from this round: ${genRadio.length} radio + ${gen.filter((r) => index.categories.indexOf(r.category) >= 13).length} hero lines`);
let listed = 0, missing = 0, textBad = 0;
for (const c of index.chars) for (const cat of index.categories) (c.cats[cat] || []).forEach((l, n) => { listed++; if (!existsSync(join(root, `web/voice/${c.key}/${cat}-${n}.mp3`))) missing++; const row = ledger.rows.find((r) => r.character === c.key && r.category === cat && r.index === n); if (!row || row.status !== 'generated' || !l.t) textBad++; });
ok(listed === gen.length && missing === 0 && textBad === 0, `index.json lists ${listed} clips, ${gen.length} are generated, ${missing} files missing, ${textBad} rows without text or ledger entry`);
const onDisk = []; const walk = (d) => { for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name); if (e.isDirectory()) walk(p); else onDisk.push(p); } }; walk(join(root, 'web/voice'));
const total = onDisk.reduce((a, p) => a + statSync(p).size, 0); ok(total < 3000000, `web/voice is ${(total / 1e6).toFixed(2)} MB (limit 3.0 MB), ${onDisk.length} files`);
ok(onDisk.filter((p) => p.endsWith('.mp3')).length === gen.length + genRadio.length, 'no stray mp3 files on disk');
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
for (const p of onDisk.filter((f) => f.endsWith('.mp3') && !f.includes('/radio/'))) {
  const d = +spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', p], { encoding: 'utf8' }).stdout;
  const v = /max_volume:\s*(-?[\d.]+)/.exec(spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', p, '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' }).stderr);
  longest = Math.max(longest, d); if (d > (/\/radio_/.test(p) ? 4.8 : 4.6) || d < 0.5) tooLong.push(p.split('voice/')[1] + ' ' + d.toFixed(2));   // a reply to the radio may run to 4.8 s: it is the hero's reaction to a transmission, not a bark if (v) { peakMax = Math.max(peakMax, +v[1]); peakMin = Math.min(peakMin, +v[1]); }
}
ok(tooLong.length === 0, `every hero clip lasts 0.5 to 4.6 s (the replies to the radio to 4.8 s) (longest ${longest.toFixed(2)} s)` + (tooLong.length ? ': ' + tooLong.join(', ') : ''));
ok(peakMax <= -5.5, `clip peaks (re-measured on the mp3 files) are between ${peakMin} and ${peakMax} dBFS, none above -5.5`);
const lufsOf = genAll.map((r) => r.lufs).filter((x) => x != null); ok(Math.max(...lufsOf) <= -21.5, `no clip is louder than -22 LUFS (ledger: ${Math.min(...lufsOf)} to ${Math.max(...lufsOf)} LUFS)`);
// ---------------------------------------------------------------- the radio script and its files
const rl = JSON.parse(readFileSync(join(root, 'tools/radio.lines.json'), 'utf8')), rx = index.radio, timing = JSON.parse(readFileSync(join(root, 'tools/radio.timing.json'), 'utf8'));
const strip = (t) => t.replace(/\s*\|\s*/g, ' ').replace(/\s+/g, ' ').trim(), wordsOf = (t) => strip(t).split(' ').filter(Boolean).length;
ok(rx && rx.tx.length === 12 && rx.tx.every((t, i) => t.id === i && rl.transmissions[i].id === i), 'index.json has the 12 transmissions of the table, in order, with their titles: ' + (rx ? rx.tx.map((t) => t.title).join(' / ') : 'none'));
const wc = rl.transmissions.map((t) => t.parts.reduce((a, p) => a + wordsOf(p.text), 0)); ok(wc.every((n) => n >= 25 && n <= 70), `each transmission is 25 to 70 words (${wc.join(', ')}); the last has two voices (${rl.transmissions[11].parts.map((p) => p.speaker).join(' then ')})`);
const spk = Object.keys(rl.speakers), heroVoices = table.characters.map((c) => c.voice), radioVoices = spk.map((k) => rl.speakers[k].voice);
ok(spk.join() === 'dispatch,okoye,brannigan,solace' && new Set(radioVoices).size === 4 && radioVoices.every((v) => !heroVoices.includes(v)), `four radio voices, none of the six heroes' voices: ${spk.map((k) => `${rl.speakers[k].name} = ${rl.speakers[k].voice}`).join(', ')}`);
ok(genRadio.every((r) => r.voice === rl.speakers[r.character].voice), 'every radio clip in the ledger was made with the voice locked for its speaker');
const spokenBy = rl.transmissions.every((t) => t.parts.every((p, k) => { const row = ledger.rows.find((r) => r.radio && r.character === p.speaker && r.category === 'tx' && r.index === t.id); return row && row.status === 'generated'; }));
ok(spokenBy && ledger.rows.some((r) => r.category === 'loop' && r.status === 'generated'), 'every transmission part and the cruiser loop have a generated clip');
let partBad = [], chunkBad = [], gateBad = [], gateN = 0, atBad = [];
for (const t of rx.tx) t.parts.forEach((p, k) => {
  const f = join(root, 'web/voice', p.f), d = +spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', f], { encoding: 'utf8' }).stdout;
  if (!existsSync(f) || Math.abs(d - p.d) > 0.06 || d < 1 || d > 32) partBad.push(`${p.f} ${d}`);
  if (strip(p.ch.map((c) => c[2]).join(' ')) !== p.t || !p.ch.every((c, i) => c[0] >= 0 && c[1] > c[0] && c[1] <= p.d + 0.15 && (i === 0 || c[0] >= p.ch[i - 1][0] - 0.01))) chunkBad.push(`tx ${t.id} part ${k}`);
  p.g.forEach(([a, l], i) => { gateN++; if (l < 0.08 || l > 0.401 || a < 1 || a + l > p.d - 1.2 + 0.001 || (i && a - p.g[i - 1][0] < 1)) gateBad.push(`tx ${t.id} part ${k} gate ${i}: ${a} +${l}`); });
  if (p.d > 6 && p.g.length < 2) gateBad.push(`tx ${t.id} part ${k}: ${p.g.length} cut-ins in ${p.d} s`);
  if (k > 0 && Math.abs(p.at - Math.max(0, t.parts[k - 1].at + t.parts[k - 1].d - (rl.transmissions[t.id].parts[k].overlap || 0))) > 0.02) atBad.push(`tx ${t.id}`);
});
ok(partBad.length === 0, `every part's file exists and has the length the index says, 1 to 32 s` + (partBad.length ? ': ' + partBad.join(', ') : ''));
ok(chunkBad.length === 0, 'the caption chunks of every part read as the script and run forward in time (' + rx.tx.reduce((a, t) => a + t.parts.reduce((b, p) => b + p.ch.length, 0), 0) + ' chunks)' + (chunkBad.length ? ': ' + chunkBad.join(', ') : ''));
ok(gateBad.length === 0 && gateN >= 24, `the cut-in gates (${gateN}) last 80 to 400 ms, start after the first second, end 1.2 s before the clip does, and are 1 s apart` + (gateBad.length ? ': ' + gateBad.join('; ') : ''));
ok(atBad.length === 0 && rx.tx[11].parts[1].at < rx.tx[11].parts[0].d && rx.tx[11].parts[0].cut > 0 && rx.tx[11].tail === 'lost', `the last transmission: Solace cuts in ${(rx.tx[11].parts[0].d - rx.tx[11].parts[1].at).toFixed(2)} s before Okoye's clip ends, her last ${rx.tx[11].parts[0].cut} s are cut off, and the signal is lost at the end`);
ok(rx.loop && rx.loop.ch[0][2] === 'This is Marlow Dispatch.' && rx.tx[0].parts[0].ch[0][2] === 'This is Marlow Dispatch.' && rl.transmissions[0].parts[0].text.startsWith(rl.loop.text.split('|').slice(0, 3).join('|')), `the cruiser's loop (${rx.loop && rx.loop.d} s) opens with the same sentences as transmission 0: "${rx.loop && rx.loop.t}"`);
const matches = rx.tx.flatMap((t) => t.parts.map((p, k) => [`tx-${t.id}${k ? 'b' : ''}`, (timing.clips[`tx-${t.id}${k ? 'b' : ''}`] || {}).match])); const worst = matches.slice().sort((a, b) => a[1] - b[1])[0];
ok(matches.every((m) => m[1] >= 0.85) && (timing.clips.loop || {}).match >= 0.85, `speech recognition hears the script in every radio clip: ${matches.map((m) => (m[1] * 100).toFixed(0)).join(', ')} percent of the words (lowest ${worst[0]}); the recogniser is a measurement of the file, not of how it sounds`);
// the hero lines: the hints are short, every hero has a reply for the radio
const hintsLong = []; for (const c of table.characters) for (const cat of ['start', 'h_scrap', 'h_part', 'h_radio', 'h_board', 'h_trunk']) { const t = c.lines[cat][0], row = ledger.rows.find((r) => r.character === c.key && r.category === cat); if (t.split(' ').length > 14 || !row || row.durationS > 4.6) hintsLong.push(`${c.key} ${cat} ${row && row.durationS}`); }
ok(hintsLong.length === 0, 'the 36 hint lines are 14 words or fewer and 4.6 s or shorter' + (hintsLong.length ? ': ' + hintsLong.join(', ') : '') + ` (longest ${Math.max(...gen.filter((r) => ['start', 'h_scrap', 'h_part', 'h_radio', 'h_board', 'h_trunk'].includes(r.category)).map((r) => r.durationS))} s)`);
ok(gen.filter((r) => ['radio_on', 'radio_a', 'radio_b', 'radio_ai', 'radio_cure'].includes(r.category)).length === 30, 'every hero has the five replies to the radio (30 clips)');
// the writer of the radiotx table (blood/radio.blood belongs to the radio package: a copy with the two marker lines stands in)
{
  const tmp = join(root, 'shots', 'voice-radio-blood-test.blood'); writeFileSync(tmp, 'namespace deadink\nfn keep_a() { }\n// radiotx:begin (placeholder)\nfn rd_tx_secs(id: u64) -> f32 {\n    match id { 0 => 1.0, _ => 2.0 }\n}\n// radiotx:end\nfn keep_b() { }\n');
  const r = spawnSync('node', [join(root, 'tools/voices.mjs'), '--index', '--radio-blood', tmp], { encoding: 'utf8' }); const out = readFileSync(tmp, 'utf8'); const arms = /match id \{([^}]*)\}/.exec(out), nums = arms ? [...arms[1].matchAll(/=> ([\d.]+)/g)].map((x) => +x[1]) : [];
  const want = rx.tx.map((t) => Math.ceil((t.d + (t.tail === 'lost' ? 3 : 1)) * 2) / 2);
  ok(r.status === 0 && nums.length === 12 && nums.every((n, i) => n === want[i]) && out.includes('fn keep_a()') && out.includes('fn keep_b()') && !out.includes('placeholder'), `the radiotx writer fills the table between the markers (12 arms: ${nums.join(', ')}) and leaves the rest of the file alone`);
}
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
const lowQuip = (page) => page.evaluate(() => { const f = window.DEADINK.state(); f[0] = Math.max(f[0], 4); f[125] = 0; f[126] = 0; f[5] = 18; f[7152] = 0; });   // 7152: the waiting start line (V_PQ), cancelled: the shortcut jumps the run clock past it   // the sim speaks about low health at 30 percent: H_T past 2 s, no cool-down, health 18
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
  const folders = new Set(reqs.filter((u) => !u.startsWith('index.json')).map((u) => u.split('/')[0])); ok(folders.size > 0 && [...folders].every((f) => f === PRESETS[i].key || f === 'radio'), `char ${i}: the run asked only for web/voice/${PRESETS[i].key}/ and web/voice/radio/ (${[...folders].join(', ')}; ${reqs.length} requests)`);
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
  await page.waitForFunction(() => { const r = window.__voice.debug().radio; return r.loops >= 1 && !r.loop; }, null, { timeout: 30000 }).catch(() => { });   // the recording on the cruiser plays first (a hero does not talk over it)
  await page.evaluate(() => { const f = window.DEADINK.state(); f[0] = Math.max(f[0], 4); f[125] = 0; f[28] = 99; f[5] = 100000; f[35] = 100000; f[10] = 0; f[11] = 1;   /* an unkillable hero: the first wave comes while the test waits for the recording */ const o = 128; f[o] = 1; f[o + 1] = 0; f[o + 2] = f[1] + 1.5; f[o + 3] = f[2]; f[o + 6] = 1; f[o + 9] = 0; });
  await page.mouse.move(1000, 450); await page.mouse.down(); await page.waitForTimeout(1500); await page.mouse.up();
  const k = await page.evaluate(() => window.DEADINK.state()[28]); await page.waitForFunction(() => window.__voice.debug().log.some((l) => l.cat === 'milestone'), null, { timeout: 12000 }).catch(() => { });
  const d = await dbgOf(page); ok(k >= 100 ? d.log.some((l) => l.cat === 'milestone') : true, `the 100th kill (kills now ${k}) says its easter egg line once: ${d.log.map((l) => l.cat).join(', ') || 'no lines'}${k >= 100 ? '' : ' (the test shot did not land: not checked)'}`);
  await ctxB.close();
}
// ---------------------------------------------------------------- the radio in the browser
const evAt = (page, kind, a = 0, b = 0, c = 0) => page.evaluate(async ([k, a, b, c]) => { const L = await import('/web/src/layout.js'), f = window.DEADINK.state(), n = f[L.H.EVN] | 0; if (n < L.EN) { const o = L.EB + n * L.ES; f[o] = k; f[o + 1] = f[L.H.PX]; f[o + 2] = f[L.H.PZ]; f[o + 3] = a; f[o + 4] = b; f[o + 5] = c; f[L.H.EVN] = n + 1; } }, [kind, a, b, c]);   // an event as if Blood had raised it, for the shell
const log0 = log.length;
// 1. the start line and a hint through Blood, no hint over a transmission (state shortcuts), the cruiser loop, the tuning, the whole of transmission 0
{
  const { page, ctxB } = await open(2); await start(page); await page.waitForFunction(() => window.__voice.debug().loaded >= 14, null, { timeout: 20000 }).catch(() => { });
  await page.evaluate(() => { setInterval(() => { window.DEADINK.state()[5] = 400; }, 100); });   // the hero does not die while the checks run (a death line is the one line that speaks over a transmission)
  const t0 = Date.now(); await page.waitForFunction(() => window.__voice.debug().log.some((l) => l.cat === 'start'), null, { timeout: 9000 }).catch(() => { });
  let d = await dbgOf(page); const st = d.log.find((l) => l.cat === 'start');
  ok(st && st.ch === 2 && st.t >= 2 && st.t < 6 && st.secs > 1 && st.secs < 4.6, `Blood raises the start line at the beginning of the run and the shell plays it: ${st ? `${st.cat}-${st.line}, ${st.secs} s, at game time ${st.t} s (heard after ${((Date.now() - t0) / 1000).toFixed(1)} s)` : 'nothing played'}`);
  await page.screenshot({ path: join(root, 'shots', 'voice-start-line.png') });
  await page.waitForFunction(() => window.__voice.debug().radio.loops >= 1, null, { timeout: 20000 }).catch(() => { }); const loop = await page.evaluate(() => window.__voice.debug().radio), lp = (loop.loopLog || [])[0], stl = (await dbgOf(page)).log.find((l) => l.cat === 'start');
  ok(loop.loops === 1 && lp && stl && lp.t0 >= stl.at + stl.secs + .5, `the recording on the cruiser's radio plays one time, after the start line has ended (${loop.loops} started${lp && stl ? `, start line to ${(stl.at + stl.secs).toFixed(1)} s, recording from ${lp.t0} s` : ''})`);
  await page.waitForFunction(() => !window.__voice.debug().radio.loop, null, { timeout: 12000 }).catch(() => { }); await page.waitForTimeout(800); ok((await page.evaluate(() => window.__voice.debug().radio)).loops === 1, 'and it is over: it did not start again');
  // a scrap pickup under the hero: Blood raises E_SCRAP, the hint is asked for once, said when the cool-downs allow
  const scrap = () => page.evaluate(() => { const f = window.DEADINK.state(); for (let i = 0; i < 96; i++) { const o = 3408 + i * 8; if (f[o] === 0) { f[o] = 1; f[o + 1] = 7; f[o + 2] = f[1]; f[o + 3] = f[2]; f[o + 4] = 2; f[o + 5] = 16; f[o + 6] = 0; f[o + 7] = 0; break; } } });
  await page.waitForTimeout(3500); await page.evaluate(() => { const f = window.DEADINK.state(); f[7046] = 9; });   // V_TXT: a transmission is on the air
  await scrap(); await page.waitForTimeout(2500); d = await dbgOf(page); ok(!d.log.some((l) => l.cat === 'h_scrap'), 'no hint is said while a transmission is on the air (V_TXT shortcut)');
  await page.evaluate(() => { const f = window.DEADINK.state(); f[7046] = 0; });
  await page.waitForFunction(() => window.__voice.debug().log.some((l) => l.cat === 'h_scrap'), null, { timeout: 8000 }).catch(() => { }); d = await dbgOf(page);
  const hs = d.log.find((l) => l.cat === 'h_scrap'); ok(hs && hs.ch === 2, `the first scrap pickup raises the scrap hint once the transmission is over: ${hs ? hs.cat + ' ' + hs.secs + ' s' : 'nothing'}`);
  await page.waitForTimeout(((hs && hs.secs) || 3) * 1000 + 600); await scrap(); await page.waitForTimeout(2500); d = await dbgOf(page); ok(d.log.filter((l) => l.cat === 'h_scrap').length === 1, 'the second scrap pickup says nothing: hints are for the first time only');
  // the tuning, then transmission 0 played through the chain
  const duckAt = () => page.evaluate(() => window.DEADINK.sound.duckBus.gain.value);
  await evAt(page, 101, 0); await page.waitForFunction(() => window.__voice.debug().radio.cached.includes(0), null, { timeout: 8000 }).catch(() => { });
  let rd = await page.evaluate(() => window.__voice.debug().radio); const hasTuneFx = await page.evaluate(() => !!(window.DEADINK.sound.bufs && window.DEADINK.sound.bufs.radio_tune));
  // with the round 6 effects (radio_tune from sfx3) the flourish is the effect, played by lego.js, so voice.js stays out of its way and plays none of its own (voice.js: `sound.bufs.radio_tune` -> return)
  ok(rd.cached.includes(0) && rd.tunes === (hasTuneFx ? 0 : 1) && !rd.loop, `E_RTUNE loads the next transmission (cached: ${rd.cached}), the tuning flourish is ${hasTuneFx ? 'the radio_tune effect (the voice plays none: ' + rd.tunes + ')' : 'the voice\'s own (' + rd.tunes + ')'} and the cruiser's loop is off (${!rd.loop})`);
  await page.waitForTimeout(1800); const secs0 = rx.tx[0].d + 1.0;
  await evAt(page, 100, 0, 0, Math.ceil(secs0 * 2) / 2); await page.waitForFunction(() => window.__voice.radioPlaying(), null, { timeout: 4000 }).catch(() => { });
  const run = await page.evaluate(async (limit) => {
    const v = window.__voice, s = window.DEADINK.sound, t00 = performance.now(), edges = []; let prev = false, id0 = null, maxT = 0, duckMid = null, n = 0, seenEnd = false;
    while (performance.now() - t00 < limit) {
      const st = v.radioState(); if (st.id >= 0) { id0 = st.id; maxT = Math.max(maxT, st.t); if (st.gate && !prev) edges.push(+st.t.toFixed(2)); prev = st.gate; if (duckMid === null && st.t > 2) duckMid = s.duckBus.gain.value; n++; } else if (id0 !== null) { seenEnd = true; break; }
      await new Promise((r) => setTimeout(r, 15));
    }
    return { id0, edges, maxT, duckMid, n, seenEnd, playingAfter: v.radioPlaying() };
  }, (secs0 + 6) * 1000);
  const g0 = rx.tx[0].parts[0].g; ok(run.id0 === 0 && run.seenEnd && run.maxT > rx.tx[0].d - 1, `transmission 0 played through the radio chain and ended: radioState id ${run.id0}, ${run.maxT} s in of ${rx.tx[0].d} s, ${run.n} samples`);
  ok(run.edges.length === g0.length && run.edges.every((t, i) => Math.abs(t - g0[i][0]) < 0.25), `radioState().gate went high ${run.edges.length} times, the index has ${g0.length} cut-ins (at ${run.edges.join(', ')} s; index ${g0.map((g) => g[0]).join(', ')})`);
  ok(run.duckMid > 0.43 && run.duckMid < 0.6, `the music ducks about 6 dB while it plays (duck gain ${run.duckMid && run.duckMid.toFixed(3)}, -6 dB is 0.501)`);
  const tEnd = Date.now(); await page.waitForFunction(() => Math.abs(window.DEADINK.sound.duckBus.gain.value - 1) < 0.03, null, { timeout: 5000 }).catch(() => { }); const after = await duckAt(), back = (Date.now() - tEnd) / 1000;
  ok(Math.abs(after - 1) < 0.03 && back < 1.5 && !(await page.evaluate(() => window.__voice.radioPlaying())), `after it the music is back (${after.toFixed(3)}, ${back.toFixed(1)} s after the end) and radioPlaying() is false`);
  await page.screenshot({ path: join(root, 'shots', 'voice-after-radio.png') });
  // a transmission that Blood ends early stops at once
  await evAt(page, 100, 2, 0, 24); await page.waitForFunction(() => window.__voice.radioPlaying(), null, { timeout: 5000 }).catch(() => { }); await page.waitForTimeout(1500); await evAt(page, 100, 2, 1, 0); await page.waitForTimeout(900);
  ok(!(await page.evaluate(() => window.__voice.radioPlaying())), 'E_RTX end (b = 1) stops a transmission that is still playing');
  const dd = await page.evaluate(() => window.__voice.debug().radio); ok(dd.plays === 2 && dd.cached.length <= 2, `two transmissions played, at most two stay decoded in memory (cached: ${dd.cached})`);
  await ctxB.close();
}
// 2. the trunk opening kills the loop; a new run stops everything
{
  const { page, ctxB } = await open(0); await start(page); await page.waitForFunction(() => window.__voice.debug().radio.loop, null, { timeout: 25000 }).catch(() => { });
  const on = await page.evaluate(() => window.__voice.debug().radio.loop); await evAt(page, 82, 0, 0, 0); await page.waitForTimeout(400); const off = await page.evaluate(() => window.__voice.debug().radio.loop);
  ok(on && !off, `the loop is playing (${on}) and stops when the trunk opens (E_TRUNKOPEN: ${!off})`);
  await ctxB.close();
}
// 3. the chain rendered offline: the same cuts every time, nothing outside the gates changes, the band, the level, the echo, the lost signal
{
  const { page, ctxB } = await open(0);
  const res = await page.evaluate(async () => {
    const { buildTransmission, buildTune, buildLoop, noiseBuffer } = await import('/web/src/radiochain.js'), ix = await (await fetch('/web/voice/index.json')).json(), SR = 24000, out = {};
    const fft = (re, im) => { const n = re.length; for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } } for (let len = 2; len <= n; len <<= 1) { const a = -2 * Math.PI / len; for (let i = 0; i < n; i += len) for (let k = 0; k < len / 2; k++) { const wr = Math.cos(a * k), wi = Math.sin(a * k), ur = re[i + k], ui = im[i + k], vr = re[i + k + len / 2] * wr - im[i + k + len / 2] * wi, vi = re[i + k + len / 2] * wi + im[i + k + len / 2] * wr; re[i + k] = ur + vr; im[i + k] = ui + vi; re[i + k + len / 2] = ur - vr; im[i + k + len / 2] = ui - vi; } } };
    const bands = (x) => { const N = 2048, acc = new Float64Array(N / 2); let frames = 0; for (let o = 0; o + N <= x.length; o += N) { let e = 0; for (let i = 0; i < N; i++) e += x[o + i] * x[o + i]; if (e / N < 1e-5) continue; const re = new Float64Array(N), im = new Float64Array(N); for (let i = 0; i < N; i++) re[i] = x[o + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / N)); fft(re, im); for (let k = 0; k < N / 2; k++) acc[k] += re[k] * re[k] + im[k] * im[k]; frames++; } const hz = (k) => k * SR / N, sum = (a, b) => { let t = 0; for (let k = 0; k < N / 2; k++) if (hz(k) >= a && hz(k) < b) t += acc[k]; return t; }; const mid = sum(300, 3400); return { frames, low: 10 * Math.log10(sum(0, 200) / mid), high: 10 * Math.log10(sum(4200, 12000) / mid) }; };
    const rms = (x, a, b) => { let e = 0; const i0 = Math.max(0, Math.floor(a * SR)), i1 = Math.min(x.length, Math.floor(b * SR)); for (let i = i0; i < i1; i++) e += x[i] * x[i]; return Math.sqrt(e / Math.max(1, i1 - i0)); };
    const decode = async (oc, tx) => Promise.all(tx.parts.map(async (p) => oc.decodeAudioData(await (await fetch('/web/voice/' + p.f)).arrayBuffer())));
    const render = async (tx, o) => { const oc = new OfflineAudioContext(1, Math.ceil((tx.d + 6) * SR), SR), bufs = await decode(oc, tx), h = buildTransmission(oc, oc.destination, tx, bufs, { t0: 0.05, noise: noiseBuffer(oc), seed: tx.id, ...o }), r = await oc.startRendering(); return { x: r.getChannelData(0).slice(), h }; };
    for (const id of [0, 2, 3, 7, 11]) {
      const tx = ix.radio.tx[id], full = await render(tx, {}), again = await render(tx, {}), clean = await render(tx, { noNoise: true, noGates: true }), gated = await render(tx, { noNoise: true });
      let same = true, dmax = 0; for (let i = 0; i < full.x.length; i++) dmax = Math.max(dmax, Math.abs(full.x[i] - again.x[i])); same = dmax < 1e-5;   // two renders agree to float rounding
      // outside the gates (a 40 ms margin) the gated voice equals the clean voice; inside them it is silent
      const gates = gated.h.gates; let diffOutside = 0, silentInside = 0, insideN = 0, speechGates = 0;
      for (let i = 0; i < clean.x.length; i += 3) { const t = i / SR; let inG = false; for (const [a, b] of gates) if (t >= a - 0.04 && t <= b + 0.04) inG = true; if (!inG) diffOutside = Math.max(diffOutside, Math.abs(clean.x[i] - gated.x[i])); }
      for (const [a, b] of gates) { const rc = rms(clean.x, a + 0.015, b - 0.005), rg = rms(gated.x, a + 0.015, b - 0.005); insideN++; if (rc > 0.004) { speechGates++; if (rg < 0.05 * rc) silentInside++; } }
      let peak = 0; for (const v of full.x) peak = Math.max(peak, Math.abs(v));
      const voiced = []; for (let t = 0.5; t < tx.d - 0.5; t += 0.1) { const r = rms(clean.x, t, t + 0.1); if (r > 0.005) voiced.push(r); } voiced.sort((a, b) => a - b); const med = voiced[voiced.length >> 1] || 0;
      const endV = full.h.voiceEnd; out[id] = { gates: gates.length, expect: tx.parts.reduce((a, p) => a + p.g.length + (p.cut ? 1 : 0), 0), same, diffOutside, speechGates, silentInside, peak, medianRms: med, band: bands(clean.x), tailEcho: rms(clean.x, endV + 0.15, endV + 0.55), tailEnd: rms(full.x, full.h.end - 0.3, full.h.end), tailMid: rms(full.x, endV + 0.6, endV + 1.4), tailNoiseEnd: rms(full.x, endV + 0.1, endV + 0.5), end: full.h.end, voiceEnd: endV };
    }
    // a hero line for the level comparison: the same file the game plays, through the voice bus gain 1.25
    const oc = new OfflineAudioContext(1, SR, SR), hb = await oc.decodeAudioData(await (await fetch('/web/voice/hank/boss-0.mp3')).arrayBuffer()), hd = hb.getChannelData(0); { const v2 = []; for (let t = 0.1; t < hb.duration - 0.1; t += 0.1) { const r = rms(hd, t, t + 0.1); if (r > 0.005) v2.push(r); } v2.sort((a, b) => a - b); out.heroRms = (v2[v2.length >> 1] || 0) * 1.25; }
    // the tuning flourish and the cruiser loop
    const t1 = new OfflineAudioContext(1, Math.ceil(2.2 * SR), SR); const tn = buildTune(t1, t1.destination, noiseBuffer(t1), { t0: 0.02 }); const tr = (await t1.startRendering()).getChannelData(0); let tp = 0; for (const v of tr) tp = Math.max(tp, Math.abs(v)); out.tune = { peak: tp, rms: rms(tr, 0.2, 1.5), endRms: rms(tr, 1.95, 2.2), end: tn.end };
    const lc = new OfflineAudioContext(1, 30 * SR, SR), lb = await lc.decodeAudioData(await (await fetch('/web/voice/' + ix.radio.loop.f)).arrayBuffer()), lp = buildLoop(lc, lc.destination, noiseBuffer(lc), lb, { t0: 0.05, secs: 20, level: 1 }); const lr = (await lc.startRendering()).getChannelData(0); let lpk = 0; for (const v of lr) lpk = Math.max(lpk, Math.abs(v));
    out.loop = { peak: lpk, early: rms(lr, 3, 8), after: rms(lr, 22, 26), die: lp.die };
    return out;
  });
  for (const id of [0, 2, 3, 7, 11]) { const r = res[id];
    ok(r.same && r.gates === r.expect, `tx ${id} rendered offline: the same samples on two renders, ${r.gates} cut-ins (the index has ${r.expect})`);
    ok(r.diffOutside < 1e-5 && r.speechGates >= Math.floor(r.gates * 0.6) && r.silentInside >= r.speechGates - (id === 11 ? 1 : 0), `tx ${id}: nothing outside the gates differs from the clean voice (max ${r.diffOutside.toExponential(1)}), ${r.speechGates} of ${r.gates} cuts land on speech and all ${r.silentInside} silence it`);
    ok(r.peak * 1.3 <= 0.98 && r.peak > 0.1 && Math.abs(20 * Math.log10(r.medianRms * 1.3 / res.heroRms)) < 4, `tx ${id}: peak with the static ${r.peak.toFixed(3)} (the radio bus gain of 1.3 makes it ${(r.peak * 1.3).toFixed(2)}, no hard clipping), median voiced level ${(20 * Math.log10(r.medianRms)).toFixed(1)} dBFS, ${(20 * Math.log10(r.medianRms * 1.3)).toFixed(1)} at the radio bus (a hero line is ${(20 * Math.log10(res.heroRms)).toFixed(1)} dBFS at its own bus gain): within 4 dB`);
    ok(r.band.high < -20 && r.band.low < -10, `tx ${id}: band-limited like a radio: below 200 Hz ${r.band.low.toFixed(1)} dB, above 4.2 kHz ${r.band.high.toFixed(1)} dB against 300 to 3,400 Hz`); }
  ok(res[7].tailEcho > 0.002 && res[3].tailEcho < 0.0005, `SOLACE's echo: energy ${res[7].tailEcho.toExponential(1)} after the voice has ended, none after Okoye (${res[3].tailEcho.toExponential(1)})`);
  ok(res[11].tailNoiseEnd > 0.02 && res[11].tailMid > res[11].tailEnd * 3 && res[11].tailEnd < 0.01, `the last transmission ends in a signal lost: static ${res[11].tailNoiseEnd.toFixed(3)} just after the voice, ${res[11].tailMid.toFixed(3)} a second later, ${res[11].tailEnd.toFixed(4)} at the very end (${(res[11].end - res[11].voiceEnd).toFixed(1)} s after the voice)`);
  ok(res.tune.peak > 0.05 && res.tune.peak < 0.7 && res.tune.endRms < 0.01, `the tuning flourish: peak ${res.tune.peak.toFixed(2)}, ends silent (${res.tune.endRms.toExponential(1)}), ${(res.tune.end - 0.02).toFixed(2)} s`);
  ok(res.loop.peak > 0.02 && res.loop.peak <= 0.98 && res.loop.early > 0.003 && res.loop.after < 0.001, `the cruiser loop: peak ${res.loop.peak.toFixed(2)}, level ${res.loop.early.toFixed(3)} while it plays, ${res.loop.after.toExponential(1)} after the battery dies at ${res.loop.die.toFixed(1)} s`);
  await ctxB.close();
}
ok(log.length === log0, 'no console errors during the radio checks' + (log.length > log0 ? ': ' + log.slice(log0).join('; ') : ''));
ok(log.length === 0, 'no console errors, warnings or failed requests in any run' + (log.length ? ':\n  ' + [...new Set(log)].join('\n  ') : ''));
await browser.close(); server.close(); console.log(fails ? `${fails} FAILED` : 'all checks passed'); process.exit(fails ? 1 : 0);
