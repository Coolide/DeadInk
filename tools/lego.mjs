// The round 5 "lego" sounds, end to end in headless Chromium: the game loads, every one of the 75 effects (ids 60 and up) has an AudioBuffer, and each event
// type is written into the state and goes through the real handleEvents, so lego.event runs exactly as in play. A spy on sound.play checks that the right
// sound is requested (with the right playback rate where the pitch carries meaning): the hold ticks climb a scale, the combo ladder rises once per step,
// the reload clicks in only when the reload really finishes, toasts get one pop each (at most three in 1.5 s). A tap on the effects bus measures what really comes out of
// the audio graph (peak and rms per sound against a pistol and a shotgun shot). Last: how long lego.event takes per event, and that nothing threw.
// The tool exits 1 on any failed check. Screenshots go to shots/lego*.png. It cannot hear anything: it checks which sound is asked for and how loud it is.
// Usage: node tools/lego.mjs
import { chromium } from 'playwright';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { serve, root } from './serve.mjs';
import { SFX2, VARIANTS2 } from '../web/src/sfxmap.js';
const { server, base } = await serve();
function exe() { const cache = join(process.env.HOME, 'Library/Caches/ms-playwright'); for (const d of readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse()) { const p = join(cache, d, 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'); if (existsSync(p)) return p; } }
const browser = await chromium.launch({ executablePath: exe(), args: ['--use-angle=metal', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', '--disable-audio-output'] });
const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 })).newPage();
const log = []; page.on('pageerror', (e) => log.push('PAGEERROR ' + e.message)); page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/ScriptProcessorNode/.test(m.text()) && log.push(m.type() + ' ' + m.text().slice(0, 300)));   // the tap on the effects bus below uses a ScriptProcessorNode, which Chrome warns about
page.on('response', (r) => r.status() >= 400 && log.push('HTTP ' + r.status() + ' ' + r.url().replace(base, '')));
let fails = 0; const check = (name, ok, info = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  ' + info : '')); if (!ok) fails++; };
await page.goto(`${base}/web/game.html?q=1`); await page.waitForFunction(() => window.DEADINK, null, { timeout: 90000 });
await page.waitForTimeout(800); await page.keyboard.press('Enter'); await page.waitForTimeout(1500); await page.evaluate(() => window.DEADINK.arm()); await page.mouse.move(1100, 450);
// a quiet field: no dead, no hurt, plenty of health, zones 1 and 2 open
await page.evaluate(() => { const f = window.DEADINK.state(); f[12] = 2; f[24] = 99999; for (let i = 0; i < 100; i++) f[128 + i * 20] = 0; f[11] = 0; f[10] = 0; f[5] = 9999; f[35] = 9999; });
// spies: every sound.play call, and a tap on the effects bus that records the peak and the energy of every 1024-sample block
await page.evaluate(() => {
  const s = window.DEADINK.sound, orig = s.play.bind(s); window.__calls = []; s.play = (n, o) => { window.__calls.push([n, o ? { pan: o.pan, gain: o.gain, rate: o.rate, jitter: o.jitter } : null]); return orig(n, o); };
  window.__blocks = []; const sp = s.ctx.createScriptProcessor(1024, 1, 1); s.sfxBus.connect(sp); sp.connect(s.ctx.destination);
  sp.onaudioprocess = (e) => { const d = e.inputBuffer.getChannelData(0); let p = 0, q = 0; for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); if (a > p) p = a; q += d[i] * d[i]; } window.__blocks.push([s.ctx.currentTime, p, q / d.length]); };
});
const info = await page.evaluate(() => { const s = window.DEADINK.sound; return { mode: window.DEADINK.mode, ready: s.ready, state: s.ctx.state, lg: Object.keys(s.bufs).filter((n) => n.startsWith('lg_')).length, lens: Object.fromEntries(Object.entries(s.bufs).filter(([n]) => n.startsWith('lg_')).map(([n, b]) => [n, b.length])) }; });
console.log('game', JSON.stringify({ mode: info.mode, ready: info.ready, ctx: info.state, lego_buffers: info.lg }));
check('the game is playing with a running audio context', info.mode === 'play' && info.ready && info.state === 'running');
check(`all ${Object.keys(SFX2).length} lego effects have an AudioBuffer`, info.lg === Object.keys(SFX2).length, `${info.lg} found`);
const fire = (evs) => page.evaluate((evs) => { const f = window.DEADINK.state(); let n = f[30] | 0; for (const e of evs) { f.set(e, 4176 + n * 6); n++; } f[30] = n; }, evs);
const seenAll = new Set(); const take = async () => { const c = await page.evaluate(() => { const c = window.__calls.filter(([n]) => n.startsWith('lg_')); window.__calls = []; return c; }); c.forEach(([n]) => seenAll.add(n)); return c; };
const run = async (label, evs, wait = 110) => { await take(); await fire(evs); await page.waitForTimeout(wait); return take(); };
const rand = (v) => page.evaluate((v) => { if (v === null) { Math.random = window.__rand0 || Math.random; } else { window.__rand0 ??= Math.random; Math.random = () => v; } }, v);   // the ta-da is a dice roll in lego.js: pin it for the checks that need a fixed answer
const names = (c) => c.map(([n]) => n);
const E = (t, a = 0, b = 0, c = 0, x = 0, z = 0) => [t, x, z, a, b, c];
// ---- 1. every event the brief names, one by one: [label, event, the sounds that must be asked for, extra check]
const cases = [
  ['perk drink 0 (amber)', E(17, 0, 1, 2000), ['lg_drink0']], ['perk drink 1 (red)', E(17, 1, 1, 2000), ['lg_drink1']], ['perk drink 2 (green)', E(17, 2, 2, 2000), ['lg_drink2']], ['perk drink 3 (blue)', E(17, 3, 4, 2000), ['lg_drink3']],
  ['Pack-a-Punch level 1', E(19, 1, 2500, 0), ['lg_pap1']], ['Pack-a-Punch level 2', E(19, 2, 5000, 0), ['lg_pap2']], ['Pack-a-Punch level 3', E(19, 3, 10000, 0), ['lg_pap3']],
  ['wall gun bought', E(18, 1, 500, 0), ['lg_buy']], ['wall ammo refill', E(18, 1, 250, 1), ['lg_clip']],
  ['gate opens', E(6, 2, 1200, 0, -2, 0), ['lg_gate']], ['not enough coins', E(21, 1, 0, 500), ['lg_deny']], ['gun switch', E(20, 0, 1), ['lg_switch']],
  ['ammo pickup', E(4, 1, 30), ['lg_clip']], ['health pickup', E(4, 2, 30), ['lg_heal']], ['rage pickup', E(4, 3, 15), ['lg_rageup']], ['minigun pickup', E(4, 6, 20), ['lg_gunup']], ['coin pickup (no lego sound)', E(4, 0, 10), []],
  ['wave starts', E(7, 3, 12), ['lg_wave']], ['wave cleared', E(14, 3), ['lg_clear']],
  ['timed gun discarded', E(24, 3), ['lg_discard']], ['scrap picked up', E(28, 1, 2), ['lg_scrap']], ['special ammo bought', E(30, 1, 40, 600), ['lg_special']], ['ammo type cycled', E(31, 2, 40), ['lg_cycle']],
  ['special ammo out', E(33, 1), ['lg_deny']], ['not enough scrap', E(34, 0, 6, 2), ['lg_deny']],
  ['turret placed', E(40, 0), ['lg_place']], ['turret lost', E(42, 0), ['lg_scatter']], ['turret wired', E(43, 0), ['lg_wire']], ['turret loaded', E(44, 0, 60), ['lg_tload']], ['turret out of ammo', E(45, 0), ['lg_deny']],
  ['generator breaks', E(47), ['lg_scatter']], ['generator built', E(48), ['lg_gbuild']], ['part picked up', E(49, 1, 3), ['lg_part']], ['generator installed', E(51), ['lg_ginstall']], ['generator repaired', E(52, 0, 15), ['lg_gfix']],
  ['turret kit bought', E(53, 1, 1500), ['lg_kit']], ['ammo crate bought', E(54, 60, 350), ['lg_crate']], ['part drops from a zombie', E(55, 2), ['lg_partdrop']], ['saboteur destroyed', E(56), ['lg_scatter']],
  ['cannot place', E(58, 1), ['lg_deny']], ['a rule says no', E(59, 2, 1), ['lg_deny']],
];
for (const [label, ev, want] of cases) { const c = await run(label, [ev]); const got = names(c); check(`event ${ev[0]} ${label}`, want.every((w) => got.includes(w)) && (want.length > 0 || got.length === 0), `asked for: ${got.join(', ') || '(no lego sound)'}`); }
// scrap in a bunch plays twice
{ const c = await run('scrap x4', [E(28, 4, 6)], 220); check('four scrap pieces clink twice', names(c).filter((n) => n === 'lg_scrap').length === 2, names(c).join(',')); }
// upgrade levels climb a semitone each; the special-ammo cycle goes up with the type and lower when it is switched off
{ const rates = []; for (const lv of [1, 3, 5]) { const c = await run('upgrade', [E(29, 0, lv, 6)]); rates.push(c.find(([n]) => n === 'lg_upgrade')?.[1]?.rate); }
  check('upgrade level 1, 3, 5 play the bell 0, 2 and 4 semitones up', Math.abs(rates[0] - 1) < 1e-6 && Math.abs(rates[1] - 2 ** (2 / 12)) < 1e-6 && Math.abs(rates[2] - 2 ** (4 / 12)) < 1e-6, rates.map((r) => r?.toFixed(3)).join(' ')); }
// parts: each part found is one step higher (C D E G), the fourth also plays the fanfare
{ const rates = []; let fan = false; for (const [mask, n] of [[1, 1], [3, 2], [7, 3], [15, 4]]) { const c = await run('part', [E(49, n - 1, mask)], n === 4 ? 420 : 110); rates.push(c.find(([nm]) => nm === 'lg_part')?.[1]?.rate); if (n === 4) fan = names(c).includes('lg_clear'); }
  check('parts 1 to 4 climb C D E G and the fourth adds the fanfare', rates.every((r, i) => r && (i === 0 || r > rates[i - 1])) && Math.abs(rates[3] / rates[0] - 1.498) < .01 && fan, rates.map((r) => r?.toFixed(3)).join(' ') + ' fanfare ' + fan); }
// ---- 2. the hold: the start press, one rising note per eighth, the release, the break, the finish
{
  const id = 3; let c = await run('hold start', [E(60, id, 0, 0, 5, 7)]); check('hold start: a press and the first note (C)', names(c).includes('lg_hold_start') && names(c).includes('lg_tick0'), names(c).join(','));
  const order = []; for (let step = 1; step <= 7; step++) { c = await run('tick', [E(61, id, step / 8, step, 5, 7)], 60); order.push(...names(c).filter((n) => n.startsWith('lg_tick'))); }
  check('seven ticks climb the scale in order: tick1 ... tick7', order.join(',') === 'lg_tick1,lg_tick2,lg_tick3,lg_tick4,lg_tick5,lg_tick6,lg_tick7', order.join(','));
  c = await run('tick without a step number', [E(61, id, .5, 0)]); check('a tick without the step number falls back to progress (0.5 is the fifth note)', names(c).includes('lg_tick4'), names(c).join(','));
  c = await run('release', [E(62, id, .6)]); check('letting go early plays the soft release', names(c).includes('lg_hold_cancel'), names(c).join(','));
  c = await run('end at one', [E(62, id, 1)]); check('an end at full progress plays no release sound', !names(c).includes('lg_hold_cancel'));
  c = await run('resume at half', [E(60, id, .5)]); check('pressing again at half way continues the scale on the fifth note', names(c).includes('lg_tick4'), names(c).join(','));
  c = await run('hit', [E(64, id, .5)]); check('a zombie hit plays the scatter', names(c).includes('lg_hold_hit'));
  await rand(.5); for (const sid of [0, 1, 2, 3, 4, 5]) { c = await run('powered', [E(63, sid, 1, 1 + sid % 5)]); check(`station ${sid} powered plays its own flourish`, names(c).includes(`lg_powered${sid}`), names(c).join(',')); }
  c = await run('all six', [E(63, 2, 1, 6)]); check('the sixth station powered plays the ta-da', names(c).includes('lg_powered_ta'), names(c).join(','));
  await rand(null); let ta = 0; for (let i = 0; i < 60; i++) { c = await run('powered many', [E(63, 1, 1, 2)], 12); if (names(c).includes('lg_powered_ta')) ta++; } check('the rare ta-da turns up now and then (about 8 percent) but not always', ta >= 1 && ta <= 20, `${ta} of 60`);
}
// ---- 3. the combo ladder: one bell per new step, none while the chain holds, a new ladder after a hit or a break
{
  const ladder = []; await run('combo reset', [E(5, 0, 0, 0)]); for (const combo of [1, 2, 3, 4, 5, 6, 7, 8, 8, 8, 8]) { const c = await run('kill', [E(3, 1 + combo * 10, 1, -1)], 40); ladder.push(c.filter(([n]) => n === 'lg_combo').map(([, o]) => +o.rate.toFixed(3))); }
  console.log('  combo ladder (rate per kill with combo 1..8, 8, 8, 8):', JSON.stringify(ladder));
  const played = ladder.map((l) => l.length); check('the combo plays a bell for each step 2 to 8 once, and none at 1 or while it stays at 8', played.join('') === '01111111000', played.join(''));
  const rs = ladder.flat(); check('each bell is higher than the one before', rs.length === 7 && rs.every((r, i) => i === 0 || r > rs[i - 1]), rs.join(' '));
  await run('hurt', [E(5, 10, 0, 0)]); const c = await run('kill after a hit', [E(3, 1 + 2 * 10, 1, -1)], 40); check('after the hero is hurt the ladder starts again from the second step', names(c).includes('lg_combo') && Math.abs(c[0][1].rate - 1) < 1e-6);
}
// ---- 4. the reload: a magazine out now, the new one snaps in at the end, and nothing clicks in when the reload was cancelled
{
  await take(); await page.evaluate(() => { const f = window.DEADINK.state(); f[19] = 1.0; }); await fire([E(12, 1)]); await page.waitForTimeout(150); let c = await take(); check('reload start: the magazine comes out', names(c).includes('lg_reload_out'), names(c).join(','));
  await page.waitForTimeout(1000); c = await take(); check('a second later, as the reload finishes, the magazine snaps in', names(c).includes('lg_reload_in'), names(c).join(','));
  await page.evaluate(() => { const f = window.DEADINK.state(); f[19] = 1.0; }); await fire([E(12, 1)]); await page.waitForTimeout(150); await page.evaluate(() => { const f = window.DEADINK.state(); f[19] = 0; }); await take(); await page.waitForTimeout(1100); c = await take();
  check('a reload cancelled half way never clicks in', !names(c).includes('lg_reload_in'), names(c).join(','));
}
// ---- 5. toasts: the little message top left gets a pop, three at most in a second and a half
{
  await page.waitForTimeout(1600); await take(); await fire([E(59, 2, 1)]); await page.waitForTimeout(250); let c = await take(); check('a toast message (turret rule) pops once', names(c).filter((n) => n === 'lg_toast').length === 1, names(c).join(','));
  await page.waitForTimeout(1600); await take(); for (let i = 0; i < 6; i++) { await fire([E(58, i % 3)]); await page.waitForTimeout(40); } await page.waitForTimeout(150); c = await take(); const pops = names(c).filter((n) => n === 'lg_toast').length; check('six toasts in a quarter of a second make at most three pops', pops >= 1 && pops <= 3, `${pops} pops`);
}
// ---- 6. every name was asked for at least once (variants are picked inside play())
const alt = new Set(Object.values(VARIANTS2).flatMap((l) => l.slice(1)));
const unasked = Object.keys(SFX2).filter((n) => !alt.has(n) && !seenAll.has(n)); check('every lego effect is asked for by at least one event', unasked.length === 0, unasked.join(', ') || `${seenAll.size} distinct names asked`);
// ---- 7. what really comes out of the audio graph, one effect at a time, on the effects bus (VOL applied, no music, no compressor)
const measure = async (name) => { await page.evaluate(() => { window.__blocks = []; }); await page.evaluate((n) => { const s = window.DEADINK.sound; s.last = {}; s.play(n, { jitter: 0 }); }, name); await page.waitForTimeout(name === 'lg_gate' || name.startsWith('lg_pap') || name.startsWith('lg_powered') || name === 'shotgun' ? 1700 : 900); return page.evaluate(() => { let p = 0, q = 0; for (const [, bp, bq] of window.__blocks) { if (bp > p) p = bp; q += bq; } const n = window.__blocks.length; return { peak: p, rms: Math.sqrt(q / Math.max(1, n)), blocks: n }; }); };
const mix = {}; for (const n of ['pistol', 'shotgun', 'hit', 'coin', 'upgrade', 'lg_tick0', 'lg_tick7', 'lg_hold_start', 'lg_powered0', 'lg_powered_ta', 'lg_drink0', 'lg_drink3', 'lg_pap1', 'lg_pap3', 'lg_buy', 'lg_clip', 'lg_switch', 'lg_scrap', 'lg_toast', 'lg_deny', 'lg_gate', 'lg_gbuild', 'lg_combo']) mix[n] = await measure(n);
console.log('  effects bus (VOL applied), peak / rms of the blocks while the sound ran:'); for (const [n, m] of Object.entries(mix)) console.log('   ', n.padEnd(14), m.peak.toFixed(3), m.rms.toFixed(4), `(${m.blocks} blocks)`);
check('the graph really carries sound: a pistol shot is audible on the bus', mix.pistol.peak > .3 && mix.pistol.blocks > 5, mix.pistol.peak.toFixed(3));
const legoNames = Object.keys(mix).filter((n) => n.startsWith('lg_')); const loudest = legoNames.reduce((a, n) => (mix[n].peak > mix[a].peak ? n : a), legoNames[0]);
check('every lego sound is audible on the bus (peak over 0.04)', legoNames.every((n) => mix[n].peak > .04), legoNames.filter((n) => mix[n].peak <= .04).join(','));
check('no lego sound is louder than a pistol or a shotgun shot (peak)', mix[loudest].peak < Math.min(mix.pistol.peak, mix.shotgun.peak), `loudest ${loudest} ${mix[loudest].peak.toFixed(3)} against pistol ${mix.pistol.peak.toFixed(3)}, shotgun ${mix.shotgun.peak.toFixed(3)}`);
check('the lego sounds sit under the old upgrade jingle in loudness (rms of the loudest)', Math.max(...legoNames.map((n) => mix[n].rms)) < mix.upgrade.rms * 1.3, `loudest rms ${Math.max(...legoNames.map((n) => mix[n].rms)).toFixed(4)} against upgrade ${mix.upgrade.rms.toFixed(4)}`);
// ---- 8. cost: lego.event per call, with sound.play stubbed (the real play only builds a few nodes)
const cost = await page.evaluate(async () => {
  const { lego } = await import('/web/src/lego.js'), s = window.DEADINK.sound, keep = s.play; s.play = () => { };
  const t0 = performance.now(); for (let i = 0; i < 20000; i++) lego.event(3, 0, 0, 1 + 8 * 10, 1, -1); const kills = (performance.now() - t0) / 20000 * 1000;
  const t1 = performance.now(); for (let i = 0; i < 20000; i++) lego.event(1 + (i % 2), 0, 0, 0, 0, 0); const shots = (performance.now() - t1) / 20000 * 1000;
  const t2 = performance.now(); for (let i = 0; i < 20000; i++) lego.event(61, 0, 0, 3, .4, 3); const ticks = (performance.now() - t2) / 20000 * 1000; s.play = keep; lego.reset(); return { kills, shots, ticks };
});
console.log(`  lego.event cost (microseconds per call): kill ${cost.kills.toFixed(2)}, shot/hit ${cost.shots.toFixed(2)}, hold tick ${cost.ticks.toFixed(2)}`);
check('lego.event is cheap: under 20 microseconds for a kill, a shot and a tick', cost.kills < 20 && cost.shots < 20 && cost.ticks < 20);
// ---- 8b. start-up cost: Sound.prepare() renders every effect once on the main thread; time the old 60 and the new 75 in the real browser
const rt = await page.evaluate(() => { const b = window.DEADINK.blood, sc = b.scratch(48000 * 3), t = (a, z) => { const t0 = performance.now(); for (let i = a; i < z; i++) b.sfx(i, sc); return performance.now() - t0; }; t(0, 135); return { old: t(0, 60), lego: t(60, 135) }; });
console.log(`  render time in the browser (second pass, warm): ids 0-59 ${rt.old.toFixed(0)} ms, ids 60-134 ${rt.lego.toFixed(0)} ms`);
check('rendering the 75 new effects at start-up costs under 250 ms', rt.lego < 250, `${rt.lego.toFixed(0)} ms (old 60: ${rt.old.toFixed(0)} ms)`);
// ---- 9. a look at the game while a perk is drunk and a station is powered (the sounds make no pictures, this only shows nothing broke)
await run('look', [E(17, 1, 1, 2000), E(63, 1, 1, 2)], 400); await page.screenshot({ path: join(root, 'shots', 'lego1-perk-and-power.png') });
await run('look', [E(59, 2, 1), E(48)], 600); await page.screenshot({ path: join(root, 'shots', 'lego2-toast.png') });
check('no page errors, warnings or failed requests', log.length === 0, log.slice(0, 4).join(' | '));
if (log.length) console.log(log.join('\n'));
console.log(fails ? `${fails} FAILED` : 'ALL PASSED');
await browser.close(); server.close(); process.exit(fails ? 1 : 0);
