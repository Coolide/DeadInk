// Photographs the ground-level dressing of zones 5 (freight yard) and 6 (foundry): from the player's camera at a dozen stops, and from high 3/4 angles.
// Every view is saved twice: the real 800 x 450 render (g5-<tag>-<view>.png, the pixels the player sees, no HUD) and, with --full, the whole page.
// Prints the draw calls and triangles of one main pass per view and compares them with the base commit (BASE_CALLS below; limit +12 percent).
// Usage: node tools/ground5.mjs [--tag before|after|x] [--only name,name] [--quick] [--full] [--zoom] [--crowd]
//   --zoom   adds close 3/4 views of single clusters (props, rails, the channel) for detail checks
//   --crowd  adds 24 of the dead walking round the hero at each stop (the readability check: hero and dead must still see each other)
import { chromium } from 'playwright';
import { existsSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { serve, root } from './serve.mjs';
import { DRESS5, DRESS6, DRESS_H, DRESS_HALF, WALK_MAX, DRESS_EXEMPT, DRESS_ROUND, ARENA, zoneColliders } from '../web/src/zonemap.js';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : (process.argv[i + 1] === undefined || process.argv[i + 1].startsWith('--') ? true : process.argv[i + 1]); };
const tag = arg('tag', 'after'), quick = !!arg('quick', false), full = !!arg('full', false), zoom = !!arg('zoom', false), crowd = !!arg('crowd', false), only = arg('only', '') === true ? [] : String(arg('only', '')).split(',').filter(Boolean);
// draw calls of the main pass on the base commit (fac3a13), per view (the five close-up cameras that were moved were measured again on the base). The limit is +12 percent.
const BASE_CALLS = {"p5-plaza": 118, "p5-north-lane": 104, "p5-warehouse-south": 123, "p5-east-lane": 115, "p5-wagons": 127, "p5-crane-corner": 107, "p5-booth": 142, "p6-west-lane": 114, "p6-middle-lane": 101, "p6-north-lane": 85, "p6-south-lane": 102, "p6-arena": 90, "p6-arena-east": 96, "p6-arena-north": 83, "h5-sw": 165, "h5-se": 202, "h5-top": 224, "h6-sw": 94, "h6-se": 142, "h6-top": 136, "c5-rails": 47, "c5-containers": 74, "c5-crane": 66, "c5-warehouse": 84, "c5-forklift": 49, "c6-channel": 60, "c6-pit": 49, "c6-slag": 36, "c6-furnace-n": 51, "c6-west-gate": 53};
mkdirSync(join(root, 'shots'), { recursive: true });
// ---- the dressing rules, checked on the data before the browser starts: nothing taller than a step (WALK_MAX) may stand where the dead walk, and nothing may overlap a collider
{
  let bad = 0, low = 0, tall = 0; const cols = zoneColliders();
  for (const [type, x, z, rot = 0] of [...DRESS5, ...DRESS6]) {
    const h = DRESS_H[type]; if (h === undefined) { console.log('FAIL dress: unknown type', type); bad++; continue; }
    if (h <= WALK_MAX || DRESS_EXEMPT.includes(type)) { low++; continue; }
    tall++; const [hx, hz] = DRESS_HALF[type] || [.5, .5], ez = DRESS_ROUND.includes(type) ? Math.max(hx, hz) : Math.abs(hx * Math.sin(rot)) + Math.abs(hz * Math.cos(rot));
    if (Math.abs(z) - ez < ARENA.z + .05) { console.log(`FAIL dress: ${type} at (${x}, ${z}) is ${h} m tall and reaches z ${(Math.sign(z) * (Math.abs(z) - ez)).toFixed(2)} where the dead walk`); bad++; }
    for (const [cx, cz, chx, chz] of cols) if (Math.abs(x - cx) < chx + hx && Math.abs(z - cz) < (chz < 0 ? chx : chz) + ez) { console.log(`FAIL dress: ${type} at (${x}, ${z}) overlaps a collider`); bad++; }
  }
  // nothing may sit inside a solid prop (the spacing pass moved the props: dressing that was left behind would poke out of them). Distance from the piece's middle to the collider's edge, at least .3 m
  const sdf = ([cx, cz, hx, hz, r], x, z) => { const dx = x - cx, dz = z - cz; if (hz < 0) return Math.hypot(dx, dz) - hx; const lx = Math.abs(dx * Math.cos(r) - dz * Math.sin(r)), lz = Math.abs(dx * Math.sin(r) + dz * Math.cos(r)), ax = lx - hx, az = lz - hz; return ax > 0 || az > 0 ? Math.hypot(Math.max(ax, 0), Math.max(az, 0)) : Math.max(ax, az); };
  for (const [type, x, z] of [...DRESS5, ...DRESS6]) { const d = Math.min(...cols.map((c) => sdf(c, x, z))); if (d < .3) { console.log(`FAIL dress: ${type} at (${x}, ${z}) is ${d.toFixed(2)} m from a collider (inside or touching it)`); bad++; } }
  console.log(bad ? `FAIL dressing rules (${bad})` : `PASS dressing rules: ${low} low pieces (at most ${WALK_MAX} m, anywhere), ${tall} tall pieces (all beyond the arena edge z = +-${ARENA.z})`);
  if (bad) process.exit(1);
}
const { server, base } = await serve();
function exe() { const cache = join(process.env.HOME, 'Library/Caches/ms-playwright'); for (const d of readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse()) { const p = join(cache, d, 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'); if (existsSync(p)) return p; } }
const browser = await chromium.launch({ executablePath: exe(), args: ['--use-angle=metal', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', '--disable-audio-output'] });
const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 })).newPage();
const log = []; page.on('pageerror', (e) => log.push('PAGEERROR ' + e.message + ' | ' + String(e.stack || '').split('\n').slice(1, 3).map((l) => l.trim().replace(/^at /, '').replace(/https?:\/\/[^/]+/, '')).join(' < '))); page.on('console', (m) => ['error', 'warning'].includes(m.type()) && log.push(m.type() + ' ' + m.text().slice(0, 300)));
page.on('response', (r) => r.status() >= 400 && log.push('HTTP ' + r.status() + ' ' + r.url().replace(base, '')));
const set = (o) => page.evaluate((o) => { const f = window.DEADINK.state(); for (const [k, v] of Object.entries(o)) f[+k] = v; }, o);
const kill = () => page.evaluate(() => { const f = window.DEADINK.state(); for (let i = 0; i < 100; i++) f[128 + i * 20] = 0; f[11] = 0; f[10] = 0; });
const addZombies = (pts) => page.evaluate((pts) => { const f = window.DEADINK.state(); pts.forEach(([x, z, k], i) => { const o = 128 + i * 20; f.set([1, k || 0, x, z, 0, 0, [10, 10, 40, 400][k || 0], 0, i, [1.9, 4, 1.5, 2.3][k || 0] * .8, .4, 0, 40, 0, 0, 1, 0, 0, 0, 0], o); }); f[11] = pts.length; }, pts);
await page.goto(`${base}/web/game.html?px=2${arg('q', '') === true ? '' : arg('q', '')}`); await page.waitForFunction(() => window.DEADINK, null, { timeout: 90000 });
await page.waitForTimeout(800); await page.keyboard.press('Enter'); await page.waitForTimeout(1200); await page.evaluate(() => window.DEADINK.arm()); await page.mouse.move(1100, 420);
const calm = () => set({ 12: 6, 5: 100000, 35: 100000, 24: 99999, 9: 1, 7: 99999, 40: 0, 41: 0 });
const goto = async (x, z, wait = 2100) => { await set({ 1: x, 2: z, 3: 0, 4: 0, 5: 100000 }); await page.waitForTimeout(wait); };
const res = await page.evaluate(() => window.__res); console.log('render size', JSON.stringify(res), '(width, height, pixel scale)');
const results = {};
async function snap(name, extra = {}) {
  const png = await page.evaluate(() => document.getElementById('c').toDataURL('image/png').split(',')[1]); writeFileSync(join(root, 'shots', `g5-${tag}-${name}.png`), Buffer.from(png, 'base64'));
  if (full) await page.screenshot({ path: join(root, 'shots', `g5-${tag}-${name}-full.png`) });
  const ri = await page.evaluate(() => window.DEADINK.rinfo()), fps = await page.evaluate(() => window.__fps);
  results[name] = { calls: ri.calls, tris: ri.tris, fps: +(fps || 0).toFixed(0), ...extra };
  const b = BASE_CALLS[name], lim = b ? Math.ceil(b * 1.12) : null;
  console.log(name.padEnd(22), 'calls', String(ri.calls).padStart(4), 'tris', String(ri.tris).padStart(7), 'fps', String(+(fps || 0).toFixed(0)).padStart(3), lim ? (ri.calls <= lim ? `ok (base ${b}, limit ${lim})` : `OVER BUDGET (base ${b}, limit ${lim})`) : '');
}
// ---- the player's camera: [name, hero x, hero z]
const G5 = [['p5-plaza', 52.5, 0], ['p5-north-lane', 62, -8], ['p5-warehouse-south', 64, 4.8], ['p5-east-lane', 71.5, 0], ['p5-wagons', 68, 5.4], ['p5-crane-corner', 54, -7], ['p5-booth', 52.5, 5]];
const G6 = [['p6-west-lane', 77.5, 0], ['p6-middle-lane', 84, 0], ['p6-north-lane', 88, -8], ['p6-south-lane', 88, 8], ['p6-arena', 93.5, 0], ['p6-arena-east', 99.5, 4], ['p6-arena-north', 96, -7]];
let stops = [...G5, ...G6]; if (quick) stops = [G5[0], G5[2], G5[4], G6[1], G6[2], G6[4]];
await calm(); await kill();
for (const [name, x, z] of stops) {
  if (only.length && !only.includes(name)) continue;
  await kill(); if (crowd) { const pts = []; for (let i = 0; i < 24; i++) pts.push([x - 3 - (i % 8) * .9 + Math.random() * .4, Math.max(-9, Math.min(9, z + Math.floor(i / 8) * 1.1 - 1.1)), i % 7 === 0 ? 2 : i % 5 === 0 ? 1 : 0]); await addZombies(pts); await set({ 9: 1, 24: 99999 }); }
  await goto(x, z); await snap(name);
}
// ---- high 3/4 views from a fixed camera: [name, camera pos, look at, fov]
const hi = [['h5-sw', [44, 26, 22], [58, 0, 0]], ['h5-se', [76, 26, 22], [64, 0, 0]], ['h5-top', [62, 50, 4], [62, 0, 0]], ['h6-sw', [70, 26, 22], [84, 0, 0]], ['h6-se', [98, 30, 24], [90, 0, 0]], ['h6-top', [88, 50, 4], [88, 0, 0]]];
const closeUps = [['c5-rails', [60, 13, 15.5], [62, 0, 8.6]], ['c5-containers', [52, 8, 7], [56, 0, -1]], ['c5-crane', [58, 9, 1], [51.8, 0, -8.4]], ['c5-warehouse', [58, 8, 11], [64, 0, 3]], ['c5-forklift', [52, 12, 14.5], [55, 0, 8.7]],
  ['c5-sw-corner', [49, 11, 17], [53.5, 0, 7.5]], ['c5-ne-corner', [68, 10, 7], [72, 0, -4]], ['c6-circle', [76, 12, 14], [81.5, 0, 4]], ['c6-short-furnace', [86, 8, 13], [90, 0, 4.2]],   // the spacing pass's new places (no base numbers: the base had nothing there)
  ['c6-channel', [74.9, 4.2, .3], [86, 0, 0]], ['c6-pit', [90, 8, 10], [96.5, 0, 0]], ['c6-slag', [94, 6, 12], [98.2, 0, 5.8]], ['c6-furnace-n', [80, 8, -1], [85, 0, -7]], ['c6-west-gate', [77, 7, 8], [76, 0, 0]]];
await kill(); await goto(60, 0, 300);
const camAt = async (name, pos, look, fov = 42) => { await page.evaluate(([pos, look, fov]) => window.DEADINK.camera({ pos, look, fov }), [pos, look, fov]); await page.waitForTimeout(1300); await snap(name); };
for (const [name, pos, look] of [...(quick ? hi.slice(0, 1).concat(hi.slice(3, 4)) : hi), ...(zoom ? closeUps : [])]) { if (only.length && !only.includes(name)) continue; await camAt(name, pos, look, name.startsWith('c') ? 36 : 42); }
await page.evaluate(() => window.DEADINK.camera(null));
// ---- totals: all six zones open, the hero in the middle of each zone, mean fps
await goto(62, 0, 1500); const f5 = await page.evaluate(() => window.__fps); await goto(88, 0, 1500); const f6 = await page.evaluate(() => window.__fps);
const sum = Object.values(results).reduce((a, r) => a + r.calls, 0);
console.log(`fps (headless, one Mac): zone 5 ${f5?.toFixed?.(0)}, zone 6 ${f6?.toFixed?.(0)}; sum of main-pass draw calls over ${Object.keys(results).length} views: ${sum}`);
writeFileSync(join(root, 'shots', `g5-${tag}.json`), JSON.stringify({ tag, results, sum }, null, 1));
console.log(log.length ? 'LOG:\n  ' + log.join('\n  ') : 'no console errors');
await browser.close(); server.close(); process.exit(log.length ? 1 : 0);
