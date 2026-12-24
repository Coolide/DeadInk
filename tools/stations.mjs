// Stations end to end in headless Chromium: the workbench (zone 2) and the five machines start dead, hold E to power them, release keeps the progress, a zombie breaks the hold,
// the surge when the power comes on, the machines then sell, an unpowered one does not, the workbench builds only when powered, the turret dispenser (zone 3) needs no power.
// State is poked where a human would have to grind (coins, parts, zones); the keys and the hold itself are real (the page runs at 60 Hz, so a perk takes about 5 s).
// Screenshots go to shots/n*.png (look at them). The tool prints PASS/FAIL lines and exits 1 on a failed check or a console error.
// Usage: node tools/stations.mjs
import { chromium } from 'playwright';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { serve, root } from './serve.mjs';
const { server, base } = await serve();
function exe() { const cache = join(process.env.HOME, 'Library/Caches/ms-playwright'); for (const d of readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse()) { const p = join(cache, d, 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'); if (existsSync(p)) return p; } }
const browser = await chromium.launch({ executablePath: exe(), args: ['--use-angle=metal', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', '--disable-audio-output'] });
const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 })).newPage();
const log = []; page.on('pageerror', (e) => log.push('PAGEERROR ' + e.message)); page.on('console', (m) => ['error', 'warning'].includes(m.type()) && log.push(m.type() + ' ' + m.text().slice(0, 300)));
page.on('response', (r) => r.status() >= 400 && log.push('HTTP ' + r.status() + ' ' + r.url().replace(base, '')));
const shot = (n, clip) => page.screenshot({ path: join(root, 'shots', n), ...(clip ? { clip } : {}) });
let fails = 0; const check = (name, ok, info = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  ' + info : '')); if (!ok) fails++; };
// header slots: 1 px, 2 pz, 5 hp, 7 coins, 9 wave, 11 alive, 12 zones, 13 gun, 24 break, 25 hurt, 29 pap level, 35 maxhp, 45 use, 60 near, 61 nearid, 63 nearflag, 76..79 perks, 102 parts, 103 gen,
// 117..122 power of stations 0..5 (fire rate, juggernog, stamina up, quick reload, pack-a-punch, workbench), 123 held (id + 1), 124 its progress
const set = (o) => page.evaluate((o) => { const f = window.DEADINK.state(); for (const [k, v] of Object.entries(o)) f[+k] = v; }, o);
const get = () => page.evaluate(() => { const f = window.DEADINK.state(), r = (a, n) => Array.from(f.slice(a, a + n)).map((v) => +v.toFixed(3));
  return { mode: window.DEADINK.mode, px: +f[1].toFixed(2), pz: +f[2].toFixed(2), hp: f[5], coins: f[7], zones: f[12], alive: f[11], pap: f[29], near: r(60, 4), perks: r(76, 4), parts: f[102], gen: f[103], kits: f[106], pow: Array.from(f.slice(117, 123)).map((v) => +v.toFixed(6)), hold: f[123], holdp: +f[124].toFixed(3), hurt: +f[25].toFixed(2), ev: f[30] }; });
const killAll = () => page.evaluate(() => { const f = window.DEADINK.state(); for (let i = 0; i < 100; i++) f[128 + i * 20] = 0; f[11] = 0; f[10] = 0; });
const zomb = (i, kind, x, z, hp = 9999, speed = 1.9) => page.evaluate(([i, kind, x, z, hp, speed]) => { const f = window.DEADINK.state(), o = 128 + i * 20; for (let k = 0; k < 20; k++) f[o + k] = 0; f[o] = 1; f[o + 1] = kind; f[o + 2] = x; f[o + 3] = z; f[o + 6] = hp; f[o + 9] = speed; f[o + 10] = .4; f[o + 12] = hp; f[o + 15] = 1; f[11] = Math.max(f[11], i + 1); }, [i, kind, x, z, hp, speed]);
const prompt = () => page.evaluate(() => { const m = document.getElementById('msg'); return m ? m.innerText.replace(/\s+/g, ' ').trim() : ''; });
const goto = async (x, z, extra = {}, settle = 500) => { await set({ 1: x, 2: z, 3: 0, 4: 0, 5: 9999, 35: 9999, 40: 0, 41: 0, ...extra }); await page.waitForTimeout(settle); };
const tap = async (code, ms = 150) => { await page.keyboard.down(code); await page.waitForTimeout(ms); await page.keyboard.up(code); await page.waitForTimeout(150); };
// close-up camera (window.DEADINK.camera): a fixed view on a machine or the bench, for the shots that show the art; cam(null) gives the game camera back
const cam = (x, z, o = {}) => page.evaluate(([x, z, o]) => window.DEADINK.camera(x === null ? null : { pos: [x + (o.dx || 0), o.h || 7.2, z + (o.d || 8.2)], look: [x, o.ly ?? 1.9, z - .6], fov: o.fov || 38 }), [x, z, o]);
await page.goto(`${base}/web/game.html?q=1`); await page.waitForFunction(() => window.DEADINK, null, { timeout: 90000 });
await page.waitForTimeout(800); await page.keyboard.press('Enter'); await page.waitForTimeout(1500); await page.evaluate(() => window.DEADINK.arm()); await page.mouse.move(800, 300);
// every event 60 to 64 the game dispatches is recorded here (the sfx package's lego.js reads them: 60 b = progress, 61 c = step 1 to 7, 63 c = how many are powered), checked at the end
await page.evaluate(() => { window.__ev = []; const b = window.DEADINK.bfx, o = b.event.bind(b); b.event = (t, x, z, a, bb, c) => { if (t >= 60 && t <= 64) window.__ev.push([t, +x.toFixed(2), +z.toFixed(2), a, +bb.toFixed(4), c]); return o(t, x, z, a, bb, c); }; });
await set({ 12: 6, 24: 99999, 7: 90000 }); await killAll();
const STN = ['fire rate', 'juggernog', 'stamina up', 'quick reload', 'pack-a-punch', 'workbench'];
// ---------------------------------------------------------------- 1. everything starts dead
let g = await get();
check('all six stations start unpowered, nothing held', g.pow.every((v) => v === 0) && g.hold === 0, JSON.stringify(g.pow));
await goto(-16.4, -5.4, {}, 900); await shot('n01-zone1-dead.png'); await goto(-16.4, -4.6, {}, 300); await cam(-16.4, -10.4); await page.waitForTimeout(500); await shot('n01b-dead-closeup.png'); await cam(null);
// ---------------------------------------------------------------- 2. the prompt, and a first hold on Juggernog
await goto(-17.6, -8.9, {}, 700); g = await get(); let p = await prompt();
check('next to a dead machine the prompt says HOLD E TO POWER (near kind 11, the station)', g.near[0] === 11 && g.near[1] === 1 && /HOLD E TO POWER/.test(p) && /0%/.test(p), JSON.stringify({ near: g.near, p }));
await shot('n02-prompt-juggernog.png');
await tap('KeyE', 120); g = await get();
check('a short tap neither sells nor powers fully: a little progress, nothing bought', g.perks[1] === 0 && g.coins === 90000 && g.pow[1] < 0.1, JSON.stringify({ perks: g.perks, coins: g.coins, pow: g.pow[1] }));
await page.keyboard.down('KeyE'); await page.waitForTimeout(1400); g = await get(); await shot('n03-hold-1.4s.png');
check('holding E: the machine is held and the progress rises (5 s for a perk)', g.hold === 2 && g.pow[1] > 0.15 && g.pow[1] < 0.5, JSON.stringify({ hold: g.hold, pow: g.pow[1], holdp: g.holdp }));
let w = 0; while ((await get()).pow[1] < 0.36 && w++ < 100) await page.waitForTimeout(40);   // screenshots take wall time and the hold keeps filling: shoot from this point on, then read the progress
await shot('n04-hold-gameplay-cam.png'); await cam(-17.6, -10.4); await page.waitForTimeout(120); await shot('n04b-hold-closeup.png'); await cam(null);
await page.keyboard.up('KeyE'); await page.waitForTimeout(250); g = await get(); const kept = g.pow[1]; p = await prompt();
check('releasing E keeps the progress (more than a third, not done)', g.hold === 0 && kept > 0.33 && kept < 0.95, 'progress ' + kept);
await shot('n05-released-half.png'); await page.waitForTimeout(2500); g = await get();
check('the progress is still there 2.5 s later, and the prompt shows it', Math.abs(g.pow[1] - kept) < 0.001 && /%/.test(await prompt()), JSON.stringify({ pow: g.pow[1], p: await prompt() }));
// ---------------------------------------------------------------- 3. a zombie breaks the hold
await page.keyboard.down('KeyE'); await page.waitForTimeout(500); g = await get(); const before = g.pow[1]; await shot('n06-hold-again.png');
await zomb(0, 0, -16.3, -8.2, 9999, 2.4); await page.waitForTimeout(1500); g = await get(); p = await prompt(); await shot('n07-zombie-breaks-hold.png');
check('a zombie hit breaks the hold while E stays down: not held, progress kept', g.hold === 0 && g.pow[1] >= before - 0.001 && g.pow[1] < 1 && g.hp < 9999, JSON.stringify({ hold: g.hold, pow: g.pow[1], before, hp: g.hp }));
await page.waitForTimeout(1200); g = await get(); check('E still down: the hold does not come back by itself', g.hold === 0, JSON.stringify({ hold: g.hold, near: g.near, p: await prompt() }));
await page.keyboard.up('KeyE'); await killAll(); await page.waitForTimeout(600);
// ---------------------------------------------------------------- 4. finish it: the surge
await page.keyboard.down('KeyE'); await page.waitForTimeout(350); g = await get(); check('after letting go and pressing again it carries on (held, or already done)', (g.hold === 2 || g.pow[1] === 1) && g.pow[1] > before, JSON.stringify({ hold: g.hold, pow: g.pow[1] }));
w = 0; while ((await get()).pow[1] < 0.985 && w++ < 80) await page.waitForTimeout(100);
await page.waitForTimeout(60); await shot('n08-almost.png');
w = 0; while ((await get()).pow[1] < 1 && w++ < 40) await page.waitForTimeout(50);
await cam(-17.6, -10.4); await page.waitForTimeout(110); await shot('n09-surge-a.png'); await page.waitForTimeout(260); await shot('n10-surge-b.png'); await page.waitForTimeout(450); await shot('n11-surge-c.png'); await cam(null);
await page.keyboard.up('KeyE'); await page.waitForTimeout(1200); g = await get(); await shot('n12-juggernog-on.png');
check('full progress powers it for good, and the same press bought nothing', g.pow[1] === 1 && g.hold === 0 && g.perks[1] === 0 && g.coins === 90000, JSON.stringify({ pow: g.pow, perks: g.perks, coins: g.coins }));
// ---------------------------------------------------------------- 5. it sells now, the neighbour does not
p = await prompt(); check('the powered machine offers the perk with its price', /JUGGERNOG/.test(p) && /700/.test(p), p);
await tap('KeyE'); g = await get(); check('E buys Juggernog for 700', g.perks[1] === 1 && g.coins === 89300, JSON.stringify({ perks: g.perks, coins: g.coins }));
await goto(-15.2, -8.9, {}, 700); p = await prompt(); await tap('KeyE', 200); g = await get(); await shot('n13-neighbour-dead.png');
check('the machine next to it is still dead and sells nothing', g.near[0] === 11 && g.perks[2] === 0 && g.coins === 89300 && /HOLD E TO POWER/.test(p), JSON.stringify({ near: g.near, perks: g.perks, coins: g.coins, p }));
// ---------------------------------------------------------------- 6. timing: Fire Rate takes about 5 s of held E (simulation time), and walking away keeps the progress
const simT = () => page.evaluate(() => window.DEADINK.state()[0]);
await goto(18.4, -8.9, {}, 700); g = await get(); await shot('n14-firerate-dead.png');
const t0 = await simT(); await page.keyboard.down('KeyE'); w = 0; while ((await get()).pow[0] < 1 && w++ < 200) await page.waitForTimeout(50); const t1 = await simT(); await page.keyboard.up('KeyE');
check('Fire Rate powers after about 5 s of held E (sim time)', t1 - t0 > 4.6 && t1 - t0 < 5.6, (t1 - t0).toFixed(2) + ' s');
await goto(32.65, -8.9, {}, 700); await page.keyboard.down('KeyE'); await page.waitForTimeout(1800); g = await get(); const q0 = g.pow[3];
await set({ 1: 28, 2: -2 }); await page.waitForTimeout(500); g = await get();
check('walking out of reach with E down ends the hold and keeps the progress', g.hold === 0 && Math.abs(g.pow[3] - q0) < 0.1 && g.pow[3] > 0.2, JSON.stringify({ hold: g.hold, before: q0, after: g.pow[3] }));
await page.keyboard.up('KeyE');
// ---------------------------------------------------------------- 7. the workbench is in zone 2 and needs power before it builds
await goto(-12, 7.85, {}, 600); g = await get(); check('the old workbench spot in zone 1 is empty now', g.near[0] === 0, JSON.stringify(g.near));
const it = await page.evaluate(() => { const f = window.DEADINK.state(), o = []; for (let i = 0; i < 40; i++) { const b = 6608 + i * 6; if (f[b]) o.push([f[b], +f[b + 1].toFixed(2), +f[b + 2].toFixed(2), f[b + 3]]); } return o; });
const bench = it.find((x) => x[0] === 8), disp = it.find((x) => x[0] === 6);
check('the workbench is a use point in zone 2 (x -2 to 20.6), the turret dispenser one in zone 3 (x 20.6 to 36)', bench && bench[1] > -2 && bench[1] < 20.6 && disp && disp[1] > 20.6 && disp[1] < 36, JSON.stringify({ bench, disp }));
// solid: walking north with W into the bench (collider 2.4 x 1.04 m at 17.5, -1.6) and the dispenser (1.76 x 1.04 m at 26, 1.0) stops at their faces, and both are walkable round
await goto(17.5, 4, {}, 300); await page.keyboard.down('KeyW'); await page.waitForTimeout(1800); await page.keyboard.up('KeyW'); g = await get();
check('the hero walks into the workbench and stops at its face (z about -0.7)', g.pz > -1.2 && g.pz < -0.4 && Math.abs(g.px - 17.5) < 0.3, JSON.stringify({ px: g.px, pz: g.pz }));
await goto(26, 5, {}, 300); await page.keyboard.down('KeyW'); await page.waitForTimeout(1600); await page.keyboard.up('KeyW'); g = await get();
check('the hero walks into the turret dispenser and stops at its face (z about 1.8)', g.pz > 1.4 && g.pz < 2.3 && Math.abs(g.px - 26) < 0.3, JSON.stringify({ px: g.px, pz: g.pz }));
await goto(17.5, -0.1, { 102: 15 }, 800); g = await get(); p = await prompt(); await page.waitForTimeout(900); await shot('n15a-bench-gameplay-cam.png'); await cam(17.5, -1.6, { h: 7.4, d: 8, ly: 1.4 }); await page.waitForTimeout(500); await shot('n15-bench-dead.png'); await cam(null);
check('at the workbench with all four parts it still asks for power', g.near[0] === 11 && g.near[1] === 5 && /HOLD E TO POWER/.test(p), JSON.stringify({ near: g.near, p }));
await tap('KeyE', 200); g = await get(); check('a tap builds nothing without power', g.gen === 0 && g.parts === 15, JSON.stringify({ gen: g.gen, parts: g.parts }));
await page.keyboard.down('KeyE'); await page.waitForTimeout(3400); await shot('n16a-bench-hold-gameplay-cam.png'); await cam(17.5, -1.6, { h: 7.4, d: 8, ly: 1.4 }); await page.waitForTimeout(250); await shot('n16-bench-hold.png'); await cam(null); g = await get();
check('holding at the workbench fills its power (8 s for the whole bar)', g.hold === 6 && g.pow[5] > 0.3 && g.pow[5] < 0.75, JSON.stringify({ hold: g.hold, pow: g.pow[5] }));
w = 0; while ((await get()).pow[5] < 1 && w++ < 200) await page.waitForTimeout(50);
await cam(17.5, -1.6, { h: 7.4, d: 8, ly: 1.4 }); await page.waitForTimeout(160); await shot('n17-bench-surge.png'); await page.waitForTimeout(900); await page.keyboard.up('KeyE'); await shot('n18-bench-on.png'); await cam(null);
g = await get(); check('the workbench is powered and has not built anything by itself', g.pow[5] === 1 && g.gen === 0 && g.parts === 15, JSON.stringify({ pow: g.pow[5], gen: g.gen, parts: g.parts }));
p = await prompt(); check('powered with four parts it offers to build the generator', /BUILD GENERATOR/.test(p), p);
await tap('KeyE'); g = await get(); check('E builds the generator', g.gen === 1 && g.parts === 0, JSON.stringify({ gen: g.gen, parts: g.parts }));
await page.waitForTimeout(500); await shot('n19a-bench-built-gameplay-cam.png'); await cam(17.5, -1.6, { h: 7.4, d: 8, ly: 1.4 }); await page.waitForTimeout(400); await shot('n19-bench-built.png'); await cam(null);
// ---------------------------------------------------------------- 8. the turret dispenser (zone 3) sells with no power
await goto(26.0, 2.5, { 7: 5000 }, 1500); g = await get(); p = await prompt(); await shot('n20a-dispenser-gameplay-cam.png'); await cam(26.0, 1.0, { h: 7.4, d: 8, ly: 1.6 }); await page.waitForTimeout(500); await shot('n20-dispenser-zone3.png'); await cam(null);
check('the turret dispenser in zone 3 offers kits with no power needed', g.near[0] === 6 && /TURRET KIT/.test(p), JSON.stringify({ near: g.near, p }));
await tap('KeyE'); g = await get(); check('a kit is bought for 1,500', g.kits === 1 && g.coins === 3500, JSON.stringify({ kits: g.kits, coins: g.coins }));
// ---------------------------------------------------------------- 9. Pack-a-Punch: 8 s, then it sells
await goto(39.6, -8.75, { 7: 20000, 13: 1, 64: 1 }, 1500); g = await get(); p = await prompt(); await cam(39.6, -10.25, { h: 8.5, d: 9, ly: 2.6, fov: 42 }); await page.waitForTimeout(500); await shot('n21-pap-dead.png'); await cam(null);
check('Pack-a-Punch is dead too', g.near[0] === 11 && g.near[1] === 4 && /HOLD E TO POWER/.test(p), JSON.stringify({ near: g.near, p }));
await tap('KeyE', 200); g = await get(); check('a dead Pack-a-Punch takes no coins', g.pap === 0 && g.coins === 20000, JSON.stringify({ pap: g.pap, coins: g.coins }));
const u0 = await simT(); await page.keyboard.down('KeyE'); await page.waitForTimeout(4000); await shot('n22a-pap-hold-gameplay-cam.png'); await cam(39.6, -10.25, { h: 8.5, d: 9, ly: 2.6, fov: 42 }); await page.waitForTimeout(250); await shot('n22-pap-hold.png'); await cam(null);
w = 0; while ((await get()).pow[4] < 1 && w++ < 200) await page.waitForTimeout(50); const u1 = await simT();
await cam(39.6, -10.25, { h: 8.5, d: 9, ly: 2.6, fov: 42 }); await page.waitForTimeout(160); await shot('n23-pap-surge.png'); await page.waitForTimeout(1000); await page.keyboard.up('KeyE'); await shot('n24-pap-on.png'); await cam(null);
check('Pack-a-Punch powers after about 8 s of held E', u1 - u0 > 7.5 && u1 - u0 < 9.0, (u1 - u0).toFixed(2) + ' s');
await tap('KeyE'); g = await get(); check('and then upgrades the gun for 2,500', g.pap === 1 && g.coins === 17500, JSON.stringify({ pap: g.pap, coins: g.coins }));
// ---------------------------------------------------------------- 10. all of them lit, side by side
await set({ 117: 1, 118: 1, 119: 1, 120: 1, 121: 1, 122: 1 }); await goto(-16.4, -4.6, {}, 700); await cam(-16.4, -10.4); await page.waitForTimeout(500); await shot('n25-zone1-powered.png'); await cam(null);
// ---------------------------------------------------------------- 11. a new run clears the power and puts the tags back
await page.evaluate(() => { const f = window.DEADINK.state(); f[4176] = 9; f[4177] = f[1]; f[4178] = f[2]; f[4179] = 0; f[30] = 1; f[23] = 2; });
await page.waitForTimeout(2300); await page.keyboard.press('Enter'); await page.waitForTimeout(1800); g = await get();
check('after a restart every station is dead again', g.mode === 'play' && g.pow.every((v) => v === 0) && g.hold === 0, JSON.stringify({ mode: g.mode, pow: g.pow }));
await set({ 12: 6, 24: 99999 }); await killAll(); await goto(-16.4, -4.6, {}, 600); await cam(-16.4, -10.4); await page.waitForTimeout(500); await shot('n26-after-restart.png'); await cam(null);
// ---------------------------------------------------------------- 12. a fresh run: every one of the six powers by a real hold of E, in its own time, and then does its job
const SPOTS = [[18.4, -8.9, 5, 'fire rate'], [-17.6, -8.9, 5, 'juggernog'], [-15.2, -8.9, 5, 'stamina up'], [32.65, -8.9, 5, 'quick reload'], [39.6, -8.75, 8, 'pack-a-punch'], [17.5, -0.1, 8, 'workbench']];
await set({ 7: 90000, 13: 1, 64: 1, 102: 15 }); await killAll();
for (let id = 0; id < 6; id++) {
  const [sx, sz, secs, name] = SPOTS[id];
  await goto(sx, sz, { 7: 90000, 13: 1, 64: 1, 102: 15 }, 700); g = await get();
  check(name + ' is dead on a fresh run and asks for power', g.pow[id] === 0 && g.near[0] === 11 && g.near[1] === id, JSON.stringify({ pow: g.pow[id], near: g.near }));
  const a0 = await simT(); await page.keyboard.down('KeyE'); w = 0; while ((await get()).pow[id] < 1 && w++ < 260) await page.waitForTimeout(50); const a1 = await simT(); await page.keyboard.up('KeyE'); await page.waitForTimeout(900);
  g = await get(); p = await prompt();
  check(name + ' powers by itself after ' + secs + ' s of held E (sim time ' + (a1 - a0).toFixed(2) + ' s)', g.pow[id] === 1 && Math.abs(a1 - a0 - secs) < 0.6, JSON.stringify({ pow: g.pow[id] }));
  await shot('n27-' + id + '-' + name.replace(/ /g, '-') + '-on.png');
  const job = id < 4 ? new RegExp(['FIRE RATE', 'JUGGERNOG', 'STAMINA', 'RELOAD'][id]) : id === 4 ? /PACK-A-PUNCH/ : /BUILD GENERATOR/;
  check(name + ' now does its job (prompt: ' + p + ')', job.test(p) && g.near[0] !== 11, JSON.stringify({ near: g.near }));
  if (id < 4) { await tap('KeyE'); g = await get(); check(name + ' sells its perk', g.perks[id] === 1, JSON.stringify(g.perks)); }
  else if (id === 4) { await tap('KeyE'); g = await get(); check('Pack-a-Punch upgrades the gun', g.pap === 1, 'pap ' + g.pap); }
  else { await tap('KeyE'); g = await get(); check('the workbench builds the generator', g.gen === 1 && g.parts === 0, JSON.stringify({ gen: g.gen, parts: g.parts })); }
}
const EV = await page.evaluate(() => window.__ev), STAND = SPOTS.map((q) => [q[0], q[1]]), near2 = (e, id) => Math.abs(e[1] - STAND[id][0]) < 0.02 && Math.abs(e[2] - STAND[id][1]) < 0.02;
const e60 = EV.filter((e) => e[0] === 60), e61 = EV.filter((e) => e[0] === 61), e62 = EV.filter((e) => e[0] === 62), e63 = EV.filter((e) => e[0] === 63), e64 = EV.filter((e) => e[0] === 64);
check('events: every one carries the station id in a (0 to 5) and the spot the hero stands at in x, z', EV.length > 0 && EV.every((e) => Number.isInteger(e[3]) && e[3] >= 0 && e[3] <= 5 && near2(e, e[3])), EV.length + ' events');
check('event 60 (hold start): b = progress so far, 0 to 1 (a hold resumed at 46% says 0.46)', e60.length >= 10 && e60.every((e) => e[4] >= 0 && e[4] < 1) && e60.some((e) => e[4] > 0.3), e60.length + ' starts, resumed ' + e60.filter((e) => e[4] > 0.3).map((e) => e[4]).join(','));
check('event 61 (tick): c = step 1 to 7 and b is inside that eighth', e61.length >= 40 && e61.every((e) => e[5] >= 1 && e[5] <= 7 && e[4] >= e[5] / 8 - 1e-4 && e[4] < (e[5] + 1) / 8 + 1e-4), e61.length + ' ticks, steps ' + [...new Set(e61.map((e) => e[5]))].sort().join(''));
check('event 62 (let go) carries progress below 1, event 64 (zombie hit) once with the progress kept', e62.length >= 3 && e62.every((e) => e[4] < 1) && e64.length === 1 && e64[0][4] > 0.3 && e64[0][4] < 1, JSON.stringify({ e62: e62.length, e64 }));
let prevC = 0, okC = true; for (const e of e63) { if (!(e[5] === 1 ? true : e[5] === prevC + 1) || e[4] !== 1) okC = false; prevC = e[5]; }
check('event 63 (powered): b = 1 and c = how many stations are powered now (counts up 1 to 6 within a run)', e63.length === 10 && okC && e63[e63.length - 1][5] === 6, e63.map((e) => e[3] + ':' + e[5]).join(' '));
g = await get(); check('all six are powered at the end', g.pow.every((v) => v === 1), JSON.stringify(g.pow));
console.log(log.length ? 'LOG:\n  ' + log.join('\n  ') : 'no console errors');
console.log(fails ? fails + ' CHECK(S) FAILED' : 'all checks passed');
await browser.close(); server.close(); process.exit(fails || log.length ? 1 : 0);
