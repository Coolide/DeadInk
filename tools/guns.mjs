// The round 6 guns end to end in headless Chromium: TYPESETTER (8), LONGSHOT (9), THUMPER (10).
// Boards on the north wall (position, price, prompt), the gun in the hero's hands from a close camera and from the game camera, the HUD slots, real mouse fire at a row of zombies (damage, pierce,
// ammo), the grenade in the air and its blast (the hero is not hurt), Pack-a-Punch colours, special rounds, the sniper's laser line and tracer. Shots go to shots/g*.png (git-ignored); zoomed crops are
// made with nearest-neighbour scaling. Prints PASS/FAIL lines. Usage: node tools/guns.mjs [--quick] (--quick skips the long fights)
import { boot } from './render-lib.mjs';
import { join } from 'node:path';
import { H, ZB, BB, BN, BS, PB, IB, GUN_NAMES, GUN_LABEL, HC } from '../web/src/layout.js';
const quick = process.argv.includes('--quick'), only = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean), want = (s) => !only.length || only.includes(s);
const T = await boot({});
const { page, set, kill, calm, shot, log } = T;
let fails = 0; const check = (name, ok, detail = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? '  ' + detail : '')); if (!ok) fails++; };
const getS = (idx) => page.evaluate((idx) => { const f = window.DEADINK.state(); return idx.map((i) => f[i]); }, idx);
const wait = (ms) => page.waitForTimeout(ms);
const cam = (o) => page.evaluate((o) => window.DEADINK.camera(o), o);
const project = (x, y, z) => page.evaluate(([x, y, z]) => window.DEADINK.project(x, y, z), [x, y, z]);
const aimAt = async (x, z, y = 1.1) => { const [sx, sy] = await project(x, y, z); await page.mouse.move(sx, sy); };
// the camera leads the aim and keeps moving for a second: aim, let it settle, aim again
const settle = async (x, z, y = 1.0) => { for (let k = 0; k < 3; k++) { await aimAt(x, z, y); await wait(550); } };
const text = (sel) => page.evaluate((sel) => (document.querySelector(sel) || {}).textContent || '', sel);
const tap = async (code, ms = 120) => { await page.keyboard.down(code); await wait(ms); await page.keyboard.up(code); await wait(140); };
const zomb = (i, kind, x, z, hp = 100) => page.evaluate(([i, kind, x, z, hp]) => { const f = window.DEADINK.state(), o = 128 + i * 20; f[o] = 1; f[o + 1] = kind; f[o + 2] = x; f[o + 3] = z; f[o + 4] = 0; f[o + 5] = 0; f[o + 6] = hp; f[o + 7] = 0; f[o + 9] = 0; f[o + 10] = .4; f[o + 12] = hp; f[o + 15] = 1; f[o + 16] = 0; f[o + 17] = 0; f[o + 18] = 0; f[o + 19] = 0; f[11] = Math.max(f[11], i + 1); }, [i, kind, x, z, hp]);
const zhp = (n) => page.evaluate((n) => { const f = window.DEADINK.state(), r = []; for (let i = 0; i < n; i++) r.push(f[128 + i * 20] ? +f[128 + i * 20 + 6].toFixed(2) : -1); return r; }, n);
const quiet = (hx, hz, extra = {}) => page.evaluate(([hx, hz, extra]) => {
  const f = window.DEADINK.state(); f[1] = hx; f[2] = hz; f[3] = 0; f[4] = 0; f[24] = 9999; f[12] = 6; f[5] = 1e6; f[35] = 1e6; f[11] = 0; f[10] = 0; f[40] = 0; f[41] = 0; f[44] = 0;
  for (let i = 0; i < 100; i++) f[128 + i * 20] = 0; for (let i = 0; i < 96; i++) f[3408 + i * 8] = 0; for (let i = 0; i < 128; i++) f[2128 + i * 10] = 0; f[30] = 0;
  for (const [k, v] of Object.entries(extra)) f[+k] = v;
}, [hx, hz, extra]);
const equip = (g, o = {}) => quiet(o.x ?? -8, o.z ?? 0, { [H.GUN]: g, [H.SLOTG]: g, [H.SLOT]: 0, [H.SLOTG + 1]: o.s1 ?? -1, [H.SLOTG + 2]: o.s2 ?? -1, [H.AMMO]: o.ammo ?? [12, 32, 30, 8, 0, 0, 6, 20, 40, 5, 6][g], [H.RES]: o.res ?? [9999, 192, 210, 64, 0, 0, 60, 140, 240, 40, 36][g], [H.LEVEL]: o.level ?? 0, [H.SLOTP]: o.level ?? 0, [H.CD]: 0, [H.RELOAD]: 0, [H.TLEFT]: 0, ...(o.extra || {}) });
const zoomShot = async (name, clip, k = 3) => {   // a nearest-neighbour enlargement of a screenshot region
  const buf = await page.screenshot({ clip }); const zp = await page.context().newPage();
  await zp.setContent(`<body style="margin:0;background:#000"><img style="width:${clip.width * k}px;height:${clip.height * k}px;image-rendering:pixelated;display:block" src="data:image/png;base64,${buf.toString('base64')}">`); await zp.setViewportSize({ width: clip.width * k, height: clip.height * k });
  await zp.screenshot({ path: join(T.root, 'shots', name) }); await zp.close();
};
await calm(); await kill(); await wait(400);

