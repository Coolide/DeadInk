// Round 6, arsenal package: the first minute and the two new perks, end to end in headless Chromium, with the real input.
//   node tools/arsenal.mjs            all of it; writes shots/ar*.png (git-ignored) and prints PASS / FAIL lines
//   node tools/arsenal.mjs --bot      only the scripted first minute (a bot that walks to the car, punches what is in its way and the trunk), prints the numbers
// What it checks: the real start (fists, one slot, "Punch" on the hint line, a fist in slot 1, two padlocks), punches kill (a shambler of wave 1 in three, nothing is spent),
// the trunk (a prompt, eight dents, the lid pops, the gun lands and is taken into slot 1), the machines (Mule Kick, Bandolier: hold E to power, buy, the HUD follows),
// that the state Blood keeps for the car matches the car the shell built, and a bot that plays the first minute with nothing but keys and the mouse.
import { boot } from './render-lib.mjs';
const only = process.argv.includes('--bot');
const b = await boot({ armed: false });   // armed: false = the real start, with fists
const P = b.page; let fails = 0;
const check = (name, ok, info = '') => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== '' ? '  ' + (typeof info === 'string' ? info : JSON.stringify(info)) : '')); };
const st = () => P.evaluate(() => { const f = window.DEADINK.state(); return { x: f[1], z: f[2], hp: f[5], coins: f[7], wave: f[9], tospawn: f[10], alive: f[11], gun: f[13], kills: f[28], slot: f[36], slotG: [f[64], f[65], f[66]], ammo: f[16], res: f[17], t: f[0], near: [f[60], f[61], f[62], f[63]], break: f[24],
  unarmed: f[7552], ever: f[7553], trunk: f[7554], trunkHp: f[7555], trunkMax: f[7556], band: f[7559], mule: f[7560], tx: f[7561], tz: f[7562], swt: f[7563], swk: f[7564], pow6: f[7567], pow7: f[7568], punches: f[7571], fistKills: f[7572], mode: window.DEADINK.mode }; });
const set = (o) => b.set(o);
const dom = () => P.evaluate(() => ({ slots: [...document.querySelectorAll('#slots .slot')].map((e) => e.className + '|' + (e.querySelector('svg') ? 'svg' : '')), gun: document.getElementById('gunName').textContent, ammo: document.getElementById('ammo').textContent, perks: document.querySelectorAll('#perks .perk').length, keys: document.getElementById('keys').textContent.replace(/\s+/g, ' '), msg: document.getElementById('msg').textContent, fist: !!document.querySelector('.prompt.fist') }));
const hold = async (key, ms) => { await P.keyboard.down(key); await P.waitForTimeout(ms); await P.keyboard.up(key); };
const aimAt = async (x, y, z) => { const [sx, sy] = await P.evaluate(([x, y, z]) => window.DEADINK.project(x, y, z), [x, y, z]); await P.mouse.move(sx, sy); };
const quiet = () => set({ 9: 1, 10: 0, 24: 9999, 12: 6 });   // hold the waves back: nothing spawns, nobody arrives
const killAll = () => P.evaluate(() => { const f = window.DEADINK.state(); for (let i = 0; i < 100; i++) f[128 + i * 20] = 0; f[11] = 0; });
const tp = async (x, z, wait = 700) => { await set({ 1: x, 2: z, 3: 0, 4: 0 }); await P.waitForTimeout(wait); };
const dummy = (x, z, kind = 0, hp = 3) => P.evaluate(([x, z, kind, hp]) => { const f = window.DEADINK.state(); let i = 0; while (f[128 + i * 20]) i++; const o = 128 + i * 20; f[o] = 1; f[o + 1] = kind; f[o + 2] = x; f[o + 3] = z; f[o + 4] = 0; f[o + 5] = 0; f[o + 6] = hp; f[o + 12] = hp; f[o + 9] = 0; f[o + 10] = 99; f[o + 15] = 1; f[11]++; return i; }, [x, z, kind, hp]);
const zhp = (i) => P.evaluate((i) => { const f = window.DEADINK.state(); return f[128 + i * 20] ? f[128 + i * 20 + 6] : -1; }, i);

