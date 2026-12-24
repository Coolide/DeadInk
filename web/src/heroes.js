// The six playable looks, built on the kit's person(): hats, hair, coats, bags and little extras as chamfered boxes and lofts with painted textures, plus
// the menu idle animations and the thin ink outline. Owner: the chars work package. Everything here is cosmetic; the rig is the same for all six, so the
// guns, poses and Pack-a-Punch tint of actors.js work unchanged. Looks are data in chars.js (`look.person` goes to person()); the builders below are keyed by `key`.
import { THREE, V3, Build, mat, tex, rect, speckle, shade, blot, grime, group, person, CLOTH, KNIT, POSE, kf, lerp, clamp } from '../kit/ps2.js';
import { PRESETS } from './chars.js';

const LIFT = .16, PI = Math.PI, memo = (fn) => { let v; return () => (v ||= fn()); };
const cloth = (map = CLOTH, env = 0) => mat({ map, glow: LIFT, env }), shiny = (env = .7, glow = LIFT) => mat({ env, glow }), flat = (glow = LIFT) => mat({ glow });
const put = (b, m, parent, crease = 60) => (b.P.length ? b.mesh(m, parent, { crease }) : null);
const UP = new V3(0, 1, 0), _q2 = new THREE.Quaternion(), _p2 = new V3(), _d2 = new V3(), ONE = new V3(1, 1, 1);
// a cone (or a tapered tube) from point p along direction d
function spike(b, p, d, len, r0, r1 = .004, n = 5) { _d2.set(...d).normalize(); _q2.setFromUnitVectors(UP, _d2); b.m.compose(_p2.set(...p), _q2, ONE); return b.tube(r0, r1, len, n, 0); }

// ---------------------------------------------------------------- the torso, so clothes can sit on it
// y, half width, half depth of the kit's torso for a build w (the rings in person()). A "layer" is a loose shell over it: u runs round the body (.5 is the front), v from the hem (0) to the top (1).
const prof = (w) => [[-.06, .155 * w, .11 * w], [.10, .15 * w, .115 * w], [.30, .185 * w, .125 * w], [.44, .19 * w, .11 * w], [.52, .10, .075], [.55, .058, .058]];
function torsoR(w, y) { const P = prof(w); for (let i = 1; i < P.length; i++) if (y <= P[i][0]) { const k = clamp((y - P[i - 1][0]) / (P[i][0] - P[i - 1][0])); return [lerp(P[i - 1][1], P[i][1], k), lerp(P[i - 1][2], P[i][2], k)]; } return [P[5][1], P[5][2]]; }
function layer(w, rows, o = {}) {   // rows: [y, offset] or [y, 0, halfWidth, halfDepth]; ascending y
  const n = o.n || 10, y0 = rows[0][0], y1 = rows[rows.length - 1][0], b = new Build(); b.ink(o.ink || '#ffffff');
  b.loft(rows.map(([y, off, rx, rz]) => { const t = torsoR(w, y); return Build.ring(rx ?? t[0] + off, rz ?? t[1] + off, y, n); }), { cap: false, ao: o.ao, skip: o.skip, v: (r) => (r[0][1] - y0) / (y1 - y0) }); return b;
}
const FRONT_GAP = (i, j) => j === 4 || j === 5;   // n = 10: the two segments either side of the front centre
// a belt or a hem: a thin ring round the torso
const band = (w, y0, y1, off, ink) => layer(w, [[y0, off], [y1, off]], { ink });
// the chest height surface point (front) for beads and buttons
const chestZ = (w, y, x = 0, off = .004) => { const [rx, rz] = torsoR(w, y); return rz * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2)) + off; };
// hands and feet overlays: gloves and boots
function gloves(h, ink) { for (const s of ['L', 'R']) put(new Build().ink(ink).at(0, -.036, .005).box(.07, .094, .056).at(h.arm[s].s * -.036, -.02, .015, 0, 0, h.arm[s].s * .5).box(.03, .06, .034), flat(), h.arm[s].hand); }
function boots(h, ink, o = {}) { for (const s of ['L', 'R']) { const b = new Build().ink(ink); b.box(o.w ?? .108, o.h ?? .13, .15, 0, .085, -.02).box(.1, .018, .245, 0, -.03, .05); if (o.toe) b.ink(o.toe).box(.098, .056, .09, 0, -.002, .155); put(b, shiny(.25), h.leg[s].ft); } }

