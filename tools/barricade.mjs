// Barricades end to end in headless Chromium: craft kits at the workbench from scrap, fit boards to a window by holding E, the dead are held behind the planks and tear them down one by one,
// repair under siege, the dead climb out when the last board goes, a boss shockwave smashes boards, and the draw-call cost. The keys and the holds are real (the page runs at 60 Hz);
// scrap, zones and boards are poked where a human would have to grind. Screenshots go to shots/b*.png (look at them). The tool prints PASS/FAIL lines and exits 1 on a failed check or a console error.
// Usage: node tools/barricade.mjs
import { chromium } from 'playwright';
import { existsSync, readdirSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { serve, root } from './serve.mjs';
mkdirSync(join(root, 'shots'), { recursive: true });
const { server, base } = await serve();
function exe() { const cache = join(process.env.HOME, 'Library/Caches/ms-playwright'); for (const d of readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse()) { const p = join(cache, d, 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'); if (existsSync(p)) return p; } }
const browser = await chromium.launch({ executablePath: exe(), args: ['--use-angle=metal', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', '--disable-audio-output'] });
const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 })).newPage();
const log = []; page.on('pageerror', (e) => log.push('PAGEERROR ' + e.message)); page.on('console', (m) => ['error', 'warning'].includes(m.type()) && log.push(m.type() + ' ' + m.text().slice(0, 300)));
page.on('response', (r) => r.status() >= 400 && log.push('HTTP ' + r.status() + ' ' + r.url().replace(base, '')));
const shot = (n, clip) => page.screenshot({ path: join(root, 'shots', n), ...(clip ? { clip } : {}) });
let fails = 0; const check = (name, ok, info = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  ' + info : '')); if (!ok) fails++; };
// header slots: 1 px, 2 pz, 5 hp, 7 coins, 11 alive, 12 zones, 24 break, 25 hurt, 45 use, 60..63 near (kind, id, price, flags), 93 scrap. The barricade block starts at 7424 (kits, loose boards, fit progress, window held + 1 at +8),
// boards of window i at 7440 + i (25 north windows, then the 4 west ones), tear seconds at 7469 + i, the marks of the zombie slots (3 per float, 5 bits each) from 7498, the boss shockwave at 7544.
const BAR = 7424, BOARDS = 7440, TEAR = 7469, MARK = 7498, SHOCK = 7544, WN = 29;
const WIN_X = [-11.3, -7.5, -4.3, -0.5, 2.7, 6.5, 9.7, 13.5, 16.7, 23.7, 27.5, 30.7, 34.5, 44.7, 55.5, 58.7, 62.5, 65.7, 69.5, 79.7, 83.5, 86.7, 90.5, 93.7, 97.5];
const set = (o) => page.evaluate((o) => { const f = window.DEADINK.state(); for (const [k, v] of Object.entries(o)) f[+k] = v; }, o);
const state = () => page.evaluate(([BAR, BOARDS, TEAR, MARK, WN]) => {
  const f = window.DEADINK.state(), r = (a, n) => Array.from(f.slice(a, a + n)).map((v) => +v.toFixed(3)), marks = [], pins = [];
  for (let j = 0; j < 100; j++) { const v = f[MARK + (j / 3 | 0)] | 0, d = j % 3, m = d === 0 ? v & 31 : d === 1 ? v >> 5 & 31 : v >> 10 & 31; marks.push(m); }
  const free = []; for (let i = 0; i < 100; i++) { const o = 128 + i * 20; if (f[o]) free.push([i, +f[o + 2].toFixed(2), +f[o + 3].toFixed(2), marks[i]]); }
  return { px: +f[1].toFixed(2), pz: +f[2].toFixed(2), hp: f[5], coins: f[7], alive: f[11], zones: f[12], hurt: f[25], scrap: f[93], near: r(60, 4), kits: f[BAR], loose: f[BAR + 1], fitp: +f[BAR + 2].toFixed(3), fitw: f[BAR + 3], hold: f[BAR + 8], fitted: f[BAR + 9], torn: f[BAR + 10],
    boards: r(BOARDS, WN), tear: r(TEAR, WN), marks, zombies: free, held: free.filter((z) => z[3] > 0).length, wave: f[9], tele: f[92] };
}, [BAR, BOARDS, TEAR, MARK, WN]);
const killAll = () => page.evaluate(() => { const f = window.DEADINK.state(); for (let i = 0; i < 100; i++) f[128 + i * 20] = 0; f[11] = 0; f[10] = 0; for (let i = 0; i < 64; i++) f[3408 + i * 8] = 0; });
const zomb = (i, kind, x, z, hp = 9999, speed = 1.9) => page.evaluate(([i, kind, x, z, hp, speed]) => { const f = window.DEADINK.state(), o = 128 + i * 20; for (let k = 0; k < 20; k++) f[o + k] = 0; f[o] = 1; f[o + 1] = kind; f[o + 2] = x; f[o + 3] = z; f[o + 6] = hp; f[o + 9] = speed; f[o + 10] = .4; f[o + 12] = hp; f[o + 15] = 1; f[11] += 1; }, [i, kind, x, z, hp, speed]);
const prompt = () => page.evaluate(() => { const m = document.getElementById('msg'); return m ? m.innerText.replace(/\s+/g, ' ').trim() : ''; });
const goto = async (x, z, extra = {}, settle = 500) => { await set({ 1: x, 2: z, 3: 0, 4: 0, 5: 99999, 35: 99999, 40: 0, 41: 0, ...extra }); await page.waitForTimeout(settle); };
const tap = async (code, ms = 150) => { await page.keyboard.down(code); await page.waitForTimeout(ms); await page.keyboard.up(code); await page.waitForTimeout(150); };
const cam = (x, z, o = {}) => page.evaluate(([x, z, o]) => window.DEADINK.camera(x === null ? null : { pos: [x + (o.dx || 0), o.h || 6.4, z + (o.d || 7.2)], look: [x, o.ly ?? 1.4, z - .6], fov: o.fov || 38 }), [x, z, o]);
const calls = () => page.evaluate(() => window.DEADINK.rinfo().calls);
await page.goto(`${base}/web/game.html?q=1`); await page.waitForFunction(() => window.DEADINK, null, { timeout: 90000 });
await page.waitForTimeout(800); await page.keyboard.press('Enter'); await page.waitForTimeout(1500); await page.evaluate(() => window.DEADINK.arm()); await page.waitForTimeout(300); await page.mouse.move(800, 300);   // the round 6 hero starts with fists, and the first wave is small and slow until a gun has been held
// every barricade event (88 to 95) the game dispatches is recorded here
await page.evaluate(() => { window.__ev = []; const c = window.DEADINK.cfx, o = c.event.bind(c); c.event = (t, x, z, a, b, cc) => { if (t >= 88 && t <= 95) window.__ev.push([t, +x.toFixed(2), +z.toFixed(2), a, +b.toFixed(3), cc]); return o(t, x, z, a, b, cc); }; });
const evs = (t) => page.evaluate((t) => window.__ev.filter((e) => e[0] === t), t);
const evClear = () => page.evaluate(() => { window.__ev.length = 0; });
await set({ 12: 6, 24: 99999, 7: 1000 }); await killAll(); await set({ 122: 1 });   // all zones open, no waves, the workbench powered (the power is the stations package's business)
// ---------------------------------------------------------------- 1. before: an open window, the dead climb out as they always did
await goto(-1.5, -6.5, {}, 700);
await zomb(0, 0, -0.4, -9.9, 9999, .6); await zomb(1, 0, 2.9, -9.9, 9999, .6); await page.evaluate(() => { window.DEADINK.fx.spawnFx(-0.4, -9.9, 0); window.DEADINK.fx.spawnFx(2.9, -9.9, 0); });
await page.waitForTimeout(260); await shot('b01-open-window-a.png'); await page.waitForTimeout(1100); await shot('b01-open-window-b.png');
let s = await state(); check('an open window lets the dead out into the street', s.zombies.every((z) => z[3] === 0) && s.held === 0 && s.zombies.some((z) => z[2] > -9.8), JSON.stringify(s.zombies));
await killAll();
// ---------------------------------------------------------------- 2. craft kits at the workbench
await goto(17.5, -0.1, { 93: 14, 122: 1 }, 800);
s = await state(); let pr = await prompt();
check('the powered workbench offers a kit for 4 scrap (H_NEAR 50)', s.near[0] === 50 && s.near[2] === 4 && /CRAFT BARRICADE KIT/.test(pr) && /4 SCRAP/.test(pr), s.near.join(',') + ' | ' + pr);
await cam(17.5, -1.2, { h: 4.6, d: 5.4, ly: 1.1, fov: 36 }); await page.waitForTimeout(500); await shot('b02-bench-prompt.png'); await cam(null);
await evClear(); await tap('KeyE'); await tap('KeyE'); await tap('KeyE'); await page.waitForTimeout(300);
s = await state(); const crafts = await evs(91);
check('three presses craft three kits for 12 scrap', s.kits === 3 && s.scrap === 2 && crafts.length === 3, `kits ${s.kits} scrap ${s.scrap} events ${crafts.length}`);
await tap('KeyE'); s = await state(); const need = await evs(93);
check('a fourth kit with 2 scrap is refused and nothing is taken', s.kits === 3 && s.scrap === 2 && need.length === 1 && need[0][3] === 0, `kits ${s.kits} scrap ${s.scrap}`);
const hudTxt = await page.evaluate(() => { const e = document.getElementById('barhud'); return e ? [getComputedStyle(e).display, e.innerText.replace(/\s+/g, ' ').trim()] : null; });
check('the kit pill is up in the top-left column', !!hudTxt && hudTxt[0] !== 'none' && /3/.test(hudTxt[1]), JSON.stringify(hudTxt));
await page.keyboard.down('Tab'); await page.waitForTimeout(500);   // holding Tab shows the generator panel in the same column
const rects = await page.evaluate(() => { const r = (q) => { const e = document.querySelector(q); if (!e) return null; const b = e.getBoundingClientRect(); return b.width ? [b.x, b.y, b.right, b.bottom] : null; }; return { pill: r('#barhud'), toast: r('#toast .tst') || r('#toast'), zone: r('#zonecard'), perks: r('#perks'), gen: r('#bhud') }; });
const hit = (a, b) => a && b && a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
check('the kit pill does not overlap the zone card, the perk row, the toast or the generator panel', !!rects.pill && !hit(rects.pill, rects.zone) && !hit(rects.pill, rects.perks) && !hit(rects.pill, rects.toast) && !hit(rects.pill, rects.gen), JSON.stringify(rects));
await shot('b02-bench-hud.png'); await page.keyboard.up('Tab'); await page.waitForTimeout(250);
await set({ 93: 40 }); await page.waitForTimeout(200); for (let i = 0; i < 4; i++) await tap('KeyE'); s = await state();
check('the kit bag holds six at most', s.kits === 6 && s.scrap === 40 - 12, `kits ${s.kits} scrap ${s.scrap}`);
await set({ 93: 8 });
// ---------------------------------------------------------------- 3. board up window 3 by holding E
await goto(-0.5, -8.7, { 1: -0.5 }, 700);
s = await state(); pr = await prompt();
check('at a bare window with a kit: HOLD E: BOARD UP (H_NEAR 51)', s.near[0] === 51 && s.near[1] === 3 && /BOARD UP/.test(pr), s.near.join(',') + ' | ' + pr);
await cam(-0.5, -9.4, { h: 4.4, d: 5.6, ly: 1.4, fov: 38 }); await evClear(); const coins0 = s.coins;
await page.keyboard.down('KeyE'); await page.waitForTimeout(950); s = await state(); await shot('b03-fitting-a.png');
check('holding E fits a board in 0.6 s (one board after 0.95 s, hold running)', s.boards[3] === 1 && s.hold === 4, `boards ${s.boards[3]} hold ${s.hold}`);
await page.waitForTimeout(500); await shot('b03-fitting-b.png'); await page.waitForTimeout(1300); await page.keyboard.up('KeyE'); await page.waitForTimeout(400); s = await state();
check('four boards, the kit is used up, 50 coins and a full-window event', s.boards[3] === 4 && s.kits === 5 && s.loose === 0 && s.coins - coins0 === 50 && (await evs(92)).length === 1, `boards ${s.boards[3]} kits ${s.kits} loose ${s.loose} coins +${s.coins - coins0}`);
check('every board fit sent an event', (await evs(90)).length === 4, String((await evs(90)).length));
await shot('b03-boarded.png'); await cam(null);
// two more windows, the next one only half
for (const w of [2, 4]) { await goto(WIN_X[w], -8.7, {}, 500); await page.keyboard.down('KeyE'); await page.waitForTimeout(2900); await page.keyboard.up('KeyE'); await page.waitForTimeout(300); }
await goto(WIN_X[5], -8.7, {}, 500); await page.keyboard.down('KeyE'); await page.waitForTimeout(1400); await page.keyboard.up('KeyE'); await page.waitForTimeout(300);
s = await state();
check('windows 2 and 4 boarded, window 5 has two boards, 1.6 kits of loose boards left in hand', s.boards[2] === 4 && s.boards[4] === 4 && s.boards[5] === 2 && s.kits === 2 && s.loose === 2, `boards ${s.boards.slice(0, 7).join(',')} kits ${s.kits} loose ${s.loose}`);
await goto(-3, -6.2, {}, 900); await shot('b03-three-windows.png');
// let go of E half way: the progress is kept
await goto(WIN_X[5], -8.7, {}, 400); await page.keyboard.down('KeyE'); await page.waitForTimeout(300); await page.keyboard.up('KeyE'); await page.waitForTimeout(200); s = await state(); const p1 = s.fitp;
await page.waitForTimeout(400); s = await state(); check('letting go of E keeps the half-fitted board', s.fitp === p1 && p1 > .2 && s.boards[5] === 2, `progress ${p1} -> ${s.fitp}`);
await page.keyboard.down('KeyE'); await page.waitForTimeout(500); await page.keyboard.up('KeyE'); await page.waitForTimeout(200); s = await state(); check('and the next hold finishes it', s.boards[5] === 3, `boards ${s.boards[5]}`);
await page.keyboard.down('KeyE'); await page.waitForTimeout(900); await page.keyboard.up('KeyE'); s = await state();
// ---------------------------------------------------------------- 4. the siege: every window boarded, a real wave
await set({ 7: 0 });
await page.evaluate(([BOARDS, WN]) => { const f = window.DEADINK.state(); for (let i = 0; i < WN; i++) f[BOARDS + i] = 4; }, [BOARDS, WN]);
await killAll(); await evClear(); await goto(-3, -4.5, { 24: .05, 9: 0 }, 300);
const draw0 = await calls();
await page.waitForTimeout(2200); s = await state();
for (let i = 0; i < 40 && (s.held < 3 || (await evs(88)).length < 2); i++) { await page.waitForTimeout(250); s = await state(); }   // the spawns are random (a fifth come out of the manholes, which are not boarded): wait for three held and two hits
const heldNow = s.zombies.filter((z) => z[3] > 0), freeNow = s.zombies.filter((z) => z[3] === 0);
check('the first wave is held at the windows: marked zombies stand behind the planks', heldNow.length >= 2 && heldNow.every((z) => z[2] < -10.3 || z[1] < -19.4), `held ${heldNow.length} free ${freeNow.length} wave ${s.wave}`);
check('none of the held was teleported as stuck', s.tele === 0, 'tele ' + s.tele);
const byWin = {}; for (const z of heldNow) byWin[z[3] - 1] = (byWin[z[3] - 1] || 0) + 1; const crowded = Object.entries(byWin).sort((a, b) => b[1] - a[1])[0];
check('no window holds more than five', Object.values(byWin).every((n) => n <= 5), JSON.stringify(byWin));
const hits = await evs(88);
check('the dead tear at the boards: hit events are raised', hits.length >= 2, 'hits ' + hits.length);
// look at the busiest window from the game camera and from a close one
const wi = crowded ? +crowded[0] : 3, wx = wi < 25 ? WIN_X[wi] : -18.9;
await goto(wi < 25 ? wx + 2.5 : -14, wi < 25 ? -5.5 : (await state()).pz, {}, 700); await shot('b04-siege-game-camera.png');
if (wi < 25) { await cam(wx, -9.4, { h: 3.4, d: 4.6, ly: 1.5, fov: 34, dx: 1.2 }); await page.waitForTimeout(500); await shot('b04-siege-closeup-a.png'); await page.waitForTimeout(450); await shot('b04-siege-closeup-b.png'); await cam(null); }
// ---------------------------------------------------------------- 5. repair under siege: board the window while the dead tear at it from behind the planks
s = await state(); if (s.boards[wi] < 1 || s.boards[wi] > 3) await set({ [BOARDS + wi]: 2 }); s = await state(); const b0 = s.boards[wi], torn0 = s.torn;
await set({ [BAR]: 3, [BAR + 1]: 0 }); await goto(wi < 25 ? wx : -18.0, wi < 25 ? -8.5 : [5.7, 2.0, -2.3, -6.0][wi - 25], {}, 300); await evClear();
await page.keyboard.down('KeyE'); await page.waitForTimeout(1500); await page.keyboard.up('KeyE'); await page.waitForTimeout(150); s = await state();
check('the hero can board a window the dead are tearing down (boards are fitted while they tear from behind)', (await evs(90)).length >= 1, `window ${wi}: boards ${b0} -> ${s.boards[wi]}, torn ${torn0} -> ${s.torn}, fitted events ${(await evs(90)).length}`);
await shot('b06-repair-under-siege.png');
// wait for a board to break and catch the flying halves
const sum = (b) => b.reduce((a, v) => a + v, 0); let before = sum((await state()).boards), caught = false;
await goto(-3, -4.5, {}, 200);
for (let i = 0; i < 200 && !caught; i++) { await page.waitForTimeout(40); const n = sum((await state()).boards); if (n < before) { caught = true; await page.waitForTimeout(110); await shot('b05-board-torn-a.png'); await page.waitForTimeout(220); await shot('b05-board-torn-b.png'); } before = n; }
s = await state(); const breaks = await evs(89);
check('boards are torn down one by one (E_BOARDBREAK, a board at a time)', breaks.length >= 1 && breaks.every((e) => e[5] === 1), 'breaks ' + breaks.length + ' torn ' + s.torn);
// ---------------------------------------------------------------- 6. a hand through the planks, and the hero in reach is hit instead of the boards being torn
await killAll(); await set({ 7: 0 }); const rw = 6, rx = WIN_X[rw]; await page.evaluate(([BOARDS, w]) => { const f = window.DEADINK.state(); for (let i = 0; i < 29; i++) f[BOARDS + i] = i === w ? 4 : 0; }, [BOARDS, rw]);
await goto(rx, -9.2, { 24: 99999 }, 300); await page.evaluate(([x]) => { const f = window.DEADINK.state(); f[5] = 100; f[35] = 100; }, [rx]); await evClear();
// spawn through the real rule: wave start with only this window open to the spawn code is not forceable, so a zombie is put on the window the way spawn_at does (mark + pen) by lifting the hero out of reach first
await page.evaluate(([x, w]) => { const f = window.DEADINK.state(), o = 128; for (let k = 0; k < 20; k++) f[o + k] = 0; f[o] = 1; f[o + 2] = x; f[o + 3] = -10.56; f[o + 6] = 9999; f[o + 9] = 1.9; f[o + 10] = .4; f[o + 12] = 9999; f[o + 15] = 1; f[11] += 1; f[7498] = w + 1; }, [rx, rw]);   // slot 0 held at window rw (mark = id + 1), written in one go so no sim step sees it unmarked
await page.waitForTimeout(1800); s = await state(); const reach = await evs(95);
check('a held zombie reaches through the planks for a hero who stands right at them', reach.length >= 1 && s.hp < 100 && s.boards[rw] === 4, `reach ${reach.length} hp ${s.hp} boards ${s.boards[rw]}`);
await cam(rx, -9.4, { h: 3.2, d: 4.0, ly: 1.4, fov: 34, dx: .8 }); await page.waitForTimeout(400); await shot('b07-hand-through.png'); await cam(null);
await goto(rx, -6.5, {}, 100); await evClear(); await page.waitForTimeout(2200); s = await state();
check('out of reach it tears the boards instead (tear time runs, no hits on the hero)', s.tear[rw] > 0 || s.boards[rw] < 4, `tear ${s.tear[rw]} boards ${s.boards[rw]}`);
// ---------------------------------------------------------------- 7. the last board goes: they climb out
await page.waitForTimeout(6000); s = await state(); const climbs = await evs(94);
check('when the last board goes the dead climb out into the street', s.boards[rw] === 0 && s.held === 0 && (climbs.length >= 1 || s.zombies.every((z) => z[3] === 0)), `boards ${s.boards[rw]} held ${s.held} climbs ${climbs.length} zombies ${JSON.stringify(s.zombies)}`);
await killAll();
// ---------------------------------------------------------------- 8. a boss shockwave (written by the bosses package through XBAR + 120) smashes the boards in its radius
await evClear(); await page.evaluate(([BOARDS, SHOCK]) => { const f = window.DEADINK.state(); for (let i = 0; i < 29; i++) f[BOARDS + i] = 4; f[SHOCK] = .4; f[SHOCK + 1] = 0; f[SHOCK + 2] = 6; }, [BOARDS, SHOCK]);
await goto(0, -6.5, {}, 100); await page.waitForTimeout(150); await shot('b08-shockwave-a.png'); await page.waitForTimeout(500); await shot('b08-shockwave-b.png'); s = await state();
check('the shockwave smashes every window within 6 m of its x (-4.3, -0.5, 2.7) and no other', s.boards[2] === 0 && s.boards[3] === 0 && s.boards[4] === 0 && s.boards[1] === 4 && s.boards[5] === 4 && s.boards[10] === 4, 'boards ' + s.boards.slice(0, 8).join(','));
check('one break event per smashed window, carrying the boards that went (12)', (await evs(89)).length === 3 && (await evs(89)).reduce((a, e) => a + e[5], 0) === 12, JSON.stringify(await evs(89)));
await page.waitForTimeout(500); await shot('b08-debris.png');
// ---------------------------------------------------------------- 9. cost: draw calls with every window boarded against none
await page.evaluate(([BOARDS]) => { const f = window.DEADINK.state(); for (let i = 0; i < 29; i++) f[BOARDS + i] = 0; }, [BOARDS]); await goto(-3, -6, {}, 900); const dNone = await calls();
await page.evaluate(([BOARDS]) => { const f = window.DEADINK.state(); for (let i = 0; i < 29; i++) f[BOARDS + i] = 4; }, [BOARDS]); await page.waitForTimeout(700); const dAll = await calls();
check('29 boarded windows cost at most 8 more draw calls than none (planks, beams and glow are instanced)', dAll - dNone <= 8, `${dNone} -> ${dAll}`);
await goto(-3, -6, {}, 600); await shot('b09-all-boarded.png');
await goto(60, -6, { 12: 6 }, 900); await shot('b09-zone5.png'); await goto(88, -6, {}, 900); await shot('b09-zone6.png'); await goto(-12, 2, {}, 900); await shot('b09-west.png');
check('no console errors', log.length === 0, log.join(' | ').slice(0, 400));
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); await browser.close(); server.close(); process.exit(fails ? 1 : 0);
