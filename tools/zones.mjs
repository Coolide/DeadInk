// Tours zones 5 (freight yard) and 6 (foundry) in headless Chromium: the player's camera at a dozen stops, top-down overviews of both zones, the gates shut and open,
// and the zone card. Screenshots go to shots/z*.png. Also checks: no console errors, frame rate, the zone card says six zones.
// Usage: node tools/zones.mjs [--quick] [--zombies]   (--quick: fewer stops; --zombies: a crowd behind the hero at each stop)
import { chromium } from 'playwright';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { serve, root } from './serve.mjs';
const quick = process.argv.includes('--quick'), crowd = process.argv.includes('--zombies');
const { server, base } = await serve();
function exe() { const cache = join(process.env.HOME, 'Library/Caches/ms-playwright'); for (const d of readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse()) { const p = join(cache, d, 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'); if (existsSync(p)) return p; } }
const browser = await chromium.launch({ executablePath: exe(), args: ['--use-angle=metal', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', '--disable-audio-output'] });
const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 })).newPage();
const log = []; page.on('pageerror', (e) => log.push('PAGEERROR ' + e.message)); page.on('console', (m) => ['error', 'warning'].includes(m.type()) && log.push(m.type() + ' ' + m.text().slice(0, 300)));
page.on('response', (r) => r.status() >= 400 && log.push('HTTP ' + r.status() + ' ' + r.url().replace(base, '')));
const shot = (n) => page.screenshot({ path: join(root, 'shots', n) });
const set = (o) => page.evaluate((o) => { const f = window.DEADINK.state(); for (const [k, v] of Object.entries(o)) f[+k] = v; }, o);
const get = () => page.evaluate(() => { const f = window.DEADINK.state(); return { zones: f[12], px: +f[1].toFixed(1), pz: +f[2].toFixed(1), coins: f[7], alive: f[11], hp: Math.round(f[5]), near: [f[60], f[61], f[62], f[63]], tele: f[92], fps: +window.__fps?.toFixed?.(0) }; });
const kill = () => page.evaluate(() => { const f = window.DEADINK.state(); for (let i = 0; i < 100; i++) f[128 + i * 20] = 0; f[11] = 0; f[10] = 0; });
await page.goto(`${base}/web/game.html?q=1`); await page.waitForFunction(() => window.DEADINK, null, { timeout: 90000 });
await page.waitForTimeout(800); await page.keyboard.press('Enter'); await page.waitForTimeout(1200); await page.evaluate(() => window.DEADINK.arm());
await page.mouse.move(1100, 420);
// hero cannot die, no waves, every zone open
const calm = (z = 6) => set({ 12: z, 5: 100000, 35: 100000, 24: 99999, 9: 1, 7: 99999, 40: 0, 41: 0 });
const goto = async (x, z, wait = 1700) => { await set({ 1: x, 2: z, 3: 0, 4: 0, 5: 100000 }); await page.waitForTimeout(wait); };
const addZombies = (pts) => page.evaluate((pts) => { const f = window.DEADINK.state(); pts.forEach(([x, z, k], i) => { const o = 128 + i * 20; f.set([1, k || 0, x, z, 0, 0, [10, 10, 40, 400][k || 0], 0, i, [1.9, 4, 1.5, 2.3][k || 0] * .8, .4, 0, 40, 0, 0, 1, 0, 0, 0, 0], o); }); f[11] = pts.length; }, pts);
await calm(); await kill();
console.log('start', JSON.stringify(await get()));

// ---- 1. the zone card and the first gate of the new zones, from the player's camera
await goto(-8, 0, 1600); console.log('zone 1 for comparison', JSON.stringify(await page.evaluate(() => window.DEADINK.rinfo()))); await goto(28, 0, 1600); console.log('zone 3 for comparison', JSON.stringify(await page.evaluate(() => window.DEADINK.rinfo())));
await set({ 12: 4 }); await goto(46.2, 0, 2200); await set({ 7: 100 }); await shot('z0-gate4-shut.png');
const card = await page.evaluate(() => ({ text: document.getElementById('zonecard').innerText.replace(/\s+/g, ' '), dots: document.querySelectorAll('#zonecard .zdots i').length, on: document.querySelectorAll('#zonecard .zdots i.on').length }));
console.log('zone card at gate 4:', JSON.stringify(card)); if (card.dots !== 6 || !/OF 6/.test(card.text)) log.push('zone card should show six zones: ' + JSON.stringify(card));
await goto(47.6, 0, 400); await set({ 7: 3200 }); await page.waitForTimeout(1800); console.log('after paying gate 4:', JSON.stringify(await get())); await shot('z0-gate4-open.png');

// ---- 2. the tour from the player's camera
const stops5 = [['z1-plaza', 52.5, 0], ['z2-north-lane', 62, -8], ['z3-warehouse-south', 64, 4.8], ['z4-east-lane', 71.5, 0], ['z5-wagons', 68, 5.4]];
const stops6 = [['z6-west-lane', 77.5, 0], ['z7-middle-lane', 84, 0], ['z8-north-lane', 88, -8], ['z9-south-lane', 88, 8], ['z10-arena', 93.5, 0], ['z11-arena-east', 99.5, 4]];
await calm(); const tour = quick ? [stops5[0], stops5[2], stops6[1], stops6[4]] : [...stops5, ...stops6];
for (const [name, x, z] of tour) {
  await kill(); if (crowd) { const pts = []; for (let i = 0; i < 24; i++) pts.push([x - 3 - (i % 8) * .9 + Math.random() * .4, z + Math.floor(i / 8) * 1.1 - 1.1, i % 7 === 0 ? 2 : i % 5 === 0 ? 1 : 0]); await addZombies(pts); await set({ 9: 1, 24: 99999 }); }
  await goto(x, z, 2100); await shot(name + '.png'); const g = await get(); const ri = await page.evaluate(() => { const r = window.DEADINK.rinfo(); return r; }); console.log(name.padEnd(20), JSON.stringify({ px: g.px, pz: g.pz, fps: g.fps, tele: g.tele, drawCalls: ri.calls, triangles: ri.tris }));
}

// ---- 3. top-down overviews of both zones (a fixed camera, so the whole map and the props show)
await kill(); await goto(60, 0, 300);
const over = async (name, x, z, h = 44, back = 12) => { await page.evaluate(([x, z, h, back]) => window.DEADINK.camera({ pos: [x, h, z + back], look: [x, 0, z], fov: 42 }), [x, z, h, back]); await page.waitForTimeout(1200); await shot(name + '.png'); };
await over('zo1-yard-overview', 62, 0, 44, 10); await over('zo2-foundry-overview', 88, 0, 44, 10); await over('zo3-yard-topdown', 62, 0, 58, 2); await over('zo4-foundry-topdown', 88, 0, 58, 2);
if (!quick) { await over('zo5-yard-west', 54, -2, 30, 12); await over('zo6-yard-east', 70, -2, 30, 12); await over('zo7-foundry-west', 80, -2, 30, 12); await over('zo8-foundry-east', 96, -2, 30, 12); }
await page.evaluate(() => window.DEADINK.camera(null));

// ---- 4. the gates shut: gate 5 closed and gate 4 closed (zones 5 and 4)
await set({ 12: 5, 7: 100 }); await goto(72.2, 0, 2400); await shot('zg1-gate5-shut.png'); await set({ 7: 4500 }); await page.waitForTimeout(2600); await shot('zg2-gate5-open.png'); console.log('after paying gate 5:', JSON.stringify(await get()));
await calm(); await goto(99, 0, 1800);
// ---- 5. the dead break in: glass out of the new north windows, up through the new manholes (the same spawn effects the old zones have)
await calm(); await kill();
for (const [name, x, z, sites] of [['zs1-yard-windows', 62, 0, [[58.7, -9.9], [62.5, -9.9], [65.7, -9.9], [58.0, 7.4]]], ['zs2-foundry-windows', 88, 0, [[83.5, -9.9], [86.7, -9.9], [90.5, -9.9], [88.0, 7.4]]]]) {
  await goto(x, z, 1500); await page.evaluate((sites) => { for (const [sx, sz] of sites) window.DEADINK.fx.spawnFx(sx, sz, 0); }, sites); await page.waitForTimeout(350); await shot(name + '.png');
}
await goto(86, -2, 800);
// ---- 6. a crowd in the foundry: 90 of the dead round the hero, frame rate and render time
await kill(); const pts = []; for (let i = 0; i < 90; i++) pts.push([79 + (i % 18) * 1.1, -8 + Math.floor(i / 18) * 1.0, i % 9 === 0 ? 2 : i % 4 === 0 ? 1 : 0]); await addZombies(pts); await set({ 24: 99999, 9: 1 }); await goto(88, 0, 2500); await shot('zc1-crowd.png');
const crowd90 = await page.evaluate(() => ({ fps: window.__fps, ms: window.__ms, alive: window.DEADINK.state()[11] })); console.log('crowd of 90 in the foundry:', JSON.stringify({ fps: +crowd90.fps?.toFixed?.(0), renderMs: +crowd90.ms?.toFixed?.(1), alive: crowd90.alive }));
await kill();
const perf = await page.evaluate(() => ({ fps: window.__fps, ms: window.__ms })); console.log('fps in the arena', perf.fps?.toFixed?.(0), 'render ms', perf.ms?.toFixed?.(1));
console.log(log.length ? 'LOG:\n  ' + log.join('\n  ') : 'no console errors'); await browser.close(); server.close(); process.exit(log.length ? 1 : 0);