// ---------------------------------------------------------------- the scripted first minute: a bot with keys and a mouse, no state pokes
async function bot(secs = 70, delay = 0) {
  await P.evaluate((delay) => {
    window.__botDelay = delay; const D = window.DEADINK, f = D.state(), B = (window.__bot = { delay: window.__botDelay || 0, on: true, t0: performance.now(), gunAt: -1, minHp: 1e9, kills0: f[28], fought: 0, punches0: f[7571], trunkAt: -1 });
    const goal = [f[7561] - 0.95, f[7562]], way = [[-11.8, 3.6], goal]; let wi = 0;   // where the hero stands at the tail of the car, west of the trunk spot; a waypoint round the barrier on the way
    const tick = () => {
      requestAnimationFrame(tick); if (!B.on || D.mode !== 'play') return;
      const t = (performance.now() - B.t0) / 1000, k = D.keys; k.w = k.a = k.s = k.d = false;
      B.minHp = Math.min(B.minHp, f[5]); if (f[7552] < .5 && B.gunAt < 0) B.gunAt = t; if (f[7554] === 1 && B.trunkAt < 0) B.trunkAt = t;
      const px = f[1], pz = f[2]; let zi = -1, zd = 1e9;
      for (let i = 0; i < 100; i++) { const o = 128 + i * 20; if (f[o]) { const d = Math.hypot(f[o + 2] - px, f[o + 3] - pz); if (d < zd) { zd = d; zi = i; } } }
      if (wi < way.length - 1 && Math.hypot(way[wi][0] - px, way[wi][1] - pz) < .7) wi++;
      const fight = zi >= 0 && zd < 1.7, dx = way[wi][0] - px, dz = way[wi][1] - pz, far = Math.hypot(goal[0] - px, goal[1] - pz) > .35; let ax, az;
      if (fight && f[7552] > .5) { const o = 128 + zi * 20; ax = f[o + 2]; az = f[o + 3]; B.fought += 1 / 60; } else if (t < B.delay && zi >= 0) { const o = 128 + zi * 20; ax = f[o + 2]; az = f[o + 3]; } else { ax = f[7561]; az = f[7562]; }
      // walk to the goal unless a zombie is in reach (then stand and fight); once armed, keep going to the same spot and stop
      if (!fight && far && t > B.delay) { const l = Math.hypot(dx, dz); if (dx / l > .3) k.d = true; if (dx / l < -.3) k.a = true; if (dz / l > .3) k.s = true; if (dz / l < -.3) k.w = true; }
      const [sx, sy] = D.project(ax, 1.0, az); D.mouse.x = sx; D.mouse.y = sy; D.mouse.moved = true; D.mouse.down = f[7552] > .5 && (fight || (!far && t > B.delay));
      if (f[7552] < .5) { D.mouse.down = false; }
    };
    tick();
  }, delay);
  const t0 = Date.now(); let s;
  while (Date.now() - t0 < secs * 1000) { await P.waitForTimeout(500); s = await st(); if (s.unarmed < .5 && Date.now() - t0 > 2000) break; if (s.mode !== 'play') break; }
  const r = await P.evaluate(() => { const B = window.__bot; B.on = false; const D = window.DEADINK; D.mouse.down = false; for (const k of ['w', 'a', 's', 'd']) D.keys[k] = false; const f = D.state(); return { gunAt: B.gunAt, trunkAt: B.trunkAt, minHp: B.minHp, kills: f[28] - B.kills0, fought: +B.fought.toFixed(1), punches: f[7571] - B.punches0, wave: f[9], hp: f[5], unarmed: f[7552], slotG: f[64], ammo: f[16] }; });
  return r;
}

