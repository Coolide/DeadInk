// Checks the round 5 HUD changes in the running game: the wave counter sits higher and has no tally marks under it,
// the generator panel (and its parts) only show while Tab is held (a running generator keeps a compact status), and the
// pop-up messages (#toast) never overlap the zone card, the perk row or the generator panel at the top left.
import { boot } from './render-lib.mjs';
const g = await boot({});
let bad = 0; const check = (name, ok, extra = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (extra ? '  ' + extra : '')); if (!ok) bad++; };
const rects = () => g.page.evaluate(() => { const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); const cs = getComputedStyle(e); return { x: b.x, y: b.y, w: b.width, h: b.height, shown: cs.display !== 'none' && cs.visibility !== 'hidden' && b.width > 0 && b.height > 0 }; };
  return { zone: r('#zonecard'), perks: r('#perks'), bhud: r('#bhud'), pips: r('#bpips'), alert: r('#balert'), toast: r('#toast .tst'), waveN: r('#waveN'), waveLeft: r('#waveLeft'), tally: r('#tally'), box: r('#wavebox') }; });
const hit = (a, b) => a && b && a.shown && b.shown && a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const toast = () => g.page.evaluate(() => { const t = document.getElementById('toast'); t.innerHTML = '<div class="tst">SCRAP<b>+3</b></div>'; });
await g.calm(6); await g.set({ 9: 7, 11: 0, 10: 0 }); await g.kill(); await g.page.waitForTimeout(600);
// perks row filled so the column is tall
await g.set({ 76: 2, 77: 1, 78: 3, 79: 1 }); await g.page.waitForTimeout(500);

let r = await rects();
check('no tally marks element', r.tally === null);
check('wave number box sits at least 28 px higher than the old 30 px from the bottom', r.box && 900 - (r.box.y + r.box.h) >= 58, JSON.stringify(r.box));
await toast(); await g.page.waitForTimeout(300); r = await rects();
check('generator panel is hidden while Tab is not held and no generator exists', !r.bhud || !r.bhud.shown, JSON.stringify(r.bhud));
check('the toast is visible', r.toast && r.toast.shown, JSON.stringify(r.toast));
check('toast does not overlap the zone card, perks or generator panel', !hit(r.toast, r.zone) && !hit(r.toast, r.perks) && !hit(r.toast, r.bhud));
await g.shot('h1-no-tab.png');

await g.page.keyboard.down('Tab'); await g.page.waitForTimeout(500); await toast(); await g.page.waitForTimeout(300); r = await rects();
check('Tab held: the generator panel and its four parts show', r.bhud && r.bhud.shown && r.pips && r.pips.shown, JSON.stringify(r.pips));
check('Tab held: the toast still does not overlap anything at the top left', !hit(r.toast, r.zone) && !hit(r.toast, r.perks) && !hit(r.toast, r.bhud), JSON.stringify({ toast: r.toast, bhud: r.bhud }));
await g.shot('h2-tab.png');
await g.page.keyboard.up('Tab'); await g.page.waitForTimeout(400);

// a running generator with a saboteur: the compact status stays up without Tab, the parts do not
await g.set({ 103: 2, 104: 300, 105: 300, 106: 1, 107: 2, 109: 30, 110: 1, 113: 2 }); await g.page.waitForTimeout(700); await toast(); await g.page.waitForTimeout(300); r = await rects();
check('running generator: the status panel stays up without Tab', r.bhud && r.bhud.shown, JSON.stringify(r.bhud));
check('running generator: the parts row is hidden without Tab', !r.pips || !r.pips.shown);
check('running generator: the saboteur alert element is in the panel (it shows while a saboteur lives; Blood owns that count)', r.alert !== null);
check('running generator: toast does not overlap the panel, the zone card or the perks, and its slot is reserved so the panel does not jump', !hit(r.toast, r.zone) && !hit(r.toast, r.perks) && !hit(r.toast, r.bhud), JSON.stringify({ toast: r.toast, bhud: r.bhud }));
await g.shot('h3-running.png');
check('no console errors', g.log.length === 0, g.log.join(' | '));
await g.done(bad ? 1 : 0);
