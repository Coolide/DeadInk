// The DIALOGUE slider and the "HINTS + RADIO ONLY" switch on the title and pause screens.
//  - the slider moves the hero's voice bus and the radio bus, and not the effects bus; it is remembered
//  - with the switch on, a chatter line (kills, hurt, perks, boss ...) is skipped and gets no caption, the start line and the pickup hints still play, a menu preview still plays,
//    the transmissions still play; with it off, everything plays as before; the switch is remembered
//  - the panel overlaps nothing on the title and pause screens (screenshots dlg-title.png, dlg-pause.png)
// Usage: node tools/dialogue.mjs
import { boot } from './render-lib.mjs';
const g = await boot({ play: false });
let bad = 0; const check = (name, ok, extra = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (extra ? '  ' + extra : '')); if (!ok) bad++; };
const page = g.page;
await page.waitForFunction(() => window.DEADINK && window.DEADINK.card, null, { timeout: 60000 });
await page.evaluate(async () => { window.__voice = (await import('/web/src/voice.js')).voice; await window.DEADINK.sound.start().catch(() => { }); });
await page.waitForTimeout(600);

// ---- 1. the panel: four sliders and the switch, nothing overlapping
const panel = () => page.evaluate(() => { const vis = [...document.querySelectorAll('.vol')].find((v) => v.offsetParent !== null && v.getBoundingClientRect().height > 0); if (!vis) return null; const r = vis.getBoundingClientRect(); const rows = [...vis.querySelectorAll('.vrow')].map((e) => e.querySelector('span').textContent); const tg = vis.querySelector('.tg').getBoundingClientRect();
  const others = [...document.querySelectorAll('#title *')].filter((e) => !vis.contains(e) && !e.contains(vis) && !e.closest('#chcard') && e.children.length === 0 && e.textContent.trim() && getComputedStyle(e).visibility !== 'hidden').map((e) => ({ t: e.textContent.trim().slice(0, 24), r: e.getBoundingClientRect() })).filter((o) => o.r.width > 0 && o.r.x < r.right && o.r.right > r.x && o.r.y < r.bottom && o.r.bottom > r.y).map((o) => o.t);
  return { rows, box: [Math.round(r.x), Math.round(r.y), Math.round(r.right), Math.round(r.bottom)], tg: [Math.round(tg.x), Math.round(tg.y)], overlaps: others }; });
let p = await panel();
check('the title panel has VOLUME, MUSIC, EFFECTS, DIALOGUE and the switch', p && p.rows.join('|') === 'VOLUME|MUSIC|EFFECTS|DIALOGUE|HINTS + RADIO ONLY', p && p.rows.join('|'));
check('the title panel ends above the control hints (bottom edge under 838) and overlaps no other text', p && p.box[3] < 838 && p.overlaps.length === 0, JSON.stringify(p && { box: p.box, overlaps: p.overlaps }));
await g.shot('dlg-title.png');

// ---- 2. the slider
const gains = () => page.evaluate(() => { const s = window.DEADINK.sound; return { sfx: +s.sfxBus.gain.value.toFixed(3), vol: s.vol.voice, stored: JSON.parse(localStorage.getItem('deadink.vol') || '{}').voice }; });
await page.evaluate(() => window.__voice.preview(0)); await page.waitForTimeout(2500);   // builds the buses
const busGain = () => page.evaluate(async () => { const s = window.DEADINK.sound, rd = window.__voice.debug ? window.__voice.debug() : {}; return { dlg: s.vol.voice, sfx: s.vol.sfx, bus: window.__voice._busGain ? window.__voice._busGain() : null }; });
await page.evaluate(() => { const r = document.querySelector('.vol input[data-k="voice"]'); r.value = 40; r.dispatchEvent(new Event('input', { bubbles: true })); });
await page.waitForTimeout(300); let gs = await gains();
check('the DIALOGUE slider sets the dialogue volume (0.40), leaves the effects volume alone and is remembered', Math.abs(gs.vol - .4) < .01 && gs.stored === gs.vol && Math.abs((await page.evaluate(() => window.DEADINK.sound.vol.sfx)) - 1) < .01, JSON.stringify(gs));
const levels = await page.evaluate(async () => { const s = window.DEADINK.sound, an = s.ctx.createAnalyser(); an.fftSize = 2048; const buf = new Float32Array(2048); s.master.connect(an); const peak = async (ms) => { let pk = 0; const t0 = performance.now(); while (performance.now() - t0 < ms) { an.getFloatTimeDomainData(buf); for (const v of buf) pk = Math.max(pk, Math.abs(v)); await new Promise((r) => setTimeout(r, 6)); } return pk; };
  const musicWas = s.vol.music; s.setVol('music', 0); /* the title now plays calm music, which the master analyser would also hear */ const out = {}; for (const lvl of [1, .4, 0]) { s.setVol('voice', lvl); await new Promise((r) => setTimeout(r, 120)); const pr = peak(1800); window.__voice.preview(1); out[lvl] = +(await pr).toFixed(3); await new Promise((r) => setTimeout(r, 700)); } s.setVol('voice', 1); s.setVol('music', musicWas); return out; });
