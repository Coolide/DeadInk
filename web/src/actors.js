// Hero, zombies and guns for Dead Ink, built from the ps2 kit's person() and Build.
import { THREE, V3, Build, mat, tex, rect, speckle, shade, blot, css, rnd, rr, group, person, CLOTH, POSE, lerp, clamp } from '../kit/ps2.js';

// ---------------------------------------------------------------- cloth with blood on it
function stainedCloth(base, stains = 7) {
  return tex(64, 64, (g) => {
    rect(g, 0, 0, 64, 64, base); speckle(g, 0, 0, 64, 64, 260, .2, .12, 1);
    for (let i = 0; i < stains; i++) blot(g, rnd() * 64, rnd() * 64, 7 + rnd() * 12, 0x6a0810, .55 + rnd() * .4);
    g.strokeStyle = 'rgba(20,8,12,.55)'; g.lineWidth = 2; for (let i = 0; i < 4; i++) { g.beginPath(); const x = rnd() * 64; g.moveTo(x, 0); g.lineTo(x + rr(-8, 8), 64); g.stroke(); }   // rips
  });
}
const ZT = [stainedCloth('#e6e6e6', 8), stainedCloth('#f0d8d0', 11), stainedCloth('#d8e0e6', 6)];

// ---------------------------------------------------------------- guns: barrel along +z, grip at the origin
let _metal, _plastic, _wood, _glowM;
function mats() { return _metal ||= { metal: mat({ env: .75 }), plastic: mat({ env: .15 }), wood: mat({}), glow: mat({ glow: 1.2, unlit: true }) }; }
export const GUNS = {
  pistol: { name: 'PISTOL', dmg: 1, mag: 12 }, smg: { name: 'SMG', dmg: 1, mag: 30 }, shotgun: { name: 'SHOTGUN', dmg: 6, mag: 8 },
  rifle: { name: 'RIFLE', dmg: 2, mag: 30 }, flamer: { name: 'FLAMETHROWER', dmg: 1, mag: 200 }, minigun: { name: 'MINIGUN', dmg: 1, mag: 400 },
};
export function makeGun(kind, parent) {
  const M = mats(), g = group(parent), hullMetal = new Build(), hullPlastic = new Build(), hullWood = new Build(), hullGlow = new Build();
  const barrel = (b, r, len, z, y = .06, x = 0) => b.at(x, y, z, Math.PI / 2, 0, 0).tube(r, r, len, 10).at();
  if (kind === 'pistol') {
    hullMetal.ink('#4a4e5c').box(.052, .075, .26, 0, .07, .12).ink('#2a2c36'); barrel(hullMetal, .017, .06, .27, .075); hullPlastic.ink('#1c1c24').at(0, -.01, .015, -.28, 0, 0).box(.046, .15, .07, 0, -.02, 0).at().box(.03, .014, .06, 0, .0, .09);
  } else if (kind === 'smg') {
    hullMetal.ink('#3a3e4a').box(.07, .1, .42, 0, .07, .2).ink('#22242c'); barrel(hullMetal, .02, .18, .42, .075); hullMetal.ink('#4a4e5c').box(.05, .04, .3, 0, .13, .18);
    hullPlastic.ink('#16161e').box(.04, .22, .07, 0, -.1, .16).box(.045, .13, .06, 0, -.05, -.02).at(0, .06, -.14).box(.04, .06, .22);
  } else if (kind === 'shotgun') {
    hullMetal.ink('#3a3e4a'); barrel(hullMetal, .028, .78, .12, .08); barrel(hullMetal, .033, .5, .14, .045); hullMetal.ink('#4a4e5c').box(.07, .08, .3, 0, .07, .08);
    hullWood.ink('#8a5a34').box(.06, .12, .38, 0, .01, -.28).at(0, -.02, .38).box(.07, .06, .28).at().box(.05, .12, .05, 0, -.06, .02);
  } else if (kind === 'rifle') {
    hullMetal.ink('#2e323e').box(.065, .1, .5, 0, .07, .16).ink('#22242c'); barrel(hullMetal, .017, .56, .42, .085); hullMetal.ink('#4a4e5c').box(.05, .07, .22, 0, .16, .12).box(.03, .03, .03, 0, .12, .0);
    hullPlastic.ink('#16161e').at(0, -.1, .14, .25, 0, 0).box(.04, .2, .07).at().box(.05, .12, .06, 0, -.05, -.02).box(.06, .1, .38, 0, .03, -.27);
  } else if (kind === 'flamer') {
    hullMetal.ink('#5a5e6c'); barrel(hullMetal, .035, .7, .1, .07); hullMetal.ink('#c8c0d4').box(.08, .08, .2, 0, .07, .0);
    hullPlastic.ink('#c83a2e').at(0, .03, -.52, Math.PI / 2, 0, 0).tube(.11, .11, .6, 12).ink('#8a1c14').at(0, .03, -.24, Math.PI / 2, 0, 0).tube(.116, .116, .05, 12).at(0, .03, -.54, Math.PI / 2, 0, 0).tube(.116, .116, .05, 12).at();   // tank lies along the barrel
    hullGlow.ink('#ffd070').box(.04, .04, .04, 0, .07, .82);
  } else if (kind === 'minigun') {
    hullMetal.ink('#4a4e5c'); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; hullMetal.at(Math.cos(a) * .06, .08 + Math.sin(a) * .06, .1, Math.PI / 2, 0, 0).tube(.018, .018, .62, 8); }
    hullMetal.ink('#2e323e').at(0, .08, .08, Math.PI / 2, 0, 0).tube(.1, .1, .1, 14).at(0, .08, .62, Math.PI / 2, 0, 0).tube(.09, .09, .04, 14).at();
    hullPlastic.ink('#1c1c24').at(0, -.06, -.04).box(.2, .2, .26).at().box(.04, .16, .06, 0, -.1, .1);
  }
  for (const [b, m] of [[hullMetal, M.metal], [hullPlastic, M.plastic], [hullWood, M.wood], [hullGlow, M.glow]]) if (b.P.length) b.mesh(m, g, { crease: 50 });
  return g;
}

