// The music on the main menu. The title screen plays the calm track "Still Water"; a browser keeps a page silent until a key press or a click, so:
//   A. autoplay allowed (how the tools start Chromium): the track starts by itself, with no click
//   B. autoplay blocked (how a real browser starts): the page is silent and the audio panel says CLICK OR PRESS A KEY FOR MUSIC; the first key press or click (not the start click) starts the track
//   C. the track goes on under the About pages and after they close, and the game starting hands over to the game music (no two tracks, the calm one fades out)
// Usage: node tools/menu-music.mjs
import { chromium } from 'playwright';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { serve, root } from './serve.mjs';
const { server, base } = await serve();
const cache = join(process.env.HOME, 'Library/Caches/ms-playwright'); let exe;
for (const d of readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse()) { const p = join(cache, d, 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'); if (existsSync(p)) { exe = p; break; } }
let bad = 0; const check = (name, ok, extra = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (extra ? '  ' + extra : '')); if (!ok) bad++; };
// B needs a browser that blocks sound before the first key or click. Headless Chromium starts audio regardless of its flags, so the block is emulated exactly: an AudioContext that is suspended and ignores resume() until a key press, a click or a touch has happened.
const BLOCK = () => { const Real = window.AudioContext; let gesture = false; for (const ev of ['pointerdown', 'keydown', 'touchstart']) addEventListener(ev, () => { gesture = true; }, true); window.AudioContext = class extends Real { constructor(o) { super(o); this.suspend(); } resume() { return gesture ? super.resume() : Promise.resolve(); } }; };
const open = async (autoplayAllowed) => {
  const args = ['--use-angle=metal', '--enable-unsafe-swiftshader', '--disable-audio-output', '--autoplay-policy=no-user-gesture-required'];
  const browser = await chromium.launch({ executablePath: exe, args }), page = await (await browser.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 })).newPage(), log = [];
  if (!autoplayAllowed) await page.addInitScript(BLOCK);
  page.on('pageerror', (e) => log.push('PAGEERROR ' + e.message)); page.on('console', (m) => m.type() === 'error' && log.push('error ' + m.text().slice(0, 200)));
  await page.goto(`${base}/web/game.html?q=1`); await page.waitForFunction(() => window.DEADINK && window.DEADINK.card, null, { timeout: 60000 }); return { browser, page, log };
};
const state = (page) => page.evaluate(() => { const s = window.DEADINK.sound; return { ready: s.ready, ctx: s.ctx ? s.ctx.state : 'none', calmOn: !!s.calmOn, track: s.cur ? s.cur.track : -1, cue: document.getElementById('title').classList.contains('nosound'), mode: window.DEADINK.mode, gain: s.musicBus ? +s.musicBus.gain.value.toFixed(3) : -1, mute: !!s.mute }; });
const peak = (page, ms = 1500) => page.evaluate(async (ms) => { const s = window.DEADINK.sound; if (!s.ctx) return 0; const an = s.ctx.createAnalyser(); an.fftSize = 2048; s.master.connect(an); const b = new Float32Array(2048); let pk = 0; const t0 = performance.now(); while (performance.now() - t0 < ms) { an.getFloatTimeDomainData(b); for (const v of b) pk = Math.max(pk, Math.abs(v)); await new Promise((r) => setTimeout(r, 20)); } return +pk.toFixed(4); }, ms);

// ---- A. autoplay allowed: music with no click
{ const { browser, page, log } = await open(true); await page.waitForFunction(() => window.DEADINK.sound.cur && window.DEADINK.sound.cur.track === 7, null, { timeout: 30000 }).catch(() => { });
  const s = await state(page), pk = await peak(page);
  check('A: with autoplay allowed the calm track (7) starts by itself on the main menu, no click', s.mode === 'title' && s.track === 7 && s.ctx === 'running', JSON.stringify(s));
  check('A: it is audible (the master bus carries sound) and the "click for music" cue is not shown', pk > .005 && !s.cue, `peak ${pk}, cue ${s.cue}`);
  await page.screenshot({ path: join(root, 'shots', 'menu-music-a.png') });
  // C. About pages: the track keeps playing, also after closing them; the game starting hands over
  await page.keyboard.press('KeyL'); await page.waitForTimeout(1500); const inAbout = await state(page);
  await page.keyboard.press('Escape'); await page.waitForTimeout(1200); const afterAbout = await state(page), pk2 = await peak(page);
  check('C: the calm track plays on the About pages and goes on after they are closed', inAbout.track === 7 && afterAbout.track === 7 && afterAbout.mode === 'title' && pk2 > .005, JSON.stringify({ inAbout: inAbout.track, afterAbout: afterAbout.track, peak: pk2 }));
  await page.keyboard.press('Enter'); await page.waitForTimeout(4000); const play = await state(page);
  check('C: starting the game hands over: the game is running and the calm track is gone (a game track plays instead)', play.mode === 'play' && play.track !== 7 && play.track >= 0 && !play.calmOn, JSON.stringify(play));
  check('A/C: no console errors', log.length === 0, log.join(' | ')); await browser.close(); }

// ---- B. autoplay blocked: silent, the cue says so, the first key or click starts the track
{ const { browser, page, log } = await open(false); await page.waitForTimeout(2500);
  const before = await state(page); const pk0 = await peak(page, 800);
  check('B: with autoplay blocked the page is silent (the browser does not let it play) and the audio panel shows the cue', before.ctx !== 'running' && pk0 < .002 && before.cue, JSON.stringify(before) + ' peak ' + pk0);
  await page.screenshot({ path: join(root, 'shots', 'menu-music-b-cue.png') });
  await page.mouse.move(700, 450); await page.keyboard.press('ShiftLeft'); await page.waitForTimeout(2500); const after = await state(page), pk1 = await peak(page);
  check('B: the first key press (not the start click) starts the calm track and the cue goes away', after.ctx === 'running' && after.track === 7 && !after.cue && after.mode === 'title' && pk1 > .005, JSON.stringify(after) + ' peak ' + pk1);
  await page.screenshot({ path: join(root, 'shots', 'menu-music-b-playing.png') });
  check('B: no console errors', log.length === 0, log.join(' | ')); await browser.close(); }
server.close();
process.exit(bad ? 1 : 0);
