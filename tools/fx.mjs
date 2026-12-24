// Triggers each visual effect on purpose and screenshots it: window and manhole breaks, the red aim outline, stamina trail, ray gun, every drop. Shots go to shots/x*.png.
import { chromium } from 'playwright';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { serve, root } from './serve.mjs';
const { server, base } = await serve();
function exe() { const cache = join(process.env.HOME, 'Library/Caches/ms-playwright'); for (const d of readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse()) { const p = join(cache, d, 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'); if (existsSync(p)) return p; } }
const browser = await chromium.launch({ executablePath: exe(), args: ['--use-angle=metal', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', '--disable-audio-output'] });
const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 })).newPage();
const log = []; page.on('pageerror', (e) => log.push('PAGEERROR ' + e.message)); page.on('console', (m) => ['error', 'warning'].includes(m.type()) && log.push(m.type() + ' ' + m.text().slice(0, 300)));
const shot = (n) => page.screenshot({ path: join(root, 'shots', n) });
await page.goto(`${base}/web/game.html?q=1`); await page.waitForFunction(() => window.DEADINK, null, { timeout: 90000 });
await page.waitForTimeout(800); await page.keyboard.press('Enter'); await page.waitForTimeout(1200); await page.evaluate(() => window.DEADINK.arm());
const prep = (hx, hz, extra = {}) => page.evaluate(([hx, hz, extra]) => { const f = window.DEADINK.state(); f[1] = hx; f[2] = hz; f[24] = 9999; f[12] = 4; f[5] = 9999; f[35] = 9999; f[11] = 0; f[10] = 0; for (let i = 0; i < 100; i++) f[128 + i * 20] = 0; for (let i = 0; i < 64; i++) f[2496 + i * 8] = 0; for (const [k, v] of Object.entries(extra)) f[+k] = v; }, [hx, hz, extra]);
const zomb = (i, kind, x, z, hp = 100) => page.evaluate(([i, kind, x, z, hp]) => { const f = window.DEADINK.state(), o = 128 + i * 20; f[o] = 1; f[o + 1] = kind; f[o + 2] = x; f[o + 3] = z; f[o + 4] = 0; f[o + 5] = 0; f[o + 6] = hp; f[o + 7] = 0; f[o + 9] = .3; f[o + 10] = .4; f[o + 12] = 100; f[o + 15] = 1; f[11] = Math.max(f[11], i + 1); }, [i, kind, x, z, hp]);
// 1. north window
await prep(-4, 0); await page.waitForTimeout(1200); await page.evaluate(() => { const f = window.DEADINK.state(); const o = 128; f[o] = 1; f[o + 1] = 0; f[o + 2] = -4.3; f[o + 3] = -9.9; f[o + 6] = 100; f[o + 9] = .5; f[o + 10] = .4; f[o + 12] = 100; f[o + 15] = 1; f[11] = 1; window.DEADINK.fx.spawnFx(-4.3, -9.9, 0); });
await page.waitForTimeout(110); await shot('x1-window-a.png'); await page.waitForTimeout(260); await shot('x1-window-b.png'); await page.waitForTimeout(900); await shot('x1-window-c.png');
// 2. west window and manhole
await prep(-12, 3); await zomb(0, 0, -18.9, 2.0); await page.evaluate(() => window.DEADINK.fx.spawnFx(-18.9, 2.0, 0)); await zomb(1, 0, 4.0, 7.4); await page.evaluate(() => window.DEADINK.fx.spawnFx(4.0, 7.4, 0));
await page.waitForTimeout(160); await shot('x2-west-a.png'); await page.waitForTimeout(500); await shot('x2-west-b.png');
await prep(2, 2); await zomb(0, 0, 4.0, 7.4); await page.evaluate(() => window.DEADINK.fx.spawnFx(4.0, 7.4, 0)); await page.waitForTimeout(200); await shot('x2-hole-a.png'); await page.waitForTimeout(500); await shot('x2-hole-b.png');
// 3. aim outline: a zombie under the cursor and one not
await prep(-8, 0); await zomb(0, 0, -3, 2); await zomb(1, 1, -2, -3); await zomb(2, 2, -5, 4.5); await page.waitForTimeout(600);
const [sx, sy] = await page.evaluate(() => window.DEADINK.project(-3, 1, 2)); await page.mouse.move(sx, sy); await page.waitForTimeout(300); await shot('x3-outline.png');
// 4. stamina trail: level 3 and running
await prep(-8, 0, { 78: 3 }); await page.waitForTimeout(500); await page.mouse.move(1100, 450); await page.keyboard.down('KeyD'); await page.waitForTimeout(700); await shot('x4-stamina.png'); await page.keyboard.up('KeyD');
// 5. drops: a row of everything
await prep(-6, 3); await page.evaluate(() => { const f = window.DEADINK.state(); const row = [[0, 25], [0, 35], [0, 120], [0, 1200], [1, 0], [2, 30], [3, 0], [4, 0], [5, 0], [6, 0]]; row.forEach(([k, v], i) => { const o = 2496 + i * 8; f[o] = 1; f[o + 1] = k; f[o + 2] = -13 + i * 2.1; f[o + 3] = -2; f[o + 4] = v; f[o + 5] = k ? 16 : 40; f[o + 6] = i * .7; f[o + 7] = 0; }); });
await page.waitForTimeout(150); await shot('x5-drops-pop.png'); await page.waitForTimeout(1600); await shot('x5-drops.png');
// 6. ray gun on a crowd
await prep(-12, 0, { 64: 0, 65: -1, 66: -1, 13: 7, 16: 20, 17: 100 }); for (let i = 0; i < 7; i++) await zomb(i, 0, -2 + (i % 3) * .9, -1.4 + Math.floor(i / 3) * 1.1, 6); await page.mouse.move(1000, 450);
await page.mouse.down(); await page.waitForTimeout(430); await shot('x6-ray-a.png'); await page.waitForTimeout(230); await shot('x6-ray-b.png'); await page.mouse.up();
console.log(log.length ? 'LOG:\n  ' + log.join('\n  ') : 'no console errors'); await browser.close(); server.close();
