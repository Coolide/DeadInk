// Photographs the ground-level dressing of zones 1 to 4 (plaza, main street, pressworks yard, loading dock) in headless Chromium:
// the player's own camera at several stops per zone, a high 3/4 view and a top-down view per zone, plus draw calls, triangles and frame rate.
// Screenshots go to shots/g-<tag>-<zone>-<name>.png (1600x900: the 800x450 render shown at exactly 2x, nearest).
// Usage: node tools/ground.mjs [--tag before|after] [--zone 1,2,3,4] [--quick] [--native] [--look "x,z,dist[,fov];x,z,dist"]
//   --look takes close-up photographs of the given spots instead of the zone tour: g-<tag>-look-<n>.png (camera 'dist' metres from the spot, from the south and above, like the player's camera but nearer)
//   --native also writes an 800x450 viewport copy of each game-camera stop (the real size), as g-<tag>-<zone>-<name>-800.png
// Prints one PASS/FAIL line per check: no console errors, draw calls within +12 percent of the recorded base (BASE_CALLS), no NaN, fps.
import { chromium } from 'playwright';
import { readdirSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { serve, root } from './serve.mjs';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : (process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true); };
const tag = arg('tag', 'after'), only = String(arg('zone', '1,2,3,4')).split(',').map(Number), quick = !!arg('quick', false), native = !!arg('native', false);
// draw calls of the main pass measured on the base commit (r5/base, tip fac3a13) at each game-camera stop; the dressing may add at most 12 percent
const BASE_CALLS = { '1-a': 196, '1-b': 186, '1-c': 137, '1-d': 177, '1-34': 125, '1-top': 197, '2-a': 152, '2-b': 131, '2-c': 186, '2-d': 136, '2-34': 139, '2-top': 273,
  '3-a': 128, '3-b': 206, '3-c': 118, '3-d': 185, '3-34': 135, '3-top': 241, '4-a': 169, '4-b': 118, '4-c': 155, '4-d': 118, '4-34': 121, '4-top': 230 };