// ---------------------------------------------------------------- 1. the names and the boards
if (want('boards')) {
console.log('--- boards and names');
check('GUN_NAMES and GUN_LABEL have 11 entries, ids 8 to 10 are typesetter, longshot, thumper', GUN_NAMES.length === 11 && GUN_LABEL.length === 11 && GUN_NAMES.slice(8).join() === 'typesetter,longshot,thumper' && GUN_LABEL.slice(8).join() === 'TYPESETTER,LONGSHOT,THUMPER');
const walls = await page.evaluate((IB) => { const f = window.DEADINK.state(), out = []; for (let i = 0; i < 40; i++) { const o = IB + i * 6; if (f[o] === 2) out.push({ x: +f[o + 1].toFixed(2), z: +f[o + 2].toFixed(2), id: f[o + 3], price: f[o + 4] }); } return out; }, IB);
console.log(' wall guns:', JSON.stringify(walls));
const W = Object.fromEntries(walls.map((w) => [w.id, w]));
const ZX = [[-20, -2], [-2, 20.6], [20.6, 36], [36, 49.3], [49.3, 74.4], [74.4, 101.5]];
const zoneOf = (x) => ZX.findIndex(([a, b]) => x >= a && x < b) + 1;
check('TYPESETTER board: id 8, 1800 coins, in zone 3', W[8] && W[8].price === 1800 && zoneOf(W[8].x) === 3, JSON.stringify(W[8]));
check('THUMPER board: id 10, 2800 coins, in zone 5', W[10] && W[10].price === 2800 && zoneOf(W[10].x) === 5, JSON.stringify(W[10]));
check('LONGSHOT board: id 9, 3400 coins, in zone 6', W[9] && W[9].price === 3400 && zoneOf(W[9].x) === 6, JSON.stringify(W[9]));
check('the ray gun board is still in zone 6 at 3500', W[7] && W[7].price === 3500 && zoneOf(W[7].x) === 6);
const xs = walls.map((w) => w.x).sort((a, b) => a - b); let gap = 99; for (let i = 1; i < xs.length; i++) gap = Math.min(gap, xs[i] - xs[i - 1]);
check('no two boards closer than 3.4 m (a board is 3.5 m wide, the hero stands in front)', gap >= 3.4, 'closest ' + gap.toFixed(2));
const cc = await page.evaluate(() => { const f = window.DEADINK.state(); let n = 0, m = 0; for (let i = 0; i < 128; i++) if (f[5712 + i * 7 + 2] > 0) n++; for (let i = 0; i < 40; i++) if (f[6608 + i * 6] > 0) m++; return [n, m]; });
check('colliders (cap 128) and interactables (cap 40) are not full', cc[0] < 128 && cc[1] < 40, 'colliders ' + cc[0] + ', interactables ' + cc[1]);
for (const [id, nm] of [[8, 'typesetter'], [10, 'thumper'], [9, 'longshot']]) {
  const w = W[id]; if (!w) continue;
  await cam(null); await quiet(w.x, -9.38, { [H.COINS]: 99999, [H.ZONES]: 6 }); await wait(2800);   // the headless GPU draws a few frames a second: let the zone, the hero and the ghost of the last frames settle
  await cam({ pos: [w.x, 6.4, -3.2], look: [w.x, 2.0, -10.9], fov: 28 });   // above the props that stand in front of the north wall
  await wait(2800); await shot('g1-board-' + nm + '.png');
  await cam(null); await wait(2500);
  const pr = await text('#msg'); const ne = await getS([H.NEAR, H.NEARID, H.NEARPRICE]);
  check('prompt near the ' + nm + ' board names it and the price', ne[0] === 2 && ne[1] === id && ne[2] === w.price && new RegExp(GUN_LABEL[id]).test(pr), JSON.stringify(ne) + ' "' + pr.replace(/\s+/g, ' ').slice(0, 60) + '"');
  await shot('g1b-board-' + nm + '-game.png');
  { const [bx, by] = await project(w.x, 2.0, -10.9); await zoomShot('g1c-zoom-' + nm + '.png', { x: Math.round(bx - 150), y: Math.round(by - 80), width: 300, height: 180 }, 4); }
}
}
// ---------------------------------------------------------------- 2. the gun in the hero's hands
if (want('hands')) {
console.log('--- guns in hand');
for (const g of [8, 9, 10, 2, 6]) {
  const nm = GUN_NAMES[g];
  await equip(g, { x: -8, z: 0 }); await cam({ pos: [-7.5, 1.45, 3.0], look: [-7.5, 1.12, 0], fov: 26 }); await wait(500); await aimAt(-6.6, 0, 1.0); await wait(900);
  await shot('g2-hand-' + nm + '.png');
  await cam({ pos: [-8, 5.2, 4.2], look: [-7.2, .9, 0], fov: 32 }); await wait(500); await aimAt(-5.4, 0, 1.0); await wait(700); await shot('g2c-hand-top-' + nm + '.png');
  await cam(null); await wait(500); await aimAt(-2, 0, 1.0); await wait(600);
  const [hx, hy] = await project(-8, 1.1, 0); await zoomShot('g2b-game-' + nm + '.png', { x: Math.round(hx - 130), y: Math.round(hy - 110), width: 360, height: 220 }, 3);
  const nmEl = await text('#gunName'); check('HUD names ' + nm, nmEl.includes(GUN_LABEL[g]), nmEl);
}
await cam(null);
}
// ---------------------------------------------------------------- 3. the HUD with the three guns in the three slots
if (want('hud')) {
console.log('--- HUD slots');
await equip(8, { s1: 9, s2: 10 }); await aimAt(-2, 0); await wait(700);
await page.evaluate((H) => { const f = window.DEADINK.state(); f[H.SLOTA + 1] = 5; f[H.SLOTR + 1] = 40; f[H.SLOTA + 2] = 6; f[H.SLOTR + 2] = 36; f[H.SLOTP + 1] = 1; f[H.SLOTP + 2] = 2; }, H);
await wait(600); await shot('g3-hud-slots.png'); const gbox = await page.evaluate(() => { const r = document.querySelector('#slots').getBoundingClientRect(); return { x: Math.max(0, r.x - 20), y: Math.max(0, r.y - 20), width: Math.min(r.width + 40, 600), height: r.height + 40 }; });
await zoomShot('g3b-hud-slots-zoom.png', { x: Math.round(gbox.x), y: Math.round(gbox.y), width: Math.round(gbox.width), height: Math.round(gbox.height) }, 2);
const sl = await page.evaluate(() => [...document.querySelectorAll('#slots .slot')].map((s) => s.querySelector('svg') ? s.querySelector('svg').innerHTML.length : 0));
check('three slots show three silhouettes', sl.length === 3 && sl.every((n) => n > 80), JSON.stringify(sl));
}