check('the voice gets quieter with the slider (peak at 100% > at 40% > at 0%) and is silent at 0', levels[1] > levels[0.4] && levels[0.4] > levels[0] && levels[0] < .02, JSON.stringify(levels));

// ---- 3. the switch
const dbg = () => page.evaluate(() => { const d = window.__voice.debug(); return { plays: d.plays, skipped: d.skipped || 0, log: d.log.slice(-8).map((l) => l.cat), playing: !!d.playing }; });
const quiet = async () => { for (let i = 0; i < 60; i++) { const d = await dbg(); if (!d.playing) { await page.waitForTimeout(350); const e = await dbg(); if (!e.playing) return; } await page.waitForTimeout(250); } };
const lastCats = (a, b) => b.log.slice(Math.max(0, b.log.length - (b.plays - a.plays)));   // the categories played between two readings
await page.evaluate(() => document.querySelector('.vol .tg').click()); await page.waitForTimeout(200);
check('clicking the switch turns it ON, shows ON and is remembered', await page.evaluate(() => window.DEADINK.sound.important === true && document.querySelector('.vol .tg').textContent === 'ON' && localStorage.getItem('deadink.talk') === 'key'));
// start a real run; Blood's own start line plays by itself (it is a hint), and the hero's clips load
await page.keyboard.press('Enter'); await page.waitForTimeout(1500); await page.evaluate(() => window.DEADINK.arm());
await page.waitForFunction(() => window.__voice.debug().loaded >= 14, null, { timeout: 30000 }).catch(() => { });
await page.waitForFunction(() => window.__voice.debug().plays >= 1, null, { timeout: 12000 }).catch(() => { });
const startPlayed = await dbg(); check('the hero\'s own start line plays by itself with the switch ON (it is a hint)', startPlayed.plays >= 1 && startPlayed.log.includes('start'), JSON.stringify(startPlayed));
await page.waitForFunction(() => { const r = window.__voice.debug().radio; return r.loops >= 1 && !r.loop; }, null, { timeout: 30000 }).catch(() => { });   // the recording on the cruiser plays first, and a hero does not talk over it
await g.calm(6); await g.kill();   // an unkillable hero and no waves from here on: the only lines are the ones this test says
const cats = await page.evaluate(() => fetch('/web/voice/index.json').then((r) => r.json()).then((j) => j.categories));
const say = (name) => page.evaluate(([c]) => { const f = window.DEADINK.state(); window.__voice.event(70, f[1], f[2], c, 0, f[116]); }, [cats.indexOf(name)]);
await quiet(); let a0 = await dbg(); await say('kill'); await page.waitForTimeout(900); let a1 = await dbg();
check('with the switch ON a chatter line (kill) is skipped (nothing plays, one skipped) and it gets no caption', a1.plays === a0.plays && a1.skipped === a0.skipped + 1 && await page.evaluate(() => { const c = document.getElementById('quip'); return !c || c.style.opacity !== '1'; }), JSON.stringify({ before: a0, after: a1 }));
await say('hurt'); await say('boss'); await say('perk'); await page.waitForTimeout(600); let a2 = await dbg();
check('hurt, boss and perk lines are skipped too', a2.plays === a1.plays && a2.skipped === a1.skipped + 3, JSON.stringify(a2));
await quiet(); await say('h_scrap'); await page.waitForTimeout(1200); let a3 = await dbg();
check('a hint (h_scrap) still plays with the switch ON', a3.plays === a2.plays + 1 && lastCats(a2, a3).join() === 'h_scrap', JSON.stringify({ a2, a3 }));
await quiet(); await say('h_part'); await page.waitForTimeout(1200); let a4 = await dbg();
check('another hint (h_part) plays too', a4.plays === a3.plays + 1 && lastCats(a3, a4).join() === 'h_part', JSON.stringify(a4));
await quiet(); await say('radio_a'); await page.waitForTimeout(900); let a5 = await dbg();
check('a hero reply to the radio is a hero line, so it is skipped (the transmissions themselves are not)', a5.plays === a4.plays && a5.skipped >= a4.skipped + 1, JSON.stringify(a5));
// a transmission plays through the radio chain with the switch ON
const tx0 = await page.evaluate(() => window.__voice.debug().radio.plays);
const evInject = (code, a, b, c) => page.evaluate(([code, a, b, c]) => { const f = window.DEADINK.state(), EB = 4176, ES = 6, n = f[30] | 0, o = EB + n * ES; f[o] = code; f[o + 1] = f[1]; f[o + 2] = f[2]; f[o + 3] = a; f[o + 4] = b; f[o + 5] = c; f[30] = n + 1; }, [code, a, b, c]);
await evInject(101, 0, 0, 0); await page.waitForTimeout(2400); await evInject(100, 0, 0, 21); await page.waitForTimeout(2200);
const tx1 = await page.evaluate(() => window.__voice.debug().radio.plays);
check('a transmission plays through the radio with the switch ON', tx1 === tx0 + 1, `${tx0} -> ${tx1}`);
await evInject(100, 0, 1, 0); await page.waitForTimeout(800);   // the transmission ends (the heroes do not speak over the radio, which is the rule this test is not about)
const pv = await page.evaluate(() => window.__voice.preview(2)); check('a menu preview (the survivor card) still plays with the switch ON', typeof pv === 'string' && pv.length > 0, String(pv));