// ---------------------------------------------------------------- textures (painted in code, squeezed small, nearest filtered)
const hatTex = memo(() => tex(64, 64, (g) => { rect(g, 0, 0, 64, 64, '#f4f4f4'); shade(g, 0, 0, 64, 26, 'rgba(255,255,255,.5)', 'rgba(255,255,255,0)'); speckle(g, 0, 0, 64, 64, 170, .22, .2, 2); g.strokeStyle = 'rgba(60,30,10,.5)'; g.lineWidth = 1.4; for (let i = 0; i < 7; i++) { const x = 8 + i * 8, y = 12 + (i * 17) % 40; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 7, y + 3 - (i % 3) * 3); g.stroke(); } blot(g, 18, 40, 9, 0x3a1a08, .45); }));
const vestTex = memo(() => tex(64, 64, (g) => {   // lime hi-vis with silver reflective bands (rows: v .24-.35 and .65-.76 of the layer), straps at the front and back, a zip at u .5
  rect(g, 0, 0, 64, 64, '#c8ee1c'); speckle(g, 0, 0, 64, 64, 200, .16, .12, 2); grime(g, 0, 40, 64, 24, 12, .3); const band = (y0, y1) => { rect(g, 0, y0, 64, y1 - y0, '#cfd4e2'); rect(g, 0, y0, 64, 1, '#6a7080'); rect(g, 0, y1 - 1, 64, 1, '#6a7080'); rect(g, 0, y0 + 2, 64, 2, '#f4f6fc'); };
  band(41, 49); band(15, 22); for (const x of [17, 41]) { rect(g, x, 0, 6, 64, '#cfd4e2'); rect(g, x, 0, 1, 64, '#6a7080'); rect(g, x + 5, 0, 1, 64, '#6a7080'); } for (const x of [0, 61]) rect(g, x, 0, 3, 64, '#cfd4e2'); rect(g, 31, 0, 2, 64, '#4a5a10'); for (let i = 0; i < 5; i++) blot(g, 8 + i * 13, 56, 6, 0x2a1a08, .3);
}, { cap: 96 }));
const jacketTex = memo(() => tex(64, 64, (g) => {   // black leather: sheen along the shoulders, a diagonal zip, seams, silver dots
  rect(g, 0, 0, 64, 64, '#1e1b24'); shade(g, 0, 0, 64, 18, 'rgba(120,120,160,.35)', 'rgba(120,120,160,0)'); speckle(g, 0, 0, 64, 64, 260, .3, .1, 1); g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 1.2; for (const x of [10, 22, 42, 54]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 2, 64); g.stroke(); }
  g.strokeStyle = '#a8aec4'; g.lineWidth = 2; g.beginPath(); g.moveTo(32, 0); g.lineTo(37, 64); g.stroke(); rect(g, 0, 50, 64, 3, '#34303c'); for (let x = 3; x < 64; x += 6) rect(g, x, 55, 2, 2, '#c8ccdc'); rect(g, 38, 14, 12, 7, '#3a3444'); rect(g, 40, 16, 8, 3, '#c8ccdc'); blot(g, 14, 34, 7, 0xffffff, .12);
}, { cap: 96 }));
const tartanTex = memo(() => tex(32, 32, (g) => { rect(g, 0, 0, 32, 32, '#8a1528'); for (const x of [4, 20]) { rect(g, x, 0, 4, 32, 'rgba(10,6,14,.8)'); rect(g, 0, x, 32, 4, 'rgba(10,6,14,.8)'); } for (const x of [12, 28]) { rect(g, x, 0, 1, 32, '#f0c030'); rect(g, 0, x, 32, 1, '#f0c030'); } speckle(g, 0, 0, 32, 32, 60, .2, .08, 1); }, { cap: 32 }));
const coatTex = memo(() => tex(64, 64, (g) => {   // a lab coat: seams, hip pockets (lower, at u .35 and .65), stains
  rect(g, 0, 0, 64, 64, '#f4f4ee'); speckle(g, 0, 0, 64, 64, 220, .1, .08, 2); shade(g, 0, 40, 64, 24, 'rgba(120,120,150,0)', 'rgba(120,120,150,.28)'); g.strokeStyle = 'rgba(70,70,100,.5)'; g.lineWidth = 1; for (const x of [4, 26, 38, 60]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 64); g.stroke(); }
  for (const x of [15, 41]) { g.strokeRect(x, 36, 8, 8); rect(g, x, 36, 8, 1, 'rgba(70,70,100,.7)'); } blot(g, 46, 52, 7, 0x58c838, .6); blot(g, 12, 58, 6, 0xe08a28, .55); blot(g, 54, 30, 4, 0x4a2a70, .45); blot(g, 30, 60, 5, 0x58c838, .35); grime(g, 0, 0, 64, 64, 8, .12);
}, { cap: 96 }));
const leatherTex = memo(() => tex(64, 64, (g) => {   // brown leather: a hem band, creases, a bright sheen on the shoulders
  rect(g, 0, 0, 64, 64, '#6a4228'); shade(g, 0, 0, 64, 22, 'rgba(255,200,140,.42)', 'rgba(255,200,140,0)'); speckle(g, 0, 0, 64, 64, 220, .22, .1, 1); g.strokeStyle = 'rgba(20,8,0,.45)'; g.lineWidth = 1.2; for (let i = 0; i < 9; i++) { const x = 3 + i * 7, y = 14 + (i * 13) % 30; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 6, y + 3); g.stroke(); }
  rect(g, 0, 54, 64, 10, '#3a2214'); rect(g, 0, 54, 64, 1, '#a07040'); for (const x of [14, 50]) rect(g, x, 38, 10, 7, '#3a2214');
}, { cap: 96 }));
const cardiTex = memo(() => tex(64, 64, (g) => {   // lilac knit with a pale hem band and pockets
  rect(g, 0, 0, 64, 64, '#ffffff'); for (let y = 0; y < 64; y += 4) { rect(g, 0, y, 64, 1, 'rgba(80,50,120,.28)'); } for (let x = 0; x < 64; x += 4) rect(g, x, 0, 1, 64, 'rgba(255,255,255,.35)'); rect(g, 0, 52, 64, 12, 'rgba(255,255,255,.55)'); for (let y = 52; y < 64; y += 3) rect(g, 0, y, 64, 1, 'rgba(80,50,120,.4)'); speckle(g, 0, 0, 64, 64, 90, .12, .1, 1);
}, { cap: 64 }));

