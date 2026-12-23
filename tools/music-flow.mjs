// Checks the music director in a real browser: four buffers built by the worker, a track plays, rotation advances, the boss track takes over and hands back.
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
await page.waitForTimeout(6000); console.log('after 6s ', JSON.stringify(await info()));
const seen = new Set(); const t0 = (await info()).cur; seen.add(t0);
for (let k = 0; k < 3; k++) { await page.evaluate(() => { const s = window.DEADINK.sound; s.mpos = s.cur.dur - 2.5; }); await page.waitForTimeout(1500); const i = await info(); seen.add(i.cur); console.log('rotate', k, JSON.stringify(i)); }
console.log('tracks heard in rotation:', [...seen].sort().join(','));
// boss: wave 4 -> 5
await page.evaluate(() => { const f = window.DEADINK.state(); for (let i = 0; i < 100; i++) f[128 + i * 16] = 0; f[11] = 0; f[10] = 0; f[9] = 4; f[24] = 0.05; });
await page.waitForTimeout(3500); console.log('boss on  ', JSON.stringify(await info()));
await page.evaluate(() => { const f = window.DEADINK.state(); for (let i = 0; i < 100; i++) f[128 + i * 16] = 0; f[11] = 0; f[10] = 0; f[32] = 0; f[5] = 9999; });
await page.waitForTimeout(2500); console.log('boss dead', JSON.stringify(await info()));
await page.keyboard.press('KeyM'); await page.waitForTimeout(800); console.log('muted    ', JSON.stringify(await info()));
console.log(log.length ? 'LOG:\n  ' + log.join('\n  ') : 'no console errors');
await browser.close(); server.close();
