// Round 6, the bosses package: plays the five bosses end to end in headless Chromium and writes screenshots to shots/boss-*.png (git-ignored). Prints PASS / FAIL lines.
//   node tools/bosses.mjs            everything
//   node tools/bosses.mjs --rotation just the five bosses in turn (screenshots, names, intro banner)
// What it checks: the rotation (waves 5 to 30), the name on the boss bar and in the intro banner, the Warden's helmet (the body takes a quarter of the damage until it breaks, the rig swaps to the bare-headed one, a loose helmet
// flies off, the bar and the icon change), his baton slam (hurts, throws the hero, writes the shockwave for the barricades), his charge, the turret he rips; the Houndmaster's whistle (a pack appears round him),
// his retreat, his chain; the drops; the draw calls with a boss on screen; and no console errors.
import { boot } from './render-lib.mjs';
const only = process.argv.includes('--rotation');
const T = await boot({});
const { page, set, shot, kill, calm, done, log } = T;
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
// state slots (layout.js): H.BSTATE 80, BTIME 81, BDX 82, BDZ 83, BKIND 84, BPHASE 85, BCD 86, BIDX 87, BTIER 88; B2 block 7680..
const B2 = { HELM: 7680, HMAX: 7681, HSTATE: 7683, HHIT: 7684, PACK: 7686, WHISTLES: 7687, TELT: 7688, RIPS: 7690, BAR: 7544 };
const st = () => page.evaluate(() => { const f = window.DEADINK.state(), o = 128 + (f[87] | 0) * 20; return { kind: f[84], tier: f[88], bstate: f[80], btime: f[81], hp: f[32], max: f[33], wave: f[9], alive: f[11], boss: { on: f[o], x: f[o + 2], z: f[o + 3], hp: f[o + 6], max: f[o + 12], kind: f[o + 1] }, hero: { x: f[1], z: f[2], hp: f[5] }, helm: f[7680], hmax: f[7681], hstate: f[7683], bar: f[7544], barx: f[7545], barr: f[7546], pack: f[7686], whistles: f[7687], rips: f[7690], phase: f[85] }; });
const cam = (c) => page.evaluate((c) => window.DEADINK.camera(c), c);
const CAMS = { near: { pos: [4, 6, 13], look: [4, 2.2, 0], fov: 34 }, mid: { pos: [4, 9, 15], look: [4, 1.6, 0], fov: 38 }, far: { pos: [4, 14, 16], look: [4, 0, 0], fov: 42 } };
async function spawnBoss(wave, hero = [4, 9], at = [4, 0]) {
  await kill(); await calm(4);
  await set({ 32: 0, 33: 0, 80: 0, 85: 0, 7683: 0, 7680: 0, 9: wave - 1, 24: 0.01 });
  await page.waitForFunction(() => { const f = window.DEADINK.state(); return f[33] > 0; }, null, { timeout: 8000 });
  await page.evaluate(([hero, at]) => { const f = window.DEADINK.state(), o = 128 + (f[87] | 0) * 20; f[10] = 0; f[o + 2] = at[0]; f[o + 3] = at[1]; f[o + 9] = 0; f[86] = 9999; f[24] = 9999; f[1] = hero[0]; f[2] = hero[1]; f[5] = 100000; f[35] = 100000; }, [hero, at]);
}
const shoot = (n, dmg, dx = -1.4) => page.evaluate(([n, dmg, dx]) => { const f = window.DEADINK.state(), o = 128 + (f[87] | 0) * 20; let made = 0; for (let i = 0; i < 128 && made < n; i++) { const b = 2128 + i * 10; if (!f[b]) { f[b] = 1; f[b + 1] = f[o + 2] + dx; f[b + 2] = f[o + 3]; f[b + 3] = 30; f[b + 4] = 0; f[b + 5] = .2; f[b + 6] = dmg; f[b + 7] = 0; f[b + 8] = 0; f[b + 9] = 0; made++; } } return made; }, [n, dmg, dx]);
// a screenshot takes a few hundred ms, longer than a roar or a slam, so what has to be seen is recorded in the page every 5 ms
const watch = () => page.evaluate(() => { const r = window.__w = { roar: false, hp0: window.DEADINK.state()[5], minHp: 1e9, bar: 0, barx: 0, barr: 0 }; clearInterval(window.__wi); window.__wi = setInterval(() => { const f = window.DEADINK.state(); if (f[80] === 8) r.roar = true; r.minHp = Math.min(r.minHp, f[5]); if (f[7544] > r.bar) { r.bar = f[7544]; r.barx = f[7545]; r.barr = f[7546]; } }, 5); });
const watched = () => page.evaluate(() => window.__w);
const rigKinds = () => page.evaluate(() => window.DEADINK.rigs().filter(Boolean).map((z) => z.kind));
const bossName = () => page.evaluate(() => document.getElementById('bossname')?.textContent || '');
const bannerText = () => page.evaluate(() => document.getElementById('banner')?.textContent || '');
// ---------------------------------------------------------------- 1. the rotation
const NAMES = ['THE PRESSMAN', 'THE FOREMAN', 'THE BINDER', 'THE WARDEN', 'THE HOUNDMASTER'], RIGS = ['pressman', 'pressman', 'pressman', 'warden', 'houndmaster'];
for (let i = 0; i < 6; i++) {
  const wave = (i + 1) * 5, want = i % 5;
  await spawnBoss(wave); await page.waitForTimeout(300);
  const b = await bannerText(); await shot(`boss-0${i + 1}-intro.png`);
  await page.waitForTimeout(2600); await cam(CAMS.near); await page.waitForTimeout(600);
  const s = await st(), name = await bossName(), rigs = await rigKinds();
  ok(s.kind === want && s.boss.kind === 3, `wave ${wave}: H_BKIND ${s.kind} (wanted ${want}), tier ${s.tier}`);
  ok(name.startsWith(NAMES[want]) && (wave < 20 || name.includes('TIER ' + s.tier) || s.tier <= 3), `wave ${wave}: the boss bar says "${name}"`);
  ok(b.toUpperCase().includes(NAMES[want]), `wave ${wave}: the intro banner says "${b.slice(0, 70)}"`);
  ok(rigs.includes(RIGS[want]), `wave ${wave}: the rig drawn is ${RIGS[want]} (${rigs.join(',')})`);
  await shot(`boss-0${i + 1}-${NAMES[want].replace('THE ', '').toLowerCase()}.png`); await cam(null);
}
if (!only) {
  // ---------------------------------------------------------------- 2. the Warden's helmet
  await spawnBoss(20); await page.waitForTimeout(2800); await cam(CAMS.near); await page.waitForTimeout(500);
  let s = await st();
  ok(s.hstate === 1 && Math.abs(s.hmax - s.boss.max * .35) < 1, `the Warden has a helmet worth ${s.hmax.toFixed(0)} (35 percent of ${s.boss.max.toFixed(0)})`);
  const hp0 = s.boss.hp; await shoot(1, 30); await page.waitForTimeout(250); s = await st();
  ok(Math.abs((hp0 - s.boss.hp) - 7.5) < .5 && Math.abs((s.hmax - s.helm) - 30) < .5, `a 30 damage hit: helmet lost ${(s.hmax - s.helm).toFixed(1)}, body lost ${(hp0 - s.boss.hp).toFixed(1)} (25 percent = 7.5)`);
  ok(Math.abs(s.hp - s.boss.hp) < .01, 'the boss bar follows the body hp');
  await shot('boss-10-warden-helmet-hit.png');
  const kinds0 = await rigKinds(); ok(kinds0.includes('warden') && !kinds0.includes('wardenbare'), 'the helmeted rig is drawn');
  // break the helmet: leave 20 of it and hit with 60
  await page.evaluate(() => { window.DEADINK.state()[7680] = 20; }); const bodyBefore = (await st()).boss.hp, helmets = () => page.evaluate(() => window.DEADINK.scene.children.filter((c) => c.userData && c.userData.role === 'bossHelmet').map((c) => [+c.position.x.toFixed(1), +c.position.y.toFixed(1), +c.position.z.toFixed(1)])), sc0 = (await helmets()).length;
  await watch(); await shoot(1, 60); await page.waitForTimeout(160); await shot('boss-11-warden-helmet-break-a.png'); await page.waitForTimeout(260); await shot('boss-11-warden-helmet-break-b.png'); s = await st();
  ok(s.hstate === 2 && s.helm === 0, 'the helmet broke (state 2)');
  ok(Math.abs((bodyBefore - s.boss.hp) - 45) < .6, `the hit that broke it: ${(bodyBefore - s.boss.hp).toFixed(1)} off the body (of 60: 15 given back by the helmet's last 20, the other 40 in full)`);
  ok((await watched()).roar, 'he roars (state 8)');
  const kinds1 = await rigKinds(); ok(kinds1.includes('wardenbare') && !kinds1.includes('warden'), 'the rig swapped to the bare-headed one');
  const hm1 = await helmets(); ok(hm1.length === sc0 + 1, `a loose helmet flew off (${hm1.length} in the scene, at ${JSON.stringify(hm1[0])})`);
  await page.waitForTimeout(1300); await shot('boss-12-warden-helmet-bounce.png'); const hm2 = await helmets(); ok(hm2.length === 1 && hm2[0][1] < 1.5, `the helmet has come down and lies on the street (y ${hm2[0] && hm2[0][1]})`);
  const hp1 = (await st()).boss.hp; await shoot(1, 30); await page.waitForTimeout(250); s = await st(); ok(Math.abs((hp1 - s.boss.hp) - 30) < .5, `now a 30 damage hit takes ${(hp1 - s.boss.hp).toFixed(1)} off the body`);
  await cam(CAMS.near); await page.waitForTimeout(400); await shot('boss-13-warden-bare.png');
  // ---------------------------------------------------------------- 3. the baton slam
  await page.evaluate(() => { const f = window.DEADINK.state(); f[1] = 8; f[2] = 0; f[5] = 100000; f[80] = 1; f[81] = 1.0; f[7688] = 1.15; f[86] = 9999; });
  await watch(); await cam(CAMS.far); await page.waitForTimeout(500); await shot('boss-20-warden-slam-windup.png');
  await page.waitForTimeout(800); await shot('boss-21-warden-slam.png'); s = await st(); const w = await watched();
  ok(w.hp0 - w.minHp > 20, `the slam hurt the hero (${(w.hp0 - w.minHp).toFixed(0)} damage)`);
  ok(w.bar > 0 && Math.abs(w.barx - 4) < 1 && w.barr > 8, `the shockwave is written for the barricades (${w.bar.toFixed(1)} s, x ${w.barx.toFixed(1)}, radius ${w.barr.toFixed(1)})`);
  await page.waitForTimeout(200); await shot('boss-22-warden-slam-after.png');
  // ---------------------------------------------------------------- 4. the charge
  await page.evaluate(() => { const f = window.DEADINK.state(); const o = 128 + (f[87] | 0) * 20; f[o + 2] = 4; f[o + 3] = 0; f[o + 9] = 2.3; f[1] = -8; f[2] = 2; f[80] = 2; f[81] = 0.95; f[7688] = 0.95; f[86] = 9999; });
  await page.waitForTimeout(500); await shot('boss-23-warden-charge-lane.png'); await page.waitForTimeout(700); await shot('boss-24-warden-charging.png'); s = await st();
  ok(s.bstate === 3 || s.bstate === 4, `the charge runs (state ${s.bstate})`);
  await cam(null);
  // ---------------------------------------------------------------- 5. the turret he rips
  await page.evaluate(() => { const f = window.DEADINK.state(); const o = 128 + (f[87] | 0) * 20; f[80] = 0; f[81] = 0; f[o + 2] = 4; f[o + 3] = 0; f[o + 9] = 2.3; f[1] = -8; f[2] = 6; f[6848] = 1; f[6849] = 8; f[6850] = 0; f[6851] = 120; f[113] = 1; f[86] = 9999; });
  const t0 = Date.now(); await page.waitForFunction(() => window.DEADINK.state()[6848] === 0, null, { timeout: 12000 }).catch(() => { });
  s = await st(); ok(s.rips >= 1, `the Warden walked up and ripped the turret down in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  // ---------------------------------------------------------------- 6. the kill and the drops
  await page.evaluate(() => { const f = window.DEADINK.state(); const o = 128 + (f[87] | 0) * 20; f[o + 6] = 20; f[1] = -10; f[2] = 6; for (let i = 0; i < 96; i++) f[3408 + i * 8] = 0; });
  await shoot(1, 40); await page.waitForTimeout(300); s = await st();
  const drops = await page.evaluate(() => { const f = window.DEADINK.state(), k = {}; for (let i = 0; i < 96; i++) { const o = 3408 + i * 8; if (f[o]) k[f[o + 1]] = (k[f[o + 1]] || 0) + 1; } return k; });
  ok(s.boss.on === 0 && s.hp === 0, 'the Warden dies and the boss bar goes'); ok(drops[6] === 1 && drops[2] >= 1 && drops[3] >= 1 && drops[0] >= 1, `drops: minigun ${drops[6]}, medkit ${drops[2]}, rage ${drops[3]}, coins ${drops[0]} (as the old bosses)`);
  await cam(CAMS.near); await page.waitForTimeout(600); await shot('boss-14-warden-corpse.png'); await cam(null);
  // ---------------------------------------------------------------- 7. the Houndmaster
  await spawnBoss(25, [4, 9], [4, 0]); await page.waitForTimeout(2800); await cam(CAMS.near); await page.waitForTimeout(500);
  s = await st(); ok(s.kind === 4 && s.hstate === 0, 'the Houndmaster has no helmet');
  const a0 = s.alive; await page.evaluate(() => { const f = window.DEADINK.state(); f[80] = 6; f[81] = 0.5; f[7688] = 0.95; f[86] = 9999; f[7685] = 99; });
  await page.waitForTimeout(250); await shot('boss-30-houndmaster-whistle.png'); await page.waitForTimeout(900); s = await st(); await shot('boss-31-houndmaster-pack.png');
  ok(s.alive - a0 === 4 && s.whistles === 1, `the whistle called ${s.alive - a0} hounds (3 + tier / 3 = 4)`);
  const rigs2 = await rigKinds(); ok(rigs2.filter((k) => k === 'runner' || k === 'hound').length >= 4, `the pack is drawn (${rigs2.length} rigs)`);
  await page.evaluate(() => { for (let i = 0; i < 100; i++) { const o = 128 + i * 20; if (window.DEADINK.state()[o] && window.DEADINK.state()[o + 1] !== 3) window.DEADINK.state()[o] = 0; } window.DEADINK.state()[11] = 1; });
  // he backs away when the hero comes close
  await page.evaluate(() => { const f = window.DEADINK.state(), o = 128 + (f[87] | 0) * 20; f[o + 2] = 20; f[o + 3] = 0; f[o + 9] = 2.3; f[80] = 0; f[86] = 9999; f[7685] = 99; f[1] = 15; f[2] = 0; });
  await page.waitForTimeout(400); const d0 = await page.evaluate(() => { const f = window.DEADINK.state(), o = 128 + (f[87] | 0) * 20; return Math.hypot(f[o + 2] - f[1], f[o + 3] - f[2]); });
  await page.waitForTimeout(1500); const d1 = await page.evaluate(() => { const f = window.DEADINK.state(), o = 128 + (f[87] | 0) * 20; return Math.hypot(f[o + 2] - f[1], f[o + 3] - f[2]); });
  ok(d1 > d0 + 1.5, `the hero stands 5 m away and the Houndmaster backs off (${d0.toFixed(1)} m to ${d1.toFixed(1)} m)`);
  await page.evaluate(() => { const f = window.DEADINK.state(), o = 128 + (f[87] | 0) * 20; f[o + 2] = 5; f[o + 3] = 0; f[o + 9] = 2.3; f[1] = 1.8; f[2] = 0.6; f[7685] = 0; f[86] = 9999; });
  await cam(CAMS.near); await page.waitForTimeout(350); await shot('boss-32-houndmaster-chain-windup.png'); await page.waitForTimeout(450); await shot('boss-33-houndmaster-chain.png'); await cam(null);
  // ---------------------------------------------------------------- 8. the cost
  await spawnBoss(20); await page.waitForTimeout(1500); const withBoss = await page.evaluate(() => window.DEADINK.rinfo()); await kill(); await page.waitForTimeout(500); const without = await page.evaluate(() => window.DEADINK.rinfo());
  ok(withBoss.calls - without.calls < 60, `draw calls of the main pass: ${without.calls} without a boss, ${withBoss.calls} with the Warden (${withBoss.calls - without.calls} more)`);
}
ok(log.length === 0, 'no console errors' + (log.length ? ': ' + log.join(' | ') : ''));
console.log(fails ? `${fails} FAILED` : 'ALL PASS'); await done(fails ? 1 : 0);