// ---------------------------------------------------------------- the six builders: (h = the person, P = the preset's look)
const BUILD = {
  rusty() { },   // the original hero: red cap, yellow jacket, shades. person() already makes all of it.

  hank(h) {   // foreman: orange hard hat, lime hi-vis vest, big moustache, tool belt with a hammer, yellow gloves, steel-toe boots
    const H = h.H, w = 1.34, head = h.head, torso = h.torso, R = (rx, rz, y, cz = -.03) => Build.ring(rx * H, rz * H, y * H, 14, 0, cz * H);
    put(new Build().ink('#ff8f1e').loft([R(.57, .60, .60), R(.58, .62, .68), R(.56, .60, .80), R(.49, .52, .92), R(.37, .40, 1.02), R(.20, .22, 1.08), R(.04, .05, 1.10)]), mat({ map: hatTex(), env: .4, glow: LIFT }), head);
    put(new Build().ink('#f27d12').loft([Build.ring(.66 * H, .80 * H, .625 * H, 14, 0, .06 * H), Build.ring(.64 * H, .76 * H, .67 * H, 14, 0, .07 * H)]), mat({ map: hatTex(), env: .3, glow: LIFT }), head);
    put(new Build().ink('#e07410').box(.12 * H, .05 * H, .9 * H, 0, 1.095 * H, -.03 * H).box(.07 * H, .04 * H, .8 * H, .2 * H, 1.0 * H, -.03 * H).box(.07 * H, .04 * H, .8 * H, -.2 * H, 1.0 * H, -.03 * H).ink('#f4f4f4').at(0, .84 * H, .555 * H, -.55, 0, 0).box(.22 * H, .12 * H, .02 * H).ink('#d0202a').box(.22 * H, .025 * H, .024 * H, 0, .0, 0), flat(), head);
    const mo = new Build().ink('#43291a'); for (const s of [-1, 1]) { mo.at(s * .16 * H, .315 * H, .43 * H, 0, 0, s * -.14).ball(.21 * H, .06 * H, .075 * H, 8, 5); mo.at(s * .34 * H, .36 * H, .405 * H, 0, 0, s * -.9).ball(.1 * H, .045 * H, .06 * H, 6, 4); mo.at(s * .43 * H, .46 * H, .33 * H, 0, 0, 0).ball(.03 * H, .08 * H, .05 * H, 6, 4); }   // handlebar ends curl up
    mo.at(0, .30 * H, .435 * H).ball(.12 * H, .05 * H, .06 * H, 8, 4); for (const s of [-1, 1]) mo.at(s * .43 * H, .55 * H, -.03 * H).box(.05 * H, .24 * H, .12 * H);   // sideburns
    put(mo, cloth(CLOTH), head);
    const vest = layer(w, [[-.02, .018], [.08, .02], [.2, .022], [.32, .024], [.42, .022], [.47, .012]]);
    put(vest, mat({ map: vestTex(), env: .3, glow: LIFT }), torso);
    const belt = band(w, -.035, .03, .036, '#5a3a20'); put(belt, cloth(CLOTH, .1), torso);
    put(new Build().ink('#c8ccd8').box(.065, .05, .014, 0, -.003, chestZ(w, 0, 0, .04)).ink('#3a2412').box(.04, .028, .016, 0, -.003, chestZ(w, 0, 0, .042)), shiny(.9), torso);   // buckle
    put(new Build().ink('#6a4426').box(.1, .12, .07, .17, -.02, .1).ink('#4a2e18').box(.104, .03, .074, .17, .03, .1), cloth(CLOTH), torso);   // a pouch on the left hip
    const ham = group(torso, -(torsoR(w, 0)[0] + .04), .0, .02); h.x.hammer = ham;   // the hammer hangs from the belt on the right hip
    put(new Build().ink('#8a5a30').tube(.016, .014, .34, 8, -.36).ink('#b8bcc8').box(.1, .06, .06, 0, -.01, 0).ink('#8a8e9a').box(.034, .05, .062, .06, -.01, 0), shiny(.5), ham);
    gloves(h, '#e8c030'); boots(h, '#34241a', { toe: '#8a8e9a' });
  },

  pixie(h) {   // punk: neon green mohawk, goggles on the forehead, studded black jacket, ripped sleeves, tartan trousers, big boots, a gum bubble
    const H = h.H, w = .88, head = h.head, torso = h.torso;
    put(new Build().ink('#1d6a36').at(0, .60 * H, -.11 * H).ball(.465 * H, .45 * H, .465 * H, 10, 6), cloth(CLOTH), head);   // shaved sides
    const moh = group(head, 0, 0, 0); h.x.mohawk = moh; const hi = new Build().ink('#2fe85c'), tip = new Build().ink('#b8ffc8'), N = 9;
    for (let i = 0; i < N; i++) { const t = i / (N - 1), zf = lerp(.32, -.38, t), y0 = .97 - .75 * (zf + .03) ** 2, hh = (.55 + .5 * Math.sin(PI * (.06 + .88 * t))) * H * (i % 2 ? .72 : 1), tilt = zf * 1.4;
      hi.at(0, y0 * H + hh * .3, zf * H, tilt, 0, 0).ball(.1 * H, hh * .5, .19 * H, 6, 4); tip.at(0, y0 * H + hh * .66, zf * H + Math.sin(tilt) * hh * .2, tilt, 0, 0).ball(.075 * H, hh * .3, .14 * H, 6, 3); }
    put(hi, mat({ map: CLOTH, glow: LIFT + .25 }), moh); put(tip, mat({ glow: LIFT + .55 }), moh);
    const gg = new Build().ink('#241812'); gg.at(0, .76 * H, -.02 * H).tube(.478 * H, .478 * H, .1 * H, 16, 0); gg.at(0, .8 * H, .37 * H, -.35, 0, 0).box(.08 * H, .05 * H, .05 * H);   // strap, bridge
    put(gg, cloth(CLOTH), head);
    const rim = new Build().ink('#d0a050'), glass = new Build().ink('#7ae8ff');
    for (const s of [-1, 1]) { rim.at(s * .21 * H, .87 * H, .34 * H, PI / 2 - .5, 0, 0).tube(.17 * H, .17 * H, .08 * H, 12, -.04 * H); glass.at(s * .21 * H, .87 * H, .34 * H, PI / 2 - .5, 0, 0).tube(.125 * H, .125 * H, .09 * H, 12, -.045 * H); }
    put(rim, shiny(.9), head); put(glass, mat({ env: 1, glow: .5 }), head);
    const stud = new Build().ink('#d8dcea'); for (const s of [-1, 1]) { stud.at(s * .45 * H, .42 * H, .0).ball(.04 * H, .04 * H, .04 * H, 6, 4); stud.at(s * .45 * H, .31 * H, .0).ball(.04 * H, .04 * H, .04 * H, 6, 4); }   // ear studs
    put(stud, shiny(1), head);
    put(layer(w, [[-.05, .02], [.08, .024], [.22, .028], [.34, .03], [.44, .024], [.485, .014]]), mat({ map: jacketTex(), env: .45, glow: LIFT }), torso);
    const sp = new Build().ink('#d8dcea'); for (const s of [-1, 1]) { const sx = s * .195 * w; for (let k = 0; k < 3; k++) spike(sp, [sx + s * k * .035, .475 - k * .012, (k - 1) * .02], [s * .45, 1, 0], .09 - k * .008, .026, .004, 6); }   // shoulder spikes
    for (let i = 0; i < 6; i++) sp.at(.0, .0, 0).box(.014, .014, .014, -.07 + i * .028, .06 + i * 0.003, chestZ(w, .06, -.07 + i * .028, .028));   // hem studs
    put(sp, shiny(1, .3), torso);
    put(new Build().ink('#14121a').at(-.07, .5, .075, .3, 0, .55).box(.1, .03, .075).at(.07, .5, .075, .3, 0, -.55).box(.1, .03, .075), shiny(.35), torso);   // popped collar
    for (const s of ['L', 'R']) { const el = h.arm[s].el, f = new Build().ink('#14121a');   // ripped jacket sleeve: ragged teeth hang below the elbow, a spiked wristband on the forearm
      for (let k = 0; k < 8; k++) { const a = k / 8 * PI * 2; f.at(Math.cos(a) * .056, .004, Math.sin(a) * .056, 0, PI / 2 - a, 0).tri([-.016, 0, 0], [.016, 0, 0], [0, -.05 - (k % 3) * .02, 0]); }
      put(f, flat(), el);
      const wr = new Build().ink('#14121a').at(0, -.2, 0).tube(.056, .056, .05, 10, 0); for (let k = 0; k < 5; k++) { const a = k / 5 * PI * 2; spike(wr, [Math.cos(a) * .056, -.175, Math.sin(a) * .056], [Math.cos(a), .2, Math.sin(a)], .035, .012, .003, 4); }
      put(wr, shiny(.8), el); }
    const pm = h.leg.L.hp.children.find((c) => c.isMesh).material; pm.uniforms.map.value = tartanTex(); pm.uniforms.uTint.value.set(1, 1, 1);
    boots(h, '#0e0c12', { w: .125, h: .17, toe: '#d8dcea' });
    for (const s of ['L', 'R']) put(new Build().ink('#f0d030').box(.1, .015, .09, 0, .13, .05).box(.1, .015, .09, 0, .08, .05), flat(), h.leg[s].ft);   // yellow laces
    const bub = new Build().ink('#ff8fc8').ball(1, 1, 1, 10, 7); const bm = mat({ glow: .5, env: .3 }), bubble = new THREE.Mesh(bub.geo({ crease: 80 }), bm); bubble.position.set(0, .22 * H, .46 * H); bubble.visible = false; bubble.scale.setScalar(.001); head.add(bubble); h.x.bubble = bubble;
  },

  mortimer(h) {   // mad scientist: wild white hair, round glasses (person's own), bow tie, open lab coat with a glowing vial in the pocket
    const H = h.H, w = .95, head = h.head, torso = h.torso, hr = new Build().ink('#f6f6fa');
    hr.at(0, .68 * H, -.12 * H).ball(.55 * H, .44 * H, .54 * H, 10, 7);
    const dirs = [[0, 1, 0, .6], [.5, .9, .05, .55], [-.5, .9, .05, .55], [0, .95, -.45, .5], [.4, .8, -.55, .5], [-.4, .8, -.55, .5], [.85, .55, -.25, .6], [-.85, .55, -.25, .6], [1, .1, -.1, .62], [-1, .1, -.1, .62], [.8, .25, -.6, .5], [-.8, .25, -.6, .5], [0, .5, -1, .45], [.55, 1, .38, .4], [-.55, 1, .38, .4], [.95, -.2, .05, .4], [-.95, -.2, .05, .4], [0, .8, .65, .32]];
    for (const [x, y, z, len] of dirs) { const l = Math.hypot(x, y, z); spike(hr, [x / l * .44 * H, .66 * H + y / l * .38 * H, -.12 * H + z / l * .44 * H], [x, y, z], len * H, .13 * H, .012 * H, 6); }
    put(hr, cloth(CLOTH), head);
    put(layer(w, [[-.06, .008], [.1, .008], [.3, .01], [.44, .008], [.5, .006]], { ink: '#a8c4f0', skip: (i, j) => j < 3 || j > 6 }), cloth(CLOTH), torso);   // the shirt showing through the coat
    const coat = layer(w, [[-.52, 0, .27, .22], [-.3, 0, .235, .19], [-.1, 0, .2, .16], [.1, .03], [.3, .032], [.44, .026], [.5, .012]], { skip: FRONT_GAP, ao: .78 });
    put(coat, mat({ map: coatTex(), env: .12, glow: LIFT }), torso);
    h.x.coat = coat;
    put(new Build().ink('#f4f4ee').at(-.07, .5, .08, .25, .3, .6).box(.1, .03, .08).at(.07, .5, .08, .25, -.3, -.6).box(.1, .03, .08), cloth(CLOTH), torso);   // collar wings
    put(new Build().ink('#e0243a').at(-.04, .475, .1, 0, .2, .15).box(.06, .04, .02).at(.04, .475, .1, 0, -.2, -.15).box(.06, .04, .02).ink('#8a1020').at(0, .475, .105).box(.025, .03, .025), flat(), torso);   // bow tie
    put(new Build().ink('#d8dae4').box(.07, .08, .03, .13, .3, .115).ink('#e03030').box(.012, .06, .012, .115, .36, .125).ink('#2a5ae0').box(.012, .06, .012, .14, .36, .125), flat(), torso);   // breast pocket and pens
    put(new Build().ink('#7dff7a').box(.022, .1, .022, .15, .37, .1), mat({ glow: 1.1 }), torso);   // the glowing vial
    boots(h, '#4a3020', { w: .1, h: .1 });
  },

  vinny(h) {   // slick: big pompadour, aviators, brown leather jacket with a popped collar, gold chain, white tee, pointy shoes
    const H = h.H, w = 1.16, head = h.head, torso = h.torso, hr = new Build().ink('#2a1a1c');
    hr.at(0, .6 * H, -.11 * H).ball(.47 * H, .46 * H, .47 * H, 12, 8); hr.at(0, 1.0 * H, .17 * H, -.32, 0, 0).ball(.41 * H, .3 * H, .6 * H, 10, 6); hr.at(0, .9 * H, .46 * H, -.95, 0, 0).ball(.34 * H, .15 * H, .22 * H, 8, 5);
    for (const s of [-1, 1]) hr.at(s * .42 * H, .56 * H, .0).box(.06 * H, .3 * H, .17 * H).at(s * .21 * H, .93 * H, .5 * H, -.6, 0, s * .2).ball(.12 * H, .08 * H, .12 * H, 6, 4);
    put(hr, mat({ map: CLOTH, env: .5, glow: LIFT }), head);
    put(new Build().ink('#6a5a8a').at(0, 1.13 * H, .1 * H, -.32, 0, 0).ball(.13 * H, .03 * H, .42 * H, 6, 3), mat({ env: 1, glow: LIFT + .1 }), head);   // the shine
    const av = new Build().ink('#d8b24a'), lens = new Build().ink('#1a1622');
    for (const s of [-1, 1]) { av.at(s * .215 * H, .52 * H, .485 * H).ball(.2 * H, .18 * H, .03 * H, 10, 6); lens.at(s * .215 * H, .515 * H, .505 * H).ball(.17 * H, .15 * H, .03 * H, 10, 6); av.at().beam([s * .4 * H, .55 * H, .46 * H], [s * .46 * H, .52 * H, .0], .03 * H, .04 * H); }   // at() with no arguments resets the transform: beam and box add to whatever .at() was last
    av.at().box(.12 * H, .035 * H, .035 * H, 0, .58 * H, .5 * H); put(av, shiny(.9), head); put(lens, shiny(1.3, .02), head);
    put(layer(w, [[-.06, .008], [.1, .008], [.3, .01], [.44, .008], [.5, .006]], { ink: '#ffffff', skip: (i, j) => j < 3 || j > 6 }), cloth(CLOTH), torso);   // white tee in the V
    put(layer(w, [[-.1, .026], [.08, .03], [.22, .034], [.34, .034], [.44, .028], [.48, .016]], { skip: FRONT_GAP, ao: .8 }), mat({ map: leatherTex(), env: .5, glow: LIFT }), torso);
    put(new Build().ink('#4a2a18').at(-.085, .5, .09, .5, .35, .7).box(.12, .035, .09).at(.085, .5, .09, .5, -.35, -.7).box(.12, .035, .09).at(-.13, .47, -.02, .0, 0, .5).box(.1, .035, .09).at(.13, .47, -.02, 0, 0, -.5).box(.1, .035, .09), mat({ map: leatherTex(), env: .5, glow: LIFT }), torso);   // the popped collar
    const ch = new Build().ink('#ffd23a'); for (let i = 0; i <= 14; i++) { const a = lerp(-1.25, 1.25, i / 14), x = .13 * Math.sin(a), y = .5 - .2 * Math.cos(a) * .9 + .02, z = chestZ(w, y, x, .008); ch.at(x, y, z).ball(.014, .014, .014, 6, 4); }
    ch.at(0, .285, chestZ(w, .285, 0, .014)).box(.05, .05, .018); put(ch, mat({ env: 1, glow: LIFT + .3 }), torso);
    boots(h, '#0e0c12', { w: .1, h: .09, toe: '#1a1824' });
  },

  gladys(h) {   // granny: grey curlers, lilac cardigan, pearls (person's own), a red handbag on a strap, white socks and sensible shoes
    const H = h.H, w = 1.04, head = h.head, torso = h.torso, hr = new Build().ink('#cfd2dc');
    hr.at(0, .6 * H, -.11 * H).ball(.5 * H, .47 * H, .5 * H, 12, 8); hr.at(0, .5 * H, -.38 * H).ball(.44 * H, .42 * H, .2 * H, 10, 6);
    put(hr, cloth(CLOTH), head);
    const cur = [new Build().ink('#ff8fc0'), new Build().ink('#8fe8ff'), new Build().ink('#ffe48a')], curE = new Build().ink('#d8dce8'); let k = 0;
    const roller = (x, y, z, ax) => { const b = cur[k++ % 3], r = ax === 'x' ? [0, 0, PI / 2] : [PI / 2, 0, 0]; b.at(x * H, y * H, z * H, ...r).tube(.13 * H, .13 * H, .4 * H, 8, -.2 * H); curE.at(x * H, y * H, z * H, ...r).tube(.136 * H, .136 * H, .04 * H, 8, .16 * H).tube(.136 * H, .136 * H, .04 * H, 8, -.2 * H); };
    for (const [x, y, z, ax] of [[0, 1.03, .2, 'x'], [0, 1.13, -.05, 'x'], [0, 1.09, -.3, 'x'], [-.4, .95, 0, 'z'], [.4, .95, 0, 'z'], [-.38, .84, -.3, 'z'], [.38, .84, -.3, 'z'], [0, .82, -.5, 'x'], [-.19, .98, .3, 'x'], [.19, .98, .3, 'x']]) roller(x, y, z, ax);
    for (const b of cur) put(b, mat({ env: .3, glow: LIFT + .1 }), head); put(curE, shiny(.9), head);
    put(layer(w, [[-.16, 0, .21, .16], [-.04, .028], [.1, .028], [.24, .03], [.4, .016]], { ink: '#ffffff', ao: .8 }), mat({ map: cardiTex(), tint: '#b79ad8', glow: LIFT }), torso);   // cardigan: long, over the hips
    const bt = new Build().ink('#f4ecd8'); for (let i = 0; i < 5; i++) bt.at(0, .02 + i * .085, chestZ(w, .02 + i * .085, 0, .034)).ball(.014, .014, .01, 6, 4); put(bt, flat(.3), torso);
    put(new Build().ink('#9a7ac0').box(.1, .1, .04, .12 * w, .0, chestZ(w, .0, .12 * w, .03)).box(.1, .1, .04, -.12 * w, .0, chestZ(w, .0, -.12 * w, .03)), cloth(KNIT), torso);   // patch pockets
    const bag = group(torso, .24 * w, .4, 0); h.x.bag = bag;   // hung from the left shoulder: swings with every step
    put(new Build().ink('#5a3a28').box(.018, .38, .02, 0, -.19, 0).box(.02, .1, .02, .02, -.44, 0), flat(), bag);
    const body = new Build().ink('#c4403a').box(.2, .17, .09, .02, -.5, 0).ink('#9a2e2a').box(.21, .03, .095, .02, -.43, 0); put(body, mat({ env: .4, glow: LIFT }), bag);
    const flap = group(bag, .02, -.42, -.045); h.x.flap = flap; put(new Build().ink('#d4504a').box(.2, .02, .11, 0, .0, .05).ink('#ffd23a').box(.04, .03, .012, 0, -.005, .106), mat({ env: .6, glow: LIFT }), flap);
    const cd = new THREE.Mesh(new Build().ink('#ff3a4a').ball(.03, .03, .03, 8, 5).geo(), mat({ glow: .4, env: .5 })); cd.visible = false; h.arm.L.hand.add(cd); cd.position.set(0, -.07, .04); h.x.candy = cd;
    for (const s of ['L', 'R']) put(new Build().ink('#f4f4f4').tube(.056, .056, .11, 8, -.02), flat(), h.leg[s].ft);   // ankle socks
    boots(h, '#6a4a36', { w: .104, h: .06 });
  },
};

