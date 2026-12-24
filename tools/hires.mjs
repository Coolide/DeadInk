// Checks the render size on a retina-style screen (device pixel ratio 2) and that quality stays at full size when the frame rate is fine.
import { chromium } from 'playwright';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { serve, root } from './serve.mjs';
const { server, base } = await serve();
const cache = join(process.env.HOME, 'Library/Caches/ms-playwright'); let exe; for (const d of readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse()) { const p = join(cache, d, 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'); if (existsSync(p)) { exe = p; break; } }
const browser = await chromium.launch({ executablePath: exe, args: ['--use-angle=metal', '--autoplay-policy=no-user-gesture-required', '--disable-audio-output'] });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 })).newPage();
const log = []; page.on('pageerror', (e) => log.push('PAGEERROR ' + e.message)); page.on('console', (m) => ['error', 'warning'].includes(m.type()) && log.push(m.text().slice(0, 200)));
await page.goto(`${base}/web/game.html`); await page.waitForFunction(() => window.DEADINK, null, { timeout: 90000 });
await page.waitForTimeout(7500); await page.screenshot({ path: join(root, 'shots', 'h1-title.png') });
await page.keyboard.press('Enter'); await page.waitForTimeout(800); await page.evaluate(() => window.DEADINK.arm()); await page.mouse.move(1000, 450); await page.mouse.down();
for (let i = 0; i < 20; i++) { await page.mouse.move(900 + 250 * Math.sin(i), 420 + 130 * Math.cos(i * 1.7)); await page.waitForTimeout(500); }
await page.screenshot({ path: join(root, 'shots', 'h2-play.png') });
console.log(JSON.stringify(await page.evaluate(() => ({ res: window.__res, fps: window.DEADINK.fps, ms: window.__ms, dpr: devicePixelRatio, canvas: [document.getElementById('c').width, document.getElementById('c').height] }))));
console.log(log.length ? 'LOG:\n  ' + log.join('\n  ') : 'no console errors');
await browser.close(); server.close();
