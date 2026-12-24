// Soak test: the real game for a few minutes, the way a long session goes. The hero cannot die, carries an endless minigun, patrols west to east and back and shoots the nearest zombie,
// so the real waves (Blood's own spawner) rise and the dead pile up behind him. Every `--every` seconds one row is logged: fps, p95 frame time, ms per section of the frame, draw calls,
// triangles, geometries, textures, JS heap, and the counts that can grow: corpses, blood stamps, particles, sprites, shadows, scene meshes. The last columns say whether the adaptive
// resolution stepped (`coarse`, `res`). Growth between the first and the last window is flagged at the end.
// Usage: node tools/soak.mjs [--tag name] [--secs 210] [--every 10] [--wave 1] [--gun 5] [--zones 4] [--uncapped] [--throttle N] [--px N] [--sync] [--shots]
//   --px N     pins the pixel size (turns the adaptive resolution off); default is the game's own automatic size, so a step shows up in the log
//   --uncapped adds --disable-gpu-vsync and --disable-frame-rate-limit; --throttle N slows the page's CPU N times (a weaker machine)
//   --sync     waits for the GPU after every frame (CPU submit time and GPU time are then separate in the log; it changes the timing a little)
//   --shots    a screenshot every 60 s (shots/soak-<tag>-<t>.png)
// Writes shots/soak-<tag>.json (one object per window) and prints a table, then PASS/FAIL lines for growth.
import { chromium } from 'playwright';
import { existsSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { serve, root } from './serve.mjs';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : (process.argv[i + 1] === undefined || process.argv[i + 1].startsWith('--') ? true : process.argv[i + 1]); };
const tag = arg('tag', 'run'), secs = +arg('secs', 210), every = +arg('every', 10), wave0 = +arg('wave', 1), gun = +arg('gun', 5), zones = +arg('zones', 4), uncapped = !!arg('uncapped', false), throttle = +arg('throttle', 1), px = +arg('px', 0), doSync = !!arg('sync', false), shots = !!arg('shots', false);
mkdirSync(join(root, 'shots'), { recursive: true });
const { server, base } = await serve();
function exe() { const cache = join(process.env.HOME, 'Library/Caches/ms-playwright'); for (const d of readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse()) { const p = join(cache, d, 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'); if (existsSync(p)) return p; } }
const browser = await chromium.launch({ executablePath: exe(), args: ['--use-angle=metal', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', '--disable-audio-output', '--enable-precise-memory-info', ...(uncapped ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : [])] });
const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 })).newPage();
const log = [];
page.on('response', (r) => r.status() >= 400 && log.push('HTTP ' + r.status() + ' ' + r.url().replace(base, '')));
page.on('pageerror', (e) => log.push('PAGEERROR ' + e.message));
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && log.push(m.type() + ' ' + m.text().slice(0, 300)));
if (throttle > 1) await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: throttle });
await page.goto(`${base}/web/game.html${px ? '?px=' + px : ''}`);
await page.waitForFunction(() => window.DEADINK, null, { timeout: 90000 });
await page.waitForTimeout(1500);
await page.keyboard.press('Enter');
await page.waitForTimeout(1200);
// ---- the scripted hero, driven from inside the page once per animation frame
await page.evaluate(([gun, zones, wave0]) => {
  const D = window.DEADINK, S = (window.__soak = { on: true, t0: performance.now(), way: [-11, 12, 32, 12], wi: 0, wt: 0 });
  D.state()[9] = wave0 - 1; D.state()[22] = 0;
  const tick = () => {
    requestAnimationFrame(tick); if (!S.on || D.mode !== 'play') return;
    const f = D.state(), t = (performance.now() - S.t0) / 1000;
    f[5] = 99999; f[35] = 99999; f[12] = Math.max(f[12], zones); f[13] = gun; f[14] = gun; f[15] = 9999; f[16] = 9999;   // HP, max HP, zones open, gun, timed gun, time left, ammo
    if (t - S.wt > 14) { S.wt = t; S.wi = (S.wi + 1) % S.way.length; }
    const tx = S.way[S.wi], hx = f[1], hz = f[2]; D.keys.d = tx - hx > 1.2; D.keys.a = hx - tx > 1.2; D.keys.s = hz < -1.5 && false; D.keys.w = false;
    let best = 1e9, bx = hx + 5, bz = hz; for (let i = 0; i < 100; i++) { const o = 128 + i * 20; if (!f[o]) continue; const d = (f[o + 2] - hx) ** 2 + (f[o + 3] - hz) ** 2; if (d < best) { best = d; bx = f[o + 2]; bz = f[o + 3]; } }
    const [sx, sy] = D.project(bx, 1.1, bz); D.mouse.x = sx; D.mouse.y = sy; D.mouse.moved = true; D.mouse.down = best < 1e9;
  };
  requestAnimationFrame(tick);
}, [gun, zones, wave0]);
await page.evaluate(() => { window.DEADINK.perfMem && window.DEADINK.perfMem(true); window.DEADINK.perfReset(); });
if (doSync) await page.evaluate(() => window.DEADINK.perfSync(true));
const rows = []; let steppedAt = null;
console.log(`soak "${tag}": ${secs}s, a row every ${every}s, start wave ${wave0}, gun ${gun}, zones ${zones}${px ? ', px ' + px : ', adaptive size'}${uncapped ? ', uncapped' : ''}${throttle > 1 ? ', cpu x' + throttle : ''}`);
console.log('   t  wave kills | fps  p50  p95   max  | calls   tris geos texs heapMB | corpse(fade) rig uploads/s dAdds/s part sprite shad(w) mesh | coarse res | hulls | sections(ms)');
let prev = null;
for (let k = 1; k * every <= secs; k++) {
  await page.waitForTimeout(every * 1000);
  const r = await page.evaluate(() => { const D = window.DEADINK, p = D.perf(), s = D.soak(), f = D.state(), m = performance.memory; D.perfReset(); return { p, s, wave: f[9], kills: f[28], alive: f[11], heap: m ? m.usedJSHeapSize / 1048576 : 0, ms: window.__ms }; });
  const { p, s } = r, dt = prev ? every : every, stampRate = prev ? (s.bloodRuns - prev.s.bloodRuns) / dt : 0, addRate = prev ? (s.decalAdds - prev.s.decalAdds) / dt : 0;
  const row = { t: k * every, wave: r.wave, kills: r.kills, alive: r.alive, fps: p.fps, p50: p.p50, p95: p.p95, max: p.max, calls: p.drawCallsPerFrame, tris: p.trianglesPerFrame, geos: p.geometries, texs: p.textures, programs: p.programs, heapMB: +r.heap.toFixed(1), heapKBFrame: p.heapKBPerFrame, gcPerSec: p.gcPerSecond, gpuMs: p.gpuMsPerFrame, corpses: s.corpseList, fading: s.corpseFading, rig: s.rigCorpses, stampRuns: +stampRate.toFixed(1), decalAddsPerSec: +addRate.toFixed(1), particles: p.counts.particles, sprites: s.sprites, shadows: s.shadows, shadowsWanted: p.perSecond.shadowsWanted, meshes: s.scene.meshes, hidden: s.scene.hidden, coarse: s.coarse, res: s.res, hulls: s.hulls.made, hullMs: +s.hulls.ms.toFixed(1), adWhy: s.adaptive.why, ragdolls: s.ragdolls, culled: s.culled, bloodLive: s.bloodLive, sections: p.sectionsMs, crowd: p.crowd };
  rows.push(row); prev = { s }; if (steppedAt === null && s.coarse > 0) steppedAt = k * every;
  const sec = Object.entries(p.sectionsMs).filter(([, v]) => v >= .3).map(([n, v]) => `${n} ${v}`).join(' ');
  console.log(`${String(row.t).padStart(4)}  ${String(row.wave).padStart(3)} ${String(row.kills).padStart(5)} | ${String(row.fps).padStart(4)} ${String(row.p50).padStart(4)} ${String(row.p95).padStart(5)} ${String(row.max).padStart(5)} | ${String(row.calls).padStart(5)} ${String(row.tris).padStart(6)} ${String(row.geos).padStart(4)} ${String(row.texs).padStart(4)} ${String(row.heapMB).padStart(6)} | ${String(row.corpses).padStart(4)}(${row.fading}) ${String(row.rig).padStart(2)} ${String(row.stampRuns).padStart(6)} ${String(row.decalAddsPerSec).padStart(7)} ${String(row.particles).padStart(4)} ${String(row.sprites).padStart(6)} ${String(row.shadows).padStart(4)}(${row.shadowsWanted}) ${String(row.meshes).padStart(4)} | ${row.coarse} ${row.res} | ${row.hulls}/${row.hullMs}ms | ${sec}`);
  if (shots && (k * every) % 60 === 0) await page.screenshot({ path: join(root, 'shots', `soak-${tag}-${k * every}.png`) });
}
const out = { tag, secs, every, wave0, gun, zones, px, uncapped, throttle, when: new Date().toISOString(), steppedAt, rows, log };
writeFileSync(join(root, 'shots', `soak-${tag}.json`), JSON.stringify(out, null, 1));
// ---- growth: the first third against the last third of the rows
const third = Math.max(1, Math.floor(rows.length / 3)), avg = (a, k) => a.reduce((s, r) => s + (+r[k] || 0), 0) / Math.max(1, a.length), head = rows.slice(0, third), tail = rows.slice(-third);
const grow = (k) => ({ k, head: +avg(head, k).toFixed(2), tail: +avg(tail, k).toFixed(2), ratio: +(avg(tail, k) / Math.max(1e-6, avg(head, k))).toFixed(2) });
console.log('\nfirst third of the run against the last third:'); for (const k of ['alive', 'fps', 'p50', 'p95', 'calls', 'tris', 'geos', 'texs', 'heapMB', 'corpses', 'meshes', 'shadows']) { const g = grow(k); console.log(`  ${k.padEnd(8)} ${String(g.head).padStart(8)} -> ${String(g.tail).padStart(8)}  x${g.ratio}`); }
const gA = grow('alive'), gp95 = grow('p95'), gh = grow('heapMB'), gm = grow('meshes'), gt = grow('texs'), gg = grow('geos');
const verdict = (ok, text) => console.log((ok ? 'PASS ' : 'FAIL ') + text);
// the waves rise, so more of the living are on screen at the end: the frame time may grow with them, not beyond
verdict(gp95.ratio < 1.35 * Math.max(1, gA.ratio), `p95 frame time does not grow over the run beyond the rising waves (x${gp95.ratio}, ${gp95.head} -> ${gp95.tail} ms; zombies alive x${gA.ratio}, ${gA.head} -> ${gA.tail})`);
// textures and geometries are made lazily during the first minute (zone art, rigs); compare the second half of the run with the last third instead
const mid = rows.slice(Math.floor(rows.length / 2), Math.floor(rows.length / 2) + third), gm2 = { ratio: +(avg(tail, 'meshes') / Math.max(1, avg(mid, 'meshes'))).toFixed(2) }, gt2 = { ratio: +(avg(tail, 'texs') / Math.max(1, avg(mid, 'texs'))).toFixed(2) }, gg2 = { ratio: +(avg(tail, 'geos') / Math.max(1, avg(mid, 'geos'))).toFixed(2) };
verdict(gm2.ratio < 1.1 && gt2.ratio < 1.1 && gg2.ratio < 1.15, `scene meshes, textures and geometries stay flat from the middle to the end of the run (meshes x${gm2.ratio}, textures x${gt2.ratio}, geometries x${gg2.ratio}; from the start: x${gm.ratio}, x${gt.ratio}, x${gg.ratio})`);
verdict(gh.ratio < 1.6 || gh.tail < gh.head + 40, `JS heap does not climb (${gh.head} -> ${gh.tail} MB)`);
verdict(steppedAt === null, steppedAt === null ? 'adaptive resolution never stepped' : `adaptive resolution stepped at ${steppedAt} s (final ${rows[rows.length - 1].res})`);
console.log(log.length ? 'LOG:\n  ' + log.join('\n  ') : 'no console errors');
await browser.close(); server.close();