// ---------------------------------------------------------------- little extras shared by the idles: a glint star and a pink film of gum
const starTex = memo(() => tex(32, 32, (g) => { g.clearRect(0, 0, 32, 32); const q = g.createRadialGradient(16, 16, 0, 16, 16, 14); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 32, 32);
  g.fillStyle = '#fff'; g.beginPath(); g.moveTo(16, 0); g.lineTo(18.2, 13.8); g.lineTo(32, 16); g.lineTo(18.2, 18.2); g.lineTo(16, 32); g.lineTo(13.8, 18.2); g.lineTo(0, 16); g.lineTo(13.8, 13.8); g.fill(); }, { soft: true, mip: false }));
function star(parent, x, y, z, size) {   // a four-point glint that faces +z; scale it from 0 to 1 and back
  const m = new THREE.Mesh(new Build().ink('#ffffff').quad([-1, -1, 0], [1, -1, 0], [1, 1, 0], [-1, 1, 0]).geo(), mat({ map: starTex(), alpha: 'add', glow: 1.6, nofog: true })); m.position.set(x, y, z); m.userData.size = size; m.scale.setScalar(.0001); m.renderOrder = 7; parent.add(m); return m;
}
const EXTRA = {
  pixie(h) { const H = h.H, f = new THREE.Mesh(new Build().ink('#ff8fc8').ball(.34 * H, .17 * H, .06 * H, 10, 5).geo({ crease: 80 }), mat({ glow: .5, env: .3 })); f.position.set(0, .2 * H, .45 * H); f.visible = false; h.head.add(f); h.x.film = f; },
  mortimer(h) { h.x.glint = star(h.head, .222 * h.H, .54 * h.H, .56 * h.H, .22 * h.H); },
  vinny(h) { h.x.glint = star(h.head, .27 * h.H, .56 * h.H, .535 * h.H, .24 * h.H); },
};
const TOPTEX = { gladys: () => KNIT };
export function buildPreset(i, parent) {
  const K = PRESETS[i], P = K.look, h = person({ ...P.person, topTex: (TOPTEX[K.key] || (() => CLOTH))(), lift: LIFT }, parent);
  h.preset = i; h.x = {}; BUILD[K.key](h, P); if (EXTRA[K.key]) EXTRA[K.key](h); h.setMood(P.mood); h.mood = P.mood; return h;
}

