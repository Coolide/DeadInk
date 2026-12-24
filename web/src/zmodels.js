// The three new dead of round 6, built for the instanced crowd (bake.js, crowd.js): the CRAWLER, the HOUND (a quadruped on the same 16 joints) and the BURNER.
// Every one is chamfered boxes, lofts and tiny painted textures from the kit, like the rest of the dead; parts are plain kit meshes (no transparency), so they bake into a few merged groups.
// The crowd draws a rig from its joint groups: hips torso neck head arm.L/R.sh/el/hand leg.L/R.hp/kn/ft, plus `extra` joints a model names (the hound has jaw and tail). At most 20 joints that carry meshes.
// The pose functions get the phase w that Blood's speed pulses use (z2_speed in zombies2.blood: s[o + 8] + the slot number), so a pull of the arms is a lunge and the push of the hind legs is a leap.
// poseX(z, w, amp): amp below .5 is the corpse pose (bake.js, ragdoll.js and game.js call poseZombie(z, 1.3, 2, .35) for the body that lies on the ground).
import { THREE, Build, mat, tex, rect, speckle, blot, group, person, CLOTH, rnd, rr } from '../kit/ps2.js';
import { bevel } from './props.js';
const TAU = Math.PI * 2, HP = Math.PI / 2;
const sin = Math.sin, cos = Math.cos, abs = Math.abs, max = Math.max;
// ---------------------------------------------------------------- textures
function crackTex(base, crack, core, n = 7, ember = 9, lw = 3.4) {   // charred hide with glowing cracks (the hound's skin, the burner's clothes)
  return tex(64, 64, (g) => {
    rect(g, 0, 0, 64, 64, base); speckle(g, 0, 0, 64, 64, 420, .38, .1, 2);
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (let i = 0; i < 38; i++) { const x = rnd() * 64, y = rnd() * 64; g.strokeStyle = `rgba(0,0,0,${.18 + rnd() * .2})`; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + rr(-4, 4), y + rr(-7, 7)); g.stroke(); }   // fur strokes
    const walks = []; for (let i = 0; i < n; i++) { let x = rnd() * 64, y = rnd() * 64, a = rnd() * TAU; const p = [[x, y]]; for (let k = 0; k < 5; k++) { a += rr(-1, 1); x += Math.cos(a) * rr(5, 10); y += Math.sin(a) * rr(5, 10); p.push([x, y]); } walks.push(p); }
    for (const [w, c] of [[lw, crack], [lw * .44, core]]) { g.strokeStyle = c; g.lineWidth = w; for (const p of walks) { g.beginPath(); g.moveTo(...p[0]); for (const q of p.slice(1)) g.lineTo(...q); g.stroke(); } }
    for (let i = 0; i < ember; i++) blot(g, rnd() * 64, rnd() * 64, 3 + rnd() * 4, 0xff9a3a, .9);
  });
}
const _tex = new Map(); const memo = (k, f) => { let t = _tex.get(k); if (!t) _tex.set(k, t = f()); return t; };
const HIDE = [['#2e2222', '#ff5a14', '#ffd27a'], ['#3a2216', '#ff3a10', '#ffb04a'], ['#262230', '#ff4a2a', '#ffc07a']];
const hideTex = (i) => memo('hide' + i, () => crackTex(...HIDE[i % 3], 5, 5, 1.8));
const cinderTex = (i) => memo('cinder' + i, () => crackTex(['#1c1412', '#1a1210', '#22160e'][i % 3], ['#ff6a1a', '#ff8a1a', '#ff5010'][i % 3], '#ffe08a', 9, 14));   // the burner's charred rags
const stripeTex = () => memo('stripe', () => tex(64, 32, (g) => { rect(g, 0, 0, 64, 32, '#d8641a'); for (let x = -32; x < 80; x += 18) { g.fillStyle = '#16100c'; g.beginPath(); g.moveTo(x, 32); g.lineTo(x + 9, 32); g.lineTo(x + 25, 0); g.lineTo(x + 16, 0); g.fill(); } speckle(g, 0, 0, 64, 32, 160, .35, .12, 2); blot(g, 20, 10, 9, 0xffc060, .35); }));
const limb = (b, len, r0, r1, n = 8) => b.loft([Build.ring(r0, r0 * 1.06, -len, n), Build.ring(r1, r1 * 1.06, 0, n)]);   // hangs down from its joint, wide at the top
// ---------------------------------------------------------------- the crawler: a torso that drags itself on its arms
const CRAWL = { skin: '#6f7f5f', hair: '#14100c', style: 'short', top: '#ffffff', pants: '#1c1a24', head: 1.32, build: .95, seated: true };
const crawlCloth = (i) => memo('crawlcloth' + (i % 3), () => tex(64, 64, (g) => {
  rect(g, 0, 0, 64, 64, ['#46465a', '#5a4a46', '#3c4e52'][i % 3]); speckle(g, 0, 0, 64, 64, 300, .3, .1, 1);
  for (let k = 0; k < 9; k++) blot(g, rnd() * 64, rnd() * 64, 6 + rnd() * 11, 0x6a0810, .55 + rnd() * .4);
  g.strokeStyle = 'rgba(20,8,12,.6)'; g.lineWidth = 2; for (let k = 0; k < 5; k++) { const x = rnd() * 64; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + rr(-8, 8), 64); g.stroke(); }
  g.fillStyle = 'rgba(70,10,14,.8)'; for (let k = 0; k < 6; k++) g.fillRect(rnd() * 60, 40 + rnd() * 24, 2 + rnd() * 5, 2 + rnd() * 6);   // wet dark rags near the waist
}));
export function buildCrawler(parent, v = 0) {
  const z = person({ ...CRAWL, topTex: crawlCloth(v), moods: ['grit', 'shock'], lift: .04 }, parent);
  z.setMood(v % 2 ? 'shock' : 'grit'); z.kind = 'crawler'; z.variant = v;
  // no legs: two raw stumps and the torn waist, with a trail of guts. Leg joints exist (the ragdoll and the crowd expect them) but only the stumps carry meshes.
  const stump = mat({ map: CLOTH, tint: '#ffffff' }), raw = new Build(), flesh = mat({ glow: .06 });
  z.leg = {};
  for (const [k, s] of [['L', 1], ['R', -1]]) {
    const hp = group(z.hips, s * .085, -.05, 0), kn = group(hp, 0, -.2, 0), ft = group(kn, 0, -.2, 0); z.leg[k] = { hp, kn, ft, s };
    new Build().ink('#2c2a38').loft([Build.ring(.075, .08, -.17, 8), Build.ring(.085, .088, 0, 8)], { cap: false }).ink('#8a1824').at(0, -.17, 0).ball(.07, .035, .075, 8, 4).ink('#e6dcc6').at(s * .012, -.2, .004).box(.03, .09, .03).mesh(flesh, hp, { crease: 60 });   // a trouser stump, the raw end, a bone
  }
  const g = new Build();   // the torn waist (on the torso, the lower end of it): a raw dome, the spine, guts that trail on the ground
  g.ink('#7e1624').at(0, -.075, 0).ball(.16, .055, .115, 10, 4).ink('#a8303e').at(.05, -.1, .03).ball(.07, .035, .06, 6, 3).at(-.06, -.1, -.03).ball(.06, .03, .05, 6, 3);
  g.ink('#e8e0cc').at(0, -.12, -.06, .12, 0, 0).box(.034, .17, .034).box(.07, .02, .03, 0, -.03, 0);
  for (const [x, z0, rx, rz, len, c] of [[-.07, .02, -.15, .18, .5, '#b85a66'], [.05, -.02, -.1, -.22, .62, '#9a4452'], [0, .05, -.2, .02, .44, '#c26a74']]) g.ink(c).at(x, -.1, z0, rx, 0, rz).tube(.026, .02, len, 6, -len);
  g.mesh(flesh, z.torso, { crease: 60 });
  z.H = .235; return z;
}
// the legless drag: the torso nearly flat, the arms pull one after the other, the head stays up and looks ahead
export function poseCrawler(z, w, amp = 1) {
  if (amp < .5) {   // the corpse: lies on its back (baked upright; corpses.js tips it), the arms flung, the stumps spread
    z.hips.position.set(0, .12, 0); z.hips.rotation.set(0, 0, 0); z.torso.rotation.set(.05, .3, .08); z.head.rotation.set(.3, -.4, .1);
    z.arm.L.sh.rotation.set(-2.5, 0, .5); z.arm.L.el.rotation.set(-.4, 0, 0); z.arm.R.sh.rotation.set(-.6, 0, -.9); z.arm.R.el.rotation.set(-.9, 0, 0);
    z.leg.L.hp.rotation.set(.1, 0, .2); z.leg.R.hp.rotation.set(-.1, 0, -.3); z.leg.L.kn.rotation.set(0, 0, 0); z.leg.R.kn.rotation.set(0, 0, 0); return;
  }
  const pull = max(0, sin(w)), T = 1.22 - .1 * pull;
  z.hips.position.set(0, .3 + .02 * sin(w * 2), 0); z.hips.rotation.set(0, .12 * sin(w), 0);
  z.torso.rotation.set(T, .2 * sin(w), .06 * sin(w + 1)); z.head.rotation.set(-T + .32 + .08 * sin(w * 2), .3 * sin(w * .5), .08 * sin(w));
  for (const k of ['L', 'R']) {
    const a = z.arm[k], p = w + (k === 'L' ? 0 : Math.PI), u = sin(p), lift = max(0, -u);   // u > 0: the hand is planted and pulling; u < 0: it comes forward through the air
    const reach = 1.12 - .5 * max(0, u) + .22 * lift;   // swing forward from hanging, in the world: planted far ahead, drawn in under the chest at the end of the pull, flung forward again
    a.sh.rotation.set(-reach - T, a.s * (.16 + .1 * lift), a.s * .12); a.el.rotation.set(-.15 - .8 * lift, 0, 0); a.hand.rotation.set(.5 * lift, 0, 0);
    z.leg[k].hp.rotation.set(1.5 - .08 * sin(w + a.s), a.s * .12, 0); z.leg[k].kn.rotation.set(0, 0, 0);   // the stumps trail behind
  }
}
// ---------------------------------------------------------------- the burner: a charred worker with a fuel can on his back and a mane of flame
export function buildBurner(parent, v = 0) {
  const o = { skin: '#32221c', hair: '#120c0a', style: 'bald', top: '#ffffff', pants: '#1a1212', shoes: '#120c0c', head: 1.32, build: 1.28, size: 1.12, lift: .5 };
  const z = person({ ...o, topTex: cinderTex(v), moods: ['grit', 'shock'] }, parent);
  z.setMood(v % 2 ? 'shock' : 'grit'); z.kind = 'burner'; z.variant = v;
  const hot = mat({ glow: .85 }), warm = mat({ map: stripeTex(), glow: .55 });
  // the fuel can: an orange hazard drum with a cap and straps, on his back (this is what goes up)
  const can = new Build().ink('#ffffff'); can.at(0, .27, -.205).tube(.125, .125, .34, 10, -.17).at(0, .27, -.205).ball(.125, .05, .125, 10, 3);
  const mk = new Build().ink('#262020'); mk.at(0, .47, -.205).tube(.05, .05, .06, 8, 0).ink('#d8a82a').at(0, .54, -.205).tube(.038, .038, .025, 8, 0); mk.ink('#1a1414').box(.4, .035, .05, 0, .3, -.1).box(.4, .035, .05, 0, .16, -.1);   // neck, cap, straps
  can.mesh(warm, z.torso, { crease: 50 }); mk.mesh(mat({ glow: .3 }), z.torso);
  // flames: opaque low-poly tongues in two colours on the head, the shoulders and the can, so the glow reads from above
  const fl = new Build();
  const H = z.H, tongues = [[0, .98, -.12, -.1, 0, 0, .3, .075], [-.34, .9, -.1, .05, 0, .5, .22, .06], [.34, .9, -.1, .05, 0, -.5, .22, .06], [0, .88, -.5, -.7, 0, 0, .26, .06], [-.18, .96, .22, .45, 0, .25, .18, .045], [.18, .96, .22, .45, 0, -.25, .18, .045]];   // x y z in head units (the crown), a lean, a length, a root radius
  for (const [x, y, zz, rx, ry, rz, len, r] of tongues) fl.ink('#e8561a').at(x * H, y * H, zz * H, rx, ry, rz).tube(r * 1.1, 0, len * 1.05, 5, 0).ink('#ffa83a').at(x * H, y * H, zz * H + .004, rx, ry, rz).tube(r * .5, 0, len * .75, 5, .01);
  fl.mesh(hot, z.head, { crease: 70 });
  const sh = new Build();
  for (const s of [-1, 1]) sh.ink('#e04a14').at(s * .24, .52, -.02, .2, 0, s * .3).tube(.06, 0, .3, 5, 0).ink('#ff9a2a').at(s * .24, .52, -.02, .2, 0, s * .3).tube(.03, 0, .2, 5, .01);
  sh.ink('#e8561a').at(0, .56, -.2, -.3, 0, 0).tube(.075, 0, .36, 5, 0).ink('#ffa83a').at(0, .56, -.2, -.3, 0, 0).tube(.036, 0, .24, 5, .01);   // a plume off the can
  sh.mesh(hot, z.torso, { crease: 70 });
  return z;
}
export function poseBurner(z, w, amp = 1) {
  if (amp < .5) return false;   // the corpse is the standing zombie's
  z.hips.position.y = .92 - .035 * abs(cos(w)); z.torso.rotation.set(.34 + .05 * sin(w * 2), .16 * sin(w), .05 * sin(w + 1)); z.head.rotation.set(.3, .3 * sin(w * .5), .12 * sin(w * .7));
  for (const s of ['L', 'R']) {
    const q = z.leg[s].s * sin(w), u = z.leg[s].s * cos(w), A = z.arm[s];
    z.leg[s].hp.rotation.set(-.55 * q, 0, 0); z.leg[s].kn.rotation.set(max(0, .9 * u), 0, 0);
    A.sh.rotation.set(-1.0 + .1 * sin(w * 2 + A.s), A.s * -.5, A.s * .12); A.el.rotation.set(-.35 + .12 * sin(w * 2 + 1), 0, 0);   // arms wide and a little raised, like a man who is on fire and cannot touch anything
  }
  return true;
}
// ---------------------------------------------------------------- the hound: a hellhound mapped onto the 16 joints (body = torso, front legs = arms, hind legs = legs, snout = head) plus a jaw and a tail
const EXTRA = ['jaw', 'tail'];
export function buildHound(parent, v = 0) {
  const g = group(parent), hips = group(g, 0, .56, 0), torso = group(hips, 0, .03, .5), neck = group(torso, 0, .09, .21), head = group(neck, 0, 0, .26), jaw = group(head, 0, -.04, .05), tail = group(hips, 0, .07, -.2);
  const hide = mat({ map: hideTex(v), glow: .34 }), bone = mat({}), eye = mat({ tint: '#ff2410', glow: 2.4 });
  const B = (parentNode, mt, f, crease = 55) => { const b = new Build(); f(b); b.mesh(mt, parentNode, { crease }); };
  const arm = {}, leg = {}, UA = .26, FA = .24, TH = .27, SH = .27;
  // the body
  B(hips, hide, (b) => { b.ink('#ffffff').at(0, 0, -.03).ball(.13, .15, .21, 9, 5).at(0, -.01, .28).ball(.1, .11, .22, 9, 5); });
  B(torso, hide, (b) => { b.ink('#ffffff').at(0, -.01, -.04).ball(.15, .19, .27, 9, 5).at(0, .12, .02).ball(.12, .08, .16, 8, 4); });
  B(neck, hide, (b) => { b.ink('#ffffff').at(0, 0, 0, HP, 0, 0).tube(.095, .065, .25, 8, 0); });
  B(tail, hide, (b) => { b.ink('#ffffff').at(0, 0, 0, -1.1, 0, 0).tube(.04, .012, .42, 6, 0); });
  // the head: skull, brow, snout, ears; the jaw hangs below
  B(head, hide, (b) => { b.ink('#ffffff').at(0, .005, 0).ball(.095, .09, .12, 9, 5).at(0, .07, .07).ball(.075, .02, .05, 6, 3).at(0, -.012, .11, HP, 0, 0).loft([Build.ring(.07, .058, 0, 8), Build.ring(.05, .042, .15, 8)]);
    for (const s of [-1, 1]) b.at(s * .06, .09, -.03, -.3, 0, -s * .25).tube(.035, 0, .14, 4, 0); });
  B(jaw, hide, (b) => { b.ink('#ffffff').at(0, -.005, .1, HP, 0, 0).loft([Build.ring(.05, .026, 0, 8), Build.ring(.036, .018, .14, 8)]); });
  B(head, bone, (b) => {   // teeth, nose, brass studded collar is on the neck
    b.ink('#ece4d0'); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) b.box(.012, .035, .012, s * (.034 - i * .004), -.058, .15 + i * .035);
    b.ink('#120c0c').box(.056, .036, .03, 0, .002, .262); });
  B(jaw, bone, (b) => { b.ink('#ece4d0'); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) b.box(.011, .03, .011, s * (.026 - i * .003), .02, .15 + i * .03); });
  B(head, eye, (b) => { for (const s of [-1, 1]) b.ink('#ff3a14').at(s * .055, .04, .098, 0, 0, -s * .35).box(.038, .02, .02).ink('#ffd8a0').at(s * .055, .04, .108, 0, 0, -s * .35).box(.016, .008, .006); });
  B(neck, bone, (b) => { b.ink('#4a2a18').at(0, 0, .04, HP, 0, 0).tube(.1, .092, .045, 10, 0); b.ink('#d8a82a').at(); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; b.box(.022, .03, .022, cos(a) * .1, sin(a) * .1, .062); } });
  // bone: the ribs show through the flank, a ridge of spikes along the spine, claws
  B(torso, bone, (b) => { b.ink('#d8ccb0'); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) b.at(s * .138, -.03, -.17 + i * .075, 0, 0, s * .22).box(.02, .2, .024);
    for (let i = 0; i < 3; i++) b.at(0, .19 - i * .01, -.2 + i * .15).tube(.026, 0, .09, 4, 0); });
  B(hips, bone, (b) => { b.ink('#d8ccb0'); for (let i = 0; i < 3; i++) b.at(0, .145, -.14 + i * .13).tube(.026, 0, .085, 4, 0); });
  // legs
  for (const [k, s] of [['L', 1], ['R', -1]]) {
    const sh = group(torso, s * .105, -.04, .1), el = group(sh, 0, -UA, 0), hand = group(el, 0, -FA, 0);
    B(sh, hide, (b) => { b.ink('#ffffff').at(0, -.05, 0).ball(.065, .12, .09, 7, 4); limb(b.at(), UA, .055, .04, 7); });
    B(el, hide, (b) => limb(b.ink('#ffffff'), FA, .034, .026, 7));
    B(hand, bone, (b) => { bevel(b.ink('#1c1414'), .08, .05, .13, 0, -.02, .04, .015); b.ink('#ece4d0'); for (const x of [-.022, 0, .022]) b.box(.012, .012, .04, x, -.03, .115); });
    arm[k] = { sh, el, hand, s };
    const hp = group(hips, s * .1, -.03, -.03), kn = group(hp, 0, -TH, 0), ft = group(kn, 0, -SH, 0);
    B(hp, hide, (b) => { b.ink('#ffffff').at(0, -.09, 0).ball(.075, .16, .1, 8, 4); limb(b.at(), TH, .06, .04, 7); });
    B(kn, hide, (b) => limb(b.ink('#ffffff'), SH, .036, .026, 7));
    B(ft, bone, (b) => { bevel(b.ink('#1c1414'), .08, .05, .13, 0, -.02, .04, .015); b.ink('#ece4d0'); for (const x of [-.022, 0, .022]) b.box(.012, .012, .04, x, -.03, .115); });
    leg[k] = { hp, kn, ft, s };
  }
  return { g, hips, torso, neck, head, arm, leg, H: .235, jaw, tail, extra: EXTRA, kind: 'hound', variant: v, setMood() { }, reach() { } };
}
const _M = new THREE.Matrix4().set(0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 1), _M2 = new THREE.Matrix4().set(0, -1, 0, 0, 0, 0, 1, 0, -1, 0, 0, 0, 0, 0, 0, 1);   // the dog's axes onto the standing frame: spine to up, flank to front (a body lies on its back)
export function poseHound(z, w, amp = 1) {
  if (amp < .5) {   // the corpse: baked standing on its tail with its flank toward the front, so that corpses.js lays it on its side; legs loose, jaw open
    z.hips.position.set(0, .46, 0); z.hips.rotation.setFromRotationMatrix((z.variant | 0) % 2 ? _M2 : _M);
    z.torso.rotation.set(.0, .25, .08); z.neck.rotation.set(-.15, .3, 0); z.head.rotation.set(.2, .1, .0); z.jaw.rotation.set(.55, 0, 0); z.tail.rotation.set(-.6, .5, 0);
    for (const k of ['L', 'R']) { const a = z.arm[k], l = z.leg[k]; a.sh.rotation.set(-.7 + a.s * .3, 0, a.s * .5); a.el.rotation.set(.9, 0, 0); a.hand.rotation.set(.3, 0, 0); l.hp.rotation.set(-.9 - a.s * .3, 0, a.s * .5); l.kn.rotation.set(1.1, 0, 0); l.ft.rotation.set(.3, 0, 0); }
    return;
  }
  const s = sin(w), c = cos(w), f2 = sin(w * 2), air = max(0, s);
  z.hips.position.set(0, .54 + .1 * air, 0); z.hips.rotation.set(-.16 * s, .05 * sin(w * .5), .04 * sin(w)); z.torso.rotation.set(.2 * s, .07 * sin(w + 1), 0);
  z.neck.rotation.set(-.38 - .14 * s, .05 * sin(w * .5), 0); z.head.rotation.set(.34 + .12 * s, .06 * sin(w * .7), 0); z.jaw.rotation.set(.3 + .22 * sin(w * 2 + 1), 0, 0); z.tail.rotation.set(-.3 + .25 * s, .35 * sin(w), 0);
  for (const k of ['L', 'R']) {
    const a = z.arm[k], l = z.leg[k], o = a.s * .12;
    a.sh.rotation.set(-.35 - 1.0 * cos(w + o), 0, a.s * .1); a.el.rotation.set(.62 - .52 * cos(w + o), 0, 0); a.hand.rotation.set(.25 + .2 * cos(w + o), 0, 0);   // front legs reach together, then tuck
    const h = w + 2.4 + o;
    l.hp.rotation.set(-.5 - 1.0 * cos(h), 0, -a.s * .08); l.kn.rotation.set(1.0 - .45 * cos(h) + .25 * sin(h), 0, 0); l.ft.rotation.set(.1 + .35 * sin(h), 0, 0);   // hind legs drive under the body
  }
}
// ---------------------------------------------------------------- what actors.js uses
export const EXTRAS = { hound: EXTRA };
export const BUILDERS = { crawler: buildCrawler, hound: buildHound, burner: buildBurner };
export const POSES = { crawler: poseCrawler, hound: poseHound, burner: poseBurner };
