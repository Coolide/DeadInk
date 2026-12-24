// Plays the game in headless Chromium on the real GPU: boots, starts, moves, aims, fires, then reports state, fps and console errors.
// Usage: node tools/play.mjs [seconds]
import { chromium } from 'playwright';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { serve, root } from './serve.mjs';
const secs = Number(process.argv[2]) || 12;
const { server, base } = await serve();
function exe() { const cache = join(process.env.HOME, 'Library/Caches/ms-playwright'); for (const d of readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse()) { const p = join(cache, d, 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'); if (existsSync(p)) return p; } }
const browser = await chromium.launch({ executablePath: exe(), args: ['--use-angle=metal', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', '--disable-audio-output'] });
const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 })).newPage();
const log = [];
page.on('response', (r) => r.status() >= 400 && log.push('HTTP ' + r.status() + ' ' + r.url().replace(base, '')));
page.on('pageerror', (e) => log.push('PAGEERROR ' + e.message));
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && log.push(m.type() + ' ' + m.text().slice(0, 300)));
const t0 = Date.now();
await page.goto(`${base}/web/game.html?q=1`);
await page.waitForFunction(() => window.DEADINK, null, { timeout: 90000 });
console.log('loaded in', Date.now() - t0, 'ms');
await page.waitForTimeout(2500);
await page.screenshot({ path: join(root, 'shots', 'g1-title.png') });
await page.keyboard.press('Enter');
await page.waitForTimeout(800);
await page.evaluate(() => window.DEADINK.arm());   // the real start is with fists; the smoke test shoots
await page.mouse.move(1000, 420);
await page.keyboard.down('KeyD'); await page.waitForTimeout(600); await page.keyboard.up('KeyD');
await page.mouse.down();
const snap = async (name) => { await page.screenshot({ path: join(root, 'shots', name) }); };
for (let i = 0; i < secs; i++) {
  await page.mouse.move(900 + 300 * Math.sin(i), 400 + 150 * Math.cos(i * 1.7));
  if (i % 3 === 0) { await page.keyboard.down('KeyA'); await page.waitForTimeout(250); await page.keyboard.up('KeyA'); } else { await page.waitForTimeout(250); }
  await page.waitForTimeout(750);
  if (i === 5) await snap('g2-play.png');
}
await snap('g3-play2.png');
const st = await page.evaluate(() => { const f = window.DEADINK.state(); return { mode: window.DEADINK.mode, fps: window.DEADINK.fps, wave: f[9], alive: f[11], hp: f[5], score: f[8], coins: f[7], kills: f[28], px: f[1], gun: f[13], ammo: f[16] }; });
st.ms = await page.evaluate(() => window.__ms); console.log(JSON.stringify(st));
console.log(log.length ? 'LOG:\n  ' + log.join('\n  ') : 'no console errors');
await browser.close(); server.close();
