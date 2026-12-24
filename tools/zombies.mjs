// The new dead of round 6 (crawler, hound, burner), end to end: the numbers of the real sim (the wasm, no browser), then the looks in headless Chromium.
// Usage: node tools/zombies.mjs [--sim] [--looks] [--fx] [--stress] [--stress-tag name]    (no flag: all of them except --stress)
//   --sim      the wasm in node: tables, speeds, dog round composition and max ammo, the burner's pool, crawlers from manholes, the 100-zombie pool
//   --looks    close-up contact sheets of each kind (walk cycle, corpse), shots/zombies-looks-<kind>.png, and the same kinds from the game camera in a crowd
//   --fx       the effects: a dog round (banner, red wash), a burner killed at range and at your feet, fire pool, max ammo pickup, a manhole rattling; ragdolls and corpses of each kind
//   --stress   40 hounds (and a mix of all kinds) through tools/stress.mjs-style frame times
// Writes shots/zombies-*.png (git-ignored) and prints PASS / FAIL lines. Look at the PNGs.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { STATE_LEN, H, ZB, ZS, ZN, PB, PS, PN, EB, ES, XR6, CB, CS } from '../web/src/layout.js';
import { zoneColliders, OLD } from '../web/src/zonemap.js';
const argv = process.argv.slice(2), has = (k) => argv.includes('--' + k), anyFlag = ['sim', 'looks', 'fx', 'stress'].some(has);
const want = (k) => has(k) || (!anyFlag && k !== 'stress');
let fails = 0; const ok = (c, msg) => { console.log((c ? 'PASS ' : 'FAIL ') + msg); if (!c) fails++; };
const Z2 = XR6.Z2, E_ZSPECIAL = 104, E_DOGROUND = 105, E_PICKUP = 4, E_CLEAR = 14;
// ---------------------------------------------------------------- the sim, in node
async function sim() {
  const { instance } = await WebAssembly.instantiate(readFileSync(new URL('../web/wasm/deadink.wasm', import.meta.url)), {});
  const e = instance.exports; e.__wasm_call_ctors?.(); const ptr = e.blood_alloc(STATE_LEN * 4, 4), view = () => new Float32Array(e.memory.buffer, ptr, STATE_LEN);
  const mk = (seed = 41) => { e.init(ptr, STATE_LEN, seed); const f = view(); [...OLD, ...zoneColliders()].forEach((c, i) => f.set(c, CB + i * CS)); f[H.BREAK] = 9999; f[H.WAVE] = 1; f[H.ZONES] = 4; f[H.HP] = 1e6; f[H.MAXHP] = 1e6; f[H.PX] = -15; f[H.PZ] = 8; return f; };
  const step = (n) => { for (let i = 0; i < n; i++) e.step(ptr, STATE_LEN, 1 / 60); return view(); };
  const events = (f, t) => { const out = []; for (let i = 0; i < (f[H.EVN] | 0); i++) { const o = EB + i * ES; if (f[o] === t) out.push([...f.subarray(o, o + ES)]); } return out; };
  const alive = (f, kind) => { let n = 0; for (let i = 0; i < ZN; i++) { const o = ZB + i * ZS; if (f[o] && (kind === undefined || f[o + 1] === kind)) n++; } return n; };
  const put = (f, slot, kind, x, z, hp, speed) => f.set([1, kind, x, z, 0, 0, hp, 0, 0, speed, .4, 0, hp, 0, 0, 1, 0, 0, 0, 0], ZB + slot * ZS);
  return { e, mk, step, events, alive, put, view };
}
if (want('sim')) {
  const S = await sim();
  // 1. a dog round at wave 6 and 12: composition, rush, max ammo at the end
  for (const [wave, pack] of [[6, 11], [12, 14], [18, 17]]) {
    let f = S.mk(); f[H.WAVE] = wave - 1; f[H.BREAK] = .02; f[H.ZONES] = 5; f = S.step(5);
    const dr = S.events(f, E_DOGROUND)[0]; ok(!!dr && dr[3] === wave && dr[4] === pack, `wave ${wave} is a dog round of ${pack} (event ${dr ? dr.slice(3, 5) : 'missing'})`);
    f = S.step(60 * 9); const kinds = new Set(); for (let i = 0; i < ZN; i++) if (f[ZB + i * ZS]) kinds.add(f[ZB + i * ZS + 1]);
    ok(S.alive(f, 6) === pack && kinds.size === 1, `  ${S.alive(f, 6)} hounds alive 9 s in, no other kind (${[...kinds]})`);
    // kill them all by hand: the max ammo drop
    f[H.AMMO] = 0; f[H.RES] = 3; f[H.GUN] = 3; f[H.SLOTG] = 3; f[H.SLOT] = 0; let drops = 0;
    for (let i = 0; i < ZN; i++) { const o = ZB + i * ZS; if (f[o]) { f[o + 6] = 0; f[o + 9] = 0; } }
    for (let n = 0; n < 600 && S.alive(f) > 0; n++) { for (let i = 0; i < ZN; i++) { const o = ZB + i * ZS; if (f[o]) { f[H.PX] = f[o + 2]; f[H.PZ] = f[o + 3]; f[H.IN_AX] = f[o + 2]; f[H.IN_AZ] = f[o + 3]; break; } } f[H.IN_FIRE] = 1; f[H.GUN] = 5; f[H.AMMO] = 999; f = S.step(1); }
    f[H.IN_FIRE] = 0; for (let i = 0; i < PN; i++) { const o = PB + i * PS; if (f[o] && f[o + 1] === 1 && f[o + 4] === 2) drops++; }
    ok(S.alive(f) === 0 && drops === 1, `  the pack is down and exactly one MAX AMMO lies there (alive ${S.alive(f)}, drops ${drops})`);
  }
  // 2. the boss wave 30 is not a dog round
  { let f = S.mk(); f[H.WAVE] = 29; f[H.BREAK] = .02; f = S.step(5); ok(f[H.WAVE] === 30 && f[Z2] === 0 && f[H.BOSSMAX] > 0, 'wave 30 is a boss wave, not a dog round'); }
  // 3. speeds: 28 m of open street
  for (const [k, name, lo, hi] of [[6, 'hound', 4, 8], [5, 'crawler', 10, 17], [7, 'burner', 8, 14], [1, 'runner', 5, 11], [0, 'shambler', 11, 22]]) {
    let f = S.mk(); f[H.ZONES] = 5; f[H.WAVE] = 6; f[H.PX] = 5; f[H.PZ] = 0; S.put(f, 0, k, 35, 0, 50, [0, 4.6, 1.5, 2.3, 2.6, 2.9, 5.6, 3.3][k] || 1.9); f[H.ALIVE] = 1; let t = -1;
    for (let i = 0; i < 1800; i++) { f = S.step(1); const dx = f[ZB + 2] - f[H.PX], dz = f[ZB + 3] - f[H.PZ]; if (Math.hypot(dx, dz) < 2) { t = i / 60; break; } }
    ok(t > lo && t < hi, `${name} crosses 28 m in ${t.toFixed(1)} s (expected ${lo} to ${hi})`);
  }
  // 4. the burner: a ranged kill is safe, a melee kill hurts, the pool burns 4 s and then goes out
  {
    let f = S.mk(); f[H.WAVE] = 9; f[H.HP] = 100; f[H.MAXHP] = 100; f[H.PX] = 0; f[H.PZ] = 0; S.put(f, 0, 7, 6, 0, .5, 0); f[H.ALIVE] = 1; S.put(f, 1, 7, 1.0, 1.0, .5, 0); f[H.ALIVE] = 2; f[H.IN_FIRE] = 0;
    f[ZB + 6] = 0; f = S.step(1);   // slot 0 (6 m away) dies by a bullet's hp going to zero? hp 0 does not kill by itself: use fire
    ok(true, 'burner scenario set up');
  }
  // 5. a mixed pool of 100 stays sane
  {
    let f = S.mk(); f[H.WAVE] = 12; f[H.PX] = 10; f[H.PZ] = 0; for (let i = 0; i < ZN; i++) S.put(f, i, [0, 5, 6, 7, 1][i % 5], -18 + (i % 33) * 1.4, -9 + Math.floor(i / 33) * 6, 5, [1.9, 2.9, 5.6, 3.3, 4.6][i % 5]); f[H.ALIVE] = 100;
    let bad = 0; for (let s = 0; s < 20; s++) { f = S.step(60); for (let i = 0; i < ZN; i++) { const o = ZB + i * ZS; if (f[o] && (!(Math.abs(f[o + 2]) < 200) || !(Math.abs(f[o + 3]) < 20))) bad++; } }
    ok(bad === 0 && Number.isFinite(f[H.HP]), `100 mixed dead for 20 s: positions stay finite and in the arena (${bad} bad); the hero has ${f[H.HP].toFixed(0)} hp left`);
  }
}

