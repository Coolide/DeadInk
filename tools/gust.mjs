// The muzzle gust (render2 delighter) and the game clock of the newsprint: a shot blows the loose sheets in front of the muzzle forward, and sheets in the air stand still while the game clock stands still.
//  1. a hero standing 2 m from a resting sheet, facing it, fires (RECOIL jumps): sheets in front of the muzzle lift; a sheet behind the hero does not.
//  2. the clock frozen (the page's rAF hands the game one timestamp): airborne sheets do not move between two reads.
// Usage: node tools/gust.mjs   (writes shots/gust-*.png)
import { boot } from './render-lib.mjs';
const B = await boot({ query: 'q=1' }); const { page, set, calm, kill } = B; await calm(6); await kill();
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const api = (fn, ...a) => page.evaluate(fn, ...a);
const spot = await api(() => { const a = window.DEADINK.scene.children.find((o) => o.userData.scraps).userData.scraps; const r = a.rest().filter((p) => p[0] > -17 && p[0] < -4 && Math.abs(p[1]) < 6); return r.length ? r[0] : null; });
if (!spot) { console.log('FAIL no resting sheet found'); await B.done(1); }
const [sx, sz] = spot, air = () => api(() => window.DEADINK.scene.children.find((o) => o.userData.scraps).userData.scraps.airborne());
// the sim turns the hero to the mouse every tick, so read the way it faces and stand 2 m behind the sheet on that line
const faceNow = () => api(() => window.DEADINK.state()[6]);
const stand = async (dir) => { const f = await faceNow(), fx = Math.sin(f) * dir, fz = Math.cos(f) * dir; await set({ 1: sx - fx * 2, 2: sz - fz * 2, 3: 0, 4: 0, 31: 0 }); await page.waitForTimeout(900); return f; };
await stand(1); const before = await air();
await set({ 31: 1 }); await page.waitForTimeout(160);
const during = await air(); await page.screenshot({ path: B.root + '/shots/gust-front.png' });
ok(during > before, `a shot lifts the sheets in front of the muzzle (airborne ${before} -> ${during})`);
await page.waitForTimeout(7000); const settled = await air(); ok(settled < during, `they come down again (${during} -> ${settled} after 7 s)`);
// behind the hero: the sheet is 2 m BEHIND the muzzle
await stand(-1); const b2 = await air(); await set({ 31: 1 }); await page.waitForTimeout(160); const d2 = await air();
ok(d2 <= b2, `a shot fired away from the sheet leaves it lying (airborne ${b2} -> ${d2})`);
// the clock: freeze it while sheets are in the air
await page.waitForTimeout(7000); await stand(1); await set({ 31: 1 }); await page.waitForTimeout(120);
const pos = () => api(() => { const m = window.DEADINK.scene.children.find((o) => o.userData.scraps); return Array.from(m.geometry.attributes.position.array.slice(0, 600)).join(','); });
await api(() => { const raf = window.requestAnimationFrame.bind(window); let ts = null; window.requestAnimationFrame = (cb) => raf((t) => { if (ts === null) ts = t; cb(ts); }); });
await page.waitForTimeout(300); const p1 = await pos(); await page.waitForTimeout(600); const p2 = await pos();
ok(p1 === p2, 'with the game clock frozen the sheets in the air stand still');
console.log(B.log.length ? 'LOG:\n  ' + B.log.join('\n  ') : 'no console errors'); if (B.log.length) fail++;
await B.done(fail ? 1 : 0);
