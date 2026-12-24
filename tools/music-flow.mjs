// Checks the music director in a real browser: all eight buffers built by the worker (the calm track first, and the raw copies freed), a track plays, the rotation visits every
// track in order (and never the calm one), the boss track takes over and loops, hands back to the rotation, and mute silences the music bus.
// Then a second page checks the calm menu track the way the title screen uses it: calm(true) before and after the context exists, it loops, mute, volume and pause reach it,
// music(false) leaves it alone, calm(false) fades it out without touching the bus, and the game starting (music(true)) hands over to the rotation. Exits 1 if any check fails.
import { chromium } from 'playwright';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { serve } from './serve.mjs';
const { server, base } = await serve();
function exe() { const cache = join(process.env.HOME, 'Library/Caches/ms-playwright'); for (const d of readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse()) { const p = join(cache, d, 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'); if (existsSync(p)) return p; } }
const browser = await chromium.launch({ executablePath: exe(), args: ['--use-angle=metal', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', '--disable-audio-output'] });
const page = await (await browser.newContext({ viewport: { width: 1000, height: 600 } })).newPage();
const log = []; page.on('pageerror', (e) => log.push('PAGEERROR ' + e.message)); page.on('console', (m) => ['error', 'warning'].includes(m.type()) && log.push(m.type() + ' ' + m.text().slice(0, 300)));
await page.goto(`${base}/web/game.html?q=1`); await page.waitForFunction(() => window.DEADINK, null, { timeout: 90000 });
await page.waitForTimeout(500); await page.keyboard.press('Enter'); await page.evaluate(() => setInterval(() => { const f = window.DEADINK.state(); if (window.DEADINK.mode === 'play') f[5] = 9999; }, 100));
const info = () => page.evaluate(() => { const s = window.DEADINK.sound; return { ready: s.ready, state: s.ctx && s.ctx.state, bufs: Object.keys(s.musicBufs).join(','), raw: Object.keys(s.musicRaw).join(','), cur: s.cur && s.cur.track, dur: s.cur && +s.cur.dur.toFixed(1), mpos: +s.mpos.toFixed(1), busGain: s.musicBus && +s.musicBus.gain.value.toFixed(3) }; });
const ROT = [0, 5, 1, 2, 4, 3], BOSS = 6, CALM = 7, ALL = 8, fails = [], check = (ok, what) => { console.log(ok ? '  ok  ' : '  FAIL', what); if (!ok) fails.push(what); };
const t0 = Date.now(); await page.waitForFunction((n) => Object.keys(window.DEADINK.sound.musicBufs).length === n, ALL, { timeout: 120000, polling: 250 }); console.log(`all ${ALL} tracks built after ${((Date.now() - t0) / 1000).toFixed(1)} s more`);
let i0 = await info(); console.log('built     ', JSON.stringify(i0)); check(i0.bufs.split(',').length === ALL, 'eight AudioBuffers exist'); check(i0.raw === '', 'raw copies were freed after the buffers were built'); check(i0.cur !== null && i0.cur !== BOSS, 'a rotation track is playing');
const durs = await page.evaluate(() => Object.fromEntries(Object.entries(window.DEADINK.sound.musicBufs).map(([t, b]) => [t, +b.duration.toFixed(1)]))); console.log('durations s', JSON.stringify(durs)); check(Object.values(durs).every((d) => d > 25 && d < 46), 'every track is 25-45 s long'); check(durs[CALM] >= 40, 'the calm track is at least 40 s long');
const seen = [i0.cur]; for (let k = 0; k < ROT.length; k++) { await page.evaluate(() => { const s = window.DEADINK.sound; s.mpos = s.cur.dur - 2.5; }); await page.waitForTimeout(1500); const i = await info(); seen.push(i.cur); console.log('rotate', k, JSON.stringify(i)); }
console.log('rotation order heard:', seen.join(' > ')); check(seen.every((t, j) => j === 0 || ROT[(ROT.indexOf(seen[j - 1]) + 1) % ROT.length] === t), 'each track hands over to the next one in ROTATION'); check(new Set(seen).size === ROT.length, 'the rotation visited all six tracks'); check(!seen.includes(CALM) && seen.every((t) => ROT.includes(t)), 'the rotation never plays the calm track');
// boss: wave 4 -> 5
await page.evaluate(() => { const f = window.DEADINK.state(); for (let i = 0; i < 100; i++) f[128 + i * 20] = 0; f[11] = 0; f[10] = 0; f[9] = 4; f[24] = 0.05; });
await page.waitForTimeout(3500); const bi = await info(); console.log('boss on  ', JSON.stringify(bi)); check(bi.cur === BOSS, 'the boss track takes over'); check(await page.evaluate(() => window.DEADINK.sound.cur.src.loop), 'the boss track loops');
await page.evaluate(() => { const f = window.DEADINK.state(); for (let i = 0; i < 100; i++) f[128 + i * 20] = 0; f[11] = 0; f[10] = 0; f[32] = 0; f[5] = 9999; });
await page.waitForTimeout(2500); const di = await info(); console.log('boss dead', JSON.stringify(di)); check(ROT.includes(di.cur), 'after the boss the rotation resumes');
await page.keyboard.press('KeyM'); await page.waitForTimeout(2800); const mi = await info(); console.log('muted    ', JSON.stringify(mi)); check(mi.busGain < 0.01, 'mute silences the music bus');
await page.close();
// ---- the calm menu track, on a fresh page that stays on the title screen (so the game loop never calls music(); the test calls it where the game would)
const p2 = await (await browser.newContext({ viewport: { width: 1000, height: 600 } })).newPage(); const log2 = []; p2.on('pageerror', (e) => log2.push('PAGEERROR ' + e.message)); p2.on('console', (m) => ['error', 'warning'].includes(m.type()) && log2.push(m.type() + ' ' + m.text().slice(0, 300)));
await p2.addInitScript(() => { const W = window.Worker; window.__order = []; window.Worker = class extends W { constructor(...a) { super(...a); this.addEventListener('message', (e) => window.__order.push(e.data.track)); } }; });
await p2.goto(`${base}/web/game.html?q=1`); await p2.waitForFunction(() => window.DEADINK, null, { timeout: 90000 });
const S = (fn, arg) => p2.evaluate(fn, arg), st = () => S(() => { const s = window.DEADINK.sound; return { mode: window.DEADINK.mode, calmOn: s.calmOn, cur: s.cur && s.cur.track, loop: s.cur && s.cur.src.loop, rate: s.cur && s.cur.src.playbackRate.value, gain: s.cur && +s.cur.g.gain.value.toFixed(2), bus: +s.musicBus.gain.value.toFixed(3), master: +s.master.gain.value.toFixed(3), bufs: Object.keys(s.musicBufs).join(','), raw: Object.keys(s.musicRaw).join(',') }; });
await S(() => { window.DEADINK.sound.calm(true); });   // before sound.start(): it must wait, not throw
check(await S(() => window.DEADINK.sound.calmOn === true && window.DEADINK.sound.cur === null), 'calm(true) before the context exists just waits');
await S(() => window.DEADINK.sound.start()); await p2.waitForFunction(() => window.DEADINK.sound.cur && window.DEADINK.sound.cur.track === 7, null, { timeout: 120000, polling: 200 }); await p2.waitForTimeout(1700);
let c1 = await st(); console.log('calm on   ', JSON.stringify(c1)); check(c1.mode === 'title' && c1.cur === CALM && c1.loop === true && c1.rate === 1, 'after await sound.start(), calm(true) plays track 7, looping, at normal speed'); check(Math.abs(c1.bus - 0.22) < 0.01 && c1.gain > 0.98, 'the calm track is faded in and the music bus is at the normal musicGain (0.22)');
await p2.waitForFunction((n) => Object.keys(window.DEADINK.sound.musicBufs).length === n, ALL, { timeout: 120000, polling: 250 }); const order = await S(() => window.__order); console.log('worker order', order.join(','));
check(order[0] === CALM && order.slice(1).join(',') === '0,1,2,3,4,5,6', 'the worker renders the calm track first, then 0-6'); check((await st()).raw === '', 'raw copies of all eight tracks were freed');
// music(false) while calm is on: nothing starts, rotates or stops
await S(() => { const s = window.DEADINK.sound; s.mpos = s.cur.dur + 5; s.music(false); s.music(false, 1.1, true, 3); }); await p2.waitForTimeout(500); let c2 = await st(); check(c2.cur === CALM && c2.bus === c1.bus && c2.calmOn, 'music(false) while calm is on does not stop, rotate or mute it');
// mute (the M key), music and master volume, pause duck
await p2.keyboard.press('KeyM'); await p2.waitForTimeout(1200); let c3 = await st(); check(c3.bus < 0.01 && c3.cur === CALM, 'mute silences the calm track'); await p2.keyboard.press('KeyM'); await p2.waitForTimeout(1200); c3 = await st(); check(Math.abs(c3.bus - 0.22) < 0.01, 'unmute brings it back');
await S(() => window.DEADINK.sound.setVol('music', 0.5)); await p2.waitForTimeout(600); c3 = await st(); check(Math.abs(c3.bus - 0.11) < 0.01, 'the music volume slider changes the calm track'); await S(() => window.DEADINK.sound.setVol('music', 1));
const m0 = (await st()).master; await S(() => window.DEADINK.sound.setVol('master', 0.4)); await p2.waitForTimeout(500); c3 = await st(); check(Math.abs(c3.master - 0.34) < 0.01 && m0 > c3.master, 'the master volume slider changes the calm track (it plays through the master bus)'); await S((v) => window.DEADINK.sound.setVol('master', v), m0 / 0.85);
await S(() => window.DEADINK.sound.pause(true)); await p2.waitForTimeout(700); c3 = await st(); check(Math.abs(c3.bus - 0.121) < 0.01, 'the pause duck lowers the calm track'); await S(() => window.DEADINK.sound.pause(false)); await p2.waitForTimeout(900); c3 = await st(); check(Math.abs(c3.bus - 0.22) < 0.01, 'the pause duck lifts again');
// calm(false): fades out, bus untouched
await S(() => { const s = window.DEADINK.sound; window.__calmCur = s.cur; s.calm(false); }); const c4 = await st(); await p2.waitForTimeout(1500); const c5 = await st(); const fadedGain = await S(() => +window.__calmCur.g.gain.value.toFixed(3)); console.log('calm off  ', JSON.stringify(c4), 'faded gain', fadedGain);
check(c4.cur === null && c4.calmOn === false && fadedGain < 0.01, 'calm(false) stops it (faded out)'); check(Math.abs(c5.bus - 0.22) < 0.01, 'calm(false) leaves the music bus alone');
// calm again, then the game starts: music(true) fades the calm track out and the rotation takes over
await S(() => window.DEADINK.sound.calm(true)); await p2.waitForTimeout(1500); check((await st()).cur === CALM, 'calm(true) plays it again after calm(false)');
await S(() => { const s = window.DEADINK.sound; window.__calmCur = s.cur; s.music(true, 1); }); await p2.waitForTimeout(2200); let c6 = await st(); const calmGain = await S(() => +window.__calmCur.g.gain.value.toFixed(3)); console.log('game start', JSON.stringify(c6), 'calm gain', calmGain);
check(ROT.includes(c6.cur) && c6.calmOn === false && calmGain < 0.01, 'starting the game (music(true)) fades the calm track out and the rotation takes over'); check(Math.abs(c6.bus - 0.22) < 0.01, 'the music bus is at the normal musicGain for the rotation');
// calm over a playing rotation track: the rotation fades out, and after calm(false) the game music comes back
await S(() => { const s = window.DEADINK.sound; window.__rotCur = s.cur; s.calm(true); }); await p2.waitForTimeout(1800); const c7 = await st(); const rotGain = await S(() => +window.__rotCur.g.gain.value.toFixed(3)); check(c7.cur === CALM && rotGain < 0.01, 'calm(true) over a playing rotation track fades that track out');
await S(() => window.DEADINK.sound.music(true, 1)); await p2.waitForTimeout(1500); check(ROT.includes((await st()).cur), 'music(true) after that brings the rotation back');
// the track is not ready yet when calm(true) is called: it starts when the buffer arrives (simulated by taking the buffer away and handing the raw samples back)
await S(() => { const s = window.DEADINK.sound; s.music(false); s.calm(false); const b = s.musicBufs[7], L = b.getChannelData(0), R = b.getChannelData(1), raw = new Float32Array(L.length * 2); for (let i = 0; i < L.length; i++) { raw[i * 2] = L[i]; raw[i * 2 + 1] = R[i]; } delete s.musicBufs[7]; window.__raw7 = raw; s.calm(true); });
await p2.waitForTimeout(600); check((await st()).cur === null, 'calm(true) without the buffer plays nothing yet'); await S(() => { const s = window.DEADINK.sound; s.musicRaw[7] = window.__raw7; s._makeBuffer(7); window.__raw7 = null; }); await p2.waitForTimeout(1500); const c8 = await st(); check(c8.cur === CALM && c8.loop === true && c8.raw === '', 'it starts when the buffer arrives, and the raw copy is freed');
await S(() => window.DEADINK.sound.calm(false)); await p2.waitForTimeout(1300);
console.log(log2.length ? 'LOG (calm page):\n  ' + log2.join('\n  ') : 'no console errors (calm page)'); check(log2.length === 0, 'no console errors or warnings on the calm page'); await p2.close();
console.log(log.length ? 'LOG:\n  ' + log.join('\n  ') : 'no console errors'); check(log.length === 0, 'no console errors or warnings');
await browser.close(); server.close(); console.log(fails.length ? `FAILED: ${fails.length} check(s)` : 'ALL CHECKS PASSED'); process.exit(fails.length ? 1 : 0);
