// Spawns zombies on the far side of props, parks the hero opposite, and measures whether they arrive. Also screenshots health bars on hurt zombies.
// Usage: node tools/stuck.mjs
import { chromium } from 'playwright';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { serve, root } from './serve.mjs';
const { server, base } = await serve();
function exe() { const cache = join(process.env.HOME, 'Library/Caches/ms-playwright'); for (const d of readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse()) { const p = join(cache, d, 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'); if (existsSync(p)) return p; } }
const browser = await chromium.launch({ executablePath: exe(), args: ['--use-angle=metal', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', '--disable-audio-output'] });
const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 })).newPage();
const log = []; page.on('pageerror', (e) => log.push('PAGEERROR ' + e.message)); page.on('console', (m) => ['error', 'warning'].includes(m.type()) && log.push(m.type() + ' ' + m.text().slice(0, 300)));
await page.goto(`${base}/web/game.html?q=1`); await page.waitForFunction(() => window.DEADINK, null, { timeout: 90000 });
await page.waitForTimeout(800); await page.keyboard.press('Enter'); await page.waitForTimeout(1200); await page.evaluate(() => window.DEADINK.arm());
// scenarios: [hero x, hero z, [zombie spawn points]]
const scenes = {
  car: [-10, -2.5, [[-12, -10], [-10, -10], [-8, -10], [-6.5, -9.6], [-13.5, -9.2], [-11, -9.6], [-9, -9.8], [-7.5, -9.9]]],
  crates: [-11, -2.5, [[-14.5, -9.8], [-15, -8.6], [-16.8, -9.2], [-17.6, -8], [-16.2, -9.9], [-13, -9.9]]],
  barrier: [9.5, 1, [[9.4, -5], [8, -5], [11, -5], [10.2, -5.5], [7.2, -4.6]]],
  yard: [30, 0, [[30, -8.6], [33, -8.2], [28, -9], [41, 8.8], [31, 9], [44, 6.5]]],
  // zones 5 and 6 (spacing pass: container and forklift in the south-west corner, booth by the crane, warehouse, wagons to the east wall, a long and a short furnace): the dead start in every lane (see node tools/zonecheck.mjs --map) and walk to a hero at the gate, in the middle of the foundry and in the last-stand arena
  freight: [47.5, 0, [[53.4, 6.4], [81.5, 3.9], [54.5, -8], [58.2, -7], [68, -8], [72, -4], [72, 4], [64, 5], [58, 6.4], [55, 5], [58.4, -1.5], [77, -8], [77, 8], [88, -8], [88, 8], [93.5, 0], [99, 9]], 70],
  foundry: [85.5, 0, [[54.5, -8], [64, 5], [72, 0], [77, -8], [77, 8], [88, -8], [88, 8], [95, -9], [99, 9], [93.5, 0]], 60],
  arena: [99.6, 1, [[53.8, -5.8], [54, 0], [66, -8.5], [72.5, 0], [62, 4.5], [77, 0], [80, 8.5], [85.5, -8], [85.5, 0], [85.5, 8], [90, 0], [94, -9], [94, 9]], 70],
};
const run = async (name, [hx, hz, pts, long], secs = long || 10) => {
  await page.evaluate(([hx, hz, pts]) => {
    const f = window.DEADINK.state(); f[1] = hx; f[2] = hz; f[40] = 0; f[41] = 0; f[11] = 0; f[10] = 0; f[24] = 9999; f[12] = 6;
    for (let i = 0; i < 100; i++) f[128 + i * 20] = 0;
    pts.forEach(([x, z], i) => { const o = 128 + i * 20; f[o] = 1; f[o + 1] = 0; f[o + 2] = x; f[o + 3] = z; f[o + 4] = 0; f[o + 5] = 0; f[o + 6] = 100; f[o + 7] = 0; f[o + 8] = 0; f[o + 9] = 2.4; f[o + 10] = .4; f[o + 11] = 0; f[o + 12] = 100; f[o + 13] = 0; f[o + 14] = 0; f[o + 15] = 1; });
    f[11] = pts.length; f[92] = 0;
  }, [hx, hz, pts]);
  let t = 0, first = null; const samples = [];
  while (t < secs) {
    await page.waitForTimeout(500); t += .5;
    const r = await page.evaluate(([hx, hz, n]) => { const f = window.DEADINK.state(); f[5] = 150; f[1] = hx; f[2] = hz; let far = 0, worst = 0, alive = 0; for (let i = 0; i < n; i++) { const o = 128 + i * 20; if (f[o] === 0) continue; alive++; const d = Math.hypot(f[o + 2] - hx, f[o + 3] - hz); worst = Math.max(worst, d); if (d > 3) far++; } return { far, worst: +worst.toFixed(1), alive, tele: f[92] }; }, [hx, hz, pts.length]);
    samples.push(r); if (r.far === 0 && first === null) first = t;
  }
  const last = samples[samples.length - 1];
  console.log(name.padEnd(8), first === null ? 'DID NOT ALL ARRIVE' : 'all within 3 m after ' + first + 's', JSON.stringify(last), 'trace(far):', samples.map((s) => s.far).join(' '));
  return last;
};
const only = process.argv.slice(2).filter((a) => scenes[a]);   // node tools/stuck.mjs crates crates: only those scenes, in that order
for (const [k, v] of (only.length ? only.map((k) => [k, scenes[k]]) : Object.entries(scenes))) await run(k, v);
// health bars: hurt a crowd, screenshot
await page.evaluate(() => { const f = window.DEADINK.state(); const pts = [[-3, -4], [-1, -5], [1, -3.5], [3, -5], [-5, -3], [5, -2.5], [-2, 4], [2, 5], [0, -6]]; f[1] = 0; f[2] = 0; f[11] = 0; for (let i = 0; i < 100; i++) f[128 + i * 20] = 0;
  pts.forEach(([x, z], i) => { const o = 128 + i * 20, kind = i % 3 === 2 ? 2 : i % 3; const hp = [60, 100, 220][kind]; f[o] = 1; f[o + 1] = kind; f[o + 2] = x; f[o + 3] = z; f[o + 6] = hp * [0.2, 0.55, 0.9, 0.4, 0.7, 1, 0.3, 0.6, 0.15][i]; f[o + 12] = hp; f[o + 9] = 0.1; f[o + 15] = 1; f[o + 10] = .4; }); f[11] = pts.length; f[5] = 9999; });
await page.waitForTimeout(700); await page.screenshot({ path: join(root, 'shots', 's1-healthbars.png') });
console.log(log.length ? 'LOG:\n  ' + log.join('\n  ') : 'no console errors');
await browser.close(); server.close();
