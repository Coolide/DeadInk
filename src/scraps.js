// The delighter of props-a: loose sheets of newsprint that lie about the street and LIFT when the hero runs past them, flutter, spin, and settle somewhere else. Now and then a gust stirs a few near the hero too.
// One small mesh (one draw call), a few dozen quads whose four corners are rewritten on the CPU only while something is in the air. The hero's place and speed are read from the shared state
// (`window.DEADINK.state()`, slots PX PZ PVX PVZ), so no other file has to call it. Pure decoration: nothing here touches the sim.
import { THREE, mat } from '../kit/ps2.js';
import { lcg } from './paint.js';
import { swatch, sheetTex } from './dress.js';
import { gameClock } from './clock.js';
import { H } from './layout.js';

export function makeScraps(scene, n = 84) {
  const R = lcg(31337), rr = (a, b) => a + R() * (b - a), sw = ['paper', 'news', 'paperTorn', 'news'].map((k) => swatch(k));
  const S = [], P = new Float32Array(n * 12), U = new Float32Array(n * 8), N = new Float32Array(n * 12), C = new Float32Array(n * 12).fill(1), I = [];
  for (let i = 0; i < n; i++) {
    // most lie near the walls and in the corners, like real litter; some in the open
    const edge = R() < .55, x = rr(-18.8, 47.5), z = edge ? (R() < .5 ? rr(-9.9, -8.2) : rr(8.3, 9.8)) : rr(-8.5, 8.5);
    S.push({ x, z, y: .055, vx: 0, vy: 0, vz: 0, rot: rr(0, 6.28), spin: 0, tilt: 0, ph: rr(0, 6.28), up: false, w: rr(.1, .15), d: rr(.07, .11) });
    const t = sw[i % 4]; U.set([t[0], t[1], t[2], t[1], t[2], t[3], t[0], t[3]], i * 8); for (let k = 0; k < 4; k++) N.set([0, 1, 0], i * 12 + k * 3); I.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  }
  const g = new THREE.BufferGeometry(), pa = new THREE.BufferAttribute(P, 3); pa.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position', pa); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(I);
  const mesh = new THREE.Mesh(g, mat({ map: sheetTex() })); mesh.frustumCulled = false; mesh.renderOrder = 2; scene.add(mesh);
  const write = (i) => {                                                                                       // the four corners of scrap i: yaw, then a flutter tilt about its own long axis
    const s = S[i], c = Math.cos(s.rot), sn = Math.sin(s.rot), tc = Math.cos(s.tilt), ts = Math.sin(s.tilt), o = i * 12;
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b], k) => { const lx = a * s.w, lz = b * s.d * tc, ly = b * s.d * ts; P[o + k * 3] = s.x + lx * c + lz * sn; P[o + k * 3 + 1] = s.y + ly; P[o + k * 3 + 2] = s.z - lx * sn + lz * c; });
  };
  for (let i = 0; i < n; i++) write(i); pa.needsUpdate = true;
  let last = 0, gust = 4, live = 0, lastRec = 0;
  const lift = (s, dx, dz, push, h) => { const d = Math.hypot(dx, dz) || 1; s.vx = dx / d * push * rr(.5, 1) + rr(-.5, .5); s.vz = dz / d * push * rr(.5, 1) + rr(-.5, .5); s.vy = h * rr(.7, 1.2); s.spin = rr(-9, 9); s.up = true; live++; };
  mesh.onBeforeRender = () => {
    const now = gameClock.t; if (now - last < .0005) return; const dt = Math.min(.05, now - last); last = now;                                  // game clock, not the wall clock: it stands still while the game is paused or frozen; it runs in the mirror pass too, and dt is 0 the second time in a frame
    const f = window.DEADINK && window.DEADINK.state && window.DEADINK.state(); if (!f) return; const hx = f[1], hz = f[2], sp = Math.hypot(f[3], f[4]);
    gust -= dt; let pick = -1; if (gust < 0) { gust = rr(5, 11); pick = 1; }
    let dirty = false;
    // the delighter of render2: the blast of a shot (RECOIL jumps up when the gun fires) blows the sheets in front of the muzzle forward, a shotgun harder than a pistol
    const rec = f[H.RECOIL]; if (rec > lastRec + .2) { const fx = Math.sin(f[H.FACE]), fz = Math.cos(f[H.FACE]); for (const s of S) if (!s.up) { const dx = s.x - hx, dz = s.z - hz, d = Math.hypot(dx, dz); if (d < 4.2 && dx * fx + dz * fz > d * .55) { lift(s, fx, fz, 1.8 + rec * 2.4, 1.0 + rec * .9); dirty = true; } } } lastRec = rec;
    for (let i = 0; i < n; i++) {
      const s = S[i];
      if (!s.up) {
        const dx = s.x - hx, dz = s.z - hz, d2 = dx * dx + dz * dz;
        if (d2 < 3.3 && sp > 1.4) { lift(s, dx, dz, 1.2 + sp * .45, 1.9 + sp * .12); dirty = true; }                                                      // the hero's legs and the wind they make
        else if (pick > 0 && d2 < 90 && R() < .12) { lift(s, 1, -.4, 2.6, 1.6); dirty = true; pick = 0; }                                                // a gust from the west
        continue;
      }
      s.vy = Math.max(-.7, s.vy - 6.5 * dt); const k = Math.exp(-1.6 * dt); s.vx *= k; s.vz *= k;                                                         // light: it floats down, it does not fall
      s.ph += dt * 11; s.x += (s.vx + Math.sin(s.ph * .7) * .5) * dt; s.z += (s.vz + Math.cos(s.ph * .6) * .4) * dt; s.y += s.vy * dt; s.rot += s.spin * dt; s.spin *= Math.exp(-.7 * dt); s.tilt = Math.sin(s.ph) * (.9 * Math.min(1, s.y * 3 + .1));
      if (s.y <= .055 && s.vy < 0) { s.y = .055; s.up = false; s.tilt = 0; s.vx = s.vz = s.vy = 0; live--; s.x = Math.max(-19, Math.min(48.4, s.x)); s.z = Math.max(-9.9, Math.min(9.9, s.z)); }
      write(i); dirty = true;
    }
    if (dirty) pa.needsUpdate = true;
  };
  const api = { mesh, count: n, airborne: () => S.filter((s) => s.up).length, rest: () => S.filter((s) => !s.up).map((s) => [s.x, s.z]) }; mesh.userData.scraps = api; return api;   // (the tool in tools/ground.mjs --scraps finds it through userData)
}
