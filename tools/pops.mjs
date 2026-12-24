// Plays until zombies die, then takes a short run of screenshots so the kill pop (spring, drift, hold, fly to the score) can be inspected.
import { chromium } from 'playwright';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { serve, root } from './serve.mjs';
const { server, base } = await serve();
const cache = join(process.env.HOME, 'Library/Caches/ms-playwright'); let exe; for (const d of readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse()) { const p = join(cache, d, 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'); if (existsSync(p)) { exe = p; break; } }
const browser = await chromium.launch({ executablePath: exe, args: ['--use-angle=metal', '--autoplay-policy=no-user-gesture-required', '--disable-audio-output'] });
const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 })).newPage();
const log = []; page.on('pageerror', (e) => log.push('PAGEERROR ' + e.message)); page.on('console', (m) => ['error', 'warning'].includes(m.type()) && log.push(m.text().slice(0, 200)));
await page.goto(`${base}/web/game.html`); await page.waitForFunction(() => window.DEADINK, null, { timeout: 90000 }); await page.waitForTimeout(1500);
await page.keyboard.press('Enter'); await page.waitForTimeout(1200); await page.evaluate(() => window.DEADINK.arm()); await page.keyboard.press('KeyF'); await page.evaluate(() => { window.DEADINK.state()[5] = 1e6; });
let n = 0;
for (let i = 0; i < 400 && n < 5; i++) {
  await page.mouse.move(700 + 400 * Math.sin(i / 7), 450 + 250 * Math.cos(i / 5)); await page.waitForTimeout(60);
  if (await page.evaluate(() => window.DEADINK.pops()) > 0) { for (let k = 0; k < 4; k++) { await page.screenshot({ path: join(root, 'shots', `pop${n}-${k}.png`), clip: { x: 0, y: 0, width: 1600, height: 450 } }); await page.waitForTimeout(150); } n++; await page.waitForTimeout(500); }
}
await page.waitForTimeout(2500); console.log('score readout', await page.evaluate(() => document.getElementById('score').textContent), 'vs state', await page.evaluate(() => window.DEADINK.state()[8]), 'pops in flight', await page.evaluate(() => window.DEADINK.pops()));
console.log(JSON.stringify(await page.evaluate(() => { const f = window.DEADINK.state(); return { mode: window.DEADINK.mode, kills: f[28], score: f[8], ammo: f[16], wave: f[9], alive: f[11], hp: f[5] }; })), 'series', n, log.length ? 'LOG:\n  ' + log.join('\n  ') : 'no console errors');
await browser.close(); server.close();