// ---------------------------------------------------------------- the hero
export function makeHero(parent) {
  const h = person({ skin: '#d9a07c', hair: '#2a1c18', style: 'cap', cap: '#a8202a', top: '#e8b82a', topTex: CLOTH, pants: '#2a3048', head: 1.55, build: 1.12, shades: true, lift: .16, moods: ['grit'] }, parent);
  h.setMood('grit'); h.gun = null; return h;
}
export function equip(h, kind) {
  if (h.gun) h.torso.remove(h.gun);
  h.gun = makeGun(kind, h.torso); h.gun.position.set(.02, .28, .26); h.gunKind = kind;
}
export function poseShoot(h, t, k = 0) {
  POSE.idle(h, t, k); const L = h.gunKind === 'pistol' ? 0 : 1;
  h.hips.position.y = .92; h.torso.rotation.set(.04, 0, 0); h.head.rotation.set(.05, 0, 0);
  h.reach('R', .09, .30, .40, [1, -.6, 0]); h.reach('L', L ? -.02 : .04, .30, L ? .66 : .50, [-1, -.6, 0]);
  h.leg.L.hp.rotation.set(-.18, 0, .06); h.leg.R.hp.rotation.set(.22, 0, -.06); h.leg.L.kn.rotation.set(.1, 0, 0); h.leg.R.kn.rotation.set(.0, 0, 0);
}
export function poseRun(h, t, k = 0) { POSE.walk(h, t, k, 1.5); h.reach('R', .09, .30, .40, [1, -.6, 0]); h.reach('L', -.02, .30, .66, [-1, -.6, 0]); }

// ---------------------------------------------------------------- zombies
export const ZOMBIES = {
  shambler: { name: 'SHAMBLER', hp: 3, speed: 'SLOW', pts: 100, o: { skin: '#8fa27a', hair: '#2a2a1a', style: 'short', top: '#8a7a68', pants: '#3a3a4a', head: 1.3, build: 1.0 } },
  runner:   { name: 'RUNNER', hp: 1, speed: 'FAST', pts: 150, o: { skin: '#a2b48c', hair: '#1a1410', style: 'short', top: '#a82a30', pants: '#2a2c3a', head: 1.25, build: .82 } },
  brute:    { name: 'BRUTE', hp: 14, speed: 'SLOW', pts: 600, o: { skin: '#7a8a6a', hair: '#2a2a1a', style: 'bald', top: '#4a3a52', pants: '#2a2630', head: 1.0, build: 1.5, size: 1.5 } },
  pressman: { name: 'THE PRESSMAN', hp: 120, speed: 'BOSS', pts: 5000, o: { skin: '#8a9a78', hair: '#2a2a1a', style: 'bald', top: '#2a2a32', pants: '#1c1c24', head: 1.05, build: 1.7, size: 2.1, shades: false } },
};
export function makeZombie(kind, parent, v = 0) {
  const Z = ZOMBIES[kind], z = person({ ...Z.o, topTex: ZT[v % 3], moods: ['grit', 'shock'], lift: .06 }, parent);
  z.setMood(v % 2 ? 'shock' : 'grit'); z.kind = kind; return z;
}
// arms out in front, a lurching walk
export function poseZombie(z, t, k = 0, amp = 1) {
  const w = t * (z.kind === 'runner' ? 7.4 : 3.6) + k, a = amp;
  z.hips.position.y = .92 - .03 * Math.abs(Math.cos(w)) * a; z.torso.rotation.set(.28 + .06 * Math.sin(w * 2), .22 * Math.sin(w), .05 * Math.sin(w + 1)); z.head.rotation.set(.22, .3 * Math.sin(w * .5 + k), .18 * Math.sin(w * .7));
  for (const s of ['L', 'R']) {
    const q = z.leg[s].s * Math.sin(w), u = z.leg[s].s * Math.cos(w);
    z.leg[s].hp.rotation.set(-.5 * q * a, 0, 0); z.leg[s].kn.rotation.set(Math.max(0, .8 * u) * a, 0, 0);
    z.arm[s].sh.rotation.set(-1.35 + .18 * Math.sin(w * 2 + z.arm[s].s), z.arm[s].s * -.12, z.arm[s].s * .08); z.arm[s].el.rotation.set(-.22 + .1 * Math.sin(w * 2 + k), 0, 0);
  }
}
export function lieDead(z, yaw = 0) { z.g.rotation.set(-Math.PI / 2, yaw, 0, 'YXZ'); }
