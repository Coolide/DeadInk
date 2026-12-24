// Checks the music director in a real browser (headless Chromium, fake audio sink). Nobody listens: these are counts, orders and timings.
// Page 1 plays: the calm track and the first game track are built at load and nothing else, the rotation visits tracks in ROTATION order and never has more than MUSIC_LIVE_MAX game
// AudioBuffers, the angry track (12) only comes from wave 6 (every 3rd slot, every 2nd from wave 12, one slot later after a fast track) and runs faster with the wave, the boss track is rendered during wave 4, takes over,
// loops and, when the boss dies, the rotation jumps into the tutti of track 11 (the source is started at 30.72 s), then hands back to the rotation; mute silences the bus.
// Page 2 stays on the title screen and checks the calm menu track the way the About pages use it (before and after the context exists, mute, volume, pause, game start frees it).
// Exits 1 if any check fails.
import { chromium } from 'playwright';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { serve } from './serve.mjs';
import { ROTATION, ANGRY, FAST, VICTORY, MUSIC_LIVE_MAX, CALM_TRACK } from '../web/src/audio.js';
const { server, base } = await serve();
function exe() { const cache = join(process.env.HOME, 'Library/Caches/ms-playwright'); for (const d of readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse()) { const p = join(cache, d, 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'); if (existsSync(p)) return p; } }
const browser = await chromium.launch({ executablePath: exe(), args: ['--use-angle=metal', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', '--disable-audio-output', '--enable-precise-memory-info'] });
const fails = [], check = (ok, what) => { console.log(ok ? '  ok  ' : '  FAIL', what); if (!ok) fails.push(what); };
const BOSS = 6, DUR = {};
// a script run in every page before the game: when each track's AudioBuffer first existed, the most AudioBuffers there were at once, and every start() call of a source node
const spy = () => {
  window.__seen = {}; window.__peak = { bufs: 0, game: 0, heap: 0 }; window.__starts = []; window.__order = [];
  const S = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (when, offset) { window.__starts.push({ dur: this.buffer ? +this.buffer.duration.toFixed(2) : 0, offset: offset ?? 0 }); return S.apply(this, arguments); };
  const W = window.Worker; window.Worker = class extends W { constructor(...a) { super(...a); window.__workers = (window.__workers || 0) + 1; this.addEventListener('message', (e) => window.__order.push(e.data.track)); } };
  setInterval(() => { const s = window.DEADINK && window.DEADINK.sound; if (!s) return; const ks = Object.keys(s.musicBufs); for (const k of ks) if (!(k in window.__seen)) window.__seen[k] = Math.round(performance.now()); window.__peak.bufs = Math.max(window.__peak.bufs, ks.length); window.__peak.game = Math.max(window.__peak.game, ks.filter((k) => +k !== 7).length); if (performance.memory) window.__peak.heap = Math.max(window.__peak.heap, performance.memory.usedJSHeapSize); }, 20);
};
// every waitForFunction below returns a boolean: Playwright keeps a handle on what it returns, and a handle on an AudioBuffer keeps its 17 MB alive (it made the peak heap look 250 MB too big)
const mk = async () => { const ctx = await browser.newContext({ viewport: { width: 1000, height: 600 } }), page = await ctx.newPage(), log = []; page.on('pageerror', (e) => log.push('PAGEERROR ' + e.message)); page.on('console', (m) => ['error', 'warning'].includes(m.type()) && log.push(m.type() + ' ' + m.text().slice(0, 300))); await page.addInitScript(spy); return { page, log }; };
// ================================================================ page 1: the game
{
  const { page, log } = await mk();
  await page.goto(`${base}/web/game.html?q=1`); await page.waitForFunction(() => window.DEADINK, null, { timeout: 90000 });
  await page.waitForTimeout(500);
  const S = (fn, arg) => page.evaluate(fn, arg);
  const info = () => S(() => { const s = window.DEADINK.sound; return { ready: s.ready, state: s.ctx && s.ctx.state, bufs: Object.keys(s.musicBufs).join(','), n: Object.keys(s.musicBufs).length, raw: Object.keys(s.musicRaw).join(','), cur: s.cur && s.cur.track, dur: s.cur && +s.cur.dur.toFixed(1), from: s.cur && s.cur.from, mpos: +s.mpos.toFixed(1), next: s.next, planned: s.planned, asked: [...s.asked].join(','), worker: !!s.worker, busGain: s.musicBus && +s.musicBus.gain.value.toFixed(3), rate: s.cur && +s.cur.src.playbackRate.value.toFixed(3) }; });
  // ---- at load: the calm track and the track the game starts with, and nothing else
  await page.waitForFunction(() => { const s = window.DEADINK.sound; return !!(s.first != null && s.musicBufs[7] && s.musicBufs[s.first]); }, null, { timeout: 120000, polling: 100 });
  const seen = await S(() => window.__seen), first = await S(() => window.DEADINK.sound.first), i0 = await info();
  console.log(`built at load: ${i0.bufs} (calm after ${seen[7]} ms, first game track ${first} after ${seen[first]} ms, counted from the page start)`);
  check(i0.n === 2 && ROTATION.includes(first), `only two AudioBuffers exist at load: the calm track and the first game track (${first})`);
  check(i0.raw === '', 'no raw copy is kept (the samples go straight into an AudioBuffer)');
  await page.waitForTimeout(2200); const wk = await info(); check(wk.worker === false && wk.asked === '', 'the worker is closed once the renders are done (its wasm memory goes with it)');
  // ---- start the game, keep the hero alive, hold the wave at 1
  await page.keyboard.press('Enter'); await S(() => { window.__keep = setInterval(() => { const f = window.DEADINK.state(); if (window.DEADINK.mode === 'play') { f[5] = 9999; } }, 100); });
  await page.waitForFunction(() => window.DEADINK.sound.cur && window.DEADINK.sound.cur.track !== 7, null, { timeout: 60000 }); await page.waitForTimeout(1500);
  let i1 = await info(); console.log('game on  ', JSON.stringify(i1)); check(i1.cur === first, `the game starts with the track that was built at load (${first})`); check(!i1.bufs.split(',').includes('7'), 'the calm track is freed once the game has started');
  // ---- a rotation of many tracks at a chosen wave; returns the tracks heard. wave: the wave the sim shows; the next track is asked for by the director itself
  const clearField = () => S(() => { const f = window.DEADINK.state(); for (let i = 0; i < 100; i++) f[128 + i * 20] = 0; f[11] = 0; f[10] = 99999; });   // no zombies, and none to come (so the sim never ends the wave)
  async function hop(wave) {
    await S((w) => { const f = window.DEADINK.state(); f[9] = w; f[10] = 99999; }, wave);
    await S(() => { const s = window.DEADINK.sound; s.mpos = s.cur.from + 3.4; });
    await page.waitForFunction(() => { const s = window.DEADINK.sound; return !!(s.next != null && s.musicBufs[s.next]); }, null, { timeout: 60000, polling: 100 });
    const before = await info(); await S(() => { const s = window.DEADINK.sound; s.mpos = s.cur.dur - 2.5; }); await page.waitForTimeout(1300);
    const after = await info(); return { before, after };
  }
  await clearField();
  const heard = [i1.cur]; const expect = [first];
  for (let k = 0; k < 12; k++) { const w = k < 5 ? 2 : k < 8 ? 7 : 13; const { before, after } = await hop(w); heard.push(after.cur); console.log(`hop ${k} wave ${w}: ${before.cur} > ${after.cur}  buffers ${after.n} (${after.bufs})  next ${after.next}`); }
  const peak = await S(() => window.__peak);
  console.log('tracks heard:', heard.join(' > '));
  check(heard.slice(0, 6).every((t, j, a) => j === 0 || ROTATION[(ROTATION.indexOf(a[j - 1]) + 1) % ROTATION.length] === t), 'waves 1-5: each track hands over to the next one in ROTATION');
  check(!heard.slice(0, 6).includes(ANGRY.track), `waves 1-5: the angry track (${ANGRY.track}) never plays`);
  const late = heard.slice(6); check(late.includes(ANGRY.track), `from wave 6 the angry track joins (${late.join(', ')})`);
  const idx = heard.map((t, j) => (t === ANGRY.track ? j : -1)).filter((j) => j >= 0), gaps = idx.slice(1).map((j, q) => j - idx[q]);
  console.log(`angry track at positions ${idx.join(', ')}, gaps ${gaps.join(', ')}`); check(idx.length >= 2 && idx.every((j) => j > 0 && !FAST.has(heard[j - 1]) && heard[j - 1] !== ANGRY.track) && gaps.every((g) => g >= 2 && g <= 4), 'the angry track comes every 3rd slot at waves 6-11 and every 2nd from wave 12 (one slot later when a fast track 0, 3 or 4 is playing), never twice in a row');
  check(peak.game <= MUSIC_LIVE_MAX, `never more than ${MUSIC_LIVE_MAX} game AudioBuffers at once over the whole session (peak ${peak.game}, with the calm one ${peak.bufs})`);
  check(await S(() => window.__workers) >= 2, `the worker was closed and started again on demand (${await S(() => window.__workers)} workers started)`);
  // ---- the angry track follows the wave faster than the rest
  await S(() => { const f = window.DEADINK.state(); f[9] = 14; const s = window.DEADINK.sound; s.rate = 1 + 13 * 0.004; });
  for (let k = 0; k < 6; k++) { const i = await info(); if (i.cur === ANGRY.track) break; await hop(14); }
  await page.waitForTimeout(3500); const ia = await info(); const want = +(1 + 13 * 0.004 * ANGRY.tempo).toFixed(3); console.log('angry on ', JSON.stringify(ia), 'wanted rate', want);
  check(ia.cur === ANGRY.track && Math.abs(ia.rate - want) < 0.02, `the angry track plays ${Math.round((want - 1) * 100)} % faster at wave 14 (rate ${ia.rate}, the others get ${(1 + 13 * 0.004).toFixed(3)})`);
  // ---- the boss: the track is rendered during wave 4, takes over at wave 5, loops; track 11 is ready; when the boss dies the tutti starts at VICTORY.at
  await S(() => { const f = window.DEADINK.state(); f[9] = 4; f[10] = 99999; });
  await page.waitForFunction(() => !!window.DEADINK.sound.musicBufs[6], null, { timeout: 60000, polling: 100 }); await page.waitForTimeout(300);
  check(true, `the boss track was rendered during wave 4 (before any boss was alive)`);
  await S(() => { const f = window.DEADINK.state(); f[9] = 5; f[32] = 0.6; f[33] = 1; });
  await page.waitForTimeout(3000); const bi = await info(); console.log('boss on  ', JSON.stringify(bi)); check(bi.cur === BOSS, 'the boss track takes over'); check(await S(() => window.DEADINK.sound.cur.src.loop), 'the boss track loops');
  await page.waitForFunction(() => !!window.DEADINK.sound.musicBufs[11], null, { timeout: 60000, polling: 100 }); const bi2 = await info(); check(bi2.bufs.split(',').includes(String(VICTORY.track)) && bi2.n <= MUSIC_LIVE_MAX, `during the boss fight track ${VICTORY.track} is rendered and waiting (buffers ${bi2.bufs})`);
  await S(() => { window.__starts.length = 0; const f = window.DEADINK.state(); f[32] = 0; f[9] = 5; });
  await page.waitForTimeout(2500); const di = await info(); const starts = await S(() => window.__starts); console.log('boss dead', JSON.stringify(di), 'starts', JSON.stringify(starts));
  check(di.cur === VICTORY.track && di.from === VICTORY.at, `after the boss the rotation jumps into track ${VICTORY.track} at ${VICTORY.at} s (the tutti)`);
  check(starts.some((s) => Math.abs(s.offset - VICTORY.at) < 0.01 && s.dur > 40), `the source was started with offset ${VICTORY.at} on the ${DUR[11] || 42.24} s buffer (spy on start())`);
  check(di.mpos >= VICTORY.at && di.dur - di.mpos < 13, `it plays on from there: ${(di.dur - di.mpos).toFixed(1)} s are left before the rotation goes on`);
  await S(() => { const f = window.DEADINK.state(); f[9] = 6; f[10] = 99999; }); await page.waitForTimeout(500);
  const hv = await hop(6); console.log('after victory', JSON.stringify(hv.after)); check(ROTATION.includes(hv.after.cur) || hv.after.cur === ANGRY.track, 'then the rotation goes on');
  // a track that runs out while the game is paused (the clock for mpos stands still) with nothing planned: the next one is rendered and starts by itself
  await S(() => { const f = window.DEADINK.state(); f[9] = 2; f[10] = 99999; }); await page.waitForFunction(() => window.DEADINK.sound.cur && window.DEADINK.sound.cur.track !== 6 && window.DEADINK.sound.mpos > 0.5, null, { timeout: 60000, polling: 100 });
  const ended0 = await S(() => { const s = window.DEADINK.sound; s.planned = true; s.next = null; const c = s.cur.track; s.cur.src.stop(); return c; }); await page.waitForTimeout(300); const e1 = await info();
  await page.waitForFunction((c) => window.DEADINK.sound.cur && window.DEADINK.sound.cur.track !== c && !window.DEADINK.sound.cur.ended, ended0, { timeout: 30000, polling: 100 }).catch(() => { });
  const e2 = await info(); console.log('ran out   ', ended0, '>', e2.cur); check(e2.cur !== null && e2.cur !== ended0, `a track that ends with nothing planned is followed by another one once it is rendered (${ended0} > ${e2.cur})`);
  // game over (the real one: the hero dies) and a new game: the track that was planned is already here, so the new game starts at once
  await S(() => { const f = window.DEADINK.state(); f[9] = 6; f[10] = 99999; }); await page.waitForFunction(() => { const s = window.DEADINK.sound; return !!(s.cur && s.cur.track !== 6 && s.mpos > 3.2 && s.next != null && s.musicBufs[s.next]); }, null, { timeout: 60000, polling: 100 });
  await S(() => { const s = window.DEADINK.sound; window.__planned = s.next; clearInterval(window.__keep); window.DEADINK.state()[5] = 0; }); await page.waitForFunction(() => window.DEADINK.mode === 'over', null, { timeout: 20000 }); await page.waitForTimeout(5000); const go = await info(); console.log('game over', JSON.stringify(go));
  check(go.cur === null && go.n <= 1, `after game over the music stops and one track is kept ready for the next game (${go.bufs})`);
  const t1 = await S(() => { const s = window.DEADINK.sound, t0 = performance.now(); s.music(true, 1); return { ms: +(performance.now() - t0).toFixed(1), cur: s.cur && s.cur.track, planned: window.__planned }; }); console.log('new game ', JSON.stringify(t1));
  check(t1.cur !== null && t1.cur !== 12 && (t1.planned === 12 || t1.cur === t1.planned), `a new game starts at once (${t1.ms} ms) with the planned track (${t1.planned}), never with the angry one (it started ${t1.cur})`);
  await page.keyboard.press('KeyM'); await page.waitForTimeout(2800); const mi = await info(); console.log('muted    ', JSON.stringify(mi)); check(mi.busGain < 0.01, 'mute silences the music bus');
  const fin = await S(() => ({ peak: window.__peak, stats: window.DEADINK.sound.stats })); console.log('totals', JSON.stringify(fin));
  console.log(log.length ? 'LOG:\n  ' + log.join('\n  ') : 'no console errors'); check(log.length === 0, 'no console errors or warnings (game page)'); await page.close();
}
// ================================================================ page 2: the calm menu track, on a page that stays on the title screen
{
  const { page: p2, log: log2 } = await mk();
  await p2.goto(`${base}/web/game.html?q=1`); await p2.waitForFunction(() => window.DEADINK, null, { timeout: 90000 });
  const S = (fn, arg) => p2.evaluate(fn, arg), st = () => S(() => { const s = window.DEADINK.sound; return { mode: window.DEADINK.mode, calmOn: s.calmOn, cur: s.cur && s.cur.track, loop: s.cur && s.cur.src.loop, rate: s.cur && s.cur.src.playbackRate.value, gain: s.cur && +s.cur.g.gain.value.toFixed(2), bus: +s.musicBus.gain.value.toFixed(3), master: +s.master.gain.value.toFixed(3), bufs: Object.keys(s.musicBufs).join(','), raw: Object.keys(s.musicRaw).join(',') }; });
  await S(() => { window.DEADINK.sound.calm(true); });   // before sound.start(): it must wait, not throw
  check(await S(() => window.DEADINK.sound.calmOn === true && window.DEADINK.sound.cur === null), 'calm(true) before the context exists just waits');
  await S(() => window.DEADINK.sound.start()); await p2.waitForFunction(() => window.DEADINK.sound.cur && window.DEADINK.sound.cur.track === 7, null, { timeout: 120000, polling: 200 }); await p2.waitForTimeout(1700);
  let c1 = await st(); console.log('calm on   ', JSON.stringify(c1)); check(c1.mode === 'title' && c1.cur === CALM_TRACK && c1.loop === true && c1.rate === 1, 'after await sound.start(), calm(true) plays track 7, looping, at normal speed'); check(Math.abs(c1.bus - 0.22) < 0.01 && c1.gain > 0.98, 'the calm track is faded in and the music bus is at the normal musicGain (0.22)');
  await p2.waitForTimeout(3000); const order = await S(() => window.__order), first = await S(() => window.DEADINK.sound.first); console.log('worker order', order.join(','), 'first', first);
  check(order[0] === CALM_TRACK && order[1] === first && order.length === 2, 'the worker renders the calm track first, then the first game track, and nothing more while the menu is up'); check((await st()).raw === '', 'no raw copies are kept');
  // music(false) while calm is on: nothing starts, rotates or stops
  await S(() => { const s = window.DEADINK.sound; s.mpos = s.cur.dur + 5; s.music(false); s.music(false, 1.1, true, 3); }); await p2.waitForTimeout(500); let c2 = await st(); check(c2.cur === CALM_TRACK && c2.bus === c1.bus && c2.calmOn, 'music(false) while calm is on does not stop, rotate or mute it');
  // mute (the M key), music and master volume, pause duck
  await p2.keyboard.press('KeyM'); await p2.waitForTimeout(1200); let c3 = await st(); check(c3.bus < 0.01 && c3.cur === CALM_TRACK, 'mute silences the calm track'); await p2.keyboard.press('KeyM'); await p2.waitForTimeout(1200); c3 = await st(); check(Math.abs(c3.bus - 0.22) < 0.01, 'unmute brings it back');
  await S(() => window.DEADINK.sound.setVol('music', 0.5)); await p2.waitForTimeout(600); c3 = await st(); check(Math.abs(c3.bus - 0.11) < 0.01, 'the music volume slider changes the calm track'); await S(() => window.DEADINK.sound.setVol('music', 1));
  const m0 = (await st()).master; await S(() => window.DEADINK.sound.setVol('master', 0.4)); await p2.waitForTimeout(500); c3 = await st(); check(Math.abs(c3.master - 0.34) < 0.01 && m0 > c3.master, 'the master volume slider changes the calm track (it plays through the master bus)'); await S((v) => window.DEADINK.sound.setVol('master', v), m0 / 0.85);
  await S(() => window.DEADINK.sound.pause(true)); await p2.waitForTimeout(700); c3 = await st(); check(Math.abs(c3.bus - 0.121) < 0.01, 'the pause duck lowers the calm track'); await S(() => window.DEADINK.sound.pause(false)); await p2.waitForTimeout(900); c3 = await st(); check(Math.abs(c3.bus - 0.22) < 0.01, 'the pause duck lifts again');
  // calm(false): fades out, bus untouched, and the track stays (the title is still up)
  await S(() => { const s = window.DEADINK.sound; window.__calmCur = s.cur; s.calm(false); }); const c4 = await st(); await p2.waitForTimeout(1500); const c5 = await st(); const fadedGain = await S(() => +window.__calmCur.g.gain.value.toFixed(3)); console.log('calm off  ', JSON.stringify(c4), 'faded gain', fadedGain);
  check(c4.cur === null && c4.calmOn === false && fadedGain < 0.01, 'calm(false) stops it (faded out)'); check(Math.abs(c5.bus - 0.22) < 0.01, 'calm(false) leaves the music bus alone'); check(c5.bufs.split(',').includes('7'), 'on the title screen the calm track stays in memory, so the next page opens at once');
  // calm again, then the game starts: music(true) fades the calm track out, the rotation takes over, and the calm buffer is freed
  await S(() => window.DEADINK.sound.calm(true)); await p2.waitForTimeout(1500); check((await st()).cur === CALM_TRACK, 'calm(true) plays it again after calm(false)');
  await S(() => { const s = window.DEADINK.sound; window.__calmCur = s.cur; s.quiet = false; s.music(true, 1); }); await p2.waitForTimeout(2600); let c6 = await st(); const calmGain = await S(() => +window.__calmCur.g.gain.value.toFixed(3)); console.log('game start', JSON.stringify(c6), 'calm gain', calmGain);
  check(c6.cur === first && c6.calmOn === false && calmGain < 0.01, 'starting the game (music(true)) fades the calm track out and the first track takes over'); check(Math.abs(c6.bus - 0.22) < 0.01, 'the music bus is at the normal musicGain for the rotation'); check(!c6.bufs.split(',').includes('7'), 'the calm buffer is freed once the game is running');
  // back to the menu: the calm track is asked for again; calm(true) before it arrives starts it when it does
  await S(() => { const s = window.DEADINK.sound; s.music(false); s.quiet = true; }); await p2.waitForTimeout(3200);
  await S(() => window.DEADINK.sound.calm(true)); await p2.waitForFunction(() => window.DEADINK.sound.cur && window.DEADINK.sound.cur.track === 7, null, { timeout: 60000, polling: 100 }); const c7 = await st(); check(c7.cur === CALM_TRACK && c7.loop === true, 'back on the title screen the calm track is rendered again and calm(true) plays it'); check(c7.raw === '', 'the raw copy is freed');
  await S(() => window.DEADINK.sound.calm(false)); await p2.waitForTimeout(1300);
  console.log(log2.length ? 'LOG (calm page):\n  ' + log2.join('\n  ') : 'no console errors (calm page)'); check(log2.length === 0, 'no console errors or warnings on the calm page'); await p2.close();
}
// ================================================================ page 3: the game starts before the worker has finished anything (nothing may be dropped, music must still start)
{
  const { page: p3, log: log3 } = await mk();
  await p3.goto(`${base}/web/game.html?q=1`); await p3.waitForFunction(() => window.DEADINK, null, { timeout: 90000 });
  const r = await p3.evaluate(async () => { const s = window.DEADINK.sound; await s.start(); const early = Object.keys(s.musicBufs).length; s.music(true, 1, false, 0.016); const t0 = performance.now(); while (!s.cur && performance.now() - t0 < 30000) { await new Promise((q) => setTimeout(q, 50)); s.music(true, 1, false, 0.05); } return { early, cur: s.cur && s.cur.track, waited: Math.round(performance.now() - t0), stats: s.stats, calm: !!s.musicBufs[7] }; });
  console.log('early start', JSON.stringify(r)); check(r.cur !== null && r.stats.dropped === 0, `starting the game before any track is built still starts one (after ${r.waited} ms), and the arriving render is not dropped`);
  console.log(log3.length ? 'LOG (early start):\n  ' + log3.join('\n  ') : 'no console errors (early start page)'); check(log3.length === 0, 'no console errors or warnings on the early-start page'); await p3.close();
}
await browser.close(); server.close(); console.log(fails.length ? `FAILED: ${fails.length} check(s)` : 'ALL CHECKS PASSED'); process.exit(fails.length ? 1 : 0);
