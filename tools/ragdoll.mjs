// Ragdoll, lifetime and cap check, end to end in headless Chromium, with contact sheets to look at.
// Scenes (each kills real zombies with the real bullets of a gun, so the kill event, the direction and the force are the game's own):
//   sheets   one zombie, one gun at a time: a contact sheet of consecutive frames (every 80 ms) cut from the game canvas around the throw -> shots/rag-<tag>-<gun>.png
//   props    a zombie standing beside the police car, shot towards it: no ragdoll sample may be inside a collider, and the body may not lie in one
//   crowd    30 zombies killed in one frame by a blast: at most RAG_MAX ragdolls at once, the rest fall the old way, frame cost stays small
//   cap      kills at 6 a second for 15 s: live bodies never over BODY_MAX
//   blood    a kill leaves blood: a strip of crops at 0.3 4 7 10 12 14 s (vivid red, brown, gone) and the decal count must fall to 0 by about 14 s; a splat far from the hero goes in 2 s
//   life     one body near the hero: it must start to fade at about 10 s and be gone by about 12 s; a boss body lasts about 20 s; a body left behind (the hero walks 30 m away) is gone in 3 s
// Usage: node tools/ragdoll.mjs [--tag name] [--only sheets,props,crowd,cap,blood,life] [--guns 0,3,5,7] [--follow] [--last] [--step 80]
//   --follow  the contact sheet is cut around the flying body (4x zoom, 60 ms) instead of around the whole throw
//   --last    the kill is the last of a wave (wave 3, nothing left): the body flies further, in slow motion (the step is then 160 ms)
// Prints PASS/FAIL lines. The contact sheets are the main result: read them.
import { chromium } from 'playwright';
import { existsSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { serve, root } from './serve.mjs';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const follow = process.argv.includes('--follow'), lastKill = process.argv.includes('--last'), step = +arg('step', follow ? 60 : lastKill ? 160 : 80), tag = arg('tag', 'run'), only = String(arg('only', 'sheets,props,crowd,cap,blood,life')).split(','), guns = String(arg('guns', '0,3,5,6,7,4')).split(',').map(Number);
const GUN = ['pistol', 'smg', 'rifle', 'shotgun', 'flamer', 'minigun', 'revolver', 'raygun', 'typesetter', 'longshot', 'thumper'];
mkdirSync(join(root, 'shots'), { recursive: true });
const { server, base } = await serve();
function exe() { const cache = join(process.env.HOME, 'Library/Caches/ms-playwright'); for (const d of readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse()) { const p = join(cache, d, 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'); if (existsSync(p)) return p; } }
const browser = await chromium.launch({ executablePath: exe(), args: ['--use-angle=metal', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', '--disable-audio-output'] });
const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 }), page = await ctx.newPage();
const log = []; page.on('pageerror', (e) => log.push('PAGEERROR ' + e.message)); page.on('console', (m) => ['error', 'warning'].includes(m.type()) && log.push(m.type() + ' ' + m.text().slice(0, 300)));
await page.goto(`${base}/web/game.html?px=2`); await page.waitForFunction(() => window.DEADINK, null, { timeout: 90000 });
await page.waitForTimeout(1500); await page.keyboard.press('Enter'); await page.waitForTimeout(1200); await page.evaluate(() => window.DEADINK.arm());
let fails = 0; const verdict = (ok, text) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + text); };
// the hero cannot die and stands where `window.__hero` says; no waves; the gun is `window.__gun`; he shoots at `window.__aim` when `window.__fire` is set
await page.evaluate(() => {
  const D = window.DEADINK; window.__hero = [-4, 0]; window.__gun = 5; window.__aim = null; window.__fire = false;
  const hold = () => { requestAnimationFrame(hold); const f = D.state(); f[5] = 99999; f[35] = 99999; f[10] = 0; f[24] = 0; f[12] = 6; f[3] = 0; f[4] = 0; f[1] = window.__hero[0]; f[2] = window.__hero[1]; f[13] = window.__gun; f[14] = window.__gun; f[15] = 9999; f[16] = 9999; f[44] = 0;
    if (window.__aim) { const [sx, sy] = D.project(window.__aim[0], 1.1, window.__aim[1]); D.mouse.x = sx; D.mouse.y = sy; D.mouse.moved = true; } D.mouse.down = !!window.__fire; };
  requestAnimationFrame(hold);
  window.__mk = (i, kind, x, z, hp = 1) => { const f = D.state(), o = 128 + i * 20; f[o] = 1; f[o + 1] = kind; f[o + 2] = x; f[o + 3] = z; f[o + 4] = 0; f[o + 5] = 0; f[o + 6] = hp; f[o + 7] = 0; f[o + 8] = i; f[o + 9] = .001; f[o + 10] = .4; f[o + 11] = 0; f[o + 12] = hp; f[o + 13] = 0; f[o + 14] = 0; f[o + 15] = 1; f[o + 16] = f[o + 17] = f[o + 18] = f[o + 19] = 0; f[11] = Math.max(f[11], i + 1); };
  window.__wipe = () => { const f = D.state(); for (let i = 0; i < 100; i++) f[128 + i * 20] = 0; f[11] = 0; };
});
const reset = async () => { await page.evaluate(() => { window.__fire = false; window.__aim = null; window.__wipe(); }); await page.waitForTimeout(250); await page.evaluate(() => window.DEADINK.corpseLayer.clear()); await page.waitForTimeout(250); };
const colliders = await page.evaluate(() => { const f = window.DEADINK.state(), out = []; for (let i = 0; i < 128; i++) { const o = 5712 + i * 7; if (f[o + 2] > 0) out.push([f[o], f[o + 1], f[o + 2], f[o + 3], f[o + 5], f[o + 6]]); } return out; });
// ---- sheets
if (only.includes('sheets')) for (const g of guns) {
  await reset();
  const sheet = await page.evaluate(async ([g, name, follow, lastKill, step]) => {
    const D = window.DEADINK, W = 5, Hn = 4, cw = follow ? 110 : 220, ch = follow ? 62 : 124, Z = follow ? 4 : 2, sheet = document.createElement('canvas'); sheet.width = W * cw * Z; sheet.height = Hn * ch * Z; const sg = sheet.getContext('2d'); sg.imageSmoothingEnabled = false; sg.fillStyle = '#000'; sg.fillRect(0, 0, sheet.width, sheet.height);
    window.__hero = [-4, 0]; window.__gun = g; D.state()[9] = lastKill ? 3 : 0; const zx = 1.5; window.__mk(0, 0, zx, 0, 1); window.__aim = [zx, 0]; window.__fire = true;
    const cv = document.getElementById('c'); let phase = 0, t0 = 0, n = 0, next = 0, cx = 0, cy = 0; const body0 = D.corpseLayer.stats.made, info = [];
    await new Promise((res) => { const tick = () => { if (phase === 0 && D.corpseLayer.stats.made > body0) { phase = 1; t0 = performance.now(); window.__fire = false; const [px, py] = D.project(zx + 3.2, .6, 0); cx = px / 2; cy = py / 2; }
      if (phase === 1 && follow) { const P = D.corpseLayer.ragPositions(); if (P.length) { const [qx, qy] = D.project(P[0][0], .5, P[0][1]); cx = qx / 2; cy = qy / 2; } }
      if (phase === 1) { const t = performance.now() - t0; if (t >= next && n < W * Hn) { const sx = Math.round(cx - cw / 2), sy = Math.round(cy - ch / 2), X = (n % W) * cw * Z, Y = Math.floor(n / W) * ch * Z; sg.drawImage(cv, sx, sy, cw, ch, X, Y, cw * Z, ch * Z); sg.fillStyle = '#ff0'; sg.font = '16px monospace'; sg.fillText(String(Math.round(t)) + ' ms', X + 6, Y + 18); n++; next += step; } if (n >= W * Hn) return res(); }
      if (performance.now() - (window.__t00 ||= performance.now()) > 12000 && phase === 0) return res(); requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
    const st = D.corpseLayer.stats; return { url: sheet.toDataURL('image/png'), made: st.made - body0, ragdolls: st.ragdolls, frames: n };
  }, [g, GUN[g], follow, lastKill, step]);
  await page.evaluate(() => { window.__t00 = 0; });
  const b64 = sheet.url.split(',')[1]; writeFileSync(join(root, 'shots', `rag-${tag}-${GUN[g]}${follow ? '-zoom' : ''}${lastKill ? '-last' : ''}.png`), Buffer.from(b64, 'base64'));
  verdict(sheet.frames >= 18 && sheet.made >= 1, `${GUN[g]}: killed one zombie, ${sheet.frames} frames captured, ragdolls started ${sheet.ragdolls}`);
}
// ---- props
if (only.includes('props')) {
  await reset();
  const r = await page.evaluate(async ([cols]) => {
    const D = window.DEADINK; window.__hero = [6, 2.5]; window.__gun = 3; const tx = 10.6, tz = 4.7; window.__mk(0, 0, 8.6, 4.0, 1); window.__aim = [8.6, 4.0]; window.__fire = true; let inside = 0, samples = 0, flew = 0;
    const inCol = (x, z) => { for (const [cx, cz, hx, hz, c, s] of cols) { const dx = x - cx, dz = z - cz; if (hz < 0) { if (dx * dx + dz * dz < hx * hx) return true; } else { const lx = dx * c - dz * s, lz = dx * s + dz * c; if (Math.abs(lx) < hx && Math.abs(lz) < hz) return true; } } return false; };
    const body0 = D.corpseLayer.stats.made; let t0 = 0;
    await new Promise((res) => { const tick = () => { if (!t0 && D.corpseLayer.stats.made > body0) { t0 = performance.now(); window.__fire = false; } if (t0) { for (const z of D.rigs().concat([])) { void z; } const pos = D.corpseLayer.ragPositions(); for (const p of pos) { samples++; if (inCol(p[0], p[1])) inside++; } if (D.corpseLayer.ragdolls() > 0) flew++; if (performance.now() - t0 > 2200) return res(); } else if (performance.now() - (window.__t00 ||= performance.now()) > 8000) return res(); requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
    window.__t00 = 0; const a = D.artefacts(); return { samples, inside, flew, inProp: a.inProp, wall: a.pokeThroughWall, made: D.corpseLayer.stats.made - body0 };
  }, [colliders]);
  verdict(r.made >= 1 && r.samples > 10, `props: killed beside the car, ${r.samples} samples of the flying body`);
  verdict(r.inside === 0, `props: the flying body was never inside a collider (${r.inside} of ${r.samples} samples)`);
  verdict(r.inProp === 0 && r.wall === 0, `props: the resting body is not in a prop or a wall (inProp ${r.inProp}, wall ${r.wall})`);
}
// ---- crowd explosion
if (only.includes('crowd')) {
  await reset();
  const r = await page.evaluate(async () => {
    const D = window.DEADINK; window.__hero = [-4, 0]; window.__gun = 7; const n0 = D.corpseLayer.stats.made, s0 = { ...D.corpseLayer.stats };
    for (let i = 0; i < 30; i++) window.__mk(i, i % 5 === 4 ? 2 : i % 4 === 3 ? 1 : 0, 2 + (i % 6) * .9, -2.5 + Math.floor(i / 6) * 1.2, 1);
    await new Promise((r) => setTimeout(r, 400)); D.perfReset();
    const f = D.state(); for (let i = 0; i < 30; i++) f[128 + i * 20] = 0; f[11] = 0;   // all 30 die in one frame (no kill event: the force is the gun's)
    let peak = 0, over = 0, url = null; const t0 = performance.now(); await new Promise((res) => { const tick = () => { const a = D.corpseLayer.ragdolls(); peak = Math.max(peak, a); if (a > 10) over++; if (!url && performance.now() - t0 > 420) url = document.getElementById('c').toDataURL('image/png'); if (performance.now() - t0 > 2500) return res(); requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
    const p = D.perf(), st = D.corpseLayer.stats; return { peak, over, made: st.made - n0, ragdolls: st.ragdolls - s0.ragdolls, skipped: st.ragSkipped - s0.ragSkipped, corpsesMs: p.sectionsMs.corpses, p95: p.p95, max: p.max, handErr: st.handErr, handN: st.handN, url };
  });
  writeFileSync(join(root, 'shots', `rag-${tag}-crowd.png`), Buffer.from(r.url.split(',')[1], 'base64'));
  verdict(r.made === 30, `crowd: 30 bodies made (${r.made})`);
  verdict(r.peak <= 10 && r.over === 0, `crowd: at most 10 ragdolls at once (peak ${r.peak}), ${r.ragdolls} ragdolls and ${r.made - r.ragdolls} cheap falls`);
  verdict(r.corpsesMs < .5, `crowd: corpse section ${r.corpsesMs} ms per frame while they flew (budget 0.5 ms), frame p95 ${r.p95} ms, worst frame ${r.max} ms`);
  verdict(r.handN > 0 && r.handErr < 1e-4, `crowd: ${r.handN} hand overs, largest difference between the last ragdoll pose and the baked body ${r.handErr}`);
}
// ---- cap
if (only.includes('cap')) {
  await reset();
  const r = await page.evaluate(async () => {
    const D = window.DEADINK; window.__hero = [-4, 0]; window.__gun = 5; let peakLive = 0, peakList = 0, k = 0; const t0 = performance.now(), L = D.corpseLayer;
    await new Promise((res) => { let last = 0; const tick = () => { const t = performance.now() - t0; if (t - last > 80) { last = t; const f = D.state(), i = k++ % 90; window.__mk(i, i % 3, -2 + (i % 9) * 1.1, -3 + Math.floor(i / 9) % 5 * 1.4, 1); f[128 + ((k + 60) % 90) * 20] = 0; }
      peakLive = Math.max(peakLive, L.live()); peakList = Math.max(peakList, L.count()); if (t > 15000) return res(); requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
    return { peakLive, peakList, made: L.stats.made, faded: L.stats.faded, capped: L.stats.capped };
  });
  verdict(r.peakLive <= 40, `cap: live bodies never over 40 (peak ${r.peakLive}, with the fading ones ${r.peakList}; made ${r.made}, faded ${r.faded}, by the cap ${r.capped})`);
}
// ---- blood
if (only.includes('blood')) {
  await reset(); await page.evaluate(() => window.DEADINK.bloodDecals.clear());
  const r = await page.evaluate(async () => {
    const D = window.DEADINK, B = D.bloodDecals; window.__hero = [-4, 0]; window.__gun = 3; window.__mk(0, 0, 2.5, 0, 1); window.__aim = [2.5, 0]; window.__fire = true; const cv = document.getElementById('c'), m0 = D.corpseLayer.stats.made, live0 = B.stats.live;
    const T = [.3, 4, 7, 10, 12, 14.5], cw = 260, ch = 146, strip = document.createElement('canvas'); strip.width = cw * 3 * 2; strip.height = ch * 2 * 2; const g = strip.getContext('2d'); g.imageSmoothingEnabled = false; g.fillStyle = '#000'; g.fillRect(0, 0, strip.width, strip.height);
    let t0 = 0, n = 0, peak = 0, goneAt = -1; const [px, py] = D.project(2.5 + 1.2, 0, 0), cx = px / 2, cy = py / 2;
    await new Promise((res) => { const tick = () => { if (!t0 && D.corpseLayer.stats.made > m0) { t0 = performance.now(); window.__fire = false; window.__aim = null; }
      if (t0) { const t = (performance.now() - t0) / 1000; peak = Math.max(peak, B.stats.live); if (n < T.length && t >= T[n]) { const X = (n % 3) * cw * 2, Y = Math.floor(n / 3) * ch * 2; g.drawImage(cv, Math.round(cx - cw / 2), Math.round(cy - ch / 2), cw, ch, X, Y, cw * 2, ch * 2); g.fillStyle = '#ff0'; g.font = '18px monospace'; g.fillText(T[n] + ' s, ' + B.stats.live + ' decals', X + 6, Y + 20); n++; }
        if (goneAt < 0 && t > 3 && B.stats.live === 0) goneAt = t; if (t > 16) return res(); } else if (performance.now() - (window.__t00 ||= performance.now()) > 8000) return res(); requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
    window.__t00 = 0; return { url: strip.toDataURL('image/png'), peak, goneAt, live: B.stats.live };
  });
  writeFileSync(join(root, 'shots', `rag-${tag}-blood.png`), Buffer.from(r.url.split(',')[1], 'base64'));
  verdict(r.peak >= 4, `blood: a kill with a shotgun leaves ${r.peak} decals at most`);
  verdict(r.goneAt > 9 && r.goneAt < 15.5, `blood: every decal is gone after ${r.goneAt.toFixed(1)} s (want about 13 to 14)`);
  await reset(); await page.evaluate(() => window.DEADINK.bloodDecals.clear());
  const far = await page.evaluate(async () => { const D = window.DEADINK, B = D.bloodDecals; window.__hero = [-4, 0]; B.add(-4, 0, 2, 0, 1); B.add(-3, 1, 2, 0, 1); await new Promise((r) => setTimeout(r, 300)); const n0 = B.stats.live; window.__hero = [40, 0]; const t0 = performance.now(); let gone = -1; await new Promise((res) => { const tick = () => { if (B.stats.live === 0 && gone < 0) { gone = (performance.now() - t0) / 1000; return res(); } if (performance.now() - t0 > 6000) return res(); requestAnimationFrame(tick); }; requestAnimationFrame(tick); }); return { n0, gone }; });
  verdict(far.n0 === 2 && far.gone > 0 && far.gone <= 3, `blood: ${far.n0} decals left 44 m behind the hero are gone after ${far.gone.toFixed(1)} s (want 3 or less)`);
  await page.evaluate(() => { window.__hero = [-4, 0]; });
}
// ---- lifetimes
if (only.includes('life')) {
  await reset();
  const track = async (kind, where) => page.evaluate(async ([kind, where]) => {
    const D = window.DEADINK, L = D.corpseLayer; window.__hero = [-4, 0]; window.__gun = 5; const n0 = L.stats.made; window.__mk(0, kind, 2, 0, 1); window.__aim = [2, 0]; window.__fire = true;
    let c = null, t0 = 0, fadeAt = -1, goneAt = -1, away = false; await new Promise((res) => { const tick = () => { if (!c && L.stats.made > n0) { c = L.list[L.list.length - 1]; t0 = performance.now(); window.__fire = false; window.__aim = null; if (where === 'far') { window.__hero = [30, 0]; away = true; } }
      if (c) { const t = (performance.now() - t0) / 1000; if (fadeAt < 0 && c.fade >= 0) fadeAt = t; if (!L.list.includes(c)) { goneAt = t; return res(); } if (t > 30) return res(); } requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
    return { fadeAt, goneAt };
  }, [kind, where]);
  const near = await track(0, 'near'); verdict(near.fadeAt > 8.5 && near.fadeAt < 11 && near.goneAt > 9.5 && near.goneAt < 12.5, `life: a body near the hero starts to fade at ${near.fadeAt.toFixed(1)} s and is gone at ${near.goneAt.toFixed(1)} s (want about 10 and 11.5)`);
  await reset(); const far = await track(0, 'far'); verdict(far.goneAt > 0 && far.goneAt <= 3, `life: a body left behind (hero 34 m away) is gone after ${far.goneAt.toFixed(1)} s (want 3 or less)`);
  await page.evaluate(() => { window.__hero = [-4, 0]; }); await reset(); const boss = await track(3, 'near'); verdict(boss.goneAt > 17 && boss.goneAt < 24, `life: a boss body is gone at ${boss.goneAt.toFixed(1)} s (want about 20 to 22)`);
}
console.log(log.length ? 'LOG:\n  ' + log.join('\n  ') : 'no console errors'); if (log.length) fails++;
console.log(fails ? `${fails} FAILED` : 'ALL PASSED');
await browser.close(); server.close(); process.exit(fails ? 1 : 0);
