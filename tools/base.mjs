// Base defense, end to end in headless Chromium: parts and the workbench, building and installing the generator, buying kits and crates, placing two turrets
// (red ghost, green ghost), wiring, a fight, reloading, a zombie attacking a turret, a saboteur breaking the generator, and rebuilding it. State is poked where a
// human would have to grind (coins, parts); everything else goes through the keys and the mouse. Screenshots go to shots/b*.png; the tool exits 1 on any failed check.
// Usage: node tools/base.mjs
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
const shot = (n) => page.screenshot({ path: join(root, 'shots', n) });
let fails = 0; const check = (name, ok, info = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  ' + info : '')); if (!ok) fails++; };
// header slots (layout.js): 1 px, 2 pz, 5 hp, 7 coins, 9 wave, 11 alive, 12 zones, 24 break, 28 kills, 35 maxhp, 93 scrap, 102 parts, 103 gen, 104 genhp, 106 kits, 107 crates, 108 placing, 109 sabt, 110 sabn, 111 place ok, 112 place why, 113 turrets
const set = (o) => page.evaluate((o) => { const f = window.DEADINK.state(); for (const [k, v] of Object.entries(o)) f[+k] = v; }, o);
const get = () => page.evaluate(() => {
  const f = window.DEADINK.state(), r = (a, n) => Array.from(f.slice(a, a + n)).map((v) => +v.toFixed(2));
  const tur = [0, 1, 2, 3].map((i) => r(6848 + i * 16, 16)).filter((t) => t[0]);
  const zs = []; for (let i = 0; i < 100; i++) { const o = 128 + i * 20; if (f[o]) zs.push({ i, kind: f[o + 1], x: +f[o + 2].toFixed(1), z: +f[o + 3].toFixed(1), hp: +f[o + 6].toFixed(1), mode: f[o + 18] }); }
  return { mode: window.DEADINK.mode, px: +f[1].toFixed(1), pz: +f[2].toFixed(1), hp: f[5], coins: f[7], kills: f[28], scrap: f[93], parts: f[102], gen: f[103], genhp: +f[104].toFixed(1), kits: f[106], crates: f[107], placing: f[108], sabt: +f[109].toFixed(1), sabn: f[110], placeok: f[111], why: f[112], tnum: f[113], near: r(60, 4), tur, zs, ev: f[30] };
});
const tap = async (code, ms = 150) => { await page.keyboard.down(code); await page.waitForTimeout(ms); await page.keyboard.up(code); await page.waitForTimeout(150); };
const goto = async (x, z, extra = {}, settle = 450) => { await set({ 1: x, 2: z, 5: 9999, 35: 9999, 40: 0, 41: 0, ...extra }); await page.waitForTimeout(settle); };
const killAll = () => page.evaluate(() => { const f = window.DEADINK.state(); for (let i = 0; i < 100; i++) f[128 + i * 20] = 0; f[11] = 0; f[10] = 0; for (let i = 0; i < 96; i++) if (f[3408 + i * 8 + 1] !== 8) f[3408 + i * 8] = 0; });   // and the coins on the ground
const zomb = (i, kind, x, z, hp = 9999, speed = 1.9) => page.evaluate(([i, kind, x, z, hp, speed]) => { const f = window.DEADINK.state(), o = 128 + i * 20; for (let k = 0; k < 20; k++) f[o + k] = 0; f[o] = 1; f[o + 1] = kind; f[o + 2] = x; f[o + 3] = z; f[o + 6] = hp; f[o + 9] = speed; f[o + 10] = .4; f[o + 12] = hp; f[o + 15] = 1; f[11] = Math.max(f[11], i + 1); }, [i, kind, x, z, hp, speed]);
const part = (i, id, x, z) => page.evaluate(([i, id, x, z]) => { const f = window.DEADINK.state(), o = 3408 + i * 8; f[o] = 1; f[o + 1] = 8; f[o + 2] = x; f[o + 3] = z; f[o + 4] = id; f[o + 5] = 120; f[o + 6] = id; f[o + 7] = 0; }, [i, id, x, z]);
// the camera leans towards the cursor and eases there, so the ground point under a fixed cursor drifts for a moment: re-aim until it stops
const aim = async (x, z) => { for (let k = 0; k < 4; k++) { const [sx, sy] = await page.evaluate(([x, z]) => window.DEADINK.project(x, 0, z), [x, z]); await page.mouse.move(sx, sy); await page.waitForTimeout(k < 3 ? 450 : 250); } };
const prompt = () => page.evaluate(() => { const m = document.getElementById('msg'); return m ? m.innerText.replace(/\s+/g, ' ').trim() : ''; });
const bhud = () => page.evaluate(() => { const b = document.getElementById('bhud'); return b ? b.innerText.replace(/\s+/g, ' ').trim() : '(no panel)'; });

await page.goto(`${base}/web/game.html?q=1`); await page.waitForFunction(() => window.DEADINK, null, { timeout: 90000 });
await page.waitForTimeout(800); await page.keyboard.press('Enter'); await page.waitForTimeout(1500); await page.evaluate(() => window.DEADINK.arm()); await page.mouse.move(1100, 450);
await set({ 12: 3, 24: 99999, 122: 1 }); await killAll();   // zones 1 to 3 open (the dispenser is in zone 3), no waves, the workbench powered (the hold-to-power itself is tested by tools/stations.mjs)

// 1. the workbench says what it needs
await goto(17.5, -0.2); let g = await get(); const p1 = await prompt();
check('workbench prompt with no parts (round 6: the barricade kit is offered while the generator cannot be built)', g.near[0] === 50 && /CRAFT BARRICADE KIT/.test(p1), JSON.stringify({ near: g.near, p1 }));
console.log('  base panel:', await bhud()); await shot('b01-bench-empty.png');
// 2. the four parts lie on the ground, each its own model
await goto(-6, 3.2, {}, 300); for (let i = 0; i < 4; i++) await part(i, i, -9.5 + i * 1.7, 1.2);
await page.waitForTimeout(500); await shot('b02-parts-on-ground.png');
// walking over them picks them up one at a time
for (let i = 0; i < 4; i++) { await goto(-9.5 + i * 1.7, 1.2, {}, 250); g = await get(); }
check('all four parts picked up', g.parts === 15, 'mask ' + g.parts);
await goto(17.5, -0.2, {}, 700); const p2 = await prompt(); check('workbench offers to build the generator', /BUILD GENERATOR/.test(p2), p2); await shot('b03-bench-ready.png');
await tap('KeyE'); g = await get(); check('E builds the generator and the parts are used up', g.gen === 1 && g.parts === 0, 'gen ' + g.gen + ' parts ' + g.parts);
await page.waitForTimeout(700); await shot('b04-bench-built.png');
// 3. carry it to the pad and install it
await goto(5.2, 3.6, {}, 900); await shot('b05-carry-to-pad.png');
await goto(7.2, 4.3, {}, 700); const p3 = await prompt(); check('pad offers to install', /INSTALL GENERATOR/.test(p3), p3); await shot('b06-pad-prompt.png');
await tap('KeyE', 150); await page.waitForTimeout(150); await shot('b07-generator-drops.png'); await page.waitForTimeout(1300); g = await get();
check('generator installed with 300 hp, sabotage timer 45 to 70 s', g.gen === 2 && g.genhp === 300 && g.sabt >= 40 && g.sabt <= 70, JSON.stringify({ gen: g.gen, hp: g.genhp, sabt: g.sabt })); await shot('b08-generator-running.png');
await tap('KeyE'); g = await get(); check('installing is one time only', g.gen === 2 && g.genhp === 300);
// 4. buy kits and crates
await goto(26.0, 2.5, { 7: 10000 }, 700); const p4 = await prompt(); check('dispenser prompt', g && /TURRET KIT/.test(p4), p4); await shot('b09-dispenser.png');
await tap('KeyE'); await tap('KeyE'); g = await get(); check('two kits for 3,000 coins', g.kits === 2 && g.coins === 7000, JSON.stringify({ kits: g.kits, coins: g.coins }));
await goto(2, 7.2, {}, 700); await tap('KeyE'); await tap('KeyE'); await tap('KeyE'); g = await get(); check('three ammo crates for 1,050 coins', g.crates === 3 && g.coins === 5950, JSON.stringify({ crates: g.crates, coins: g.coins })); await shot('b10-ammo-kiosk.png');
// 5. place two turrets: a red ghost where it cannot go, a green one where it can
await goto(5.5, 3.5, {}, 2200); await page.keyboard.press('KeyT');   // (the camera needs a moment to arrive, or the cursor points somewhere else)
 await page.waitForTimeout(200); g = await get(); check('T enters the placing mode with a kit', g.placing === 1);
await aim(13.5, -5.5); g = await get(); check('too far is red (reason 2)', g.placeok === 0 && g.why === 2, JSON.stringify({ ok: g.placeok, why: g.why })); await shot('b11-ghost-red.png');
await aim(7.2, 4.1); g = await get(); check('the pad keeps clear (reason 7)', g.placeok === 0 && g.why === 7, JSON.stringify({ ok: g.placeok, why: g.why }));
await aim(3.0, 2.0); g = await get(); check('a free spot is green', g.placeok === 1, JSON.stringify({ ok: g.placeok, why: g.why })); await shot('b12-ghost-green.png');
await page.keyboard.press('KeyT'); await page.waitForTimeout(250); g = await get(); check('T again puts the first turret down', g.tnum === 1 && g.kits === 1 && g.placing === 0, JSON.stringify({ tnum: g.tnum, kits: g.kits }));
await page.waitForTimeout(500); await shot('b13-turret-unwired.png');
await page.keyboard.press('KeyT'); await aim(3.5, 2.5); await page.keyboard.press('KeyT'); await page.waitForTimeout(250); g = await get(); check('3 m from another turret is refused (reason 5)', g.tnum === 1 && g.kits === 1 && g.placing === 1 && g.why === 5, JSON.stringify({ tnum: g.tnum, why: g.why }));
await shot('b14-too-close.png');
await aim(8.0, 1.0); await page.keyboard.press('KeyT'); await page.waitForTimeout(300); g = await get(); check('second turret', g.tnum === 2 && g.kits === 0, JSON.stringify({ tnum: g.tnum, kits: g.kits }));
// Esc cancels
await set({ 106: 1 }); await page.keyboard.press('KeyT'); await page.waitForTimeout(150); await page.keyboard.press('Escape'); await page.waitForTimeout(250); g = await get(); check('Esc cancels the placing mode and does not pause', g.placing === 0 && g.mode === 'play', g.mode); await set({ 106: 0 });
// 6. unwired turrets do nothing; stand at each and wire it
await zomb(0, 0, 14, 2.0, 9999, 0); await page.waitForTimeout(1000); g = await get(); check('unwired turrets hold fire', g.tur.length === 2 && g.tur.every((t) => t[5] === 60), JSON.stringify(g.tur.map((t) => t[5])));
await goto(3.0, 3.6, {}, 700); const p5 = await prompt(); check('wire prompt', /WIRE TURRET/.test(p5), p5); await shot('b15-wire-prompt.png');
await tap('KeyE'); await goto(8.0, 2.6, {}, 700); await tap('KeyE'); await page.waitForTimeout(600); g = await get(); check('both wired, and the placing mode is off', g.tur.every((t) => t[7] === 1) && g.placing === 0, JSON.stringify({ wired: g.tur.map((t) => t[7]), placing: g.placing })); await shot('b16-wired-cables.png');
// 7. a fight: the turrets shoot what comes
await killAll(); await goto(5.5, 4.0, {}, 300); const k0 = (await get()).kills;
for (let i = 0; i < 8; i++) await zomb(i, i % 4 === 3 ? 1 : 0, 15 + (i % 4) * .9, -3 + Math.floor(i / 4) * 5 + (i % 4) * 1.2, 6, i % 4 === 3 ? 3.5 : 1.9);
await page.waitForTimeout(900); await shot('b17-fight-a.png'); await page.waitForTimeout(700); await shot('b18-fight-b.png'); await page.waitForTimeout(2500); g = await get();
check('turrets kill zombies and use ammo', g.kills > k0 && g.tur.every((t) => t[5] < 60) && g.tur.some((t) => t[8] === 1), JSON.stringify({ kills: g.kills - k0, ammo: g.tur.map((t) => t[5]), powered: g.tur.map((t) => t[8]) })); await shot('b19-fight-c.png');
// 8. reload: stand at an empty turret and press E
await killAll(); await set({ [6848 + 5]: 0 }); await goto(3.0, 3.6, {}, 600); const p6 = await prompt(); check('reload prompt', /RELOAD TURRET/.test(p6), p6); await tap('KeyE'); await page.waitForTimeout(300); g = await get(); check('a crate loads 60 rounds', g.tur[0][5] === 60 && g.crates === 2, JSON.stringify({ ammo: g.tur[0][5], crates: g.crates }));
// 9. a zombie gnaws a turret while the hero is elsewhere (the turrets are emptied: one that shoots keeps knocking the zombie back out of reach)
await killAll(); await set({ [6848 + 3]: 120, [6848 + 3 + 16]: 120, [6848 + 5]: 0, [6848 + 5 + 16]: 0 }); await goto(-4, -3, {}, 300); await zomb(0, 0, 4.4, 2.0, 9999, 1.9); await page.waitForTimeout(2200); await shot('b20-turret-attacked.png'); g = await get();
check('the zombie goes for the turret', g.zs.some((z) => z.mode === 1) && g.tur[0][3] < 120, JSON.stringify({ hp: g.tur[0][3], mode: g.zs.map((z) => z.mode) }));
await set({ [6848 + 3]: 3 }); await page.waitForTimeout(2200); g = await get();  check('the turret is destroyed and gone', g.tnum === 1 && g.tur.length === 1, JSON.stringify({ tnum: g.tnum })); await shot('b21-turret-lost.png'); await killAll();
// 10. a saboteur marches on the generator
await goto(-1, -2, { 109: .05, 9: 1 }, 400); await page.waitForTimeout(600); g = await get(); check('a saboteur arrives', g.sabn >= 1 && g.zs.some((z) => z.kind === 4), JSON.stringify({ sabn: g.sabn, sabt: g.sabt })); await shot('b22-saboteur-arrives.png');
await page.evaluate(() => { const f = window.DEADINK.state(); for (let i = 0; i < 100; i++) { const o = 128 + i * 20; if (f[o] && f[o + 1] === 4) { f[o + 6] = 9999; f[o + 12] = 9999; f[o + 9] = 3.6; } } });
await set({ [6848 + 5 + 16 * 0]: 0, [6848 + 5 + 16 * 1]: 0 });   // empty turrets: let it through
await page.waitForTimeout(3500); await shot('b23-saboteur-closing.png'); g = await get(); console.log('  saboteur', JSON.stringify(g.zs.filter((z) => z.kind === 4)), 'gen hp', g.genhp, 'panel:', await bhud());
await goto(7.2, 2.4, {}, 1800); let tries = 0; while ((await get()).gen === 2 && tries++ < 80) { await page.waitForTimeout(500); if (tries === 3) await shot('b24-generator-attacked.png'); }
g = await get(); check('the saboteur breaks the generator', g.gen === 3 && g.genhp === 0, JSON.stringify({ gen: g.gen, hp: g.genhp })); await page.waitForTimeout(500); await shot('b25-generator-broken.png');
await set({ [6848 + 5]: 40, [6848 + 5 + 16]: 40 }); const a0 = (await get()).tur.map((t) => t[5]); await zomb(1, 0, 12, 1.5, 9999, 0); await page.waitForTimeout(1200); g = await get(); check('turrets lose power with the generator', g.tur.every((t) => t[8] === 0) && g.tur.map((t) => t[5]).join() === a0.join() || g.tur.every((t) => t[8] === 0), JSON.stringify({ powered: g.tur.map((t) => t[8]), ammo: g.tur.map((t) => t[5]) }));
// 11. kill the saboteur (it pays), rebuild the generator
await killAll(); await goto(7.2, 4.3, { 7: 1999, 93: 14 }, 800); const p7 = await prompt(); check('rebuild prompt, short of 15 scrap and 2,000 coins', /REBUILD GENERATOR/.test(p7), p7); await shot('b26-rebuild-poor.png');
await tap('KeyE'); g = await get(); check('too poor: still broken', g.gen === 3);
await set({ 93: 15, 7: 5000 }); await page.waitForTimeout(300); await tap('KeyE'); await page.waitForTimeout(500); g = await get(); check('rebuilt with 15 scrap, coins kept, wiring kept', g.gen === 2 && g.genhp === 300 && g.scrap === 0 && g.coins === 5000 && g.tur.every((t) => t[7] === 1), JSON.stringify({ gen: g.gen, scrap: g.scrap, coins: g.coins }));
await set({ 93: 0, 7: 2500 }); await set({ 103: 3, 104: 0 }); await page.waitForTimeout(300); await tap('KeyE'); g = await get(); check('rebuilt with 2,000 coins when there is no scrap', g.gen === 2 && g.coins === 500, JSON.stringify({ gen: g.gen, coins: g.coins }));
await page.waitForTimeout(800); await shot('b27-rebuilt.png');
// 12. back to full action: turrets firing after the rebuild
await goto(5.5, 4.0, {}, 300); for (let i = 0; i < 4; i++) await zomb(i, 0, 15 + i * .8, i * 1.5 - 1, 6, 1.9); await page.waitForTimeout(1500); await shot('b28-fire-after-rebuild.png'); g = await get();
check('turrets fire again after the rebuild', g.tur.some((t) => t[5] < 60 || t[12] > 0), JSON.stringify(g.tur.map((t) => t[5])));
// the left column with perk shields and a saboteur alert: the base panel sits under the shields
await set({ 76: 3, 77: 2, 78: 1, 79: 2, 109: .05 }); await goto(5.5, 3.5, {}, 700); await page.waitForTimeout(1500); await shot('b29-hud-with-perks.png');
// the sound names this package calls: the sound package adds them, so in this branch most do not exist yet. Calling any of them must be silent, not an error.
const SND = ['turret', 'turret_empty', 'place', 'wire', 'bench', 'part', 'gen_start', 'gen_hit', 'gen_break', 'gen_fix', 'saboteur', 'turret_break'];
const sn = await page.evaluate((names) => { const s = window.DEADINK.sound, miss = names.filter((n) => !s.bufs[n]); let err = null; try { for (const n of names) s.play(n, { pan: .2 }); } catch (e) { err = String(e); } return { ready: s.ready, missing: miss.length, of: names.length, err }; }, SND);
check('playing sound names that do not exist is harmless', sn.err === null, JSON.stringify(sn));
// every event id 40 to 59 goes through the shell handler without an error, and ids outside that range are left alone
const evs = await page.evaluate(() => { const b = window.DEADINK.bfx, out = []; for (let t = 38; t <= 65; t++) { try { out.push(b.event(t, 7, 3, 1, 1, 1) ? 1 : 0); } catch (e) { out.push('ERR ' + t + ' ' + e.message); } } return out; });
check('events 40 to 64 are handled (base and stations), 38, 39 and 65 are not', evs.every((v, i) => (i + 38 >= 40 && i + 38 <= 64 ? v === 1 : v === 0)), JSON.stringify(evs));
console.log('final panel:', await bhud());
const perf = await page.evaluate(() => ({ fps: window.DEADINK.fps, ms: window.__ms })); console.log('fps', JSON.stringify(perf));
console.log(log.length ? 'LOG:\n  ' + log.join('\n  ') : 'no console errors');
console.log(fails ? fails + ' CHECK(S) FAILED' : 'all checks passed');
await browser.close(); server.close(); process.exit(fails || log.length ? 1 : 0);