// ---------------------------------------------------------------- the ink outline: a fattened, back-faced, dark copy of every part (the same trick as the red outline on the zombie under your aim)
const hulls = new Map(), OUTM = memo(() => { const m = mat({ unlit: true, tint: '#08060f', glow: .04 }); m.side = THREE.BackSide; return m; });
function hullOf(geo, K) {
  const key = geo.uuid + ':' + K; let h = hulls.get(key); if (h) return h; const g0 = geo.index ? geo.toNonIndexed() : geo, P = g0.attributes.position, N = g0.attributes.normal, n = P.count, acc = new Map(), kk = (i) => Math.round(P.getX(i) * 300) + ',' + Math.round(P.getY(i) * 300) + ',' + Math.round(P.getZ(i) * 300);
  for (let i = 0; i < n; i++) { const k = kk(i); let a = acc.get(k); if (!a) acc.set(k, a = [0, 0, 0]); a[0] += N.getX(i); a[1] += N.getY(i); a[2] += N.getZ(i); }
  const pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = acc.get(kk(i)), l = Math.hypot(a[0], a[1], a[2]) || 1; pos[i * 3] = P.getX(i) + a[0] / l * K; pos[i * 3 + 1] = P.getY(i) + a[1] / l * K; pos[i * 3 + 2] = P.getZ(i) + a[2] / l * K; }
  h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.BufferAttribute(pos, 3)); h.setAttribute('normal', N.clone()); h.setAttribute('uv', g0.attributes.uv.clone()); h.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3)); hulls.set(key, h); return h;
}
export function inkOutline(h, K = .03, minSize = .27) {   // parts smaller than minSize metres get no hull: their outline is under a pixel at the render size, and every hull is one more object to cull, sort and draw
  h.g.updateMatrixWorld(true); const ms = [], sc = new THREE.Vector3(), bb = new THREE.Box3();
  h.g.traverse((o) => {
    if (!o.isMesh || o.userData.hull || o.material.transparent || o.geometry.attributes.position.count <= 24) return;
    o.geometry.computeBoundingBox(); bb.copy(o.geometry.boundingBox); o.getWorldScale(sc); bb.min.multiply(sc); bb.max.multiply(sc); const d = bb.max.sub(bb.min); if (Math.max(d.x, d.y, d.z) >= minSize) ms.push(o);
  });
  for (const m of ms) { const hm = new THREE.Mesh(hullOf(m.geometry, K), OUTM()); hm.userData.hull = true; hm.matrixAutoUpdate = false; m.add(hm); }   // the hull sits exactly on its part: no local matrix to recompute each frame
  return h;
}