// ---- 4. OFF again: chatter plays
await page.evaluate(() => { window.DEADINK.sound.setImportant(false); }); await page.waitForTimeout(500); await quiet(); await page.waitForTimeout(1500);
{ let last = -1, same = 0; for (let i = 0; i < 40 && same < 3; i++) { const n = await page.evaluate(() => window.__voice.debug().loaded); same = n === last ? same + 1 : 0; last = n; await page.waitForTimeout(500); } }   // the clips load lazily: wait until every clip of the hero is decoded
await quiet(); let c0 = await dbg(); await say('kill'); await page.waitForTimeout(1500); let c1 = await dbg();   /* the game's own idle chatter can be mid-line: a line in progress is only cut by death and bosses, so wait for it */
check('with the switch OFF the kill line plays again', c1.plays === c0.plays + 1 && lastCats(c0, c1).join() === 'kill', JSON.stringify({ c0, c1 }));
check('and OFF is remembered', await page.evaluate(() => localStorage.getItem('deadink.talk') === 'all'));

// ---- 5. the pause screen
await quiet(); await page.evaluate(() => window.__voice.preview(1)); await page.waitForTimeout(500);   /* a line (and its caption) is on when the game is paused */
await page.keyboard.press('Escape'); await page.waitForTimeout(700);
const capr = await page.evaluate(() => { const c = document.getElementById('quip'), v = [...document.querySelectorAll('.vol')].find((e) => e.getBoundingClientRect().height > 0 && e.offsetParent !== null); if (!c || !v || c.style.opacity !== '1') return { shown: false }; const a = c.getBoundingClientRect(), b = v.getBoundingClientRect(); return { shown: true, overlap: a.x < b.right && a.right > b.x && a.y < b.bottom && a.bottom > b.y, capBottom: Math.round(a.bottom), panelTop: Math.round(b.y) }; });
check('on the pause screen the voice caption does not overlap the audio panel', capr.shown && !capr.overlap, JSON.stringify(capr));
p = await page.evaluate(() => { const vis = [...document.querySelectorAll('.vol')].find((v) => v.offsetParent !== null && v.getBoundingClientRect().height > 0); const r = vis && vis.getBoundingClientRect(); return r && { rows: vis.querySelectorAll('.vrow').length, bottom: Math.round(r.bottom), top: Math.round(r.y) }; });
check('the pause screen shows the same panel (5 rows) inside the screen', p && p.rows === 5 && p.bottom < 880, JSON.stringify(p) + ' mode ' + (await page.evaluate(() => window.DEADINK.mode))); await g.shot('dlg-pause.png');
check('no console errors', g.log.length === 0, g.log.join(' | '));
await g.done(bad ? 1 : 0);
