// Close-ups of the things that look wrong when many dead pile up: corpses stacked on one spot, corpses lying inside props and walls, blood decals and shadows
// Each scene is set up by writing zombie slots, then killing them (alive = 0), so the shell makes real corpses with the real knock-back. The screenshots are cut
// from the WebGL canvas (no HUD) and scaled up 4x with nearest-neighbour, so single pixels stay visible.
// Usage: node tools/artefacts.mjs [--tag name] [--scenes pile,props,wall]
// Writes shots/art-<tag>-<scene>.png and prints counts that matter: corpse pairs that overlap, corpses inside a collider, decals recycled, shadows dropped.
import { chromium } from 'playwright';
import { existsSync, readdirSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { serve, root } from './serve.mjs';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const tag = arg('tag', 'run'), scenes = (arg('scenes', 'pile,props,wall')).split(',');
mkdirSync(join(root, 'shots'), { recursive: true });
const { server, base } = await serve();
function exe() { const cache = join(process.env.HOME, 'Library/Caches/ms-playwright'); for (const d of readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse()) { const p = join(cache, d, 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'); if (existsSync(p)) return p; } }
const browser = await chromium.launch({ executablePath: exe(), args: ['--use-angle=metal', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 }), page = await ctx.newPage(), zoom = await ctx.newPage();
const log = []; page.on('pageerror', (e) => log.push('PAGEERROR ' + e.message)); page.on('console', (m) => ['error', 'warning'].includes(m.type()) && log.push(m.type() + ' ' + m.text().slice(0, 300)));
await page.goto(`${base}/web/game.html?px=2`); await page.waitForFunction(() => window.DEADINK, null, { timeout: 90000 });
await page.waitForTimeout(1200); await page.keyboard.press('Enter'); await page.waitForTimeout(1200); await page.evaluate(() => window.DEADINK.arm());
// the hero stands still and cannot die; no waves
await page.evaluate(() => { const D = window.DEADINK; const hold = () => { requestAnimationFrame(hold); const f = D.state(); f[5] = 99999; f[35] = 99999; f[10] = 0; f[24] = 0; f[12] = 4; f[3] = 0; f[4] = 0; if (window.__hero) { f[1] = window.__hero[0]; f[2] = window.__hero[1]; } f[44] = 0; D.mouse.down = false; }; requestAnimationFrame(hold); });
// [hero x, hero z, centre x, centre z, zombies as [dx, dz] offsets]
const grid = (n, s, jx = .2) => { const a = []; const k = Math.ceil(Math.sqrt(n)); for (let i = 0; i < n; i++) a.push([((i % k) - k / 2) * s + (Math.random() - .5) * jx, (Math.floor(i / k) - k / 2) * s + (Math.random() - .5) * jx]); return a; };
const SCENES = {
  pile: { hero: [-4, 0], at: [6, 0], z: grid(36, .75) },                                   // 36 dead on a 4.5 m square: what a corridor fight leaves
  props: { hero: [6, 2], at: [10, 4.9], z: [[-1.4, 0], [-.7, .4], [0, 1.2], [.8, 1.3], [1.6, .8], [-1.6, .9], [.2, -.3], [1.1, -.5], [-.3, 2], [.9, 2.2], [-1.2, 1.8], [1.9, 1.9]] },   // beside the police car (10.6, 7.2) and the barrier
  wall: { hero: [-4, 3], at: [-4, -9.4], z: [[-3, 0], [-2, .3], [-1, 0], [0, .4], [1, 0], [2, .3], [3, 0], [-2.5, .9], [-.5, .9], [1.5, .9], [2.8, 1]] },   // against the north wall (z about -10.2)
};
const shot = async (name, cx, cz, w = 400, h = 225) => {
  const [sx, sy] = await page.evaluate(([x, z]) => window.DEADINK.project(x, .2, z), [cx, cz]);
  const url = await page.evaluate(() => document.getElementById('c').toDataURL('image/png')), X = Math.round(sx / 2 - w / 2), Y = Math.round(sy / 2 - h / 2);
  await zoom.setContent(`<body style="margin:0;background:#000"><div style="width:${w * 4}px;height:${h * 4}px;overflow:hidden;position:relative"><img src="${url}" style="position:absolute;left:${-X * 4}px;top:${-Y * 4}px;width:3200px;image-rendering:pixelated"></div>`);
  await zoom.setViewportSize({ width: w * 4, height: h * 4 }); await zoom.waitForTimeout(150); await zoom.screenshot({ path: join(root, 'shots', name) });
};
const report = {};
for (const name of scenes) {
  const S = SCENES[name]; if (!S) continue;
  await page.evaluate(([S]) => { window.__hero = S.hero; const f = window.DEADINK.state(); for (let i = 0; i < 100; i++) f[128 + i * 20] = 0; f[11] = 0; }, [S]);
  await page.waitForTimeout(3000);   // let the old corpses of the last scene age
  await page.evaluate(([S]) => { const f = window.DEADINK.state(); S.z.forEach(([dx, dz], i) => { const o = 128 + i * 20; f[o] = 1; f[o + 1] = i % 5 === 4 ? 2 : i % 4 === 3 ? 1 : 0; f[o + 2] = S.at[0] + dx; f[o + 3] = S.at[1] + dz; f[o + 4] = 0; f[o + 5] = 0; f[o + 6] = 50; f[o + 7] = 0; f[o + 8] = i; f[o + 9] = .001; f[o + 10] = .4; f[o + 11] = 0; f[o + 12] = 50; f[o + 13] = 0; f[o + 14] = 0; f[o + 15] = 1; f[o + 16] = f[o + 17] = f[o + 18] = f[o + 19] = 0; }); f[11] = S.z.length; f[12] = 4; }, [S]);
  await page.waitForTimeout(1500); await shot(`art-${tag}-${name}-0alive.png`, S.at[0], S.at[1]);
  await page.evaluate(([S]) => { const f = window.DEADINK.state(); for (let i = 0; i < S.z.length; i++) f[128 + i * 20] = 0; f[11] = 0; }, [S]);   // kill them all in one frame
  await page.waitForTimeout(2500); await shot(`art-${tag}-${name}-1dead.png`, S.at[0], S.at[1]);
  report[name] = await page.evaluate(() => window.DEADINK.artefacts ? window.DEADINK.artefacts() : null);
  console.log(name, JSON.stringify(report[name]));
}
console.log(log.length ? 'LOG:\n  ' + log.join('\n  ') : 'no console errors');
await browser.close(); server.close();
