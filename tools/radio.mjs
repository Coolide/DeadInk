// The radio chain, end to end in headless Chromium: radio parts drop from a real kill and are picked up by walking, the radio is built at the workbench with a real E press, the tower is installed with a
// real 5 s hold of E (a zombie hit breaks it, the progress is kept), the tower powers up, relays are wired with a real hold, a transmission plays (tuning, caption, one at a time), a power cut ends one early,
// the Tab screen lists the log with the unlock hints, and the last transmission (two voices) plays with all six relays at wave 25. State is poked only where a human would have to grind (waves, scrap, the
// generator); keys and mouse do the rest. Screenshots go to shots/r*.png (LOOK at them); the tool exits 1 on any failed check.
// Usage: node tools/radio.mjs [--quick]   (--quick skips the real-time play of the last transmission)
import { boot } from './render-lib.mjs';
const quick = process.argv.includes('--quick');
const b = await boot({ query: 'q=1' }); const { page } = b;
let fails = 0; const check = (name, ok, info = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  ' + info : '')); if (!ok) fails++; };
const XR = 7296, X = { RADIO: XR, PARTS: XR + 1, TOWER: XR + 2, HOLD: XR + 3, HOLDP: XR + 4, TPROG: XR + 5, RPROG: XR + 6, RELAY: XR + 12, NREL: XR + 18, HEARD: XR + 19, PLAY: XR + 20, PLAYT: XR + 21, TUNEID: XR + 24, COOL: XR + 25, QUIET: XR + 35, STATUS: XR + 44 };
// header slots (layout.js): 1 px, 2 pz, 5 hp, 7 coins, 9 wave, 11 alive, 12 zones, 24 break, 25 hurt, 35 maxhp, 93 scrap, 102 parts, 103 gen, 104 genhp, 105 genmax, 109 sabt, 122 the workbench's power
const get = () => page.evaluate((X) => {
  const f = window.DEADINK.state(), r = (a, n) => Array.from(f.slice(a, a + n)).map((v) => +v.toFixed(2));
  return { mode: window.DEADINK.mode, px: +f[1].toFixed(1), pz: +f[2].toFixed(1), wave: f[9], zones: f[12], scrap: f[93], gen: f[103], hurt: +f[25].toFixed(2), near: r(60, 4), radio: f[X.RADIO], parts: f[X.PARTS], tower: f[X.TOWER], hold: f[X.HOLD], holdp: +f[X.HOLDP].toFixed(2), tprog: +f[X.TPROG].toFixed(2),
    rprog: r(X.RPROG, 6), relay: r(X.RELAY, 6), nrel: f[X.NREL], heard: f[X.HEARD], play: f[X.PLAY], playt: +f[X.PLAYT].toFixed(1), tuneid: f[X.TUNEID], cool: +f[X.COOL].toFixed(1), quiet: f[X.QUIET], status: r(X.STATUS, 12), alive: f[11] };
}, X);
const set = (o) => b.set(o);
const tap = async (code, ms = 150) => { await page.keyboard.down(code); await page.waitForTimeout(ms); await page.keyboard.up(code); await page.waitForTimeout(120); };
const prompt = () => page.evaluate(() => { const m = document.getElementById('msg'); return m ? m.innerText.replace(/\s+/g, ' ').trim() : ''; });
const chip = () => page.evaluate(() => { const c = document.getElementById('rchip'); return c && c.style.display !== 'none' ? c.innerText.replace(/\s+/g, ' ').trim() : ''; });
const caption = () => page.evaluate(() => { const c = document.getElementById('rcap'); return c && c.style.display !== 'none' ? { who: c.querySelector('.rn').textContent, title: c.querySelector('.rm').textContent, text: c.querySelector('.rx').textContent, gap: c.querySelector('.rx').classList.contains('gap'), cls: c.className } : null; });
const part = (i, id, x, z) => page.evaluate(([i, id, x, z]) => { const f = window.DEADINK.state(), o = 3408 + i * 8; f[o] = 1; f[o + 1] = 9; f[o + 2] = x; f[o + 3] = z; f[o + 4] = id; f[o + 5] = 120; f[o + 6] = id; f[o + 7] = 0; }, [i, id, x, z]);
const zomb = (i, kind, x, z, hp = 9999, speed = 0) => page.evaluate(([i, kind, x, z, hp, speed]) => { const f = window.DEADINK.state(), o = 128 + i * 20; for (let k = 0; k < 20; k++) f[o + k] = 0; f[o] = 1; f[o + 1] = kind; f[o + 2] = x; f[o + 3] = z; f[o + 6] = hp; f[o + 9] = speed; f[o + 10] = .4; f[o + 12] = hp; f[o + 15] = 1; f[11] = Math.max(f[11], i + 1); }, [i, kind, x, z, hp, speed]);
const groundParts = () => page.evaluate(() => { const f = window.DEADINK.state(); let n = 0; for (let i = 0; i < 96; i++) { const o = 3408 + i * 8; if (f[o] && f[o + 1] === 9) n++; } return n; });
const aim = async (x, z) => { for (let k = 0; k < 4; k++) { const [sx, sy] = await page.evaluate(([x, z]) => window.DEADINK.project(x, 1.0, z), [x, z]); await page.mouse.move(sx, sy); await page.waitForTimeout(k < 3 ? 450 : 250); } };   // the game aims on a plane 1 m up
const goto = async (x, z, extra = {}, settle = 500) => { await set({ 1: x, 2: z, 3: 0, 4: 0, 5: 100000, 35: 100000, 40: 0, 41: 0, ...extra }); await page.waitForTimeout(settle); };
// the events the radio shell sees: wrap r6.event once and keep a log
await page.evaluate(() => { const r6 = window.DEADINK.r6, orig = r6.event.bind(r6); window.__ev = []; r6.event = (t, x, z, a, b, c) => { if (t >= 96 && t <= 103) window.__ev.push([t, +x.toFixed(1), +z.toFixed(1), a, b, +(+c).toFixed(2)]); return orig(t, x, z, a, b, c); }; if (window.DEADINK.arm) window.DEADINK.arm(); });
const evs = (t) => page.evaluate((t) => window.__ev.filter((e) => e[0] === t), t);
const evClear = () => page.evaluate(() => { window.__ev.length = 0; });
await page.mouse.move(1100, 450);
await set({ 12: 6, 24: 99999, 9: 1, 109: 99999, 122: 1 }); await b.kill();   // all six zones open, no waves, no saboteurs, the workbench powered (the hold-to-power itself is tools/stations.mjs)
let g = await get();

// ---- 0. placement: the relays and poles stand clear of every collider (the sim's table, which holds the tower's own block) and of the manholes; the tower block is in the table
{
  const cols = await page.evaluate(() => { const f = window.DEADINK.state(), out = []; for (let i = 0; i < 128; i++) { const o = 5712 + i * 7; if (f[o + 2] > 0) out.push([f[o], f[o + 1], f[o + 2], f[o + 3], f[o + 4]]); } return out; });
  const clear = (x, z, skip) => { let m = 99; for (const [cx, cz, hx, hz, r] of cols) { if (skip && Math.abs(cx - skip[0]) < .01 && Math.abs(cz - skip[1]) < .01) continue; const dx = x - cx, dz = z - cz; let d; if (hz < 0) d = Math.hypot(dx, dz) - hx; else { const c = Math.cos(r), s = Math.sin(r), lx = Math.abs(dx * c - dz * s) - hx, lz = Math.abs(dx * s + dz * c) - hz; d = Math.hypot(Math.max(lx, 0), Math.max(lz, 0)) + Math.min(Math.max(lx, lz), 0); } m = Math.min(m, d); } return m; };
  const { RD, XRI } = await import('../web/src/layout.js'); const holes = [-12, 4, 24.5, 36.5, 58, 78.5, 88, 96];
  const relayClear = RD.RELAYS.map(([x, z]) => +clear(x, z).toFixed(2)), poleClear = RD.POLES.map(([x, z]) => +clear(x, z).toFixed(2)), hole = RD.RELAYS.map(([x, z]) => +Math.min(...holes.map((h) => Math.hypot(x - h, z - 7.4))).toFixed(1));
  check('the relay boxes stand at least 0.8 m clear of every prop and 2 m from every manhole', relayClear.every((c) => c > .8) && hole.every((h) => h > 2), JSON.stringify({ relayClear, hole }));
  check('the wire poles stand clear of every prop', poleClear.every((c) => c > .3), JSON.stringify(poleClear));
  check('the tower block is a collider of the sim (the hero cannot walk through the cabin)', cols.some(([x, z, hx, hz]) => Math.abs(x - RD.CABIN[0]) < .01 && hx > 1 && hz > 1.5), '');
  check('the tower console stand point is clear to stand on', clear(RD.TOWER[0], RD.TOWER[1]) > .45, 'clear ' + clear(RD.TOWER[0], RD.TOWER[1]).toFixed(2));
}
// ---- 1. before anything: the tower and the relays say what they need, nothing is on the HUD
await goto(42.2, -5.9, {}, 900); g = await get(); let p = await prompt();
check('the tower console says it needs a radio (kind 60, id 0)', g.near[0] === 60 && g.near[1] === 0 && /BUILD A RADIO/.test(p), p);
check('no radio chip before the first part', (await chip()) === '');
await b.goto(42.2, -3.2, 1500); await b.shot('r01-tower-off.png');
await goto(14.4, 6.2, {}, 900); g = await get(); p = await prompt();
check('a relay box says it needs the tower (kind 61, flag 8)', g.near[0] === 61 && g.near[1] === 1 && (g.near[3] & 8) === 8 && /INSTALL THE RADIO FIRST/.test(p), p + ' ' + JSON.stringify(g.near));
await b.shot('r02-relay-needs-tower.png');

// ---- 2. radio parts come from the dead: a real kill at wave 5 (the first deadline), then the parts are walked over one by one
await goto(-6, 3, { 9: 5, 24: 99999 }, 400); for (let tries = 0; tries < 5 && (await groundParts()) === 0; tries++) { await zomb(0, 0, -2.5, 3, 1, 0); await aim(-2.5, 3); await page.mouse.down(); await page.waitForTimeout(700); await page.mouse.up(); await page.waitForTimeout(400); }   // (the first shot can miss while the camera is still easing)
check('a kill at wave 5 drops a radio part (the first deadline)', (await groundParts()) === 1, 'on the ground: ' + (await groundParts()));
await b.shot('r03-part-dropped.png');
await b.kill(); await set({ 9: 1 });
await page.evaluate(() => { const f = window.DEADINK.state(); for (let i = 0; i < 96; i++) { const o = 3408 + i * 8; if (f[o] && f[o + 1] === 9) f[o] = 0; } });
for (let i = 0; i < 3; i++) await part(i, i, -9 + i * 2.4, 1.5);
await goto(-6.5, 3.5, {}, 900); await b.shot('r04-parts-on-ground.png');
for (let i = 0; i < 3; i++) { await goto(-9 + i * 2.4, 1.5, {}, 500); g = await get(); }
await evClear();
check('all three parts picked up by walking over them (mask 7)', g.parts === 7 && (await groundParts()) === 0, 'mask ' + g.parts);
check('the chip shows 3 / 3 PARTS', /3 \/ 3 PARTS/.test(await chip()), await chip());
await page.waitForTimeout(400); await b.shot('r05-chip-parts.png');
// ---- 3. the workbench builds the radio
await goto(17.5, 1.0, {}, 800); p = await prompt(); g = await get();
check('the bench offers BUILD RADIO (kind 62)', g.near[0] === 62 && /BUILD RADIO/.test(p), p);
await b.shot('r06-bench-build.png'); await evClear(); await tap('KeyE'); await page.waitForTimeout(400); g = await get();
check('E builds the radio (state 1, E_RBUILT)', g.radio === 1 && (await evs(97)).length === 1, JSON.stringify({ radio: g.radio, ev: await evs(97) }));
await page.waitForTimeout(1400); await b.shot('r07-radio-built.png');
check('the chip says RADIO READY and an arrow points to the tower', /RADIO READY/.test(await chip()) && (await page.evaluate(() => document.getElementById('rarrow').style.display)) === 'block', await chip());

// ---- 4. the tower: without a generator it only says so; with one, hold E for 5 s (a hit breaks the hold, the progress stays)
await goto(42.2, -5.9, {}, 900); p = await prompt(); g = await get();
check('no generator: INSTALL is refused (id 2)', g.near[0] === 60 && g.near[1] === 2 && /GENERATOR/.test(p), p);
await page.keyboard.down('KeyE'); await page.waitForTimeout(700); await page.keyboard.up('KeyE'); g = await get();
check('holding E without a generator does nothing', g.radio === 1 && g.tprog === 0, JSON.stringify({ radio: g.radio, tprog: g.tprog }));
await set({ 103: 2, 104: 300, 105: 300, 109: 99999 }); await page.waitForTimeout(700); p = await prompt(); g = await get();
check('with the generator running the console says HOLD E: INSTALL RADIO', g.near[0] === 60 && g.near[1] === 1 && /INSTALL RADIO/.test(p), p);
await evClear(); await page.keyboard.down('KeyE'); await page.waitForTimeout(2300); g = await get(); p = await prompt();
check('2.3 s into the hold the bar is about 45 percent', g.hold === 1 && g.tprog > .35 && g.tprog < .6, JSON.stringify({ hold: g.hold, tprog: g.tprog }));
check('the prompt shows the ring and a percentage', /\d+%/.test(p) && /INSTALL RADIO/.test(p), p);
await b.shot('r08-install-hold.png');
await set({ 25: .4 }); await page.waitForTimeout(400); g = await get();
check('a zombie hit breaks the hold and the progress stays', g.hold === 0 && g.tprog > .3, JSON.stringify({ hold: g.hold, tprog: g.tprog }));
await page.waitForTimeout(1800); g = await get(); check('E held on after a hit does not restart it', g.hold === 0 && g.radio === 1, JSON.stringify({ hold: g.hold, radio: g.radio }));
await page.keyboard.up('KeyE'); await page.waitForTimeout(300); const before = (await get()).tprog; await page.keyboard.down('KeyE'); await page.waitForTimeout(3600); g = await get();
check('a fresh press carries on from the saved progress and installs the radio', g.radio === 2 && g.tower >= 1, JSON.stringify({ radio: g.radio, tower: g.tower, before }));
await page.keyboard.up('KeyE'); await b.shot('r09-tower-powering.png'); await page.waitForTimeout(2200); g = await get();
const tev = await evs(98);
check('E_TOWER a=0 (installed) then a=1 (powered), the tower is on', g.tower === 2 && tev.some((e) => e[3] === 0) && tev.some((e) => e[3] === 1), JSON.stringify(tev));
await set({ [X.COOL]: 99999 }); await b.shot('r10-tower-on.png');   // (the first transmission is held back until step 6) await b.goto(42.2, -3.2, 600); await b.shot('r11-tower-on-close.png');
check('the chip counts the transmissions', /TRANSMISSIONS|TUNING|ON AIR/.test(await chip()), await chip());

// the cabin and the mast are solid: the hero runs into the west wall of the block and stops
await goto(38.4, -7.6, {}, 400); await page.keyboard.down('KeyD'); await page.waitForTimeout(2200); await page.keyboard.up('KeyD'); g = await get();
check('the hero cannot walk through the tower cabin (stops west of x 41.0)', g.px > 39.5 && g.px < 41.0, 'x ' + g.px);
// ---- 5. relays: need 2 scrap, hold E 4 s (the first transmission is held back while this goes on)
await set({ [X.COOL]: 99999 });
await goto(-8.0, 6.0, { 93: 1 }, 900); p = await prompt(); g = await get();
check('relay 1 without scrap: NEEDS 2 SCRAP (flag 64)', g.near[0] === 61 && g.near[1] === 0 && (g.near[3] & 64) === 64 && /2 SCRAP/.test(p) && !/maxed/.test(p), p);
await set({ 93: 7 }); await page.waitForTimeout(700); p = await prompt(); g = await get();
check('with scrap: HOLD E: WIRE RELAY 1', g.near[0] === 61 && (g.near[3] & 1) === 1 && /WIRE RELAY 1/.test(p), p);
await evClear(); await page.keyboard.down('KeyE'); await page.waitForTimeout(2000); g = await get(); await b.shot('r12-relay-hold.png');
check('2 s into the 4 s hold: about half', g.hold === 2 && g.rprog[0] > .35 && g.rprog[0] < .65, JSON.stringify({ hold: g.hold, rprog: g.rprog[0] }));
await page.waitForTimeout(2300); g = await get(); await page.keyboard.up('KeyE');
check('relay 1 wired: 2 scrap spent, E_RELAY a=1 b=1', g.relay[0] === 1 && g.nrel === 1 && g.scrap === 5 && (await evs(99)).some((e) => e[3] === 1 && e[4] === 1), JSON.stringify({ relay: g.relay, scrap: g.scrap, ev: await evs(99) }));
await page.waitForTimeout(500); await b.shot('r13-relay-wired.png');
await b.goto(-8.0, 4.2, 700); await b.shot('r14-relay-wired-wide.png');
await set({ 93: 9 }); await goto(27.0, 5.7, {}, 900); await page.keyboard.down('KeyE'); await page.waitForTimeout(4400); await page.keyboard.up('KeyE'); g = await get();
check('relay 3 (zone 3) wired too: two relays', g.relay[2] === 1 && g.nrel === 2 && g.scrap === 7, JSON.stringify({ relay: g.relay, scrap: g.scrap }));

// ---- 6. the first transmission: tuning 2 s ahead, the caption, the gate dimming, one at a time
await evClear(); await goto(42.2, -3.2, { 9: 1, 24: 99999, [X.COOL]: 0 }, 300);
let tuned = false, started = false, gapSeen = 0, frames = 0, capShot = false, tuneShot = false, tuneInfo = null; const t0 = Date.now(); let cp = null, maxPlay = 0, lastId = -1;
while (Date.now() - t0 < 36000) {
  g = await get(); cp = await caption(); if (g.tuneid > 0) { tuned = true; if (!tuneShot && cp) { tuneShot = true; tuneInfo = { chip: await chip(), cap: cp }; await b.shot('r15a-tuning.png'); } } if (g.play > 0) { started = true; lastId = g.play - 1; maxPlay = Math.max(maxPlay, g.play); }
  if (cp) { frames++; if (cp.gap) gapSeen++; } if (cp && !capShot && g.playt < 12) { capShot = true; await b.shot('r15-caption.png'); }
  if (started && g.play === 0) break; await page.waitForTimeout(250);
}
check('the tuning flourish comes first (E_RTUNE a=0) and then the clip starts (E_RTX b=0, c = its length)', tuned && started && (await evs(101)).length >= 1 && (await evs(100)).some((e) => e[3] === 0 && e[4] === 0 && e[5] > 5), JSON.stringify({ tune: await evs(101), tx: await evs(100) }));
check('while tuning the chip shows the dial and the caption box says TUNING', !!tuneInfo && /TUNING \d+ AM/.test(tuneInfo.chip) && tuneInfo.cap.who === 'TUNING', JSON.stringify(tuneInfo));
check('transmission 0 is the one that plays first', lastId === 0, 'id ' + lastId);
check('the caption showed the speaker and the words', !!cp || frames > 4, JSON.stringify(cp));
console.log('  caption frames', frames, 'dimmed (gate) frames', gapSeen);
check('the clip ends once and is remembered (heard mask bit 0), the cool-down runs', g.play === 0 && (g.heard & 1) === 1 && g.cool > 20, JSON.stringify({ heard: g.heard, cool: g.cool }));
const ends = (await evs(100)).filter((e) => e[4] === 1);
check('one end event, c = 0 (the clip finished, not cut off)', ends.length === 1 && ends[0][5] === 0, JSON.stringify(ends));
await page.waitForTimeout(1500); check('the caption goes away after the clip', (await caption()) === null);

// ---- 7. a power cut ends one early; the tower is quiet until the generator is back
await set({ 9: 5, [X.COOL]: 0, 24: 99999 }); await page.waitForTimeout(600);
let w = 0; while (w++ < 80) { g = await get(); if (g.play > 0) break; await page.waitForTimeout(250); }
check('the next one (transmission 1) is announced and starts', g.play === 2, JSON.stringify({ play: g.play, tune: g.tuneid }));
await page.waitForTimeout(2500); await evClear(); await set({ 103: 3 }); await page.waitForTimeout(500); g = await get(); cp = await caption();
const cut = (await evs(100)).filter((e) => e[4] === 1);
check('the generator breaks: the clip is cut off (E_RTX b=1 c=1), not counted as heard', g.play === 0 && cut.length === 1 && cut[0][5] === 1 && (g.heard & 2) === 0, JSON.stringify({ cut, heard: g.heard }));
check('the caption breaks off with static', !!cp && /kzzt/.test(cp.text), JSON.stringify(cp));
await b.shot('r16-cut-off.png'); await page.waitForTimeout(1500);
check('the chip says the tower is quiet', /TOWER QUIET/.test(await chip()), await chip());
await goto(42.2, -5.9, {}, 700); p = await prompt(); check('the console says it is quiet: fix the generator', /QUIET/.test(p), p); await b.shot('r17-tower-quiet.png');
await set({ 103: 2 }); await page.waitForTimeout(800); g = await get(); check('the generator is back: the tower is on again, no new install needed', g.tower === 2 && g.radio === 2);

// ---- 8. the Tab screen: the log with titles for what was heard and the hints for the rest
await set({ [X.HEARD]: 1 | 2 | 8, [X.NREL]: 2, 9: 6, 12: 6, [X.PLAY]: 0, [X.COOL]: 99999 }); await goto(42.2, -3.2, {}, 500);
await page.keyboard.down('Tab'); await page.waitForTimeout(900); await b.shot('r18-tab-log.png');
const log = await page.evaluate(() => { const l = document.getElementById('rlog'); return l && l.classList.contains('on') ? { cards: l.querySelectorAll('.rc').length, locked: [...l.querySelectorAll('.rc.locked .t2')].map((e) => e.textContent), heard: [...l.querySelectorAll('.rc:not(.locked):not(.ready) .t1')].map((e) => e.textContent), head: l.querySelector('.rh').innerText.replace(/\s+/g, ' ') } : null; });
await page.keyboard.up('Tab'); await page.waitForTimeout(400);
check('the log lists all 12 cards while Tab is held', !!log && log.cards === 12, JSON.stringify(log));
check('three heard ones have titles, the locked ones say what to do', !!log && log.heard.length >= 3 && log.locked.some((h) => /WIRE A RELAY IN ZONE 2/.test(h)) && log.locked.some((h) => /WIRE ALL 6 RELAYS/.test(h)), JSON.stringify(log));
check('the log is hidden when Tab is let go', await page.evaluate(() => !document.getElementById('rlog').classList.contains('on')));

// ---- 9. the last transmission: all six relays and wave 25; two voices, the second one is SOLACE
await set({ [X.NREL]: 6, [X.RELAY]: 1, [X.RELAY + 1]: 1, [X.RELAY + 2]: 1, [X.RELAY + 3]: 1, [X.RELAY + 4]: 1, [X.RELAY + 5]: 1, 9: 24, [X.HEARD]: 2047, [X.COOL]: 0, 24: 99999 }); await page.waitForTimeout(3000);
g = await get(); check('wave 24 with all six relays: still locked (status 0)', g.status[11] === 0 && g.play === 0, JSON.stringify({ status: g.status, play: g.play, tune: g.tuneid, cool: g.cool, wave: g.wave, nrel: g.nrel, tower: g.tower, quiet: g.quiet, gen: g.gen }));
await set({ 9: 25 }); await page.waitForTimeout(700); g = await get(); check('wave 25: the last transmission is ready (status 1) or already tuning', g.status[11] >= 1, JSON.stringify(g.status));
w = 0; while (w++ < 40) { g = await get(); if (g.play === 12) break; await page.waitForTimeout(250); }
check('transmission 11 plays', g.play === 12, JSON.stringify({ play: g.play, playt: g.playt, status: g.status, tune: g.tuneid, cool: g.cool, wave: g.wave, gen: g.gen, alive: g.alive }));
if (!quick) {
  const seen = new Set(); let shot2 = false; while (true) { g = await get(); if (g.play !== 12) break; cp = await caption(); if (cp) { seen.add(cp.who); if (cp.who === 'SOLACE' && !shot2) { shot2 = true; await b.shot('r19-solace.png'); } } await page.waitForTimeout(200); }
  check('both voices were captioned: DR OKOYE then SOLACE', seen.has('DR OKOYE') && seen.has('SOLACE'), JSON.stringify([...seen]));
  g = await get(); check('all twelve heard', g.heard === 4095, 'mask ' + g.heard);
} else await b.shot('r19-final-tuning.png');
// ---- 10. die in the middle of a transmission, then retry: the radio, the tower, the caption and the chip are gone, the new run starts clean
await set({ [X.HEARD]: 0, [X.COOL]: 0, 9: 25, 24: 99999 }); w = 0; while (w++ < 60) { g = await get(); if (g.play > 0) break; await page.waitForTimeout(250); }
check('a transmission is on the air when the hero dies', g.play > 0, JSON.stringify({ play: g.play }));
await goto(-6, 0, { 5: 1, 35: 100 }, 200); await zomb(0, 0, -5.2, 0, 9999, 3); await page.evaluate(() => { const f = window.DEADINK.state(); f[11] = 1; f[24] = 0; f[10] = 0; }); await page.waitForTimeout(5000);
g = await get(); check('the hero died (game over)', g.mode === 'over', g.mode); check('the caption steps aside on the game-over screen', (await page.evaluate(() => document.getElementById('rcap').style.display)) === 'none'); await b.shot('r20-game-over.png');
await page.keyboard.press('Enter'); await page.waitForTimeout(2000); g = await get(); const after = await page.evaluate(() => { const c = document.getElementById('rcap'), h = document.getElementById('rchip'), r = window.DEADINK.r6.mods[2].debug(); return { cap: c ? c.style.display : null, chip: h ? h.style.display : null, id: r.cap.id }; });
check('after the retry the radio state is clean (radio 0, tower 0, nothing heard, nothing playing)', g.mode === 'play' && g.radio === 0 && g.tower === 0 && g.heard === 0 && g.play === 0, JSON.stringify({ mode: g.mode, radio: g.radio, tower: g.tower, heard: g.heard, play: g.play }));
check('and the caption and the chip are hidden', after.cap !== 'block' && after.chip !== 'flex' && after.id === -1, JSON.stringify(after));
const bad = await page.evaluate(() => { try { const mod = window.DEADINK.r6.mods[2], out = []; for (let t = 94; t <= 105; t++) out.push(mod.event(t, 7, 3, 1, 1, 1) ? 1 : 0); return out; /* the radio module alone: the combined r6.event also asks the barricade (94, 95) and zombie (104, 105) modules */ } catch (e) { return 'ERR ' + e.message; } });
check('events 96 to 103 are handled by the radio, 94, 95, 104 and 105 are not', Array.isArray(bad) && bad.every((v, i) => (i + 94 >= 96 && i + 94 <= 103 ? v === 1 : v === 0)), JSON.stringify(bad));
const perf = await page.evaluate(() => ({ fps: window.__fps })); console.log('fps', JSON.stringify(perf));
console.log(b.log.length ? 'LOG:\n  ' + b.log.join('\n  ') : 'no console errors');
check('no console errors', b.log.length === 0);
console.log(fails ? fails + ' CHECK(S) FAILED' : 'all checks passed');
await b.done(fails || b.log.length ? 1 : 0);
