// Drives a whole run by poking the Blood state: gate purchase, gun bench, boss wave, death, retry. Screenshots go to shots/.
import { chromium } from 'playwright';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { serve, root } from './serve.mjs';
const { server, base } = await serve();
function exe() { const cache = join(process.env.HOME, 'Library/Caches/ms-playwright'); for (const d of readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse()) { const p = join(cache, d, 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'); if (existsSync(p)) return p; } }
const browser = await chromium.launch({ executablePath: exe(), args: ['--use-angle=metal', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 })).newPage();
const log = []; page.on('pageerror', (e) => log.push('PAGEERROR ' + e.message)); page.on('console', (m) => ['error', 'warning'].includes(m.type()) && log.push(m.type() + ' ' + m.text().slice(0, 300)));
page.on('response', (r) => r.status() >= 400 && log.push('HTTP ' + r.status() + ' ' + r.url().replace(base, '')));
const shot = (n) => page.screenshot({ path: join(root, 'shots', n) });
const set = (o) => page.evaluate((o) => { const f = window.DEADINK.state(); for (const [k, v] of Object.entries(o)) f[+k] = v; }, o);
const get = () => page.evaluate(() => { const f = window.DEADINK.state(); return { mode: window.DEADINK.mode, wave: f[9], alive: f[11], hp: f[5], zones: f[12], level: f[29], gun: f[13], coins: f[7], score: f[8], px: f[1], boss: f[32] }; });
await page.goto(`${base}/web/game.html?q=1`); await page.waitForFunction(() => window.DEADINK, null, { timeout: 90000 });
await page.waitForTimeout(800); await page.keyboard.press('Enter'); await page.waitForTimeout(1500);
await page.mouse.move(1100, 450);
// 1. gate: 600 coins next to the first roadblock
await set({ 7: 600, 1: -3.2, 2: 0 }); await page.waitForTimeout(400); console.log('gate1', JSON.stringify(await get()));
await page.waitForTimeout(500); await shot('f1-gate.png');
// 2. gun bench
await set({ 7: 460, 1: -13, 2: 4.4 }); await page.waitForTimeout(500); console.log('bench', JSON.stringify(await get())); await page.mouse.down(); await page.waitForTimeout(1500); await page.mouse.up(); await shot('f2-smg.png');
// 3. rifle + the shutter gate and yard
await set({ 7: 1300, 1: -13, 2: 4.4 }); await page.waitForTimeout(400); await set({ 7: 1250, 1: 19.0, 2: 0 }); await page.waitForTimeout(1800); console.log('gate2', JSON.stringify(await get()));
await set({ 1: 24, 2: 0 }); await page.waitForTimeout(600); await shot('f3-yard.png');
// 4. boss wave: jump to wave 9, kill everything, let wave 10 start
await set({ 9: 9, 10: 0, 24: 0.1, 5: 100 }); await page.evaluate(() => { const f = window.DEADINK.state(); for (let i = 0; i < 140; i++) f[64 + i * 12] = 0; f[11] = 0; });
await page.mouse.down(); await page.waitForTimeout(3500); await shot('f4-boss.png'); console.log('boss', JSON.stringify(await get()));
// 4b. pause
await page.keyboard.press('Escape'); await page.waitForTimeout(400); await shot('f6-pause.png'); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
// 5. die
await set({ 5: 1 }); await page.waitForTimeout(6000); console.log('death', JSON.stringify(await get())); await shot('f5-over.png');
await page.mouse.up(); await page.keyboard.press('Enter'); await page.waitForTimeout(1500); console.log('retry', JSON.stringify(await get()));
console.log(log.length ? 'LOG:\n  ' + log.join('\n  ') : 'no console errors');
await browser.close(); server.close();
