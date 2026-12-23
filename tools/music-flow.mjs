// Checks the music director in a real browser: all seven buffers built by the worker (and the raw copies freed), a track plays, the rotation visits every track in order,
// the boss track takes over and loops, hands back to the rotation, and mute silences the music bus. Exits 1 if any check fails.
import { chromium } from 'playwright';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { serve } from './serve.mjs';
const { server, base } = await serve();
function exe() { const cache = join(process.env.HOME, 'Library/Caches/ms-playwright'); for (const d of readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse()) { const p = join(cache, d, 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'); if (existsSync(p)) return p; } }
const browser = await chromium.launch({ executablePath: exe(), args: ['--use-angle=metal', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const page = await (await browser.newContext({ viewport: { width: 1000, height: 600 } })).newPage();
const log = []; page.on('pageerror', (e) => log.push('PAGEERROR ' + e.message)); page.on('console', (m) => ['error', 'warning'].includes(m.type()) && log.push(m.type() + ' ' + m.text().slice(0, 300)));
await page.goto(`${base}/web/game.html?q=1`); await page.waitForFunction(() => window.DEADINK, null, { timeout: 90000 });
await page.waitForTimeout(500); await page.keyboard.press('Enter'); await page.evaluate(() => setInterval(() => { const f = window.DEADINK.state(); if (window.DEADINK.mode === 'play') f[5] = 9999; }, 100));
const info = () => page.evaluate(() => { const s = window.DEADINK.sound; return { ready: s.ready, state: s.ctx && s.ctx.state, bufs: Object.keys(s.musicBufs).join(','), raw: Object.keys(s.musicRaw).join(','), cur: s.cur && s.cur.track, dur: s.cur && +s.cur.dur.toFixed(1), mpos: +s.mpos.toFixed(1), busGain: s.musicBus && +s.musicBus.gain.value.toFixed(3) }; });
const ROT = [0, 5, 1, 2, 4, 3], BOSS = 6, ALL = 7, fails = [], check = (ok, what) => { console.log(ok ? '  ok  ' : '  FAIL', what); if (!ok) fails.push(what); };
const t0 = Date.now(); await page.waitForFunction((n) => Object.keys(window.DEADINK.sound.musicBufs).length === n, ALL, { timeout: 120000, polling: 250 }); console.log(`all ${ALL} tracks built after ${((Date.now() - t0) / 1000).toFixed(1)} s more`);
let i0 = await info(); console.log('built     ', JSON.stringify(i0)); check(i0.bufs.split(',').length === ALL, 'seven AudioBuffers exist'); check(i0.raw === '', 'raw copies were freed after the buffers were built'); check(i0.cur !== null && i0.cur !== BOSS, 'a rotation track is playing');
const durs = await page.evaluate(() => Object.fromEntries(Object.entries(window.DEADINK.sound.musicBufs).map(([t, b]) => [t, +b.duration.toFixed(1)]))); console.log('durations s', JSON.stringify(durs)); check(Object.values(durs).every((d) => d > 25 && d < 46), 'every track is 25-45 s long');
const seen = [i0.cur]; for (let k = 0; k < ROT.length; k++) { await page.evaluate(() => { const s = window.DEADINK.sound; s.mpos = s.cur.dur - 2.5; }); await page.waitForTimeout(1500); const i = await info(); seen.push(i.cur); console.log('rotate', k, JSON.stringify(i)); }
console.log('rotation order heard:', seen.join(' > ')); check(seen.every((t, j) => j === 0 || ROT[(ROT.indexOf(seen[j - 1]) + 1) % ROT.length] === t), 'each track hands over to the next one in ROTATION'); check(new Set(seen).size === ROT.length, 'the rotation visited all six tracks');
// boss: wave 4 -> 5
await page.evaluate(() => { const f = window.DEADINK.state(); for (let i = 0; i < 100; i++) f[128 + i * 16] = 0; f[11] = 0; f[10] = 0; f[9] = 4; f[24] = 0.05; });
await page.waitForTimeout(3500); const bi = await info(); console.log('boss on  ', JSON.stringify(bi)); check(bi.cur === BOSS, 'the boss track takes over'); check(await page.evaluate(() => window.DEADINK.sound.cur.src.loop), 'the boss track loops');
await page.evaluate(() => { const f = window.DEADINK.state(); for (let i = 0; i < 100; i++) f[128 + i * 16] = 0; f[11] = 0; f[10] = 0; f[32] = 0; f[5] = 9999; });
await page.waitForTimeout(2500); const di = await info(); console.log('boss dead', JSON.stringify(di)); check(ROT.includes(di.cur), 'after the boss the rotation resumes');
await page.keyboard.press('KeyM'); await page.waitForTimeout(2800); const mi = await info(); console.log('muted    ', JSON.stringify(mi)); check(mi.busGain < 0.01, 'mute silences the music bus');
console.log(log.length ? 'LOG:\n  ' + log.join('\n  ') : 'no console errors'); check(log.length === 0, 'no console errors or warnings');
await browser.close(); server.close(); console.log(fails.length ? `FAILED: ${fails.length} check(s)` : 'ALL CHECKS PASSED'); process.exit(fails.length ? 1 : 0);
