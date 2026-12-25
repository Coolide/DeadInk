// The recording on the police car's radio at the start of a run (the "initial radio"):
//   - it plays ONE time (not over and over), after the hero's start line has ended, and never over a hero speaking
//   - it has subtitles (the radio caption box, DISPATCH, the sentence being said, dim in the static cut-ins), above the key hints, which stay visible
//   - a hint the hero would say during it waits for it; chatter is skipped; a transmission that starts never overlaps a hero who is speaking
// Usage: node tools/intro-radio.mjs   (shots/intro-radio-*.png)
import { boot } from './render-lib.mjs';
const g = await boot({ play: false });
let bad = 0; const check = (name, ok, extra = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (extra ? '  ' + extra : '')); if (!ok) bad++; };
const page = g.page;
await page.waitForFunction(() => window.DEADINK && window.DEADINK.card, null, { timeout: 60000 });
await page.evaluate(async () => { window.__voice = (await import('/web/src/voice.js')).voice; });
const dbg = () => page.evaluate(() => { const d = window.__voice.debug(); return { log: d.log, loops: d.radio.loops, loopLog: d.radio.loopLog || [], loopOn: !!d.radio.loop, plays: d.plays, missed: d.missed, playing: d.playing }; });
await page.keyboard.press('Enter'); await page.waitForTimeout(800);
// a real start: sample the caption box and the hero lines every 120 ms for 30 s
const samples = []; let shot = false; const t0 = Date.now();
await page.evaluate(() => { window.__cap = []; setInterval(() => { const c = document.getElementById('rcap'), k = document.getElementById('keys'), s = window.DEADINK.sound, v = window.__voice.loopState(); window.__cap.push({ at: s.ctx ? +s.ctx.currentTime.toFixed(2) : 0, shown: !!c && c.style.display === 'block' && c.style.opacity !== '0', text: c ? c.querySelector('.rx').textContent : '', who: c ? c.querySelector('.rn').textContent : '', gap: !!c && c.querySelector('.rx').classList.contains('gap'), bottom: c ? c.style.bottom : '', keys: k ? getComputedStyle(k).visibility : '', loopOn: v.on }); }, 120); });
await g.set({ 5: 100000, 35: 100000 });
for (let i = 0; i < 70; i++) { await page.waitForTimeout(400); const d = await dbg(); if (d.loopOn && !shot) { shot = true; await g.shot('intro-radio-subtitles.png'); } if (d.loops >= 1 && !d.loopOn && i > 10) break; }
await page.waitForTimeout(2500);
const d = await dbg(), cap = await page.evaluate(() => window.__cap);
const start = d.log.find((l) => l.cat === 'start'), lp = d.loopLog[0];
check('the hero says the start line', !!start, JSON.stringify(start));
check('the recording on the cruiser starts', !!lp, JSON.stringify(d.loopLog));
check('it starts after the start line has ended, with a gap of at least half a second (no overlap)', start && lp && lp.t0 >= start.at + start.secs + .5, start && lp ? `start line ${start.at}..${(start.at + start.secs).toFixed(2)}, recording ${lp.t0}..${lp.end}` : '');
check('it plays exactly one time (not over and over): one start in the whole run, and it is over', d.loops === 1 && !d.loopOn, `starts ${d.loops}, still on ${d.loopOn}`);
check('it lasts one clip (under 8 s), it does not run for half a minute', lp && lp.end - lp.t0 < 8 && lp.end - lp.t0 > 4, lp ? (lp.end - lp.t0).toFixed(2) + ' s' : '');
const during = cap.filter((c) => c.loopOn); const texts = [...new Set(during.filter((c) => c.shown && c.text && !/~|kzzt/.test(c.text)).map((c) => c.text))];
check('subtitles are on while the recording plays (the caption box is shown for most of it)', during.length > 10 && during.filter((c) => c.shown).length / during.length > .85, `${during.filter((c) => c.shown).length} of ${during.length} samples`);
check('the subtitles are the sentences of the recording, one after the other (at least 3 different, the first is "This is Marlow Dispatch.")', texts.length >= 3 && texts[0] === 'This is Marlow Dispatch.' && texts.includes('Stay indoors.'), JSON.stringify(texts));
check('they are DISPATCH', during.every((c) => !c.shown || c.who === 'DISPATCH'));
check('the key hints stay visible and the box sits above them', during.every((c) => c.keys !== 'hidden') && during.some((c) => c.bottom === '152px'), JSON.stringify([...new Set(during.map((c) => c.keys + '/' + c.bottom))]));
check('the subtitles go away when the recording is over', cap.slice(-5).every((c) => !c.shown || c.who !== 'DISPATCH' || c.loopOn === false) && !cap.slice(-3).some((c) => c.shown && c.loopOn), JSON.stringify(cap.slice(-2)));
// no hero line overlaps the recording, over the whole run
const over = d.log.filter((l) => lp && l.at < lp.end && l.at + l.secs > lp.t0); check('no hero line was said over the recording (the whole run)', over.length === 0, JSON.stringify(over));
// ---- 2. the same run goes on: a transmission that starts while a hero speaks fades the hero out; a hint that comes while the recording plays waits for it
const cats = await page.evaluate(() => fetch('/web/voice/index.json').then((r) => r.json()).then((j) => j.categories));
const evInject = (code, a, b, c) => page.evaluate(([code, a, b, c]) => { const f = window.DEADINK.state(), EB = 4176, ES = 6, n = f[30] | 0, o = EB + n * ES; f[o] = code; f[o + 1] = f[1]; f[o + 2] = f[2]; f[o + 3] = a; f[o + 4] = b; f[o + 5] = c; f[30] = n + 1; }, [code, a, b, c]);
const say = (name) => page.evaluate(([c]) => { const f = window.DEADINK.state(); window.__voice.event(70, f[1], f[2], c, 0, f[116]); }, [cats.indexOf(name)]);
await g.calm(6); await g.kill(); await page.waitForTimeout(800);
await say('h_scrap'); await page.waitForTimeout(600); const speaking = (await dbg()).playing;
await evInject(100, 0, 0, 21); await page.waitForTimeout(700);
const after = await dbg(); check('a transmission that starts while a hero speaks fades the hero out (they do not overlap)', speaking && after.playing === false, `speaking before ${speaking}, after ${after.playing}`);
// ---- 3. the recording is started again (a new run's state), and while it plays: a hint waits for it, chatter is skipped
await page.waitForTimeout(2500); await page.evaluate(() => { const f = window.DEADINK.state(); f[0] = 10; window.__voice.reset(); });
await page.waitForFunction(() => window.__voice.loopState().on, null, { timeout: 15000 }).catch(() => { });
const live = await page.evaluate(() => window.__voice.loopState().on); check('the recording plays again after a reset (to test the next two checks)', live);
const b0 = await dbg(); await say('kill'); await say('h_part'); await page.waitForTimeout(1200); const b1 = await dbg();
check('while the recording plays, a chatter line (kill) is skipped and the hint (h_part) has not started yet', b1.plays === b0.plays && !b1.log.some((l) => l.cat === 'kill'), JSON.stringify({ plays: [b0.plays, b1.plays] }));
await page.waitForFunction(() => !window.__voice.loopState().on, null, { timeout: 12000 }).catch(() => { }); await page.waitForTimeout(2500); const b2 = await dbg(); const lp2 = b2.loopLog[b2.loopLog.length - 1], hint = b2.log.find((l) => l.cat === 'h_part' && l.at > b0.log.length);
const hp = b2.log.filter((l) => l.cat === 'h_part').pop();
check('the hint is said after the recording has ended (not over it)', hp && lp2 && hp.at >= lp2.end - .05, JSON.stringify({ hint: hp && [hp.at, +(hp.at + hp.secs).toFixed(2)], recording: lp2 && [lp2.t0, lp2.end] }));
check('no console errors', g.log.length === 0, g.log.join(' | '));
await g.done(bad ? 1 : 0);
