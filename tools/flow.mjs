// Drives a whole run by poking the Blood state: the five gates (six zones), perk machines, wall guns, Pack-a-Punch, slots, boss wave 5, pause, death, retry.
// Screenshots go to shots/f*.png. Usage: node tools/flow.mjs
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
const set = (o) => page.evaluate((o) => { const f = window.DEADINK.state(); for (const [k, v] of Object.entries(o)) f[+k] = v; }, o);
const get = () => page.evaluate(() => { const f = window.DEADINK.state(); const r = (a, n) => Array.from(f.slice(a, a + n)).map((v) => +v.toFixed(2)); return { mode: window.DEADINK.mode, wave: f[9], alive: f[11], hp: +f[5].toFixed(0), maxhp: f[35], coins: f[7], gun: f[13], slot: f[36], slotG: r(64, 3), slotA: r(67, 3), slotP: r(73, 3), pap: f[29], perks: r(76, 4), zones: f[12], near: r(60, 4), boss: [f[32], f[33], f[84], f[88]], tele: f[92], px: +f[1].toFixed(1), pz: +f[2].toFixed(1) }; });
const tap = async (code, ms = 140) => { await page.keyboard.down(code); await page.waitForTimeout(ms); await page.keyboard.up(code); await page.waitForTimeout(120); };
const goto = async (x, z, coins, settle = 350) => { await set({ 1: x, 2: z, 7: coins, 5: 100, 40: 0, 41: 0 }); await page.waitForTimeout(settle); };
const killAll = () => page.evaluate(() => { const f = window.DEADINK.state(); for (let i = 0; i < 100; i++) f[128 + i * 20] = 0; f[11] = 0; f[10] = 0; });
await page.goto(`${base}/web/game.html?q=1`); await page.waitForFunction(() => window.DEADINK, null, { timeout: 90000 });
await page.waitForTimeout(800); await page.keyboard.press('Enter'); await page.waitForTimeout(1500); await page.evaluate(() => window.DEADINK.arm());
await page.mouse.move(1100, 450);
await set({ 117: 1, 118: 1, 119: 1, 120: 1, 121: 1, 122: 1, 7567: 1, 7568: 1 });   // (7567 and 7568: the Bandolier and Mule Kick machines, round 6)   // the machines start dead (hold E to power them, tools/stations.mjs tests that): here they are powered so that the buying can be tested
// 1. first gate
await set({ 7: 600, 1: -3.2, 2: 0 }); await page.waitForTimeout(500); console.log('gate1', JSON.stringify(await get())); await shot('f1-gate.png');
// 1b. gates 2 and 3 by walking in with coins (the hero is clamped to the unlocked zones, so this comes first)
await goto(19.0, 0, 1300); await page.waitForTimeout(1500); console.log('gate2', JSON.stringify({ zones: (await get()).zones }));
await goto(34.4, 0, 2300); await page.waitForTimeout(1500); console.log('gate3', JSON.stringify({ zones: (await get()).zones }));
// 1c. gates 4 and 5 (the freight yard and the foundry): too few coins leave them shut and take nothing, the price opens them
await goto(47.6, 0, 3199); await page.waitForTimeout(600); const g4a = await get(); console.log('gate4 with 3199 coins', JSON.stringify({ zones: g4a.zones, coins: g4a.coins, px: g4a.px })); await shot('f1c-gate4-shut.png');
await goto(47.6, 0, 3300); await page.waitForTimeout(1800); const g4b = await get(); console.log('gate4', JSON.stringify({ zones: g4b.zones, coins: g4b.coins })); await shot('f1d-gate4-open.png');
await goto(72.4, 0, 4499); await page.waitForTimeout(600); const g5a = await get(); console.log('gate5 with 4499 coins', JSON.stringify({ zones: g5a.zones, coins: g5a.coins, px: g5a.px }));
await goto(72.4, 0, 4600); await page.waitForTimeout(1800); const g5b = await get(); console.log('gate5', JSON.stringify({ zones: g5b.zones, coins: g5b.coins })); await shot('f1e-gate5-open.png');
if (g4a.zones !== 4 || g4b.zones !== 5 || g5a.zones !== 5 || g5b.zones !== 6) log.push('GATES WRONG: ' + JSON.stringify([g4a.zones, g4b.zones, g5a.zones, g5b.zones]));
// 2. perk machine: walk to FIRE RATE, buy four levels, check price steps
await killAll(); await goto(18.4, -8.9, 9000, 1800); console.log('near FIRE RATE', JSON.stringify((await get()).near)); await shot('f2-machine.png');
for (let i = 0; i < 5; i++) { const c0 = (await get()).coins; await tap('KeyE'); const g = await get(); console.log(' E ->', 'perk0=' + g.perks[0], 'cost=' + (c0 - g.coins)); }
await shot('f2b-perk-maxed.png');
// 3. Juggernog raises max hp
await goto(-17.6, -8.9, 9000); await tap('KeyE'); await tap('KeyE'); const jg = await get(); console.log('juggernog', jg.perks, 'maxhp', jg.maxhp);
await goto(-15.2, -8.9, 9000); await tap('KeyE'); await goto(32.65, -8.9, 9000); await tap('KeyE'); console.log('perks', JSON.stringify((await get()).perks));
// 3b. round 6: Mule Kick (1,500 then 4,000 coins, two levels) opens the second and third gun slot; Bandolier (four levels) makes every magazine bigger
const lv = (i) => page.evaluate((i) => window.DEADINK.state()[i], i);
await goto(1.4, -5.1, 9000, 1500); console.log('near MULE KICK', JSON.stringify((await get()).near)); await shot('f2c-mule.png');
for (let i = 0; i < 3; i++) { const c0 = (await get()).coins; await tap('KeyE'); console.log(' E -> mule=' + await lv(7560), 'cost=' + (c0 - (await get()).coins)); }
await goto(42.3, -8.9, 9000, 1500); console.log('near BANDOLIER', JSON.stringify((await get()).near)); await shot('f2d-bandolier.png');
for (let i = 0; i < 5; i++) { const c0 = (await get()).coins; await tap('KeyE'); console.log(' E -> bandolier=' + await lv(7559), 'cost=' + (c0 - (await get()).coins), 'pistol mag', (await get()).slotA[0]); }
// 4. wall guns: SMG, shotgun, rifle, then buy the SMG again (half price ammo)
await goto(-9.35, -9.38, 3000, 1800); console.log('near SMG', JSON.stringify((await get()).near)); await shot('f3-wall-smg.png'); await tap('KeyE'); console.log('after smg', JSON.stringify(await get()));
await goto(4.65, -9.38, 3000, 1500); await shot('f3b-wall-shotgun.png'); await tap('KeyE'); await goto(11.65, -9.38, 3000, 1200); await shot('f3c-revolver.png'); await tap('KeyE'); await goto(25.65, -9.38, 3000); await tap('KeyE'); await goto(95.65, -9.38, 5000, 1500); await shot('f3d-raygun.png'); await tap('KeyE'); console.log('raygun slotG', JSON.stringify((await get()).slotG)); const wg = await get(); console.log('after rifle', JSON.stringify({ slotG: wg.slotG, slotA: wg.slotA, coins: wg.coins }));
await goto(-9.35, -9.38, 3000); const c0 = (await get()).coins; await tap('KeyE'); console.log('smg again cost', c0 - (await get()).coins);
// 5. slot switch with 1, 2, 3, Q
for (const k of ['Digit1', 'Digit2', 'Digit3', 'KeyQ']) { await tap(k); const g = await get(); console.log('switch', k, 'slot', g.slot, 'gun', g.gun); }
await shot('f4-slots.png');
// 6. Pack-a-Punch: three levels (2500, 5000, 10000 coins), the fourth press finds it maxed (near flag 4) and costs nothing
await goto(39.6, -8.7, 20000, 1800); console.log('near PAP', JSON.stringify((await get()).near)); await shot('f5-pap.png');
for (let i = 0; i < 4; i++) { const c = (await get()).coins; await tap('KeyE'); const g = await get(); console.log(' PAP ->', 'level=' + g.pap, 'cost=' + (c - g.coins), 'ammo', g.slotA[g.slot], 'near flag', g.near[3]); }
// 8. boss wave 5: kill everything, jump to wave 4, let wave 5 start
await goto(-8, 0, 500); await killAll(); await set({ 9: 4, 24: 0.05 }); await page.mouse.down(); await page.waitForTimeout(4200); await shot('f6-boss.png'); console.log('boss', JSON.stringify(await get()));
await page.evaluate(() => { const f = window.DEADINK.state(); const o = 128 + (f[87] | 0) * 20; f[o + 2] = f[1] + 9; f[o + 3] = f[2] + 2; });
for (let i = 0; i < 6; i++) { await set({ 5: 200 }); await page.waitForTimeout(1500); if (i === 2) await shot('f6b-boss.png'); }
console.log('boss later', JSON.stringify(await get())); await page.mouse.up();
// 9. pause
await page.keyboard.down('Tab'); await page.waitForTimeout(400); await shot('f7b-tab.png'); await page.keyboard.up('Tab'); await page.keyboard.press('Escape'); await page.waitForTimeout(400); await shot('f7-pause.png'); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
// 10. die and retry
await set({ 5: 1 }); await page.evaluate(() => { const f = window.DEADINK.state(); f[11] = 5; }); await page.waitForTimeout(7000); console.log('death', JSON.stringify(await get())); await shot('f8-over.png');
await page.keyboard.press('Enter'); await page.waitForTimeout(1500); console.log('retry', JSON.stringify(await get()));
console.log(log.length ? 'LOG:\n  ' + log.join('\n  ') : 'no console errors');
await browser.close(); server.close();
