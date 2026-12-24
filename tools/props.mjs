// Walks the hero straight at props and checks where it stops, so the sim's colliders match what is on screen.
import { chromium } from 'playwright';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { serve } from './serve.mjs';
const { server, base } = await serve();
const cache = join(process.env.HOME, 'Library/Caches/ms-playwright'); let exe; for (const d of readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse()) { const p = join(cache, d, 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'); if (existsSync(p)) { exe = p; break; } }
const browser = await chromium.launch({ executablePath: exe, args: ['--use-angle=metal', '--autoplay-policy=no-user-gesture-required', '--disable-audio-output'] });
const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
const log = []; page.on('pageerror', (e) => log.push('PAGEERROR ' + e.message));
await page.goto(`${base}/web/game.html?px=2`); await page.waitForFunction(() => window.DEADINK, null, { timeout: 90000 }); await page.waitForTimeout(800);
await page.keyboard.press('Enter'); await page.waitForTimeout(800); await page.evaluate(() => window.DEADINK.arm());
// [name, start x, start z, key, expected stop (axis value)]
const cases = [['trace barrel', -15.6, -3.5, 'KeyW', 'z', null], ['barrel -15.6,-7.4', -15.6, -3.5, 'KeyW', 'z', -7.4 + .43 + .45], ['crate -14,-7', -14, -3.5, 'KeyW', 'z', -7 + .55 + .45], ['press 30,-6', 30, -2, 'KeyW', 'z', -6 + 1.1 + .45], ['barrier 14,4 (turned)', 14, 8, 'KeyW', 'z', null], ['roll 44,-1.2', 40, -1.2, 'KeyD', 'x', 44 - .9 - .45], ['lamp 27,9.6', 27, 5, 'KeyS', 'z', 9.6 - .25 - .45],
  // zones 5 and 6 (the hero walks into each prop from a free side and stops where its model ends; the positions are the spacing pass's layout)
  ['warehouse 65.8,-2', 65.8, 6, 'KeyW', 'z', -2 + 3 + .45], ['container 53.35,8.95', 54, 3, 'KeyS', 'z', 8.95 - 1.22 - .45], ['tank wagon 64,8.9', 64, 4, 'KeyS', 'z', 8.9 - 1.3 - .45], ['flat wagon 70.4,8.9', 70.4, 4, 'KeyS', 'z', 8.9 - 1.3 - .45], ['crane base 51.4,-9', 57, -9, 'KeyA', 'x', 51.4 + 1.3 + .45],
  ['booth 51.1,-6.6', 57, -6.6, 'KeyA', 'x', 51.1 + .95 + .45], ['forklift 51.05,6.3', 51.05, 0, 'KeyS', 'z', 6.3 - 1.3 - .45], ['furnace A 85.5,-4.25', 85.5, 0, 'KeyW', 'z', -4.25 + 1.75 + .45], ['furnace B 90,4.25 (short)', 90, 0, 'KeyS', 'z', 4.25 - 1.75 - .45], ['ladle 96.5,0', 90, 0, 'KeyD', 'x', 96.5 - 1.4 - .45],
  ['slag pot 100.95,5.3', 96, 5.3, 'KeyD', 'x', 100.95 - .9 - .45], ['gate wall 74.4,6.9', 70, 6.9, 'KeyD', 'x', 74.4 - .8 - .45], ['gate wall 49.3,-6.9', 46, -6.9, 'KeyD', 'x', 49.3 - .8 - .45]];
await page.evaluate(() => { const f = window.DEADINK.state(); f[5] = 100000; f[12] = 6; });   // plenty of health, every zone open
for (const [name, x, z, key, axis, want] of cases) {
  await page.evaluate(([x, z]) => { const f = window.DEADINK.state(); f[1] = x; f[2] = z; f[3] = 0; f[4] = 0; f[5] = 100000; }, [x, z]);
  await page.keyboard.down(key); const tr = []; for (let i = 0; i < 8; i++) { await page.waitForTimeout(200); if (name === 'trace barrel') tr.push(await page.evaluate(() => { const f = window.DEADINK.state(); return f[1].toFixed(2) + ',' + f[2].toFixed(2); })); } await page.keyboard.up(key); if (tr.length) console.log(tr.join('  '));
  const got = await page.evaluate((axis) => { const f = window.DEADINK.state(); return axis === 'x' ? f[1] : f[2]; }, axis);
  console.log(name.padEnd(24), 'stopped at', got.toFixed(2), want === null ? '' : `(expected about ${want.toFixed(2)})  ${Math.abs(got - want) < .35 ? 'ok' : 'CHECK'}`);
}
console.log(log.length ? 'LOG:\n  ' + log.join('\n  ') : 'no console errors');
await browser.close(); server.close();