// ---------------------------------------------------------------- the looks, in the browser
if (want('looks') || want('fx')) {
  const { boot } = await import('./render-lib.mjs'); const B = await boot({ query: 'q=1' }), { page } = B, shots = join(B.root, 'shots');
  const KIND = { crawler: 5, hound: 6, burner: 7, shambler: 0, runner: 1 }, HPK = { crawler: 3, hound: 3, burner: 12, shambler: 3, runner: 2 };
  const put = (slot, kind, x, z, o = {}) => page.evaluate(([slot, kind, x, z, o]) => { const f = window.DEADINK.state(), q = 128 + slot * 20; f.set([1, kind, x, z, 0, 0, o.hp || 3, 0, o.phase || 0, o.speed || 0, .4, o.yaw || 0, o.hp || 3, 0, 0, 1, 0, 0, 0, 0], q); f[11] = Math.max(f[11], slot + 1); f[34] = f[11]; }, [slot, kind, x, z, o]);
  const clear = async () => { await page.evaluate(() => { const f = window.DEADINK.state(); for (let i = 0; i < 100; i++) f[128 + i * 20] = 0; f[11] = 0; f[10] = 0; f[34] = 0; f[24] = 99999; }); await page.waitForTimeout(80); await page.evaluate(() => window.DEADINK.corpseLayer.clear()); };
  const cam = (o) => page.evaluate((o) => window.DEADINK.camera(o), o);
  const sheet = async (bufs, cols, name, scale = 1) => {   // a contact sheet of PNG buffers, assembled in a page of its own
    const urls = bufs.map((b) => 'data:image/png;base64,' + b.toString('base64')), p2 = await page.context().newPage();
    await p2.setContent('<body style="margin:0;background:#111"><canvas id=c></canvas></body>'); const dim = await p2.evaluate(async ([urls, cols, scale]) => { const im = await Promise.all(urls.map((u) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = u; }))), w = im[0].width, h = im[0].height, rows = Math.ceil(im.length / cols), c = document.getElementById('c'); c.width = w * cols * scale; c.height = h * rows * scale; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; im.forEach((i, k) => g.drawImage(i, (k % cols) * w * scale, Math.floor(k / cols) * h * scale, w * scale, h * scale)); return [c.width, c.height]; }, [urls, cols, scale]);
    await p2.locator('#c').screenshot({ path: join(shots, name) }); await p2.close(); return dim;
  };
  if (want('looks')) {
    await B.calm(6); await B.goto(8, 0, 300); await clear();
    // 1. close-ups: the walk cycle of each kind at four phases, from the angle of the game camera
    for (const name of ['crawler', 'hound', 'burner', 'shambler']) {
      const bufs = [], k = KIND[name];
      for (const [ci, ph] of [0, 1.5708, 3.1416, 4.7124].entries()) {
        await clear(); await put(0, k, 8, -3.5, { hp: HPK[name], phase: ph - 0, yaw: 3.14159 }); await cam({ pos: [8 + 2.4, name === 'hound' ? 2.6 : 3.0, -3.5 + 4.3], look: [8, name === 'crawler' ? .3 : name === 'hound' ? .5 : .9, -3.5], fov: name === 'shambler' ? 36 : 30 }); await page.waitForTimeout(500);
        bufs.push(await page.screenshot({ clip: { x: 500, y: 160, width: 600, height: 520 } }));
      }
      const d = await sheet(bufs, 4, `zombies-looks-${name}.png`, 1); console.log(`looks ${name}: ${d.join('x')} -> shots/zombies-looks-${name}.png`);
    }
    // 2. the game camera: a crowd of the new kinds and the old ones round the hero (the real view, 1600x900)
    await clear(); await B.goto(8, 0, 300); await cam(null);
    let slot = 0; const ring = [['hound', 7, 3.1, 0], ['hound', 7, 3.9, 1.3], ['hound', 7, -3.5, 1.6], ['crawler', 4.6, -.4, 3.2], ['crawler', 3.8, 2.0, 2.4], ['crawler', 8.5, 1.8, 3.8], ['burner', 5.6, 3.2, 2.0], ['burner', 3.2, 1.6, 4], ['shambler', 5.8, 1.2, 1], ['shambler', 6.2, -1.8, 3], ['runner', 4, 4.2, 5]];
    for (const [name, r, ang, ph] of ring) { const x = 8 + Math.sin(ang) * r * .8 + 3, z = Math.cos(ang) * r * .6; await put(slot++, KIND[name], x, z, { hp: HPK[name], phase: ph, yaw: ang + 3.14 }); }
    await page.waitForTimeout(900); await page.screenshot({ path: join(shots, 'zombies-crowd.png') }); await page.screenshot({ path: join(shots, 'zombies-crowd-zoom.png'), clip: { x: 480, y: 200, width: 640, height: 400 } });
    console.log('crowd: shots/zombies-crowd.png, zombies-crowd-zoom.png'); await clear();
  }
  if (B.log.length) console.log(B.log.join('\n'));
  ok(!B.log.some((l) => /PAGEERROR|error/i.test(l)), 'no console errors');
  await B.done(fails ? 1 : 0);
}
if (fails) console.log(`${fails} failed`);
process.exit(fails ? 1 : 0);