// ---------------------------------------------------------------- in play: the loose parts swing (the mohawk, the handbag, the hammer, the coat), called every frame with the pose clock and the speed
export function heroTick(h, t, spd, hurt = 0) {
  const x = h.x; if (!x) return; const k = clamp(spd / 3), w = t * 6.2 * 1.7;
  if (x.mohawk) { x.mohawk.rotation.x = k * .07 * Math.sin(w * 2) - .04 * k; x.mohawk.rotation.z = .03 * Math.sin(t * 3.1); }
  if (x.bag) { x.bag.rotation.z = .1 + k * .1 * Math.sin(w + 1); x.bag.rotation.x = k * .32 * Math.sin(w + .6); }
  if (x.hammer) { x.hammer.rotation.x = k * .4 * Math.sin(w + .4); x.hammer.rotation.z = -.05 - k * .05; }
  if (x.bubble) {   // Pixie: stand still for a few seconds and she blows a bubble, then pops it (the same bubble as on the menu card)
    const dt = x.lt === undefined ? 0 : clamp((t - x.lt) / 2.4, 0, .1); x.lt = t; x.still = spd < .4 ? (x.still || 0) + dt : 0;
    const u = x.still - 4, ph = u % 7, on = u > 0 && ph < 2.7, bs = (.14 + .3 * clamp(ph / 2.4)) * h.H * (ph > 2.4 ? 1 + (ph - 2.4) * 3 : 1);
    x.bubble.visible = on; if (on) { x.bubble.scale.setScalar(Math.max(.001, bs)); x.bubble.position.set(0, .2 * h.H, .46 * h.H + bs * .8); }
  }
}

