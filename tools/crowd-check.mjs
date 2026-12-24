// Does the crowd (crowd.js: every zombie in a few instanced draws) look the same as the plain rigs it replaced?
// Puts a still group of zombies of every kind in view, takes the canvas once drawn as a crowd and once with every zombie forced to be a plain rig, and compares the pixels.
// Then tints one zombie the way a hook would (change uTint and uGlow on the materials under z.g) and checks that only that zombie changes, in both ways of drawing.
// Usage: node tools/crowd-check.mjs   (writes shots/crowd-*.png). Exit code 1 when the two drawings differ by more than a few pixels.
import { chromium } from 'playwright';
import { existsSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { serve, root } from './serve.mjs';
mkdirSync(join(root, 'shots'), { recursive: true });
const { server, base } = await serve();
function exe() { const cache = join(process.env.HOME, 'Library/Caches/ms-playwright'); for (const d of readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse()) { const p = join(cache, d, 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'); if (existsSync(p)) return p; } }
const browser = await chromium.launch({ executablePath: exe(), args: ['--use-angle=metal', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 })).newPage();
const log = []; page.on('pageerror', (e) => log.push('PAGEERROR ' + e.message)); page.on('console', (m) => ['error', 'warning'].includes(m.type()) && log.push(m.type() + ' ' + m.text().slice(0, 300)));
// the timestamp the game sees is frozen on demand (window.__fts, like tools/flicker.mjs): the animated ground dressing of round 5 (lamp flicker, drifting newsprint) must not count as a difference between the two drawing paths
await page.addInitScript(() => { const raf = window.requestAnimationFrame.bind(window); window.__fts = null; window.__lastTs = 0; window.requestAnimationFrame = (cb) => raf((ts) => { window.__lastTs = ts; cb(window.__fts == null ? ts : window.__fts); }); });
if (process.env.CROWD_NORANDOM) await page.addInitScript(() => { Math.random = () => .99; });   // the burners' embers and the crawlers' drops are random particles: with a fixed die the two drawings can be compared
if (process.env.CROWD_KINDS) await page.addInitScript((k) => { window.__kinds = k; }, process.env.CROWD_KINDS.split(',').map(Number));   // e.g. CROWD_KINDS=5,5,5,5,6,6,6,6,7,7,7,7 for the round 6 dead
await page.goto(`${base}/web/game.html?px=2`); await page.waitForFunction(() => window.DEADINK, null, { timeout: 90000 });
await page.waitForTimeout(1200); await page.keyboard.press('Enter'); await page.waitForTimeout(1200); await page.evaluate(() => window.DEADINK.arm());
await page.evaluate(() => {
  const D = window.DEADINK, kinds = window.__kinds || [0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2], ZX = 6.8;   // two rows of six: shamblers, runners, brutes. The look of each comes from the order the rigs were made in
  const pin = () => { const f = D.state(); kinds.forEach((k, i) => { const o = 128 + i * 20, hp = 999; f[o] = 1; f[o + 1] = k; f[o + 2] = ZX + (i % 6 - 2.5) * 2.2; f[o + 3] = -1.8 + Math.floor(i / 6) * 3.6; f[o + 4] = f[o + 5] = 0; f[o + 6] = hp; f[o + 7] = 0; f[o + 8] = i * 1.3; f[o + 9] = 0; f[o + 10] = .4; f[o + 11] = 2.6; f[o + 12] = hp; f[o + 13] = f[o + 14] = 0; f[o + 15] = 1; f[o + 16] = f[o + 17] = f[o + 18] = f[o + 19] = 0; }); };
  const hold = () => { requestAnimationFrame(hold); const f = D.state(); f[5] = 99999; f[35] = 99999; f[10] = 0; f[24] = 0; f[12] = 4; f[1] = 2; f[2] = 0; f[3] = 0; f[4] = 0; f[44] = 0; D.mouse.down = false; f[11] = 12; pin(); };
  const f = D.state(); for (let i = 0; i < 100; i++) f[128 + i * 20] = 0; requestAnimationFrame(hold);
});
await page.waitForTimeout(2500); await page.evaluate(() => { window.__fts = window.__lastTs; }); await page.waitForTimeout(300);
const grab = (name) => page.evaluate(async (name) => { await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))); const url = document.getElementById('c').toDataURL('image/png'); (window.__img ||= {})[name] = url; return url.length; }, name);
await grab('crowd'); await page.evaluate(() => window.DEADINK.crowd.forceClassic(true)); await page.waitForTimeout(600); await grab('classic');
const diff = (a, b) => page.evaluate(async ([a, b]) => {
  const load = (u) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = u; }), A = await load(window.__img[a]), B = await load(window.__img[b]), c = document.createElement('canvas'); c.width = A.width; c.height = A.height; const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(A, 0, 0); const da = g.getImageData(0, 0, c.width, c.height).data; g.drawImage(B, 0, 0); const db = g.getImageData(0, 0, c.width, c.height).data; let sum = 0, big = 0, mx = 0, bx0 = 1e9, bx1 = -1, by0 = 1e9, by1 = -1;
  const CR = [190, 140, 620, 340];   // the two rows of zombies and a margin; the rest of the picture has time-driven scenery (lamp flicker, newsprint) that is not what this tool tests
  for (let i = 0; i < da.length; i += 4) { const q = i / 4, qx = q % c.width, qy = (q / c.width) | 0; if (qx < CR[0] || qx >= CR[2] || qy < CR[1] || qy >= CR[3]) continue; const d = Math.max(Math.abs(da[i] - db[i]), Math.abs(da[i + 1] - db[i + 1]), Math.abs(da[i + 2] - db[i + 2])); sum += d; if (d > mx) mx = d; if (d > 24) { big++; const p = i / 4, x = p % c.width, y = p / c.width | 0; bx0 = Math.min(bx0, x); bx1 = Math.max(bx1, x); by0 = Math.min(by0, y); by1 = Math.max(by1, y); } }
  return { pixels: (CR[2] - CR[0]) * (CR[3] - CR[1]), meanDiff: +(sum / ((CR[2] - CR[0]) * (CR[3] - CR[1]))).toFixed(4), maxDiff: mx, over24: big, box: big ? [bx0, by0, bx1, by1] : null };
}, [a, b]);
const plain = await diff('crowd', 'classic'); console.log('crowd vs plain rigs:', JSON.stringify(plain));
// tint one zombie (slot 2) like a hook would, in both modes
const tint = () => page.evaluate(() => { const z = window.DEADINK.rigs()[2]; z.g.traverse((o) => { if (o.isMesh && !o.userData.hull) { o.material.uniforms.uTint.value.multiply({ x: .45, y: .8, z: 1.7 }); o.material.uniforms.uGlow.value += .25; } }); return !!z.crowd; });
await page.evaluate(() => window.DEADINK.crowd.forceClassic(false)); await page.waitForTimeout(400); await grab('crowd-before'); const adopted = await tint(); await page.waitForTimeout(300); await grab('crowd-tinted');
await page.evaluate(() => window.DEADINK.crowd.forceClassic(true)); await page.waitForTimeout(600); await grab('classic-tinted');
const t1 = await diff('crowd-before', 'crowd-tinted'), t2 = await diff('crowd-tinted', 'classic-tinted');
console.log('tinting one zombie changes the crowd image:', JSON.stringify(t1)); console.log('tinted crowd vs tinted plain rigs:', JSON.stringify(t2), 'adopted by the crowd:', adopted);
for (const n of ['crowd', 'classic', 'crowd-tinted']) { const url = await page.evaluate((n) => window.__img[n], n); writeFileSync(join(root, 'shots', `crowd-${n}.png`), Buffer.from(url.split(',')[1], 'base64')); }
// a pixel snapped one step the other way is fine (the vertex snap of the PS2 look rounds float noise up or down): fewer than 0.05% of the pixels may differ by more than 24
const ok = plain.over24 < 180 && t2.over24 < 180 && t1.over24 > 50 && t1.box && (t1.box[2] - t1.box[0]) < 140;
console.log(ok ? 'OK: the crowd draws what the plain rigs drew, and a tint touches one zombie' : 'FAIL'); console.log(log.length ? 'LOG:\n  ' + log.join('\n  ') : 'no console errors');
await browser.close(); server.close(); process.exit(ok ? 0 : 1);