// ---------------------------------------------------------------- 1. the real start
let s = await st(), d = await dom();
await b.shot('ar1-start.png');
if (!only) {
  check('the run starts with empty hands: Blood says unarmed, no gun in any slot, no ammo', s.unarmed === 1 && s.slotG.every((g) => g === -1) && s.ammo === 0 && s.res === 0, s);
  check('the HUD: a fist in slot 1 (lit), slots 2 and 3 locked, the name says PUNCH, no ammo number', /cur fists/.test(d.slots[0]) && /locked/.test(d.slots[1]) && /locked/.test(d.slots[2]) && d.gun === 'PUNCH' && d.ammo === '', d);
  check('the hint line says Punch, not Fire', /Punch/.test(d.keys) && !/Fire/.test(d.keys), d.keys);
  const lay = await P.evaluate(async () => { const L = await import('/web/src/layout.js'); const f = window.DEADINK.state(); return { cx: L.COP.x - Math.sin(L.COP.yaw) * L.COP.trunkAt, cz: L.COP.z - Math.cos(L.COP.yaw) * L.COP.trunkAt, tx: f[7561], tz: f[7562] }; });
  check('the trunk spot Blood keeps is where the shell built the car (layout.js COP mirrors arsenal.blood)', Math.hypot(lay.cx - lay.tx, lay.cz - lay.tz) < .01, lay);
  const car = await P.evaluate(() => { const f = window.DEADINK.state(), n = 128, CB = 5712, CS = 7; let hit = null; for (let i = 0; i < n; i++) { const o = CB + i * CS; if (Math.abs(f[o] + 6) < .01 && Math.abs(f[o + 1] - 5) < .01) hit = [f[o + 2], f[o + 3], f[o + 4]]; } return hit; });
  check('the police car is a solid prop (a collider at its place)', !!car, car);

  // ------------------------------------------------------------ 2. fists
  await quiet(); await tp(-12, 0, 300);
  const z1 = await dummy(-10.9, 0, 0, 3), zr = await dummy(-12, 4.0, 1, 1);
  await P.evaluate(() => window.DEADINK.camera({ pos: [-11.5, 2.6, 4.2], look: [-11.4, 1.0, 0], fov: 30 }));
  await P.waitForTimeout(500); await b.shot('ar2-guard.png');
  const hp = [];
  await aimAt(-10.9, 1.0, 0);
  for (let i = 0; i < 3; i++) { await P.mouse.down(); await P.waitForTimeout(70); await P.mouse.up(); if (i === 0) await b.shot('ar2-jab.png', { x: 350, y: 80, width: 800, height: 600 }); await P.waitForTimeout(560); hp.push(await zhp(z1)); await set({ 41: 0 }); await P.evaluate(() => { const f = window.DEADINK.state(), o = 128 + 0 * 20; if (f[o]) { f[o + 2] = -10.9; f[o + 3] = 0; f[o + 4] = 0; f[o + 5] = 0; } }); }
  s = await st();
  check('a shambler of wave 1 (3 health) dies in three punches: 1.1, 1.1, 1.8 damage', Math.abs(hp[0] - 1.9) < .02 && Math.abs(hp[1] - .8) < .02 && hp[2] === -1, hp);
  check('the punches cost no ammunition and a kill is counted', s.ammo === 0 && s.fistKills >= 1 && s.punches === 3, { ammo: s.ammo, fistKills: s.fistKills, punches: s.punches });
  await P.evaluate(() => { const f = window.DEADINK.state(); for (let i = 0; i < 100; i++) { const o = 128 + i * 20; if (f[o] && f[o + 1] === 1) { f[o + 2] = f[1]; f[o + 3] = f[2] + 1.05; } } }); await aimAt(-12, 1.0, 1.05); await P.mouse.down(); await P.waitForTimeout(70); await P.mouse.up(); await P.waitForTimeout(400);
  check('a runner of wave 1 (1 health) dies in one punch', (await zhp(zr)) === -1);
  await killAll(); await P.evaluate(() => window.DEADINK.camera(null));

  // ------------------------------------------------------------ 3. the trunk
  await set({ 1: -9.7, 2: 5.0, 3: 0, 4: 0 }); await P.waitForTimeout(700); await aimAt(-8.75, 1.0, 5.0); await P.waitForTimeout(300);
  s = await st(); d = await dom();
  check('near the trunk with empty hands the prompt says PUNCH THE TRUNK, kind 40, eight to go', s.near[0] === 40 && s.near[2] === 8 && d.fist, { near: s.near, fist: d.fist });
  await b.shot('ar3-prompt.png');
  const dents = [];
  for (let i = 0; i < 8; i++) { await P.mouse.down(); await P.waitForTimeout(60); await P.mouse.up(); await P.waitForTimeout(i === 6 ? 120 : 460); dents.push((await st()).trunkHp); if (i === 3) await b.shot('ar3-dents.png'); if (i === 6) await b.shot('ar3-last.png'); }
  check('each punch that lands on the trunk takes one hit off: 7, 6, 5, 4, 3, 2, 1, then the lid pops', dents.slice(0, 7).join() === '7,6,5,4,3,2,1' && dents[7] === 0, dents);
  const shots = [];
  for (let i = 0; i < 4; i++) { await b.shot(`ar4-open${i}.png`); shots.push((await st()).unarmed); await P.waitForTimeout(150); }
  s = await st(); d = await dom();
  check('the lid is open and the hero has the gun: pistol in slot 1, 12 rounds, Blood says armed, the trunk stays open', s.trunk === 1 && s.unarmed === 0 && s.slotG[0] === 0 && s.ammo === 12 && s.ever === 1, s);
  check('the HUD follows: slot 1 shows the pistol, the name says PISTOL, the hint line says Fire again', d.gun === 'PISTOL' && !/cur fists/.test(d.slots[0]) && /Fire/.test(d.keys), d);
  await P.waitForTimeout(600); await b.shot('ar5-armed.png');

  // ------------------------------------------------------------ 4. Mule Kick: power it by holding E, buy it, the second slot opens
  await set({ 7: 20000, 5: 100000 }); await tp(1.4, -5.1, 900);
  s = await st(); check('at the Mule Kick machine (zone 2, in the street) the prompt is HOLD E TO POWER (kind 11, station 7) and it sells nothing yet', s.near[0] === 11 && s.near[1] === 7 && s.mule === 0, s.near);
  await P.evaluate(() => window.DEADINK.camera({ pos: [1.4, 7.5, -0.6], look: [1.4, 1.3, -6.4], fov: 40 })); await P.waitForTimeout(300); await b.shot('ar6-mule-dead.png');
  await P.keyboard.down('KeyE'); await P.waitForTimeout(2600); await b.shot('ar6-mule-hold.png'); await P.waitForTimeout(3000); await P.keyboard.up('KeyE'); await P.waitForTimeout(500);
  s = await st(); check('holding E for 5 s powers station 7', s.pow7 === 1 && s.pow6 === 0, { pow7: s.pow7 });
  await b.shot('ar6-mule-on.png');
  const c0 = s.coins; await hold('KeyE', 120); await P.waitForTimeout(300); s = await st(); d = await dom();
  check('E buys Mule Kick I for 1,500: slot 2 opens, the perk row shows the badge', s.mule === 1 && c0 - s.coins === 1500 && !/locked/.test(d.slots[1]) && /locked/.test(d.slots[2]) && d.perks === 1, { mule: s.mule, paid: c0 - s.coins, slots: d.slots, perks: d.perks });
  const c1 = s.coins; await P.waitForTimeout(300); await hold('KeyE', 120); await P.waitForTimeout(300); s = await st(); d = await dom();
  check('a second E buys level II for 4,000 and opens slot 3; a third finds it maxed and costs nothing', s.mule === 2 && c1 - s.coins === 4000 && !/locked/.test(d.slots[2]), { mule: s.mule, paid: c1 - s.coins });
  const c2 = s.coins; await P.waitForTimeout(300); await hold('KeyE', 120); await P.waitForTimeout(300); s = await st(); check('and a third press costs nothing', s.mule === 2 && c2 === s.coins);
  await P.evaluate(() => window.DEADINK.camera(null));

  // ------------------------------------------------------------ 5. a second gun goes in the second slot now
  await tp(-9.35, -9.38, 900); const smg = (await st()).near; await hold('KeyE', 120); await P.waitForTimeout(400); s = await st();
  check('with Mule Kick the SMG from the wall goes into slot 2 and the pistol stays in slot 1', smg[0] === 2 && s.slotG[0] === 0 && s.slotG[1] === 1 && s.slot === 1, { smg, slotG: s.slotG, slot: s.slot });

  // ------------------------------------------------------------ 6. Bandolier
  await set({ 7: 20000 }); await tp(42.3, -8.9, 900); await set({ 12: 4 }); await P.waitForTimeout(300);
  s = await st(); check('at the Bandolier machine (zone 4) the prompt is HOLD E TO POWER (station 6)', s.near[0] === 11 && s.near[1] === 6, s.near);
  await P.evaluate(() => window.DEADINK.camera({ pos: [42.3, 5.5, -3.5], look: [42.3, 1.4, -9.2], fov: 40 })); await P.waitForTimeout(300); await b.shot('ar7-band-dead.png');
  await P.keyboard.down('KeyE'); await P.waitForTimeout(5400); await P.keyboard.up('KeyE'); await P.waitForTimeout(500); s = await st();
  check('holding E for 5 s powers station 6', s.pow6 === 1, { pow6: s.pow6 });
  await b.shot('ar7-band-on.png');
  const mags = []; await hold('Digit1', 80); await P.waitForTimeout(300);   // slot 1 is the pistol
  for (let i = 0; i < 4; i++) { const cc = (await st()).coins; await hold('KeyE', 100); await P.waitForTimeout(300); const q = await st(); mags.push([q.band, cc - q.coins, q.ammo]); }
  d = await dom(); s = await st();
  check('four presses buy Bandolier I to IV (800 coins for the first) and the pistol magazine grows to 13, 15, 17, 19', mags.map((m) => m[0]).join() === '1,2,3,4' && mags[0][1] === 800 && mags.map((m) => m[2]).join() === '13,15,17,19' && s.band === 4, mags);
  check('the perk row now holds two badges (Mule Kick II, Bandolier IV)', d.perks === 2, d.perks);
  await P.evaluate(() => window.DEADINK.camera(null)); await set({ 5: 100000 }); await tp(42.3, -7.6, 500); await b.shot('ar7-band-bought.png');
  // a reload fills the bigger magazine
  await set({ 16: 2 }); await hold('KeyR', 80); await P.waitForTimeout(1500); s = await st(); check('a reload fills the Bandolier magazine (19)', s.ammo === 19, s.ammo);
}

