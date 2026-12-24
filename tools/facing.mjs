// The hero must face where the mouse points. For fists and for a gun, the mouse is put east, south, west and north of the hero on screen, and the hero is photographed from the game camera
// (crops of 160 x 160 render pixels, shots/face-<fists|gun>-<dir>.png, plus a contact sheet). The check reads the rig itself: the world direction of the hero's chest ("forward" of the torso, after the
// pose) is compared with the aim direction Blood used (H.FACE); the angle between them must stay under the limit (default 25 degrees).
// Usage: node tools/facing.mjs [--limit 25]
import { boot } from './render-lib.mjs';
import { execSync } from 'node:child_process';
import { join } from 'node:path';
const limitArg = process.argv.indexOf('--limit'), LIMIT = limitArg > 0 ? Number(process.argv[limitArg + 1]) : 25;
let bad = 0; const check = (name, ok, extra = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (extra ? '  ' + extra : '')); if (!ok) bad++; };
const pi = process.argv.indexOf('--preset'), PRESET = pi > 0 ? Number(process.argv[pi + 1]) : 0;   // which survivor (0 Rusty to 5 Gladys)
const g = await boot({ armed: false, init: `localStorage.setItem('deadink.char', '${PRESET}')` });
// the bug this tool was written for was a DRIFT: a pose added a little to the hips' yaw every frame, so the body slowly turned away from the aim. So: run, punch and turn for a while, with fists and with a gun, and measure again.
const chest = () => g.page.evaluate(() => { const D = window.DEADINK, f = D.state(), h = D.hero; h.g.updateMatrixWorld(true); const m = h.torso.matrixWorld.elements, ax = f[42] - f[1], az = f[43] - f[2], A = Math.hypot(ax, az) || 1, L = Math.hypot(m[8], m[10]) || 1; return +(Math.acos(Math.max(-1, Math.min(1, (m[8] * ax + m[10] * az) / (L * A)))) * 180 / Math.PI).toFixed(1); });
async function soak(mode) {
  await g.set({ 5: 100000, 35: 100000, 10: 0, 24: 99999 }); await g.kill(); await g.goto(-15, -3, 600);
  const sp = await g.page.evaluate(() => { const D = window.DEADINK, f = D.state(), [x, y] = D.project(f[1], 1.0, f[2]); return { x, y }; });
  await g.page.mouse.move(sp.x + 260, sp.y); await g.page.mouse.down();
  for (let k = 0; k < 24; k++) { const a = k * .8; await g.page.mouse.move(sp.x + Math.cos(a) * 260, sp.y + Math.sin(a) * 200); await g.page.keyboard.down(['KeyD', 'KeyS', 'KeyA', 'KeyW'][k % 4]); await g.page.waitForTimeout(260); await g.page.keyboard.up(['KeyD', 'KeyS', 'KeyA', 'KeyW'][k % 4]); }
  await g.page.mouse.up(); await g.set({ 5: 100000 }); await g.page.waitForTimeout(500);
  const sp2 = await g.page.evaluate(() => { const D = window.DEADINK, f = D.state(), [x, y] = D.project(f[1], 1.0, f[2]); return { x, y }; }); await g.page.mouse.move(sp2.x + 250, sp2.y - 40); await g.page.mouse.move(sp2.x + 251, sp2.y - 40); await g.page.waitForTimeout(700);
  const a = await chest(); check(`${mode}: after 6 s of running, punching or shooting and turning, the chest still faces the aim (within ${LIMIT} degrees)`, a < LIMIT, `${a} degrees`);
}
const dirs = { east: [1, 0], south: [0, 1], west: [-1, 0], north: [0, -1] };
await soak('fists');   // first: the hero is still unarmed, so this really is the fists
for (const mode of ['fists', 'gun']) {
  if (mode === 'gun') { await g.page.evaluate(() => window.DEADINK.arm()); await g.page.waitForTimeout(500); }
  await g.set({ 5: 100000, 35: 100000, 10: 0, 24: 99999 }); await g.kill();
  await g.goto(-15, -3, 1200);
  for (const [name, [dx, dz]] of Object.entries(dirs)) {
    // the mouse goes 220 screen pixels from the hero's own screen position
    const sp = await g.page.evaluate(() => { const D = window.DEADINK, f = D.state(), [x, y] = D.project(f[1], 1.0, f[2]); return { x: x / 1600 * 1600, y }; });
    const mx = sp.x + dx * 260, my = sp.y + dz * 200;
    await g.page.mouse.move(mx, my); await g.page.mouse.move(mx + 1, my + 1); await g.page.waitForTimeout(900);
    const r = await g.page.evaluate(() => { const D = window.DEADINK, f = D.state(), h = D.hero; h.g.updateMatrixWorld(true);
      const v = h.torso.getWorldDirection ? null : null; const THREE = h.g.position.constructor;
      // the chest's forward in world space: the torso's local +z, in the world
      const m = h.torso.matrixWorld.elements, fx = m[8], fz = m[10], L = Math.hypot(fx, fz) || 1, aimx = f[42] - f[1], aimz = f[43] - f[2], A = Math.hypot(aimx, aimz) || 1;
      const face = f[6], hx = Math.sin(face), hz = Math.cos(face);
      const ang = (a, b, c, d) => { const dot = (a * c + b * d) / ((Math.hypot(a, b) || 1) * (Math.hypot(c, d) || 1)); return Math.acos(Math.max(-1, Math.min(1, dot))) * 180 / Math.PI; };
      return { chestVsAim: +ang(fx / L, fz / L, aimx / A, aimz / A).toFixed(1), faceVsAim: +ang(hx, hz, aimx / A, aimz / A).toFixed(1), rotY: +h.g.rotation.y.toFixed(3), face: +face.toFixed(3), aim: [+aimx.toFixed(2), +aimz.toFixed(2)] }; });
    await g.shot(`face-${mode}-${name}.png`, { x: sp.x - 120, y: sp.y - 170, width: 240, height: 240 });
    check(`${mode}, mouse ${name}: the model's rotation is H.FACE and H.FACE points at the aim`, Math.abs(r.rotY - r.face) < .01 && r.faceVsAim < 3, JSON.stringify(r));
    check(`${mode}, mouse ${name}: the chest faces within ${LIMIT} degrees of the aim`, r.chestVsAim < LIMIT, `${r.chestVsAim} degrees`);
  }
}
await soak('gun');
try { execSync(`ffmpeg -loglevel error -y ${['fists', 'gun'].flatMap((m) => Object.keys(dirs).map((d) => `-i ${join(g.root, 'shots', `face-${m}-${d}.png`)}`)).join(' ')} -filter_complex "[0:v][1:v][2:v][3:v]hstack=inputs=4[a];[4:v][5:v][6:v][7:v]hstack=inputs=4[b];[a][b]vstack=inputs=2" ${join(g.root, 'shots', 'face-sheet.png')}`); } catch (e) { console.log('no contact sheet', e.message.slice(0, 80)); }
check('no console errors', g.log.length === 0, g.log.join(' | '));
await g.done(bad ? 1 : 0);