// ---------------------------------------------------------------- 4. real mouse fire at a row of the dead
if (want('fire')) {
  console.log('--- fire');
  const row = async (n, x0, step, hp, kind = 0) => { for (let i = 0; i < n; i++) await zomb(i, kind, x0 + i * step, 0, hp); };
  const hold = async (ms) => { await page.mouse.down(); await wait(ms); await page.mouse.up(); };
  const dbg = () => page.evaluate(() => JSON.parse(JSON.stringify(window.DEADINK.gfx.debug)));
  // TYPESETTER: a burst through a row of 5: the first 3 are hit, the last 2 never
  await equip(8, { x: -8, z: 0 }); await row(5, -4, 1.3, 100); await settle(0, 0);
  // one staple: click until exactly one round has gone (the frame rate of the headless GPU is a few frames a second)
  let one = false; for (let k = 0; k < 8 && !one; k++) { await page.mouse.down(); await wait(30); await page.mouse.up(); await wait(350); one = (await getS([H.AMMO]))[0] < 40; }
  await wait(500); let hp = await zhp(5), am = (await getS([H.AMMO]))[0];
  console.log(' typesetter one staple: row hp', JSON.stringify(hp), 'ammo', am);
  check('TYPESETTER: one staple went through 2 and stopped in the 3rd: exactly 3 of the 5 lost 1.5, the others nothing', one && am === 39 && hp.filter((h) => Math.abs(h - 98.5) < .01).length === 3 && hp.filter((h) => h === 100).length === 2, JSON.stringify(hp) + ' ammo ' + am);
  // a held button: auto fire, one round each
  await equip(8, { x: -8, z: 0 }); await row(5, -4, 1.3, 100); await settle(0, 0);
  await page.mouse.down(); await wait(260); await shot('g4-typesetter-fire.png'); await wait(240); await page.mouse.up(); await wait(500);
  hp = await zhp(5); am = (await getS([H.AMMO]))[0];
  console.log(' typesetter burst: row hp', JSON.stringify(hp), 'ammo', am);
  check('TYPESETTER: a held button fires several rounds on its own, one round each', am <= 36 && am >= 0, 'ammo ' + am);
  check('TYPESETTER: every zombie that was hit lost a multiple of 1.5', hp.every((h) => Math.abs((100 - h) / 1.5 - Math.round((100 - h) / 1.5)) < .01), JSON.stringify(hp));
  // LONGSHOT: one click, six of eight in a line, a golden tracer
  await equip(9, { x: -8, z: 0 }); await row(8, -5, 1.1, 1000); await settle(0, 0);
  await page.mouse.down(); await wait(90); await page.mouse.up(); let d1 = await dbg(); for (let k = 0; k < 30 && d1.tracers < 1; k++) { await wait(15); d1 = await dbg(); } await shot('g4-longshot-tracer.png'); await wait(700);
  hp = await zhp(8); am = (await getS([H.AMMO]))[0];
  console.log(' longshot row hp', JSON.stringify(hp), 'ammo', am, 'debug', JSON.stringify(d1));
  check('LONGSHOT: one click hits 6 of the 8 for 14 each', hp.filter((h) => Math.abs(h - 986) < .01).length === 6 && hp.filter((h) => h === 1000).length === 2, JSON.stringify(hp));
  check('LONGSHOT: one round used (5 to 4)', am === 4, 'ammo ' + am);
  check('LONGSHOT: a tracer was drawn', d1.tracers >= 1, JSON.stringify(d1));
  await wait(800); check('LONGSHOT: the tracer has faded away a second later', (await dbg()).tracers === 0);
  // the sniper's sight line: red, 26 m long, not ending at the cursor
  await quiet(-8, 0, { [H.GUN]: 9, [H.SLOTG]: 9, [H.AMMO]: 5, [H.RES]: 40 }); await aimAt(-3, 0, 1.0); await wait(900);
  const line = await page.evaluate(() => { const a = document.querySelector('#aimline2'); return { stroke: a.getAttribute('stroke'), x2: +a.getAttribute('x2'), x1: +a.getAttribute('x1') }; });
  const mx = (await project(-3, 1.0, 0))[0];
  check('LONGSHOT: the sight line is red and runs past the cursor', line.stroke === '#ff4a30' && line.x2 > mx + 150, JSON.stringify(line) + ' cursor x ' + Math.round(mx));
  await shot('g4-longshot-laser.png');
  // THUMPER: a grenade in the air, then the blast; a clump dies, the hero is not hurt
  await equip(10, { x: -8, z: 0, extra: { [H.HP]: 100, [H.MAXHP]: 100 } }); for (let i = 0; i < 6; i++) await zomb(i, 0, -1 + (i % 3) * .9, (Math.floor(i / 3) - .5) * 1.0, 3);
  await zomb(6, 0, 4.4, 0, 50); await settle(-.2, 0);
  const hp0 = (await getS([H.HP]))[0]; await page.mouse.down(); await wait(70); await page.mouse.up(); let d2 = await dbg(); for (let k = 0; k < 40 && d2.grenades < 1; k++) { await wait(20); d2 = await dbg(); } await shot('g4-thumper-flight.png'); await wait(250); await shot('g4-thumper-blast.png'); await wait(900);
  const alive = await zhp(7), d3 = await dbg(), [hpAfter] = await getS([H.HP]);
  console.log(' thumper clump hp', JSON.stringify(alive), 'debug', JSON.stringify(d3));
  check('THUMPER: the grenade was a mesh in the air (a grenade drawn in flight)', d2.grenades >= 1, JSON.stringify(d2));
  check('THUMPER: one grenade killed the clump of 6 (3 health each)', alive.slice(0, 6).every((h) => h === -1), JSON.stringify(alive));
  check('THUMPER: the blast has radius 3 and left a scorch mark', d3.lastBlast && Math.abs(d3.lastBlast.r - 3) < .01 && d3.scorches >= 1, JSON.stringify(d3.lastBlast));
  check('THUMPER: the one 4.4 m back was out of reach of the blast (the radius is 3 m): untouched', alive[6] === 50, 'hp ' + alive[6]);
  check('THUMPER: the hero standing 6 m back was not hurt', hpAfter >= hp0, hp0 + ' -> ' + hpAfter);
  // a grenade at the hero's own feet: still no damage
  await equip(10, { x: -8, z: 0, extra: { [H.HP]: 100, [H.MAXHP]: 100 } }); await settle(-7.5, 0); await hold(70); await wait(1500);
  const [hpFeet] = await getS([H.HP]); check('THUMPER: a grenade fired at the hero\'s own feet does not hurt the hero', hpFeet === 100, 'hp ' + hpFeet);
  // special rounds in a grenade: fire
  await equip(10, { x: -8, z: 0, extra: { [HC.SPEC]: 1, [HC.SPEC_N]: 10 } }); for (let i = 0; i < 3; i++) await zomb(i, 0, -1 + i * .8, 0, 200); await settle(-.2, 0); await hold(70); await wait(900); await shot('g4-thumper-fire.png');
  const burn = await page.evaluate(() => { const f = window.DEADINK.state(), r = []; for (let i = 0; i < 3; i++) r.push(+f[128 + i * 20 + 16].toFixed(2)); return r; });
  check('THUMPER + fire rounds: the zombies in reach are alight (at least 2 of the 3; the Blood test checks all of them)', burn.filter((b) => b > 0).length >= 2, JSON.stringify(burn));
  check('THUMPER + fire rounds: the blast reports its element (fire)', (await dbg()).lastBlast && (await dbg()).lastBlast.el === 1, JSON.stringify((await dbg()).lastBlast));
}
// ---------------------------------------------------------------- 4b. a grenade held in the air for a close look (a bullet slot written by hand, at the top of its lob)
if (want('grenade')) {
  console.log('--- grenade');
  await equip(10, { x: -8, z: 3 }); await wait(600);
  const hover = (life) => page.evaluate((life) => { const f = window.DEADINK.state(), o = 2128; f[o] = 1; f[o + 1] = -4; f[o + 2] = 0; f[o + 3] = .02; f[o + 4] = 0; f[o + 5] = life; f[o + 6] = 10; f[o + 7] = 400; f[o + 8] = 0; f[o + 9] = 2 + 3 * 2097152; }, life);
  await hover(10); await wait(900); await page.evaluate(() => { window.DEADINK.state()[2128 + 5] = 5; });   // life 5 of 10: half way up the lob
  await cam({ pos: [-4.1, 5.9, 3.4], look: [-4.1, 5.2, 0], fov: 22 }); await wait(700); await page.evaluate(() => { window.DEADINK.state()[2128 + 5] = 5; }); await wait(500);
  await shot('g4b-grenade-close.png');
  const gd = await page.evaluate(() => { const g = window.DEADINK.gfx; return { drawn: g.debug.grenades, y: g.pool[0].g.position.y, vis: g.pool[0].g.visible }; });
  check('the grenade is a mesh at the top of its lob (about 5 m up)', gd.vis && gd.y > 4 && gd.y < 7, JSON.stringify(gd));
  await cam(null); await wait(900); await page.evaluate(() => { window.DEADINK.state()[2128 + 5] = 5; }); await wait(400); await shot('g4b-grenade-game.png');
  const [hx, hy] = await project(-4, 5.0, 0); await zoomShot('g4b-grenade-game-zoom.png', { x: Math.round(hx - 130), y: Math.round(hy - 100), width: 260, height: 200 }, 4);
  await page.evaluate(() => { window.DEADINK.state()[2128] = 0; });
}
// ---------------------------------------------------------------- 4c. the muzzle and the small things that fly (lead type, brass, smoke) from a close camera
if (want('close')) {
  console.log('--- close-ups of firing');
  for (const g of [8, 9, 10]) {
    const nm = GUN_NAMES[g]; await equip(g, { x: -8, z: 0 }); await cam({ pos: [-6.6, 1.9, 3.4], look: [-6.9, 1.3, 0], fov: 30 }); await wait(500); await settle(-5.2, 0);
    await page.mouse.down(); let got = 0; for (let k = 0; k < 6; k++) { await wait(g === 9 ? 700 : 60); await shot(`g6-close-${nm}-${k}.png`); got++; if (g !== 8 && k === 1) break; } await page.mouse.up(); await wait(300);
    check(nm + ': ' + got + ' close-up frames of firing written', got >= 2);
  }
  await cam(null);
}
// ---------------------------------------------------------------- 5. Pack-a-Punch colours in the hands
if (want('pap')) {
  console.log('--- Pack-a-Punch');
  for (const g of [8, 9, 10]) {
    for (const lv of [0, 1, 2, 3]) {
      await equip(g, { x: -8, z: 0, level: lv }); await cam({ pos: [-7.5, 1.45, 3.0], look: [-7.5, 1.12, 0], fov: 26 }); await wait(500); await aimAt(-6.6, 0, 1.0); await wait(1000);
      const d = await page.evaluate(() => { const h = window.DEADINK.hero, M = h.gun.userData.mats, u = (m) => m.uniforms.uTint.value; return { kind: h.gunKind, metal: [u(M.metal).x, u(M.metal).y, u(M.metal).z].map((v) => +v.toFixed(2)), paint: [u(M.paint).x, u(M.paint).y, u(M.paint).z].map((v) => +v.toFixed(2)), glow: M.metal.uniforms.uGlow.value }; });
      const tinted = d.metal.some((v) => Math.abs(v - 1) > .05) && d.paint.some((v) => Math.abs(v - 1) > .05);
      check(GUN_NAMES[g] + ' PaP ' + lv + ': ' + (lv ? 'metal and painted parts are tinted' : 'untinted'), lv ? tinted : !tinted, JSON.stringify(d));
      if (lv === 3 || lv === 1) await shot('g5-pap' + lv + '-' + GUN_NAMES[g] + '.png');
    }
  }
  await cam(null);
}
console.log(T.log.length ? 'LOG:\n  ' + T.log.join('\n  ') : 'no console errors');
check('no console errors', T.log.length === 0);
console.log(fails ? fails + ' FAILED' : 'ALL PASS');
await T.done(fails ? 1 : 0);