// ---------------------------------------------------------------- 7. the first minute, played by a bot with the real input
// (a new run, so the state is the real start again)
const restart = async () => {
  await P.evaluate(() => { const D = window.DEADINK; D.state()[5] = 0; D.state()[30] = 0; });   // die: the game over screen, then Enter starts a new run
  await P.waitForTimeout(500); await set({ 5: 0.001 }); await P.evaluate(() => { const f = window.DEADINK.state(); f[11] = 3; for (let i = 0; i < 3; i++) { const o = 128 + i * 20; f[o] = 1; f[o + 1] = 0; f[o + 2] = f[1] + .5; f[o + 3] = f[2]; f[o + 6] = 99; f[o + 12] = 99; f[o + 9] = 0; f[o + 10] = 0; } f[24] = 1; });
  await P.waitForFunction(() => window.DEADINK.mode === 'over', null, { timeout: 15000 }); await P.waitForTimeout(2200); await P.keyboard.press('Enter'); await P.waitForTimeout(1800);
  return st();
};
if (!only) {
  s = await restart();
  check('a new run starts with empty hands again and the trunk shut, the power of the machines gone', s.mode === 'play' && s.unarmed === 1 && s.trunk === 0 && s.trunkHp === 8 && s.mule === 0 && s.band === 0 && s.pow6 === 0 && s.pow7 === 0, s);
}
const lazy = process.argv.includes('--lazy');
const r = await bot(75, lazy ? 14 : 0);
console.log('bot first minute:', JSON.stringify(r));
check('the bot got the gun from the trunk without dying (it walks, punches whatever is in reach, punches the trunk eight times)', r.unarmed === 0 && r.slotG === 0 && r.hp > 0, r);
check('and it took less than 45 s and was never below 40 health', r.gunAt > 0 && r.gunAt < 45 && r.minHp >= 40, { gunAt: +r.gunAt.toFixed(1), minHp: Math.round(r.minHp) });
await P.waitForTimeout(800); await b.shot('ar8-bot-armed.png');
if (!only) {
  // a player who dawdles: he stands where he started for 14 s and punches whatever comes (the first wave), then goes for the car with the rest of the dead behind him
  s = await restart(); const r2 = await bot(90, 14);
  console.log('bot that dawdles for 14 s first:', JSON.stringify(r2));
  check('the dawdler fights the first dead with fists (at least 2 kills), gets the gun from the trunk and lives', r2.unarmed === 0 && r2.kills >= 2 && r2.hp > 0, r2);
  check('and was never below 25 health', r2.minHp >= 25, { minHp: Math.round(r2.minHp), gunAt: +r2.gunAt.toFixed(1), kills: r2.kills, fought: r2.fought });
}
check('no console errors', b.log.length === 0, b.log.join(' | ').slice(0, 400));
console.log(fails ? `${fails} FAILED` : 'all checks passed');
await b.done(fails ? 1 : 0);
