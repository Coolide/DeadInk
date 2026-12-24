// The combat package end to end in headless Chromium: the special ammo and scrap kiosks, each bullet element on a crowd, Pack-a-Punch colours in the hand,
// the discard toast, scrap drops and pick-up, and the scrap upgrades. Buys by pressing E, fires with the mouse, writes the state only to set the scene.
// Shots go to shots/c*.png (and zoomed crops of the gun). Usage: node tools/combat.mjs
import { chromium } from 'playwright';
import { existsSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { serve, root } from './serve.mjs';
import { H, ZB, ZN, ZS, BB, BN, BS, PB, PN, PS, HC } from '../web/src/layout.js';
const { server, base } = await serve();
function exe() { const cache = join(process.env.HOME, 'Library/Caches/ms-playwright'); for (const d of readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse()) { const p = join(cache, d, 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'); if (existsSync(p)) return p; } }
const browser = await chromium.launch({ executablePath: exe(), args: ['--use-angle=metal', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const log = []; page.on('pageerror', (e) => log.push('PAGEERROR ' + e.message)); page.on('console', (m) => ['error', 'warning'].includes(m.type()) && log.push(m.type() + ' ' + m.text().slice(0, 300)));
page.on('response', (r) => r.status() >= 400 && log.push('HTTP ' + r.status() + ' ' + r.url().replace(base, '')));
const shot = (n, clip) => page.screenshot({ path: join(root, 'shots', n), ...(clip ? { clip } : {}) });
let fails = 0; const check = (name, ok, detail = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? '  ' + detail : '')); if (!ok) fails++; };
// state helpers: everything is read and written through the shared Float32Array
const setS = (o) => page.evaluate((o) => { const f = window.DEADINK.state(); for (const [k, v] of Object.entries(o)) f[+k] = v; }, o);
const getS = (idx) => page.evaluate((idx) => { const f = window.DEADINK.state(); return idx.map((i) => f[i]); }, idx);
const tap = async (code, ms = 120) => { await page.keyboard.down(code); await page.waitForTimeout(ms); await page.keyboard.up(code); await page.waitForTimeout(140); };
// a quiet arena: zone 4 open, nothing alive or on the ground, the hero unkillable, no waves
const prep = (hx, hz, extra = {}) => page.evaluate(([hx, hz, extra]) => {
  const f = window.DEADINK.state(); f[1] = hx; f[2] = hz; f[3] = 0; f[4] = 0; f[24] = 9999; f[12] = 4; f[5] = 9e6; f[35] = 9e6; f[11] = 0; f[10] = 0; f[40] = 0; f[41] = 0; f[44] = 0;
  for (let i = 0; i < 100; i++) f[128 + i * 20] = 0; for (let i = 0; i < 96; i++) f[3408 + i * 8] = 0; for (let i = 0; i < 128; i++) f[2128 + i * 10] = 0; f[30] = 0;
  for (const [k, v] of Object.entries(extra)) f[+k] = v;
}, [hx, hz, extra]);
const zomb = (i, kind, x, z, hp = 400) => page.evaluate(([i, kind, x, z, hp]) => { const f = window.DEADINK.state(), o = 128 + i * 20; f[o] = 1; f[o + 1] = kind; f[o + 2] = x; f[o + 3] = z; f[o + 4] = 0; f[o + 5] = 0; f[o + 6] = hp; f[o + 7] = 0; f[o + 9] = .35; f[o + 10] = .4; f[o + 12] = hp; f[o + 15] = 1; f[o + 16] = 0; f[o + 17] = 0; f[o + 18] = 0; f[o + 19] = 0; f[11] = Math.max(f[11], i + 1); }, [i, kind, x, z, hp]);
const aimAt = async (x, z, y = 1.1) => { const [sx, sy] = await page.evaluate(([x, y, z]) => window.DEADINK.project(x, y, z), [x, y, z]); await page.mouse.move(sx, sy); };
const text = (sel) => page.evaluate((sel) => (document.querySelector(sel) || {}).textContent || '', sel);
const dbg = () => page.evaluate(() => JSON.parse(JSON.stringify(window.DEADINK.cfx.debug)));
const cluster = async (cx, cz, n = 6, kind = 0, hp = 400) => { for (let i = 0; i < n; i++) await zomb(i, kind, cx + (i % 3) * 1.15 - 1.1, cz + (Math.floor(i / 3)) * 1.2 - .6, hp); };
const trail = async (x0, z0, n = 6, step = 2.3, hp = 400) => { for (let i = 0; i < n; i++) await zomb(i, 0, x0 + i * step, z0 + (i % 2 ? 1.3 : -.4), hp); };   // a loose line, for the chain lightning
// zoom a screenshot region with nearest-neighbour scaling, to look at small things (the gun in the hand)
const zp = await ctx.newPage();
async function zoom(name, cx, cy, w = 200, h = 140, k = 4) { const buf = await page.screenshot({ clip: { x: Math.max(0, cx - w / 2), y: Math.max(0, cy - h / 2), width: w, height: h } }); await zp.setContent(`<body style="margin:0;background:#000"><img style="width:${w * k}px;height:${h * k}px;image-rendering:pixelated;display:block" src="data:image/png;base64,${buf.toString('base64')}">`); await zp.setViewportSize({ width: w * k, height: h * k }); await zp.screenshot({ path: join(root, 'shots', name) }); }

// a fresh game (corpses from one effect would clutter the next shot)
const fresh = async () => { await page.goto(`${base}/web/game.html?q=1`); await page.waitForFunction(() => window.DEADINK, null, { timeout: 90000 }); await page.waitForTimeout(800); await page.keyboard.press('Enter'); await page.waitForTimeout(1500); await page.evaluate(() => window.DEADINK.arm()); await page.mouse.move(1100, 450); };
await fresh();

// ---------------------------------------------------------------- 1. the kiosks: where they stand, what the prompt says
console.log('--- kiosks');
const kiosks = await page.evaluate((IB) => { const f = window.DEADINK.state(), out = []; for (let i = 0; i < 40; i++) { const o = IB + i * 6; if (f[o] === 4 || f[o] === 5) out.push([f[o], +f[o + 1].toFixed(1), +f[o + 2].toFixed(1), f[o + 3]]); } return out; }, 6608);
console.log(' interactables of kind 4 and 5:', JSON.stringify(kiosks));
check('four special ammo kiosks (kind 4, ids 1 to 4) at x 22 to 46, on the south side', kiosks.filter((k) => k[0] === 4).length === 4 && kiosks.filter((k) => k[0] === 4).every((k) => k[1] >= 22 && k[1] <= 46 && k[2] > 0));
check('three scrap upgrade kiosks (kind 5, ids 0 to 2) on the south wall of zone 3', kiosks.filter((k) => k[0] === 5).length === 3 && kiosks.filter((k) => k[0] === 5).every((k) => k[1] > 20.6 && k[1] < 36 && k[2] > 0));
await prep(38.4, 7.9, { [H.COINS]: 5000 }); await page.waitForTimeout(900);
await shot('c1-special-kiosks.png');
await prep(40.5, 3.2, { [H.COINS]: 5000 }); await page.waitForTimeout(900); await shot('c1b-kiosk-row.png');
await prep(24.3, 3.2, {}); await page.waitForTimeout(900); await shot('c2b-bench-row.png');
await prep(38.4, 7.9, { [H.COINS]: 5000 }); await page.waitForTimeout(900);
console.log(' prompt at FIRE/CRYO:', await text('#msg'), JSON.stringify(await getS([H.NEAR, H.NEARID, H.NEARPRICE, H.NEARFLAG])));
await prep(24.3, 8.0, { [H.COINS]: 5000, [HC.SCRAP]: 4 }); await page.waitForTimeout(900);
await shot('c2-scrap-bench.png');
const pr = await text('#msg'); console.log(' prompt at the bench with 4 scrap:', pr, JSON.stringify(await getS([H.NEAR, H.NEARID, H.NEARPRICE, H.NEARFLAG])));
check('scrap bench prompt shows the price (6) and is not affordable with 4 scrap', (await getS([H.NEARPRICE]))[0] === 6 && ((await getS([H.NEARFLAG]))[0] & 1) === 0);
await tap('KeyE'); await page.waitForTimeout(300);
check('too poor: nothing bought, a toast asks for scrap', (await getS([HC.UPG_DMG]))[0] === 0 && /NEED SCRAP/.test(await text('#toast')), await text('#toast'));

// ---------------------------------------------------------------- 2. buying special ammo, then each element on a crowd
const buy = async (id, x) => { await prep(x, 8.0, { [H.COINS]: 5000 }); await page.waitForTimeout(400); const c0 = (await getS([H.COINS]))[0]; await tap('KeyE'); await page.waitForTimeout(250); const [c1, act, n] = await getS([H.COINS, HC.SPEC, HC.SPEC_N + id - 1]); return { paid: c0 - c1, act, n }; };
console.log('--- special ammo');
let r = await buy(1, 37.0); check('FIRE kiosk: 600 coins for 40 rounds, becomes active', r.paid === 600 && r.n === 40 && r.act === 1, JSON.stringify(r));
await page.waitForTimeout(400); await shot('c3-pill.png', { x: 1000, y: 560, width: 600, height: 340 });
console.log(' ammo pill:', (await text('#cfxSpec')).replace(/\s+/g, ' '));
check('the ammo pill shows FIRE and 40', /FIRE/.test(await text('#cfxSpec')) && /40/.test(await text('#cfxSpec')));
// fire at a crowd 6 m to the east
const fireAt = async (type, name, opts = {}) => {
  await prep(30, 0, { [H.SLOT]: 0, [H.GUN]: opts.gun ?? 1, [64]: opts.gun ?? 1, [H.AMMO]: 300, [H.RES]: 9999, [HC.SPEC]: type, [HC.SPEC_N + type - 1]: 40, [H.PX]: 30 });
  await setS({ [H.LEVEL]: opts.level ?? 0 }); if (opts.line) await trail(opts.cx ?? 35, opts.cz ?? 0, 6, 2.3, opts.hp ?? 400); else await cluster(opts.cx ?? 36.5, opts.cz ?? 0, 6, 0, opts.hp ?? 400); await page.waitForTimeout(300);
  await aimAt(opts.cx ?? 36.5, opts.cz ?? 0); await page.mouse.down(); await page.waitForTimeout(opts.wait ?? 700); const d = await dbg(); await shot(name); await page.waitForTimeout(250); await shot(name.replace('.png', 'b.png')); await page.mouse.up(); return d;
};
await fresh(); await prep(30, 0, {}); await setS({ [HC.SPEC_N]: 0 });
let d = await fireAt(1, 'c4-fire.png', { level: 3, gun: 1 });
let st = await page.evaluate(() => { const f = window.DEADINK.state(); let burning = 0, maxT = 0; for (let i = 0; i < 100; i++) { const o = 128 + i * 20; if (f[o] && f[o + 16] > 0) { burning++; maxT = Math.max(maxT, f[o + 16]); } } return { burning, maxT, rounds: f[98] }; });
check('fire: zombies are burning (timer up to 3 s) and rounds were spent', st.burning >= 2 && st.maxT <= 3 && st.rounds < 40, JSON.stringify(st) + ' fx ' + d.burning);
check('fire: burning zombies are drawn with a tint and the ignite event was handled', d.burning >= 1 && d.tintedN > 0 && d.ev[26] > 0, JSON.stringify(d));
await fresh(); r = await buy(2, 39.7); check('CRYO kiosk: 600 coins for 40 rounds', r.paid === 600 && r.n === 40 && r.act === 2, JSON.stringify(r));
d = await fireAt(2, 'c5-cryo.png', { gun: 3, wait: 350 });
st = await page.evaluate(() => { const f = window.DEADINK.state(); let slow = 0, maxT = 0; for (let i = 0; i < 100; i++) { const o = 128 + i * 20; if (f[o] && f[o + 17] > 0) { slow++; maxT = Math.max(maxT, f[o + 17]); } } return { slow, maxT }; });
check('cryo: zombies are slowed (timer up to 2.5 s), drawn ice blue', st.slow >= 1 && st.maxT <= 2.5 && d.frozen >= 1 && d.ev[27] > 0, JSON.stringify(st) + ' fx frozen ' + d.frozen);
await fresh(); r = await buy(3, 42.3); check('ARC kiosk (zone 4): 600 coins for 40 rounds', r.paid === 600 && r.n === 40 && r.act === 3, JSON.stringify(r));
d = await fireAt(3, 'c6-arc.png', { gun: 1, line: true, wait: 220 });
check('arc: chain lightning events were handled and a bolt was on screen', d.arcs > 0 && d.ev[25] > 0, JSON.stringify(d));
await fresh(); r = await buy(4, 43.9); check('BLAST kiosk (zone 4): 600 coins for 40 rounds', r.paid === 600 && r.n === 40 && r.act === 4, JSON.stringify(r));
d = await fireAt(4, 'c7-blast.png', { gun: 2, cx: 36.5, wait: 260 });
check('blast: the blast event was handled (fireball)', d.ev[32] > 0, JSON.stringify(d));
await prep(33, 8, {}); await page.waitForTimeout(200);
// cycling with X: give rounds of fire and arc, press X
await setS({ [HC.SPEC]: 0, [HC.SPEC_N]: 10, [HC.SPEC_N + 1]: 0, [HC.SPEC_N + 2]: 10, [HC.SPEC_N + 3]: 0 });
const seq = []; for (let i = 0; i < 4; i++) { await tap('KeyX', 60); await page.waitForTimeout(80); seq.push((await getS([HC.SPEC]))[0]); }
check('X cycles fire, arc, off, fire', JSON.stringify(seq) === JSON.stringify([1, 3, 0, 1]), JSON.stringify(seq));
await shot('c8-pill-two.png', { x: 1000, y: 560, width: 600, height: 340 });

// ---------------------------------------------------------------- 3. Pack-a-Punch colours in the hand and on the slot
console.log('--- Pack-a-Punch colours');
const handView = async (level, gun, name) => {
  await prep(30, 0, { [H.SLOT]: 0, [H.GUN]: gun, [64]: gun, [H.LEVEL]: level, [73]: level, [H.TLEFT]: 0, [H.AMMO]: 30, [HC.SPEC]: 0 }); await aimAt(36, 0); await page.waitForTimeout(700);
  const g = (await dbg()).gun; const [sx, sy] = await page.evaluate(() => window.DEADINK.project(30.3, 1.25, 0.2)); await zoom(name, sx + 12, sy, 160, 110, 5); return g;
};
const tints = []; for (const lv of [0, 1, 2, 3]) { const g = await handView(lv, 1, 'c9-pap' + lv + '-gun.png'); tints.push(g); }
console.log(' gun uniforms by level:', JSON.stringify(tints.map((g) => [g.level, g.tint.map((v) => +v.toFixed(2)), +g.glow.toFixed(2)])));
const dom = (v) => v.tint.indexOf(Math.max(...v.tint));
check('level 0 is untinted, 1 is violet, 2 is cyan, 3 is gold', tints[0].tint.every((v) => v === 1) && dom(tints[1]) === 2 && tints[1].tint[0] > tints[1].tint[1] && dom(tints[2]) === 2 && tints[2].tint[1] > tints[2].tint[0] && dom(tints[3]) === 0 && tints[3].tint[1] > tints[3].tint[2], JSON.stringify(tints.map((g) => g.tint.map((v) => +v.toFixed(1)))));
const glows = []; for (let i = 0; i < 6; i++) { glows.push((await dbg()).gun.glow); await page.waitForTimeout(110); }
check('gold level 3 glow pulses', Math.max(...glows) - Math.min(...glows) > .08, glows.map((v) => +v.toFixed(2)).join(' '));
// the colour follows the gun in the hands and the level of ITS slot: slot 0 pistol level 3, slot 1 smg level 0
await prep(30, 0, { [H.SLOT]: 0, [H.GUN]: 0, [64]: 0, [65]: 1, [H.LEVEL]: 3, [73]: 3, [74]: 0, [H.AMMO]: 12, [68]: 30 }); await page.waitForTimeout(500);
check('pistol in the hands, level 3: gold', (await dbg()).gun.level === 3);
await tap('Digit2'); await page.waitForTimeout(400);
let gd = (await dbg()).gun; check('switch to the smg (level 0): the gun in the hands is plain', gd.level === 0 && gd.kind === 'smg', JSON.stringify(gd));
await tap('Digit1'); await page.waitForTimeout(400); gd = (await dbg()).gun; check('switch back to the pistol: gold again', gd.level === 3 && gd.kind === 'pistol', JSON.stringify(gd));
await shot('c10-slots-pap3.png', { x: 1090, y: 650, width: 510, height: 250 });
const slotDom = await page.evaluate(() => ({ cls: [...document.querySelectorAll('#slots .slot')].map((s) => s.className), stars: document.querySelector('#slots .slot .pap') ? document.querySelectorAll('#slots .slot .pap polygon').length : 0, lit: [...document.querySelectorAll('#slots .slot .pap polygon')].map((p) => p.getAttribute('fill')), name: document.getElementById('gunName').textContent }));
console.log(' slots:', JSON.stringify(slotDom));
check('the slot shows three stars, all gold at level 3, and the name says PAP III', slotDom.stars === 3 && slotDom.lit.every((c) => c === '#ffd23a') && /PAP III/.test(slotDom.name), slotDom.name);

// ---------------------------------------------------------------- 4. Pack-a-Punch machine: three levels, then maxed
console.log('--- Pack-a-Punch machine');
await prep(39.6, -8.7, { [H.COINS]: 20000, [H.GUN]: 1, [64]: 1, [H.LEVEL]: 0, [73]: 0, [121]: 1 }); await page.waitForTimeout(500);   // [121]: Pack-a-Punch powered (it starts dead, see tools/stations.mjs)
const pap = []; for (let i = 0; i < 4; i++) { const c = (await getS([H.COINS]))[0]; await tap('KeyE'); await page.waitForTimeout(200); const [lv, c2, fl] = await getS([H.LEVEL, H.COINS, H.NEARFLAG]); pap.push([lv, c - c2, fl]); if (i === 2) { await page.waitForTimeout(1200); await shot('c11-pap3-banner.png'); } }
console.log(' (level, coins paid, near flag):', JSON.stringify(pap));
check('PaP: 2500, 5000, 10000 coins to levels 1, 2, 3, then maxed and free', JSON.stringify(pap.map((p) => [p[0], p[1]])) === JSON.stringify([[1, 2500], [2, 5000], [3, 10000], [3, 0]]) && pap[3][2] === 4, JSON.stringify(pap));
check('the PaP banner names level III', /III/.test(await text('#banner .sub')), await text('#banner .sub'));

// ---------------------------------------------------------------- 5. discard
console.log('--- discard');
await prep(30, 0, { [H.GUN]: 0, [64]: 0, [H.LEVEL]: 0, [H.TGUN]: 3, [H.TLEFT]: 25 }); await page.waitForTimeout(500);
await tap('Digit1', 80); await page.waitForTimeout(150);
const toast = await text('#toast'); check('pressing 1 drops the shotgun: timed gun gone, toast says dropped SHOTGUN', (await getS([H.TLEFT]))[0] === 0 && /dropped\s*SHOTGUN/i.test(toast), toast);
await shot('c12-discard.png');

// ---------------------------------------------------------------- 6. scrap: drops, pick-up, the counter
console.log('--- scrap');
await prep(30, 0, { [H.GUN]: 1, [64]: 1, [HC.SCRAP]: 0, [H.WAVE]: 5 });
await page.evaluate(() => { const f = window.DEADINK.state(); for (let i = 0; i < 8; i++) { const o = 3408 + i * 8; f[o] = 1; f[o + 1] = 7; f[o + 2] = 31 + (i % 4) * .7; f[o + 3] = -1.5 + Math.floor(i / 4) * 1.2 + .3; f[o + 4] = 1; f[o + 5] = 16; f[o + 6] = i; f[o + 7] = 0; } });
await page.waitForTimeout(250); await shot('c13-scrap-on-ground.png');
await page.keyboard.down('KeyD'); await page.waitForTimeout(500); await page.keyboard.up('KeyD'); await page.waitForTimeout(300);
const sc = (await getS([HC.SCRAP]))[0]; const left = await page.evaluate(() => { const f = window.DEADINK.state(); let n = 0; for (let i = 0; i < 96; i++) if (f[3408 + i * 8] && f[3408 + i * 8 + 1] === 7) n++; return n; });
check('walking over scrap collects it (no gun pickup, no "undefined" pop)', sc >= 4 && (await getS([H.TLEFT]))[0] === 0, 'scrap ' + sc + ', left ' + left);
console.log(' scrap counter:', (await text('#cfxScrap')).trim()); await shot('c14-scrap-counter.png', { x: 1000, y: 0, width: 600, height: 420 });
check('the scrap counter shows the number', (await text('#cfxScrap')).trim() === String(sc));
// kills drop scrap: a brute and a boss
await prep(30, 0, { [H.GUN]: 1, [64]: 1, [H.WAVE]: 5, [H.AMMO]: 300, [H.RES]: 9999 });
await zomb(0, 3, 37, 0, 5); await aimAt(37, 0); await page.mouse.down(); await page.waitForTimeout(900); await page.mouse.up();
const bossScrap = await page.evaluate(() => { const f = window.DEADINK.state(); let n = 0; for (let i = 0; i < 96; i++) if (f[3408 + i * 8] && f[3408 + i * 8 + 1] === 7) n++; return n; });
check('a boss drops 12 pieces of scrap', bossScrap >= 11, 'on the ground now ' + bossScrap);
await page.waitForTimeout(200); await shot('c15-boss-scrap.png');

// ---------------------------------------------------------------- 7. the scrap upgrades at the bench
console.log('--- upgrades');
await prep(24.3, 8.0, { [HC.SCRAP]: 200, [H.COINS]: 0 }); await page.waitForTimeout(500);
const cost = []; for (let i = 0; i < 6; i++) { const s0 = (await getS([HC.SCRAP]))[0]; await tap('KeyE'); await page.waitForTimeout(160); const [lv, s1, fl] = await getS([HC.UPG_RATE, HC.SCRAP, H.NEARFLAG]); cost.push([lv, s0 - s1, fl]); if (i === 0) { await shot('c16-upgrade-banner.png'); } }
console.log(' fire rate (level, scrap paid, flag):', JSON.stringify(cost));
check('fire rate costs 6, 10, 15, 22, 30 scrap, then it is maxed', JSON.stringify(cost.map((c) => [c[0], c[1]])) === JSON.stringify([[1, 6], [2, 10], [3, 15], [4, 22], [5, 30], [5, 0]]), JSON.stringify(cost));
await page.waitForTimeout(700); await shot('c17-bench-maxed.png'); console.log(' prompt when maxed:', await text('#msg'));
check('a maxed upgrade says MAXED', /MAXED/.test(await text('#msg')), await text('#msg'));
await prep(25.9, 8.0, { [HC.SCRAP]: 100, [H.HP]: 50, [H.MAXHP]: 100 }); await page.waitForTimeout(400); await tap('KeyE'); await page.waitForTimeout(200);
const [mhp, hp] = await getS([H.MAXHP, H.HP]); check('armor: +20 max health and +20 healed (the slow regeneration adds a little)', mhp === 120 && Math.abs(hp - 70) < 6, 'max ' + mhp + ' hp ' + hp.toFixed(1));

// ---------------------------------------------------------------- 8. cost: a crowd of 60 zombies, half burning, a third chilled, some shocked, and arc bolts
console.log('--- cost of the effects');
await fresh(); await prep(30, 0, {});
await page.evaluate(() => { const f = window.DEADINK.state(); for (let i = 0; i < 60; i++) { const o = 128 + i * 20; f[o] = 1; f[o + 1] = i % 5 === 0 ? 2 : 0; f[o + 2] = 33 + (i % 10) * 1.1; f[o + 3] = -5 + Math.floor(i / 10) * 1.6; f[o + 4] = 0; f[o + 5] = 0; f[o + 6] = 1e5; f[o + 9] = 0; f[o + 10] = .4; f[o + 12] = 1e5; f[o + 15] = 1; f[o + 16] = i % 2 ? 9999 : 0; f[o + 17] = i % 3 ? 0 : 9999; f[o + 19] = 0; } f[11] = 60; for (let i = 0; i < 60; i++) f[7936 + i] = .5; });
await page.waitForTimeout(2500); const load = await page.evaluate(() => ({ ms: window.DEADINK.cfx.debug.ms, fps: window.DEADINK.fps, burning: window.DEADINK.cfx.debug.burning, frozen: window.DEADINK.cfx.debug.frozen })); await shot('c18-crowd-burning.png');
console.log(' 60 zombies, 30 burning, 20 chilled:', JSON.stringify(load)); check('the effects cost under 2 ms a frame with 60 zombies burning and chilled', load.ms < 2 && load.burning >= 25, JSON.stringify(load));
await page.evaluate(() => { const f = window.DEADINK.state(); for (let i = 0; i < 60; i++) { const o = 128 + i * 20; f[o + 16] = 0; f[o + 17] = 0; } }); await page.waitForTimeout(1500);
const idle = await page.evaluate(() => ({ ms: window.DEADINK.cfx.debug.ms })); console.log(' idle again:', JSON.stringify(idle)); check('the effects cost almost nothing when nothing burns', idle.ms < .3, JSON.stringify(idle));

console.log(log.length ? 'LOG:\n  ' + log.join('\n  ') : 'no console errors');
if (log.length) fails++;
console.log(fails ? fails + ' check(s) FAILED' : 'all checks passed');
await browser.close(); server.close(); process.exit(fails ? 1 : 0);
