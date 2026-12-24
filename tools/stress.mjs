// Stress test for the render loop: 100 zombies alive in view, an invulnerable hero sweeping a minigun across them, so corpses, blood decals, particles and
// shadows pile up. After a warm-up it records frame times for a few windows and prints a table: p50 / p95 / max / fps, milliseconds per section of the frame,
// draw calls, triangles, and counts of zombies, corpses, decals, particles. The numbers come from `window.DEADINK.perf()` (see the end of web/src/game.js).
// Usage: node tools/stress.mjs [--mix hounds|new] [--tag name] [--warm 25] [--secs 10] [--windows 3] [--zombies 100] [--px 2] [--gun 5] [--sync] [--uncapped] [--profile] [--hide corpses,blood,shadows]
//   --hide      draws without the named layers (the code still runs): the cost of a layer is the difference to a run without it
//   --uncapped  adds Chromium's --disable-gpu-vsync and --disable-frame-rate-limit, so frames are not held to 60 Hz and the p95 shows the real cost of a frame
//   --throttle N  slows the page's CPU by N times (Chromium's CDP CPU throttle, like DevTools): a stand-in for a weaker machine
//   --alloc     adds a heap allocation profile of one window (CDP HeapProfiler sampling) and prints who allocates the most per second
//   --profile   adds a CPU profile of one window (CDP Profiler) and prints the functions with the most self time
// Writes shots/stress-<tag>.json and shots/stress-<tag>-*.png (full frame, a close-up around the hero and a close-up of the ground at the east end).
import { chromium } from 'playwright';
import { existsSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { serve, root } from './serve.mjs';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : (process.argv[i + 1] === undefined || process.argv[i + 1].startsWith('--') ? true : process.argv[i + 1]); };
const tag = arg('tag', 'run'), warm = +arg('warm', 40), secs = +arg('secs', 10), windows = +arg('windows', 3), N = +arg('zombies', 100), px = +arg('px', 2), gun = +arg('gun', 5), doSync = !!arg('sync', false), hide = String(arg('hide', '')).split(',').filter(Boolean), uncapped = !!arg('uncapped', false), throttle = +arg('throttle', 1), prof = !!arg('profile', false), alloc = !!arg('alloc', false);
mkdirSync(join(root, 'shots'), { recursive: true });
const { server, base } = await serve();
function exe() { const cache = join(process.env.HOME, 'Library/Caches/ms-playwright'); for (const d of readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse()) { const p = join(cache, d, 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'); if (existsSync(p)) return p; } }
const browser = await chromium.launch({ executablePath: exe(), args: ['--use-angle=metal', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', '--enable-precise-memory-info', ...(uncapped ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : [])] });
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
// ---- the scenario, driven from inside the page, once per animation frame (after the game's own frame has run)
await page.evaluate(([N, gun, MIX]) => {
  const D = window.DEADINK, S = (window.__stress = { N, gun, kills0: 0, spawned: 0, on: true, t0: performance.now(), hx: 8, hz: 0 });
  const R = (a, b) => a + Math.random() * (b - a);
  const mk = (f, o, kind, x, z) => { const hp = [3, 2, 12, 1, 1, 3, 3, 12][kind]; f[o] = 1; f[o + 1] = kind; f[o + 2] = x; f[o + 3] = z; f[o + 4] = 0; f[o + 5] = 0; f[o + 6] = hp; f[o + 7] = 0; f[o + 8] = R(0, 6.28); f[o + 9] = [1.9, 4.6, 1.5, 1, 1, 2.9, 5.6, 3.3][kind] * R(.85, 1.2); f[o + 10] = .4; f[o + 11] = 0; f[o + 12] = hp; f[o + 13] = 0; f[o + 14] = 0; f[o + 15] = 1; f[o + 16] = 0; f[o + 17] = 0; f[o + 18] = 0; f[o + 19] = 0; };
  const tick = () => {
    requestAnimationFrame(tick); if (!S.on || D.mode !== 'play') return;
    const f = D.state(), t = (performance.now() - S.t0) / 1000;
    f[5] = 99999; f[35] = 99999; f[12] = 4; f[24] = 0; f[10] = 0; f[1] = S.hx; f[2] = S.hz; f[3] = 0; f[4] = 0; f[13] = S.gun; f[14] = S.gun; f[15] = 9999;
    let alive = 0, add = 0; for (let i = 0; i < 100; i++) { const o = 128 + i * 20; if (f[o]) alive++; }
    for (let i = 0; i < 100 && alive < S.N && add < 4; i++) { const o = 128 + i * 20; if (f[o]) continue; const a = R(0, 6.28), r = R(6, 13), k = Math.random(); mk(f, o, MIX === 'hounds' ? 6 : MIX === 'new' ? (k < .35 ? 6 : k < .6 ? 5 : k < .75 ? 7 : k < .9 ? 0 : 1) : k < .7 ? 0 : k < .9 ? 1 : 2, Math.max(-16.5, Math.min(18, S.hx + Math.sin(a) * r * 1.4)), Math.max(-6.2, Math.min(6.2, S.hz + Math.cos(a) * r * .55))); alive++; add++; S.spawned++; }
    f[11] = alive; f[34] = alive;
    const a = t * 1.5, [sx, sy] = D.project(S.hx + Math.sin(a) * 6, 1.1, S.hz + Math.cos(a) * 6); D.mouse.x = sx; D.mouse.y = sy; D.mouse.moved = true; D.mouse.down = true;
  };
  requestAnimationFrame(tick);
}, [N, gun, String(arg('mix', ''))]);
const snap = async (name, clip) => page.screenshot({ path: join(root, 'shots', `stress-${tag}-${name}.png`), ...(clip ? { clip } : {}) });
const counts = () => page.evaluate(() => { const f = window.DEADINK.state(); return { kills: f[28], alive: f[11], wave: f[9], hp: f[5] }; });
await page.evaluate(() => { window.DEADINK.perfMem && window.DEADINK.perfMem(true); window.DEADINK.perfReset(); });
if (hide.length) await page.evaluate((hide) => { const D = window.DEADINK, g = { corpses: () => D.corpseLayer.meshes(), blood: () => D.bloodDecals.meshes, shadows: () => D.shadows.meshes }; const hold = () => { requestAnimationFrame(hold); for (const h of hide) for (const m of g[h]()) m.visible = false; }; requestAnimationFrame(hold); }, hide);
console.log(`stress "${tag}": ${N} zombies, gun ${gun}, px ${px || 'auto'}${uncapped ? ', uncapped' : ''}${throttle > 1 ? ', cpu x' + throttle : ''}, warm-up ${warm}s, ${windows} x ${secs}s windows`);
const COLD = 6;   // the first seconds, while 100 zombies are created and the first wave of corpses lands: the hitches
await page.waitForTimeout(COLD * 1000);
const cold = await page.evaluate(() => window.DEADINK.perf());
console.log(`  cold start (first ${COLD}s): p50 ${cold.p50}  p95 ${cold.p95}  max ${cold.max} ms  frames over 50 ms: ${cold.over50 ?? '-'}  | zombies pooled ${JSON.stringify(cold.counts.pooled)}`);
await page.waitForTimeout((warm - COLD) * 1000);
await snap('a-full'); await snap('b-hero', { x: 360, y: 190, width: 880, height: 500 });
const out = { tag, N, gun, px, uncapped, throttle, when: new Date().toISOString(), cold, windows: [] };
for (let w = 0; w < windows; w++) {
  await page.evaluate(() => window.DEADINK.perfReset());
  await page.waitForTimeout(secs * 1000);
  const r = await page.evaluate(() => window.DEADINK.perf()); r.game = await counts(); out.windows.push(r);
  console.log(`  window ${w + 1}: p50 ${r.p50} ms  p95 ${r.p95}  p99 ${r.p99}  max ${r.max}  fps ${r.fps}  | calls ${r.drawCallsPerFrame}  tris ${r.trianglesPerFrame}  | zombies ${r.counts.zombies} corpses ${r.counts.corpses} decals ${r.counts.decals} particles ${r.counts.particles} sprites ${r.counts.sprites} | sim ${r.msPerSimStep} ms/step  res ${r.res}${r.heapKBPerFrame === null ? '' : ` | heap +${r.heapKBPerFrame} KB/frame, ${r.gcPerSecond} gc/s`}`);
}
await snap('c-end'); await snap('d-hero', { x: 360, y: 190, width: 880, height: 500 });
if (doSync) {   // one more window with a GPU wait after every frame: splits the render section into CPU submit and GPU time
  await page.evaluate(() => { window.DEADINK.perfSync(true); window.DEADINK.perfReset(); }); await page.waitForTimeout(secs * 1000);
  out.sync = await page.evaluate(() => window.DEADINK.perf()); await page.evaluate(() => window.DEADINK.perfSync(false));
  console.log(`  sync window: p50 ${out.sync.p50} ms  p95 ${out.sync.p95}  (cpu render ${out.sync.sectionsMs.render} ms per frame; GPU time of the scene and post passes: ${out.sync.gpuMsPerFrame === null ? 'no timer query on this browser' : out.sync.gpuMsPerFrame + ' ms per frame'})`);
}
if (prof) {   // CPU profile of one window: where the main thread spends its time (self time per function)
  const cdp = await page.context().newCDPSession(page); await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 }); await cdp.send('Profiler.start'); await page.waitForTimeout(secs * 1000);
  const { profile } = await cdp.send('Profiler.stop'), byId = new Map(profile.nodes.map((n) => [n.id, n])), self = new Map(); let total = 0;
  profile.samples.forEach((id, i) => { const dt = profile.timeDeltas[i] / 1000, n = byId.get(id), cf = n.callFrame, key = (cf.functionName || '(anon)') + ' ' + cf.url.split('/').slice(-2).join('/') + ':' + cf.lineNumber; self.set(key, (self.get(key) || 0) + dt); total += dt; });
  out.profile = [...self.entries()].sort((a, b) => b[1] - a[1]).slice(0, 30).map(([k, v]) => ({ fn: k, ms: +v.toFixed(1), pct: +(v / total * 100).toFixed(1) })); out.profileTotalMs = +total.toFixed(0);
  console.log(`\nCPU profile of ${secs}s (self time, top 30; total sampled ${total.toFixed(0)} ms):`); for (const r of out.profile) console.log(`  ${String(r.pct).padStart(5)}%  ${String(r.ms).padStart(7)} ms  ${r.fn}`);
}
if (alloc) {   // heap sampling: which functions allocate (self bytes, per second): this is what the garbage collector has to clean up
  const cdp = await page.context().newCDPSession(page); await cdp.send('HeapProfiler.enable'); await cdp.send('HeapProfiler.startSampling', { samplingInterval: 2048, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true }); await page.waitForTimeout(secs * 1000);
  const { profile } = await cdp.send('HeapProfiler.stopSampling'), by = new Map(); let total = 0; const walk = (n) => { const cf = n.callFrame, key = (cf.functionName || '(anon)') + ' ' + cf.url.split('/').slice(-2).join('/') + ':' + cf.lineNumber; by.set(key, (by.get(key) || 0) + n.selfSize); total += n.selfSize; n.children.forEach(walk); }; walk(profile.head);
  out.alloc = [...by.entries()].sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, v]) => ({ fn: k, kbPerSec: +(v / 1024 / secs).toFixed(1) })); out.allocKbPerSec = +(total / 1024 / secs).toFixed(0);
  console.log(`\nheap allocation over ${secs}s (sampled, includes objects the collector already freed): ${out.allocKbPerSec} KB/s; top allocation sites:`); for (const r of out.alloc) console.log(`  ${String(r.kbPerSec).padStart(8)} KB/s  ${r.fn}`);
}
const med = [...out.windows].sort((a, b) => a.p95 - b.p95)[Math.floor(out.windows.length / 2)]; out.median = med;
console.log('\nmedian window (by p95), ms per frame by section:');
console.log('  ' + Object.entries(med.sectionsMs).map(([k, v]) => `${k} ${v}`).join('  |  '));
console.log(`  scene: ${JSON.stringify({ visibleMeshes: med.counts.visibleMeshes, materials: med.counts.materials, geometries: med.geometries, textures: med.textures, programs: med.programs, pooled: med.counts.pooled })}`);
console.log(`  game: ${JSON.stringify(med.game)}`);
console.log(`  per second: ${JSON.stringify(med.perSecond)}`);
writeFileSync(join(root, 'shots', `stress-${tag}.json`), JSON.stringify(out, null, 1));
console.log(log.length ? 'LOG:\n  ' + log.join('\n  ') : 'no console errors');
await browser.close(); server.close();