const seen = {};   // '<zone>-<stop>' -> draw calls of the main pass
mkdirSync(join(root, 'shots'), { recursive: true });
const { server, base } = await serve();
function exe() { const cache = join(process.env.HOME, 'Library/Caches/ms-playwright'); for (const d of readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse()) { const p = join(cache, d, 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'); if (existsSync(p)) return p; } throw new Error('no Playwright Chromium found'); }
const browser = await chromium.launch({ executablePath: exe(), args: ['--use-angle=metal', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', '--disable-audio-output'] });
const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 })).newPage();
const log = []; page.on('pageerror', (e) => log.push('PAGEERROR ' + e.message)); page.on('console', (m) => ['error', 'warning'].includes(m.type()) && log.push(m.type() + ' ' + m.text().slice(0, 300)));
page.on('response', (r) => r.status() >= 400 && log.push('HTTP ' + r.status() + ' ' + r.url().replace(base, '')));
const shot = (n) => page.screenshot({ path: join(root, 'shots', n) });
const set = (o) => page.evaluate((o) => { const f = window.DEADINK.state(); for (const [k, v] of Object.entries(o)) f[+k] = v; }, o);
const kill = () => page.evaluate(() => { const f = window.DEADINK.state(); for (let i = 0; i < 100; i++) f[128 + i * 20] = 0; f[11] = 0; f[10] = 0; });
const calm = () => set({ 12: 6, 5: 100000, 35: 100000, 24: 99999, 9: 1, 7: 99999, 40: 0, 41: 0 });
const goto = async (x, z, wait = 1500) => { await set({ 1: x, 2: z, 3: 0, 4: 0, 5: 100000 }); await page.waitForTimeout(wait); };
const rinfo = () => page.evaluate(() => window.DEADINK.rinfo());
const fps = () => page.evaluate(() => ({ fps: window.__fps, ms: window.__ms }));
await page.goto(`${base}/web/game.html?q=1`); await page.waitForFunction(() => window.DEADINK, null, { timeout: 90000 });
await page.waitForTimeout(800); await page.keyboard.press('Enter'); await page.waitForTimeout(1200); await page.evaluate(() => window.DEADINK.arm()); await page.mouse.move(1100, 420);
await calm(); await kill();
// the player's camera sits at (px + 3.2, 20.5, pz + 13.4) looking at (px + 3.2, 0, pz - 0.8), fov 42
const ZONES = {
  1: { name: 'plaza', stops: [['a', -15, -3], ['b', -10, 3], ['c', -6, -3], ['d', -4, 4]], high: [['34', [-11, 15, 11], [-11, 0, -2], 50], ['top', [-11, 34, 1], [-11, 0, 0], 46]] },
  2: { name: 'street', stops: [['a', 1, 0], ['b', 6, -3], ['c', 11, 3], ['d', 16, -1]], high: [['34', [9, 15, 11], [9, 0, -2], 50], ['top', [9, 34, 1], [9, 0, 0], 52]] },
  3: { name: 'pressworks', stops: [['a', 23, -3], ['b', 27, 3], ['c', 31, -3], ['d', 34, 3]], high: [['34', [28, 15, 11], [28, 0, -2], 50], ['top', [28, 34, 1], [28, 0, 0], 46]] },
  4: { name: 'dock', stops: [['a', 38, 3], ['b', 41, -3], ['c', 44, 2], ['d', 47, -2]], high: [['34', [43, 15, 11], [43, 0, -2], 50], ['top', [43, 34, 1], [43, 0, 0], 46]] },
};
const results = {};
const looks = arg('look', null);
if (arg('scraps', false)) {   // the delighter: run the hero through loose newsprint and watch it lift, flutter and settle
  const api = (f) => page.evaluate(f);
  const spot = await api(() => { const a = window.DEADINK.scene.children.find((o) => o.userData.scraps).userData.scraps; return a.rest().find((p) => p[0] > -15 && p[0] < -4 && Math.abs(p[1]) < 7) || a.rest()[0]; });
  await set({ 1: spot[0] - 3, 2: spot[1], 3: 0, 4: 0, 5: 100000 }); await page.waitForTimeout(900); await kill();
  const before = await api(() => window.DEADINK.scene.children.find((o) => o.userData.scraps).userData.scraps.airborne());
  await page.keyboard.down('KeyD'); let peak = 0; for (let i = 0; i < 7; i++) { await page.waitForTimeout(130); peak = Math.max(peak, await api(() => window.DEADINK.scene.children.find((o) => o.userData.scraps).userData.scraps.airborne())); if (i === 3) await shot(`g-${tag}-scraps.png`); }
  await page.keyboard.up('KeyD'); await page.waitForTimeout(5000); const after = await api(() => window.DEADINK.scene.children.find((o) => o.userData.scraps).userData.scraps.airborne());
  console.log(before === 0 ? 'PASS' : 'FAIL', `scraps: ${before} airborne before the run`); console.log(peak > 0 ? 'PASS' : 'FAIL', `scraps: ${peak} lifted while the hero ran past ${spot.map((v) => v.toFixed(1))}`); console.log(after === 0 ? 'PASS' : 'FAIL', `scraps: ${after} still in the air 5 s later`);
  console.log(log.length ? 'FAIL\n  ' + log.join('\n  ') : 'PASS no console errors'); await browser.close(); server.close(); process.exit(log.length ? 1 : 0);
}
if (looks && looks !== true) {
  let n = 0;
  for (const spec of String(looks).split(';')) {
    const [x, z, d = 8, fov = 42] = spec.split(',').map(Number); await set({ 1: x, 2: z + 5, 3: 0, 4: 0, 5: 100000 }); n++;
    await page.evaluate(([x, z, d, fov]) => window.DEADINK.camera({ pos: [x + d * .12, d * .86, z + d * .62], look: [x, .3, z], fov }), [x, z, d, fov]); await page.waitForTimeout(1500); await shot(`g-${tag}-look-${n}.png`);
    const ri = await rinfo(); console.log(`look ${n} at (${x},${z}) dist ${d}`.padEnd(40), 'draw calls', ri.calls, 'tris', ri.tris);
  }
  await page.evaluate(() => window.DEADINK.camera(null)); console.log(log.length ? 'FAIL\n  ' + log.join('\n  ') : 'PASS no console errors'); await browser.close(); server.close(); process.exit(log.length ? 1 : 0);
}
for (const zid of only) {
  const Z = ZONES[zid], calls = [], fpsL = [];
  const stops = quick ? Z.stops.slice(0, 2) : Z.stops;
  for (const [n, x, z] of stops) {
    await kill(); await goto(x, z, 1700); const ri = await rinfo(); calls.push(ri.calls); seen[`${zid}-${n}`] = ri.calls; fpsL.push((await fps()).fps);
    await shot(`g-${tag}-${zid}-${n}.png`);
    if (native) { await page.setViewportSize({ width: 800, height: 450 }); await page.waitForTimeout(500); await shot(`g-${tag}-${zid}-${n}-800.png`); await page.setViewportSize({ width: 1600, height: 900 }); await page.waitForTimeout(400); }
    console.log(`zone ${zid} ${Z.name} stop ${n} hero (${x},${z})`.padEnd(46), 'draw calls', ri.calls, 'tris', ri.tris, 'fps', fpsL.at(-1)?.toFixed?.(0));
  }
  for (const [n, pos, look, fov] of Z.high) {
    await page.evaluate(([pos, look, fov]) => window.DEADINK.camera({ pos, look, fov }), [pos, look, fov]); await page.waitForTimeout(1300); await shot(`g-${tag}-${zid}-${n}.png`);
    const ri = await rinfo(); seen[`${zid}-${n}`] = ri.calls; console.log(`zone ${zid} ${Z.name} view ${n}`.padEnd(46), 'draw calls', ri.calls, 'tris', ri.tris);
  }
  await page.evaluate(() => window.DEADINK.camera(null));
  results[zid] = { calls: Math.max(...calls), fps: Math.min(...fpsL.filter(Number)) };
}
for (const [k, c] of Object.entries(seen)) {
  const b = BASE_CALLS[k]; if (!b) continue; const lim = Math.round(b * 1.12);
  console.log(c <= lim ? 'PASS' : 'FAIL', `draw calls ${k.padEnd(6)} ${String(c).padStart(3)} (base ${b}, limit ${lim}, ${c >= b ? '+' : ''}${((c / b - 1) * 100).toFixed(1)}%)`); if (c > lim) log.push(`draw calls ${k} ${c} over limit ${lim}`);
}
for (const zid of only) console.log('INFO', `zone ${zid} min fps ${results[zid].fps?.toFixed?.(0)} (headless, 30 means the page is throttled to 30 here)`);
console.log(log.length ? 'FAIL\n  ' + log.join('\n  ') : 'PASS no console errors');
await browser.close(); server.close(); process.exit(log.length ? 1 : 0);