// ---------------------------------------------------------------- the menu: a relaxed stance and one little show per character, on a loop (t = seconds since this character was picked)
const _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion();
// IK for one arm, blended with whatever pose the arm is in now (k 0..1)
function arm(h, s, x, y, z, pole, k = 1) {
  if (k < .004) return; const a = h.arm[s]; if (k > .996) { h.reach(s, x, y, z, pole); return; }
  _qa.copy(a.sh.quaternion); const e0 = a.el.rotation.x; h.reach(s, x, y, z, pole); _qb.copy(a.sh.quaternion); a.sh.quaternion.slerpQuaternions(_qa, _qb, k); a.el.rotation.x = lerp(e0, a.el.rotation.x, k);
}
export function stand(h, t, k = 0) {
  const b = Math.sin(t * 2.1 + k), sw = Math.sin(t * .7 + k);
  h.hips.position.set(.012 * sw, .92 + .006 * b, 0); h.hips.rotation.set(0, .04 * sw, 0); h.torso.rotation.set(.02 * b, .05 * Math.sin(t * .8 + k), -.015 * sw); h.head.rotation.set(0, .12 * Math.sin(t * .6 + k), 0);
  for (const s of ['L', 'R']) { const a = h.arm[s]; a.sh.rotation.set(.04 * b, 0, a.s * .13); a.el.rotation.set(-.2, 0, 0); h.leg[s].hp.rotation.set(0, 0, h.leg[s].s * .05); h.leg[s].kn.rotation.set(0, 0, 0); }
  h.leg.R.hp.rotation.x = -.04 * sw; h.leg.L.hp.rotation.x = .04 * sw;
}
const env = (u, a, b, c, d) => kf(u, [[a, 0], [b, 1, 'out'], [c, 1], [d, 0]]);   // 0 -> 1 between a and b, held until c, back to 0 at d
const IDLE = {
  rusty(h, t) {   // tips his cap, then glances over his shoulder
    const u = t % 9, tip = env(u, 1.1, 1.7, 2.6, 3.2), g = env(u, 5.0, 5.5, 6.6, 7.1);
    arm(h, 'R', -.1, .9, .2, [-1, -.15, -.2], tip); h.head.rotation.x += .16 * tip; h.head.rotation.y += g * .8 * Math.sin((u - 5) * 3.2); h.torso.rotation.y += g * .25 * Math.sin((u - 5) * 3.2);
    h.setMood(tip > .5 || g > .5 ? 'smug' : 'grit'); h.leg.L.kn.rotation.x = .1 * g * Math.abs(Math.sin(u * 8));
  },
  hank(h, t) {   // arms crossed, taps a boot, shakes his head, checks his watch
    const u = t % 10, c = kf(u, [[0, 0], [.5, 1, 'out'], [9, 1], [9.6, 0]]), tap = env(u, 1.5, 1.7, 4.4, 4.6), shake = env(u, 3.0, 3.2, 4.4, 4.7), watch = env(u, 5.8, 6.4, 8.2, 8.8);
    arm(h, 'R', .13, .31, .17, [-.3, -1, .6], c); arm(h, 'L', -.13, .27, .19, [.3, -1, .6], c * (1 - watch)); arm(h, 'L', .02, .56, .3, [.4, -1, .1], watch);
    h.leg.R.hp.rotation.x += -.1 * tap - .22 * tap * Math.max(0, Math.sin(u * 11)); h.leg.R.kn.rotation.x = .3 * tap * Math.max(0, Math.sin(u * 11)); h.head.rotation.y += shake * .5 * Math.sin((u - 3) * 9); h.head.rotation.x += .3 * watch; h.torso.rotation.x += .05 * watch;
    h.setMood(shake > .3 ? 'smug' : 'grit');
  },
  pixie(h, t) {   // hands in the jacket, bobbing to a beat she can hear, chewing; blows a bubble, pops it, peels the gum off her face
    const u = t % 8, bob = Math.abs(Math.sin(t * 5)), x = h.x, grow = kf(u, [[0, 0], [1.0, 0], [1.2, .2, 'out'], [3.6, 1, 'l'], [3.62, 1.12]]), popped = u > 3.62 && u < 5.6, peel = env(u, 4.5, 4.9, 5.1, 5.5);
    h.hips.position.y += .03 * bob; h.torso.rotation.z += .05 * Math.sin(t * 5 - .8); h.head.rotation.z += .08 * Math.sin(t * 5); h.head.rotation.x += .05 * Math.sin(t * 5 + 1) + .025 * Math.sin(t * 19) * (1 - popped);
    arm(h, 'R', -.21, .09, .08, [-1, -.2, -.7]); arm(h, 'L', .21, .09, .08, [1, -.2, -.7]); arm(h, 'R', -.06, .62, .2, [-1, .3, -.2], peel);
    x.bubble.visible = u > 1.0 && u < 3.62; const bs = (.14 + .3 * grow) * h.H * (1 + .03 * Math.sin(u * 22)); x.bubble.scale.setScalar(Math.max(.001, bs)); x.bubble.position.set(0, .2 * h.H, .46 * h.H + bs * .8);
    x.film.visible = popped && peel < .98; x.film.scale.set(1 + .05 * Math.sin(t * 9), 1, 1);
    h.setMood(u > 3.62 && u < 4.4 ? 'shock' : 'grit'); if (u > 3.62 && u < 3.75) { x.bubble.visible = true; x.bubble.scale.setScalar(h.H * .9 * (1 + (u - 3.62) * 5)); }
  },
  mortimer(h, t) {   // pushes his glasses up, then laughs like a man with a plan
    const u = t % 9, a = env(u, 1.0, 1.5, 2.8, 3.3), l = env(u, 5.0, 5.3, 7.0, 7.6), x = h.x;
    arm(h, 'R', -.01, .76, .25 + .015 * Math.sin(u * 14) * a, [-1, -.3, -.2], a); h.head.rotation.x += -.06 * a + .02 * Math.sin(u * 14) * a; h.head.rotation.z += .08 * a;
    arm(h, 'R', -.34, .62, .08, [-1, 0, -.3], l); arm(h, 'L', .34, .62, .08, [1, 0, -.3], l); h.torso.rotation.x += -.12 * l + .035 * l * Math.sin(t * 26); h.head.rotation.x += -.28 * l + .06 * l * Math.sin(t * 26); h.torso.rotation.z += .04 * l * Math.sin(t * 13);
    x.glint.scale.setScalar(Math.max(.0001, x.glint.userData.size * kf(u, [[0, 0], [3.0, 0], [3.2, 1, 'out'], [3.6, 0]]))); x.glint.rotation.z = u * 2;
    h.setMood(l > .3 ? 'shock' : a > .3 ? 'smug' : 'shock');
  },
  vinny(h, t) {   // combs the quiff, a glint off the shades, straightens his collar, shrugs
    const u = t % 9.5, c = env(u, 1.0, 1.4, 3.2, 3.7), g = kf(u, [[0, 0], [3.9, 0], [4.05, 1, 'out'], [4.45, 0]]), col = env(u, 5.4, 5.9, 7.2, 7.8), sh = env(u, 7.2, 7.5, 8.1, 8.5), x = h.x, st = Math.sin((u - 1.4) * 7);
    arm(h, 'R', -.2 - .02 * st, .8 + .02 * st, .08 + .06 * st, [-1, -.3, .1], c); h.head.rotation.z += -.1 * c; h.head.rotation.y += .1 * c;
    arm(h, 'R', -.1, .52, .13, [-1, -.4, .1], col); arm(h, 'L', .1, .52, .13, [1, -.4, .1], col); h.head.rotation.x += -.1 * col; h.torso.rotation.x += -.05 * col;
    for (const s of ['L', 'R']) h.arm[s].sh.rotation.z += h.arm[s].s * .35 * sh; h.torso.rotation.z += .03 * sh;
    x.glint.scale.setScalar(Math.max(.0001, x.glint.userData.size * g)); x.glint.rotation.z = u * 3;
    h.setMood(c > .5 || g > .3 ? 'smug' : 'smug');
  },
  gladys(h, t) {   // checks her handbag, finds a peppermint, enjoys it, snaps the bag shut
    const u = t % 11, x = h.x, reach = env(u, 1.0, 1.7, 5.2, 5.9), open = kf(u, [[0, 0], [1.7, 0], [2.1, 1, 'back'], [4.9, 1], [5.3, 0]]), dip = kf(u, [[0, 0], [2.1, 0], [2.5, 1], [3.0, .2], [3.3, 1], [3.9, 0]]), mouth = env(u, 3.9, 4.5, 4.8, 5.3), have = u > 3.4 && u < 4.75;
    x.bag.rotation.z = .1 + .05 * Math.sin(t * 1.3) + .08 * reach * Math.sin((u - 1) * 6) * (1 - mouth); x.flap.rotation.x = -1.35 * open;
    arm(h, 'L', .3 + .01 * Math.sin(u * 9) * dip, -.03 - .09 * dip, .05, [1, -.2, .3], reach * (1 - mouth)); arm(h, 'L', .0, .58, .19, [1, -.3, .1], mouth);
    h.head.rotation.x += .28 * reach * (1 - mouth); h.head.rotation.y += .3 * reach * (1 - mouth); x.candy.visible = have; h.setMood(mouth > .4 ? 'smug' : 'focus');
  },
};
// hop and cheer when the player pokes the card; returns nothing, run after the idle
function cheer(h, k, t) {
  if (k <= 0) return; h.hips.position.y += .14 * Math.abs(Math.sin(t * 13)) * k; for (const s of ['L', 'R']) { h.arm[s].sh.rotation.z = lerp(h.arm[s].sh.rotation.z, h.arm[s].s * (2.5 + .3 * Math.sin(t * 18)), k); h.arm[s].el.rotation.x = lerp(h.arm[s].el.rotation.x, -.3, k); }
  h.head.rotation.x -= .1 * k;
}
export function menuPose(h, t, poke = 0) {
  const key = PRESETS[h.preset].key; stand(h, t, h.preset); IDLE[key](h, t); const pk = poke > 0 && poke < 1 ? Math.sin(poke * PI) : 0; cheer(h, pk, t);
  // a first flourish when she or he steps on: a quick hop and a nod (before the show starts)
  if (t < .6) { const k = Math.sin(t / .6 * PI); h.hips.position.y += .08 * k; h.head.rotation.x -= .12 * k; }
}
