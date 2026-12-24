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
    // the pack goes down one by one, lit and almost dead (combat's fire finishes each): the last one drops MAX AMMO
    f[H.AMMO] = 0; f[H.RES] = 3; f[H.GUN] = 3; f[H.SLOTG] = 3; f[H.SLOT] = 0; let drops = 0, dropped = 0, taken = 0;
    for (let n = 0; n < 60 && S.alive(f) > 0; n++) { let k = 0; for (let i = 0; i < ZN && k < 2; i++) { const o = ZB + i * ZS; if (f[o]) { f[o + 6] = .01; f[o + 9] = 0; f[o + 16] = 1; f[7936 + i] = 5; k++; } } for (let q = 0; q < 30; q++) { f = S.step(1); dropped += S.events(f, E_ZSPECIAL).filter((e) => e[4] === 5).length; taken += S.events(f, E_ZSPECIAL).filter((e) => e[4] === 7).length; f[H.EVN] = 0; } }
    for (let i = 0; i < PN; i++) { const o = PB + i * PS; if (f[o] && f[o + 1] === 1 && f[o + 4] === 2) drops++; }
    ok(S.alive(f) === 0 && dropped === 1 && drops + taken === 1, `  the pack is down and exactly one MAX AMMO was dropped (dropped ${dropped}; lying there ${drops}, already taken ${taken}; alive ${S.alive(f)})`);
  }
  // 1b. hit points follow the waves (hp_mult: +7% a wave to x3.5): the hounds of the dog rounds on wave 6, 12, 18 and 24 are born with (2 + wave/10) times it, not the boss's
  {
    const hm = (w) => Math.min(3.5, 1 + .07 * (Math.max(1, w) - 1)), want = (w) => (2 + Math.floor(w / 10)) * hm(w), bad = [];
    for (const w of [6, 12, 18, 24]) { let f = S.mk(); f[H.WAVE] = w - 1; f[H.BREAK] = .02; f[H.ZONES] = 6; f = S.step(5 + 60 * 8); for (let i = 0; i < ZN; i++) { const o = ZB + i * ZS; if (f[o] && f[o + 1] === 6 && Math.abs(f[o + 12] - want(w)) > .01) bad.push(`w${w}: ${f[o + 12]} vs ${want(w)}`); } }
    ok(bad.length === 0, `hound hit points on wave 6, 12, 18, 24 are ${[6, 12, 18, 24].map((w) => want(w).toFixed(2))} ${bad.slice(0, 2)}`);
  }
  // 2. the boss wave 30 is not a dog round
  { let f = S.mk(); f[H.WAVE] = 29; f[H.BREAK] = .02; f = S.step(5); ok(f[H.WAVE] === 30 && f[Z2] === 0 && f[H.BOSSMAX] > 0, 'wave 30 is a boss wave, not a dog round'); }
  // 3. speeds: 28 m of open street
  for (const [k, name, lo, hi] of [[6, 'hound', 4, 8], [5, 'crawler', 10, 17], [7, 'burner', 8, 14], [1, 'runner', 5, 11], [0, 'shambler', 11, 22]]) {
    let f = S.mk(); f[H.ZONES] = 5; f[H.WAVE] = 6; f[H.PX] = 5; f[H.PZ] = 0; S.put(f, 0, k, 35, 0, 50, [0, 4.6, 1.5, 2.3, 2.6, 2.9, 5.6, 3.3][k] || 1.9); f[H.ALIVE] = 1; let t = -1;
    for (let i = 0; i < 1800; i++) { f = S.step(1); const dx = f[ZB + 2] - f[H.PX], dz = f[ZB + 3] - f[H.PZ]; if (Math.hypot(dx, dz) < 2) { t = i / 60; break; } }
    ok(t > lo && t < hi, `${name} crosses 28 m in ${t.toFixed(1)} s (expected ${lo} to ${hi})`);
  }
  // 4. the burner: a ranged kill is safe, a melee kill hurts, the pool burns 4 s and then goes out; hounds and others standing in it catch fire, burners do not
  {
    const lit = (f, slot) => { f[ZB + slot * ZS + 6] = .01; f[ZB + slot * ZS + 16] = 1; f[7936 + slot] = 5; };   // lit and almost dead: combat's fire kills it on the next step
    let f = S.mk(); f[H.WAVE] = 9; f[H.HP] = 100; f[H.MAXHP] = 100; f[H.PX] = 0; f[H.PZ] = 0; S.put(f, 0, 7, 6, 0, 5, 0); f[H.ALIVE] = 1; lit(f, 0); f = S.step(2);
    const blast = S.events(f, E_ZSPECIAL).filter((e) => e[4] === 2), pool = S.events(f, E_ZSPECIAL).filter((e) => e[4] === 3);
    ok(f[H.HP] === 100 && blast.length === 1 && Math.abs(blast[0][5] - 2.2) < 1e-5 && pool.length === 1 && pool[0][5] === 4, `a burner that dies 6 m away: hero unhurt (${f[H.HP]}), one blast of radius ${blast[0] && blast[0][5].toFixed(1)}, one pool of ${pool[0] && pool[0][5]} s`);
    S.put(f, 1, 7, 1, 1, 5, 0); S.put(f, 2, 0, 6, 0.6, 30, 0); S.put(f, 3, 7, 6.4, -.6, 30, 0); f[H.ALIVE] = 4; f[H.HURT] = 0; f[H.PX] = -4; f[H.PZ] = 0; f = S.step(1);
    const t0 = f[Z2 + 28]; let t = 0; while (f[Z2 + 28] > 0 && t < 600) { f = S.step(1); t++; }
    ok(Math.abs(t / 60 - 4) < .1 || Math.abs(t / 60 + 0.03 - 4) < .15, `the pool burned ${t / 60} s (4 s expected; it had ${t0.toFixed(2)} s left after the first step)`);
    f = S.mk(); f[H.WAVE] = 9; f[H.HP] = 100; f[H.MAXHP] = 100; f[H.PX] = 0; f[H.PZ] = 0; S.put(f, 0, 7, 1, 0, 5, 0); f[H.ALIVE] = 1; lit(f, 0); f = S.step(2);
    ok(f[H.HP] < 85 && f[H.HP] > 70, `a burner that dies at the hero's feet: ${(100 - f[H.HP]).toFixed(0)} damage at wave 9`);
    // the pool lights the dead in it, but not a burner
    f = S.mk(); f[H.WAVE] = 3; f[H.PX] = -20; f[H.PZ] = 8; S.put(f, 0, 7, 6, 0, 5, 0); f[H.ALIVE] = 1; lit(f, 0); f = S.step(2); S.put(f, 1, 6, 6.5, 0, 9, 0); S.put(f, 2, 7, 5.5, .5, 30, 0); f[H.ALIVE] = 3; f = S.step(30);
    ok(f[ZB + 1 * ZS + 16] > 0 && f[ZB + 2 * ZS + 16] === 0, `a hound in the pool is on fire (${f[ZB + ZS + 16].toFixed(1)} s), a burner in it is not`);
  }
  // 4b. a long game: a hero who cannot die and a minigun that never runs dry, from wave 1 to 13 across all six zones; what comes when, and that the pool of 100 never overflows
  {
    let f = S.mk(); f[H.BREAK] = 1.6; f[H.WAVE] = 0; f[H.ZONES] = 6; f[7566] = 6; f = S.step(1); f[H.GUN] = 5; f[H.IN_FIRE] = 1; f[H.PX] = 30;   /* XAR.ARM: the round 6 hero starts with fists; arm(minigun) gives the gun that never runs dry */ f[H.PZ] = 0;
    const spawns = {}, perWave = {}, maxAlive = { all: 0, 5: 0, 6: 0, 7: 0 }; let lastWave = 0, steps = 0, tornEvents = 0, bit = 0, hp0 = f[H.HP];
    while (f[H.WAVE] < 13 && steps < 60 * 60 * 25) {
      let best = 1e9, tx = 0, tz = 0, n = 0; const cnt = { 5: 0, 6: 0, 7: 0 };
      for (let i = 0; i < ZN; i++) { const o = ZB + i * ZS; if (f[o]) { n++; if (cnt[f[o + 1]] !== undefined) cnt[f[o + 1]]++; const d = (f[o + 2] - f[H.PX]) ** 2 + (f[o + 3] - f[H.PZ]) ** 2; if (d < best) { best = d; tx = f[o + 2]; tz = f[o + 3]; } } }
      if (n) { f[H.IN_AX] = tx; f[H.IN_AZ] = tz; const d = Math.sqrt(best); if (d < 3.2) { const k = (3.2 - d) * .5 / Math.max(d, .1); f[H.PX] = Math.max(-18, Math.min(98, f[H.PX] + (f[H.PX] - tx) * k)); f[H.PZ] = Math.max(-9, Math.min(9, f[H.PZ] + (f[H.PZ] - tz) * k)); } } f[H.AMMO] = 999;   // the hero backs away from whatever gets within 3 m (a zombie on top of the muzzle cannot be shot)
       f[H.HP] = 1e6; f[H.MAXHP] = 1e6; f[H.ZONES] = 6;
      maxAlive.all = Math.max(maxAlive.all, n); for (const k of [5, 6, 7]) maxAlive[k] = Math.max(maxAlive[k], cnt[k]);
      f = S.step(1); steps++;
      for (let e = 0; e < (f[H.EVN] | 0); e++) { const o = EB + e * ES; if (f[o] === 15) { const w = f[H.WAVE] | 0; ((perWave[w] ||= {})[f[o + 3]] = (perWave[w][f[o + 3]] || 0) + 1); } if (f[o] === E_ZSPECIAL && f[o + 4] === 0 && f[o + 5] === 1) tornEvents++; }
      f[H.EVN] = 0;
    }
    const w = (k) => Object.keys(perWave).filter((x) => perWave[x][k]).map(Number), first = (k) => Math.min(...w(k));
    console.log('  spawns per wave (kind: count): ' + Object.entries(perWave).map(([x, v]) => `w${x} ${JSON.stringify(v)}`).join(' '));
    ok(f[H.WAVE] >= 13, `the long game reached wave ${f[H.WAVE]} in ${(steps / 60 / 60).toFixed(1)} game minutes`);
    ok(first(5) >= 4 && w(5).length > 3, `crawlers first came on wave ${first(5)} (rule: from 4), on ${w(5).length} waves`);
    ok(first(7) >= 8 && maxAlive[7] <= 3, `burners first came on wave ${first(7)} (rule: from 8), at most ${maxAlive[7]} alive together (rule: 3)`);
    ok(JSON.stringify(w(6)) === JSON.stringify([6, 12]), `hounds came on waves ${w(6)} and only those; every other wave had none`);
    ok(maxAlive.all <= 90, `never more than ${maxAlive.all} dead alive at once (the pool is 100)`);
    ok(maxAlive[5] <= 6, `never more than ${maxAlive[5]} crawlers at once (rule: 6)`);
    console.log(`  torn crawlers: ${tornEvents}, max alive: ${JSON.stringify(maxAlive)}`);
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
  const set0 = () => page.evaluate(() => { const f = window.DEADINK.state(); f[5] = 100; f[35] = 100; f[25] = 0; f[13] = 0; f[16] = 12; f[17] = 9999; f[1] = 8; f[2] = 0; f[24] = 99999; });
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
    // 1b. the dead on the ground: each kind killed where it stands, then its resting body from the game's angle and from above
    for (const name of ['crawler', 'hound', 'burner']) {
      await clear(); await B.goto(8, 0, 200); await put(0, KIND[name], 12, 0, { hp: 1, yaw: 3.14 }); await page.waitForTimeout(600);
      await page.evaluate(() => { const f = window.DEADINK.state(); f[128] = 0; f[11] = 0; }); await page.waitForTimeout(2200);
      const bc = await page.evaluate(() => { const c = window.DEADINK.corpseLayer.list[0]; return c ? [c.fx + Math.sin(c.phi) * .55, c.fz + Math.cos(c.phi) * .55] : [11.4, 0]; });
      await cam({ pos: [bc[0] + 1.4, 3.4, bc[1] + 2.6], look: [bc[0], 0, bc[1]], fov: 30 }); await page.waitForTimeout(300);
      const a = await page.screenshot({ clip: { x: 500, y: 250, width: 600, height: 400 } }); await cam({ pos: [bc[0], 6.8, bc[1] + .5], look: [bc[0], 0, bc[1]], fov: 30 }); await page.waitForTimeout(300); const b = await page.screenshot({ clip: { x: 500, y: 250, width: 600, height: 400 } });
      await sheet([a, b], 2, `zombies-corpse-${name}.png`, 1); console.log(`corpse ${name}: shots/zombies-corpse-${name}.png`);
    }
    await cam(null);
    // 2. the game camera: a crowd of the new kinds and the old ones round the hero (the real view, 1600x900)
    await clear(); await B.goto(8, 0, 300); await cam(null);
    let slot = 0; const ring = [['hound', 7, 3.1, 0], ['hound', 7, 3.9, 1.3], ['hound', 7, -3.5, 1.6], ['crawler', 4.6, -.4, 3.2], ['crawler', 3.8, 2.0, 2.4], ['crawler', 8.5, 1.8, 3.8], ['burner', 5.6, 3.2, 2.0], ['burner', 3.2, 1.6, 4], ['shambler', 5.8, 1.2, 1], ['shambler', 6.2, -1.8, 3], ['runner', 4, 4.2, 5]];
    for (const [name, r, ang, ph] of ring) { const x = 8 + Math.sin(ang) * r * .8 + 3, z = Math.cos(ang) * r * .6; await put(slot++, KIND[name], x, z, { hp: HPK[name], phase: ph, yaw: ang + 3.14 }); }
    await page.waitForTimeout(900); await page.screenshot({ path: join(shots, 'zombies-crowd.png') }); await page.screenshot({ path: join(shots, 'zombies-crowd-zoom.png'), clip: { x: 480, y: 200, width: 640, height: 400 } });
    console.log('crowd: shots/zombies-crowd.png, zombies-crowd-zoom.png'); await clear();
  }
  if (want('fx')) {
    const D = (fn, arg) => page.evaluate(fn, arg), hp = () => D(() => window.DEADINK.state()[5]), st = (i) => D((i) => window.DEADINK.state()[i], i);
    const aim = (x, z, y = 1.1) => page.evaluate(([x, z, y]) => { const d = window.DEADINK, [sx, sy] = d.project(x, y, z); d.mouse.x = sx; d.mouse.y = sy; d.mouse.moved = true; }, [x, z, y]);
    const trig = (on) => page.evaluate((on) => { window.DEADINK.mouse.down = on; }, on);
    const burnDown = (slot) => page.evaluate((slot) => { const f = window.DEADINK.state(), o = 128 + slot * 20; f[o + 6] = .01; f[o + 16] = 1; f[7936 + slot] = 5; }, slot);   // lit and almost dead: combat's fire kills it on the next step
    await clear(); await B.calm(6); await B.goto(8, 0, 400);
    // 0. a manhole rattles before the crawler comes up (first, while the lid of this manhole has never been used: the dead leave their manholes open)
    await clear(); await page.evaluate(() => { const f = window.DEADINK.state(); f[9] = 6; f[24] = 99999; f[12] = 3; f[1] = -16; f[2] = -8; });
    await page.evaluate(() => { const f = window.DEADINK.state(), q = 7616 + 12; f[q] = .9; f[q + 1] = 4; f[q + 2] = 7.4; f[q + 3] = 0; f[11] += 1; const n = f[30] | 0, o = 4176 + n * 6; f.set([104, 4, 7.4, 5, 4, .9], o); f[30] = n + 1; });
    await cam({ pos: [4, 7.5, 13], look: [4, .2, 7.4], fov: 34 }); const rb = [], CL = { x: 500, y: 230, width: 600, height: 440 };
    for (let i = 0; i < 4; i++) { await page.waitForTimeout(i ? 200 : 100); rb.push(await page.screenshot({ clip: CL })); }
    await page.waitForTimeout(500); rb.push(await page.screenshot({ clip: CL })); await page.waitForTimeout(400); rb.push(await page.screenshot({ clip: CL }));
    await sheet(rb, 3, 'zombies-fx-manhole.png', 1);
    const cr = await page.evaluate(() => { const f = window.DEADINK.state(); for (let i = 0; i < 100; i++) { const q = 128 + i * 20; if (f[q] && f[q + 1] === 5) return [f[q + 2], f[q + 3]]; } return null; });
    await cam(null);
    ok(!!cr && Math.hypot(cr[0] - 4, cr[1] - 7.4) < 12, `a crawler came up at the manhole ${cr ? cr.map((v) => v.toFixed(1)) : 'never'}`);
    // 1. a burner killed 6 m away does not hurt; one killed at your feet does; the pool burns about 4 s and then is gone
    await set0(); const hp0 = await hp(); await put(0, 7, 14, 0, { hp: 5 }); await burnDown(0); await page.waitForTimeout(160);
    await page.screenshot({ path: join(shots, 'zombies-fx-blast-range.png'), clip: { x: 640, y: 180, width: 800, height: 520 } });
    const hpFar = await hp(); ok(Math.abs(hpFar - hp0) < 1, `a burner that dies 6 m away leaves the hero's health alone (${hp0.toFixed(0)} -> ${hpFar.toFixed(0)})`);
    await page.waitForTimeout(900); await page.screenshot({ path: join(shots, 'zombies-fx-pool.png'), clip: { x: 640, y: 180, width: 800, height: 520 } });
    const life = await page.evaluate(([a]) => window.DEADINK.state()[a], [Z2 + 28]); ok(life > 1.5 && life < 3.5, `the fire pool has ${life.toFixed(1)} s left a second after the blast (4 s in all)`);
    await page.waitForTimeout(3300); const gone = await st(Z2 + 28); ok(gone === 0, 'the pool is out after 4 s');
    await page.evaluate(() => window.DEADINK.corpseLayer.clear()); await set0(); await B.goto(8, 0, 300);
    const hp1 = await hp(); await put(0, 7, 8.9, 0.4, { hp: 5 }); await burnDown(0); await page.waitForTimeout(160);
    await page.screenshot({ path: join(shots, 'zombies-fx-blast-melee.png'), clip: { x: 440, y: 180, width: 800, height: 520 } });
    await page.waitForTimeout(500); const hp2 = await hp(); ok(hp1 - hp2 > 10, `a burner that dies at the hero's feet hurts: ${hp1.toFixed(0)} -> ${hp2.toFixed(0)}`);
    await page.waitForTimeout(1200); await page.screenshot({ path: join(shots, 'zombies-fx-pool-hero.png'), clip: { x: 440, y: 180, width: 800, height: 520 } });
    await B.goto(20, 6, 1200);
    // 2. ragdolls and corpses: a shotgun blast through each new kind
    await page.evaluate(() => window.DEADINK.corpseLayer.clear()); await clear(); await B.goto(8, 0, 500);
    for (const name of ['crawler', 'hound', 'burner']) {
      await clear(); await set0(); await B.goto(8, 0, 300);
      await put(0, KIND[name], 12, 0, { hp: 1, yaw: 3.14 }); await aim(12, 0, .5); await page.evaluate(() => { const f = window.DEADINK.state(); f[13] = 3; f[16] = 8; f[17] = 99; f[6] = 1.5708; f[18] = 0; }); await page.waitForTimeout(200);
      const k0 = await st(28); await trig(true); const frames = [];
      for (let i = 0; i < 6; i++) { await page.waitForTimeout(i ? 140 : 60); if (i === 1) await trig(false); frames.push(await page.screenshot({ clip: { x: 560, y: 260, width: 700, height: 300 } })); }
      await page.waitForTimeout(1400); frames.push(await page.screenshot({ clip: { x: 560, y: 260, width: 700, height: 300 } }));
      const stt = await page.evaluate(() => { const c = window.DEADINK.corpseLayer; return { made: c.stats.made, ragdolls: c.stats.ragdolls, skipped: c.stats.ragSkipped, handErr: c.stats.handErr, handN: c.stats.handN, live: c.count() }; });
      await sheet(frames, 4, `zombies-ragdoll-${name}.png`, 1); const k1 = await st(28);
      ok(k1 > k0 && stt.ragdolls >= 1 && stt.skipped === 0, `${name}: shot dead, ragdoll flew (${stt.ragdolls} ragdolls, ${stt.skipped} skipped, ${stt.live} bodies)`);
      ok(stt.handN >= 1 && stt.handErr < 1e-3, `  ${name}: the hand over from the ragdoll to the baked body is exact (error ${stt.handErr.toExponential(1)} over ${stt.handN})`);
      await page.evaluate(() => window.DEADINK.corpseLayer.clear()); await page.evaluate(() => { const c = window.DEADINK.corpseLayer.stats; c.handErr = 0; c.handN = 0; c.ragdolls = 0; });
    }
    // 3. a dog round in the real game: banner, red wash, the pack, MAX AMMO
    await clear(); await page.evaluate(() => { const f = window.DEADINK.state(); f[9] = 5; f[24] = .05; f[12] = 3; f[13] = 5; f[16] = 400; f[17] = 400; f[5] = 1e6; f[35] = 1e6; f[1] = 8; f[2] = 0; });
    await page.waitForTimeout(900); await page.screenshot({ path: join(shots, 'zombies-fx-doground-banner.png') });
    const ban = await page.evaluate(() => document.getElementById('banner').innerText), wash0 = await page.evaluate(() => +(document.getElementById('zdogwash') || { style: { opacity: -1 } }).style.opacity);
    ok(/DOG ROUND/i.test(ban), `the banner says "${ban.replace(/\n/g, ' / ')}"`); { const dbg = await page.evaluate(() => ({ mode: window.DEADINK.mode, dog: window.DEADINK.state()[7616], wave: window.DEADINK.state()[9] })); ok(wash0 > .15, `the red siren wash is on (opacity ${wash0.toFixed(2)}; ${JSON.stringify(dbg)})`); }
    await page.waitForTimeout(5000); await page.screenshot({ path: join(shots, 'zombies-fx-doground.png') });
    const cnt = await page.evaluate(() => { const f = window.DEADINK.state(); let h = 0, o = 0; for (let i = 0; i < 100; i++) { const q = 128 + i * 20; if (f[q]) f[q + 1] === 6 ? h++ : o++; } return { h, o, wave: f[9], dog: f[7616] }; });
    ok(cnt.wave === 6 && cnt.dog === 1 && cnt.h >= 6 && cnt.o === 0, `wave ${cnt.wave}: ${cnt.h} hounds out, ${cnt.o} others`);
    // the pack goes down one by one (lit and almost dead: combat's fire finishes each; the last one drops MAX AMMO). The hero holds an empty shotgun, so a pickup that lands at his feet shows as a refill
    await page.evaluate(() => { const f = window.DEADINK.state(); f[13] = 3; f[16] = 0; f[17] = 0; f[64] = 3; f[36] = 0; });
    for (let n = 0; n < 40; n++) { const left = await page.evaluate(() => { const f = window.DEADINK.state(); let k = 0; for (let i = 0; i < 100; i++) { const q = 128 + i * 20; if (f[q] && k < 3) { f[q + 6] = .01; f[q + 16] = 1; f[7936 + i] = 5; k++; } } f[5] = 1e6; let m = 0; for (let i = 0; i < 100; i++) if (f[128 + i * 20]) m++; return m + f[10]; }); if (!left) break; await page.waitForTimeout(400); }
    await trig(false); await page.waitForTimeout(500);
    const after = await page.evaluate(() => { const f = window.DEADINK.state(); let n = 0, left = f[10]; for (let i = 0; i < 100; i++) if (f[128 + i * 20]) n++; let max = 0, at = null; for (let i = 0; i < 96; i++) { const q = 3408 + i * 8; if (f[q] && f[q + 1] === 1 && f[q + 4] === 2) { max++; at = [f[q + 2], f[q + 3]]; } } return { n, left, max, at, dog: f[7616], kills: f[28], gun: f[13], ammo: f[16], hp: f[5], px: f[1], pz: f[2], mode: window.DEADINK.mode }; });
    const takenAlready = after.max === 0 && after.ammo === 8;
    ok(after.n === 0 && (after.max === 1 || takenAlready), `the pack is down and the last hound left MAX AMMO ${takenAlready ? 'at the hero\'s feet (already taken: the shotgun is full again)' : 'at ' + (after.at ? after.at.map((v) => v.toFixed(1)) : '-')}`);
    await page.waitForTimeout(300); await page.screenshot({ path: join(shots, 'zombies-fx-maxammo.png') });
    // walk onto it: the guns are full again
    if (after.at && !takenAlready) { await page.evaluate(([x, z]) => { const f = window.DEADINK.state(); f[1] = x; f[2] = z; f[16] = 1; f[17] = 2; f[13] = 3; f[64] = 3; f[67] = 1; f[70] = 2; f[76 - 76 + 29] = 0; }, after.at); await page.waitForTimeout(500);
      const full = await page.evaluate(() => { const f = window.DEADINK.state(); return [f[16], f[17]]; }); ok(full[0] === 8 && full[1] === 64, `max ammo refilled the shotgun: ${full[0]} in the magazine, ${full[1]} in reserve`);
      const ban2 = await page.evaluate(() => document.getElementById('banner').innerText); ok(/MAX AMMO/i.test(ban2), `and the banner says "${ban2.replace(/\n/g, ' / ')}"`); await page.screenshot({ path: join(shots, 'zombies-fx-maxammo-taken.png') }); }
    // 3b. a shotgun at point blank tears shamblers apart: some leave a crawler where they fell
    await clear(); await page.evaluate(() => { const f = window.DEADINK.state(); f[9] = 5; f[24] = 99999; f[12] = 4; f[1] = 8; f[2] = 0; f[13] = 3; f[16] = 99; f[17] = 9999; f[5] = 1e6; f[7616 + 4] = 0; });
    for (let r = 0; r < 4; r++) {
      for (let i = 0; i < 5; i++) await put(i, 0, 10 + (i % 2) * .5, -1.6 + i * .8, { hp: 3 });
      await aim(10.2, 0, .8); await page.waitForTimeout(150); await trig(true); await page.waitForTimeout(450); await trig(false); await page.evaluate(() => { const f = window.DEADINK.state(); f[16] = 99; });
      await page.waitForTimeout(700);
    }
    const torn = await page.evaluate(() => { const f = window.DEADINK.state(); let c = 0; for (let i = 0; i < 100; i++) if (f[128 + i * 20] && f[128 + i * 20 + 1] === 5) c++; return { torn: f[7616 + 4], crawlers: c, kills: f[28] }; });
    ok(torn.torn >= 1, `shotgun kills at point blank tore ${torn.torn} crawlers out of the kills so far (${torn.kills}); ${torn.crawlers} of them still alive when counted (the shotgun goes on firing)`);
    await page.screenshot({ path: join(shots, 'zombies-fx-torn.png'), clip: { x: 560, y: 200, width: 700, height: 460 } });
  }
  if (B.log.length) console.log(B.log.join('\n'));
  ok(!B.log.some((l) => /PAGEERROR|error/i.test(l)), 'no console errors');
  await B.done(fails ? 1 : 0);
}
// ---------------------------------------------------------------- the frame times: 40 hounds, and 100 dead of which 65 percent are the new kinds (tools/stress.mjs --mix hounds | new)
if (has('stress')) {
  const { spawnSync } = await import('node:child_process'), tag = (argv.includes('--stress-tag') ? argv[argv.indexOf('--stress-tag') + 1] : 'z'), common = ['--uncapped', '--throttle', '4', '--warm', '20', '--secs', '8', '--windows', '3'];
  for (const [name, extra] of [['40 hounds', ['--mix', 'hounds', '--zombies', '40']], ['100 dead, 65 percent new', ['--mix', 'new']], ['100 old dead (the yardstick)', []]]) { console.log(`stress: ${name}`); const r = spawnSync('node', [new URL('./stress.mjs', import.meta.url).pathname, '--tag', `${tag}-${name.replace(/\W+/g, '-')}`, ...extra, ...common], { stdio: 'inherit' }); if (r.status) { console.log(`FAIL stress ${name} exited with ${r.status}`); fails++; } }
}
if (fails) console.log(`${fails} failed`);
process.exit(fails ? 1 : 0);
