// Dead Ink things you buy and things you pick up: perk vending machines, wall gun boards, coins and cash, ammo, medkits, rage cores and gun drops.
// Same recipe as the police car: chamfered hulls, painted textures, small hardware. Bold shapes and big letters, because the render is small.
import { THREE, Build, mat, tex, rect, speckle, grime, shade, blot, words, css, rnd, group } from '../kit/ps2.js';
import { bevel, disc, darker } from './props.js';
import { makeGun } from './actors.js';

const M = {}; const memo = (k, f) => (M[k] ||= f());
const tint = (h, k) => darker(h, k);

// ---------------------------------------------------------------- icons drawn on the machines and boards
function icon(g, kind, cx, cy, s, c) {
  g.save(); g.translate(cx, cy); g.scale(s, s); g.fillStyle = c; g.strokeStyle = '#120c1c'; g.lineWidth = 2.6; g.lineJoin = 'round'; g.lineCap = 'round';
  if (kind === 'fire') {                                      // three bullets with speed streaks
    for (const [y, o] of [[-9, 0], [0, 6], [9, 2]]) { g.beginPath(); g.moveTo(-16 + o, y - 3); g.lineTo(8 + o, y - 3); g.quadraticCurveTo(17 + o, y, 8 + o, y + 3); g.lineTo(-16 + o, y + 3); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#f4e8c8'; g.fillRect(-20 + o, y - 3, 6, 6); g.fillStyle = c; }
  } else if (kind === 'heart') {
    g.beginPath(); g.moveTo(0, 14); g.bezierCurveTo(-24, -2, -14, -20, 0, -8); g.bezierCurveTo(14, -20, 24, -2, 0, 14); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.fillRect(-2.5, -6, 5, 13); g.fillRect(-6.5, -2, 13, 5);
  } else if (kind === 'bolt') {
    g.beginPath(); g.moveTo(5, -17); g.lineTo(-11, 3); g.lineTo(-1, 3); g.lineTo(-6, 17); g.lineTo(12, -4); g.lineTo(2, -4); g.closePath(); g.fill(); g.stroke();
  } else if (kind === 'mag') {                                // a magazine with a reload arrow
    g.beginPath(); g.moveTo(-9, -15); g.lineTo(9, -15); g.lineTo(11, 8); g.lineTo(-7, 8); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#f4e8c8'; for (let i = 0; i < 3; i++) g.fillRect(-6, -11 + i * 6, 14, 3.5); g.fillStyle = c;
    g.lineWidth = 3.2; g.strokeStyle = '#fff'; g.beginPath(); g.arc(1, 10, 9, Math.PI * .1, Math.PI * 1.25); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(-9, 11); g.lineTo(-3, 3); g.lineTo(-13, 5); g.fill();
  } else if (kind === 'pap') {                                // a gun with sparks
    g.beginPath(); g.moveTo(-18, -4); g.lineTo(12, -4); g.lineTo(12, 3); g.lineTo(-4, 3); g.lineTo(-6, 14); g.lineTo(-13, 14); g.lineTo(-11, 3); g.lineTo(-18, 3); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#fff'; for (const [x, y, r] of [[16, -10, 4], [22, 0, 3], [15, 8, 3.4]]) { g.beginPath(); g.moveTo(x, y - r * 1.7); g.lineTo(x + r * .5, y - r * .5); g.lineTo(x + r * 1.7, y); g.lineTo(x + r * .5, y + r * .5); g.lineTo(x, y + r * 1.7); g.lineTo(x - r * .5, y + r * .5); g.lineTo(x - r * 1.7, y); g.lineTo(x - r * .5, y - r * .5); g.closePath(); g.fill(); }
  } else if (kind === 'flame') {                              // special rounds and upgrades (combat package)
    g.beginPath(); g.moveTo(0, 17); g.bezierCurveTo(-14, 16, -17, 3, -8, -6); g.bezierCurveTo(-8, 1, -4, 4, -3, -2); g.bezierCurveTo(-2, -9, 2, -12, 3, -19); g.bezierCurveTo(12, -12, 17, 4, 10, 13); g.bezierCurveTo(8, 16, 4, 17, 0, 17); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#fff3b8'; g.beginPath(); g.moveTo(1, 14); g.bezierCurveTo(-6, 13, -6, 6, 0, 0); g.bezierCurveTo(1, 5, 6, 6, 5, 11); g.bezierCurveTo(4, 14, 3, 14, 1, 14); g.fill();
  } else if (kind === 'snow') {
    for (const [w, col] of [[6.4, '#120c1c'], [3, c]]) { g.lineWidth = w; g.strokeStyle = col; g.beginPath(); for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3; g.moveTo(-Math.cos(a) * 16, -Math.sin(a) * 16); g.lineTo(Math.cos(a) * 16, Math.sin(a) * 16); } for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, x = Math.cos(a) * 10, y = Math.sin(a) * 10; g.moveTo(x, y); g.lineTo(x + Math.cos(a + 2.4) * 5, y + Math.sin(a + 2.4) * 5); g.moveTo(x, y); g.lineTo(x + Math.cos(a - 2.4) * 5, y + Math.sin(a - 2.4) * 5); } g.stroke(); }
  } else if (kind === 'arc') {
    const pts = [[-16, 12], [-7, 1], [-2, 6], [6, -6], [10, -1], [17, -13]]; for (const [w, col] of [[6.5, '#120c1c'], [3.2, c]]) { g.lineWidth = w; g.strokeStyle = col; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); }
    for (const [x, y] of [pts[0], pts[5]]) { g.fillStyle = c; g.beginPath(); g.arc(x, y, 4.4, 0, 6.3); g.fill(); g.stroke(); }
  } else if (kind === 'blast') {
    g.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.2832, r = i % 2 ? 8 : 18; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#fff4c0'; g.beginPath(); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.2832 + .2, r = i % 2 ? 3.5 : 8; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill();
  } else if (kind === 'scrap') {                              // a gear with a square hole
    g.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.2832 - .2, r = i % 4 < 2 ? 18 : 12.5; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#120c1c'; g.fillRect(-5, -5, 10, 10);
  } else if (kind === 'caliber') {                            // a bullet standing up
    g.beginPath(); g.moveTo(-7, 17); g.lineTo(-7, -3); g.quadraticCurveTo(-7, -13, 0, -19); g.quadraticCurveTo(7, -13, 7, -3); g.lineTo(7, 17); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#f4e8c8'; g.fillRect(-7, 8, 14, 5); g.strokeRect(-7, 8, 14, 5);
  } else if (kind === 'rate') {                               // a stopwatch
    g.beginPath(); g.arc(0, 3, 14, 0, 6.3); g.fill(); g.stroke(); g.fillRect(-3.5, -17, 7, 6); g.strokeRect(-3.5, -17, 7, 6); g.fillStyle = '#120c1c'; g.beginPath(); g.arc(0, 3, 10, 0, 6.3); g.fill(); g.strokeStyle = c; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 3); g.lineTo(6, -3); g.moveTo(0, 3); g.lineTo(0, -5); g.stroke();
  } else if (kind === 'bandolier') {                          // a leather strap with four cartridges standing in it
    g.save(); g.rotate(-.45); g.fillStyle = '#8a5a30'; g.beginPath(); g.rect(-21, -3, 42, 9); g.fill(); g.stroke(); g.fillStyle = c;
    for (let i = 0; i < 4; i++) { const x = -15 + i * 10; g.beginPath(); g.moveTo(x - 3.6, 6); g.lineTo(x - 3.6, -7); g.quadraticCurveTo(x, -17, x + 3.6, -7); g.lineTo(x + 3.6, 6); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#e8b040'; g.fillRect(x - 3.6, 0, 7.2, 6); g.strokeRect(x - 3.6, 0, 7.2, 6); g.fillStyle = c; }
    g.restore();
  } else if (kind === 'mule') {                               // a horseshoe, open end up, with three slots in it
    for (const [w, col] of [[10, '#120c1c'], [5.6, c]]) { g.lineWidth = w; g.strokeStyle = col; g.beginPath(); g.arc(0, 3, 13, -Math.PI / 2 + .7, Math.PI * 1.5 - .7); g.stroke(); }
    g.fillStyle = '#120c1c'; for (const [x, y] of [[-12, 0], [-10, 9], [12, 0], [10, 9]]) { g.beginPath(); g.arc(x, y + 1, 1.8, 0, 6.3); g.fill(); }
    g.lineWidth = 2.6; g.strokeStyle = '#120c1c'; g.fillStyle = c; for (const [x, h] of [[-6, 11], [0, 16], [6, 11]]) { g.beginPath(); g.rect(x - 2.4, 14 - h, 4.8, h); g.fill(); g.stroke(); }
  } else if (kind === 'armor') {                              // a shield with a cross
    g.beginPath(); g.moveTo(0, -18); g.lineTo(14, -12); g.lineTo(14, 2); g.quadraticCurveTo(14, 11, 0, 19); g.quadraticCurveTo(-14, 11, -14, 2); g.lineTo(-14, -12); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#120c1c'; g.fillRect(-2.5, -9, 5, 20); g.fillRect(-8, -3, 16, 5);
  }
  g.restore();
}

// ---------------------------------------------------------------- perk vending machine
function machineFront(name, color, ic, sub) {
  return tex(128, 256, (g) => {
    rect(g, 0, 0, 128, 256, '#14101c'); rect(g, 0, 0, 128, 256, css(color, .22));
    shade(g, 4, 4, 120, 44, css(color, 1.2), css(color, .62)); words(g, name, 64, 22, name.length > 10 ? 15 : 19, '#fff8e0', { max: 112, glow: css(color, 1.4) }); if (sub) words(g, sub, 64, 39, 8, '#fff2c8', { max: 100 });   // lit marquee
    for (let i = 0; i < 12; i++) { rect(g, 6 + i * 10, 4, 4, 4, i % 2 ? '#fff4b0' : '#ffb830'); rect(g, 6 + i * 10, 44, 4, 4, i % 2 ? '#ffb830' : '#fff4b0'); }                   // bulb rows
    rect(g, 6, 54, 116, 118, '#0a0712'); rect(g, 8, 56, 112, 114, '#171126');                                                                                          // the glass window
    for (let r = 0; r < 3; r++) { const y = 62 + r * 36; rect(g, 8, y + 30, 112, 4, css(color, .5)); for (let c = 0; c < 5; c++) { const x = 12 + c * 21, h = (r + c) % 3, cc = [css(color, 1.15), '#f4efe0', css(color, .72)][h]; rect(g, x, y + 4, 15, 26, cc); rect(g, x, y + 4, 15, 4, '#2a2632'); rect(g, x + 2, y + 12, 11, 8, 'rgba(255,255,255,.55)'); rect(g, x + 1, y + 4, 3, 26, 'rgba(255,255,255,.35)'); } }
    g.fillStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.moveTo(8, 56); g.lineTo(52, 56); g.lineTo(14, 170); g.lineTo(8, 170); g.fill();                                // glass shine
    rect(g, 6, 178, 116, 56, '#252033'); rect(g, 6, 178, 116, 3, 'rgba(255,255,255,.28)');
    g.fillStyle = css(color, 1.1); g.beginPath(); g.arc(34, 206, 22, 0, 6.3); g.fill(); g.strokeStyle = '#0a0712'; g.lineWidth = 3; g.stroke(); icon(g, ic, 34, 206, .9, '#fff8e0');   // badge with the perk icon
    rect(g, 66, 186, 50, 10, '#0a0712'); rect(g, 70, 189, 42, 4, '#4a4458'); words(g, '$', 112, 191, 9, '#ffd23a');                                                      // coin slot
    for (let i = 0; i < 3; i++) { rect(g, 68 + i * 17, 202, 13, 9, i === 1 ? '#6dff9a' : css(color, 1.2)); rect(g, 68 + i * 17, 202, 13, 2, 'rgba(255,255,255,.5)'); }  // lit buttons
    rect(g, 68, 218, 48, 10, '#0a0712'); words(g, 'INK & CO', 92, 223, 7, '#9a94b0', { max: 44 });
    rect(g, 10, 240, 108, 12, '#0a0712'); rect(g, 10, 238, 108, 2, '#c8c4d4'); rect(g, 14, 244, 100, 5, '#1c1826');                                                       // dispensing tray
    speckle(g, 0, 0, 128, 256, 260, .25, .08, 1); grime(g, 0, 150, 128, 100, 24, .2);
  }, { cap: 256 });
}
/** The lit sign on the machine's marquee, redrawn when the power comes in: `paint(lit, flick)` lights the first `lit` letters (the next one sputters by `flick`, 0 to 1) and warms the plate with them.
 *  With every letter lit it is the sign the machine always had. Returns { map (a canvas texture), paint, letters }. */
export function marqueeSign(name, color, ic) {
  const W = 128, H = 40, size = name.length > 10 ? 15 : 20, n = name.length;
  const draw = (g, lit, flick) => {
    const all = lit >= n, k = all ? 1 : .22 + .5 * (lit / n), A = (v) => Math.min(1, v);
    g.clearRect(0, 0, W, H); shade(g, 0, 0, W, H, css(color, 1.35 * k), css(color, .75 * k)); rect(g, 0, 0, W, 3, `rgba(255,255,255,${.5 * k})`);
    g.strokeStyle = '#fff4b0'; g.globalAlpha = .25 + .75 * k; g.lineWidth = 2; g.setLineDash([3, 5]); g.strokeRect(5, 5, 118, 30); g.setLineDash([]); g.globalAlpha = 1;
    g.globalAlpha = all ? 1 : .3 + .3 * k; icon(g, ic, 18, 20, .55, '#fff8e0'); icon(g, ic, 110, 20, .55, '#fff8e0'); g.globalAlpha = 1;
    g.save(); g.font = `400 ${size}px "Archivo Black"`; g.textBaseline = 'middle'; g.textAlign = 'center';
    const full = g.measureText(name).width, sc = Math.min(1, 76 / full); let x0 = 64 - full * sc / 2;
    for (let i = 0; i < n; i++) {
      const ch = name[i], w = g.measureText(ch).width * sc, adv = g.measureText(name.slice(0, i + 1)).width * sc - g.measureText(name.slice(0, i)).width * sc, mid = x0 + g.measureText(name.slice(0, i)).width * sc + adv / 2;
      const on = i < lit ? 1 : i === lit ? flick : 0;
      g.save(); g.translate(mid, 21); g.scale(sc, 1);
      if (on > .05) { g.shadowColor = css(color, 1.4); g.shadowBlur = size * .42 * on; g.globalAlpha = .9 * on; g.fillStyle = '#fff8e0'; g.fillText(ch, 0, 0); g.shadowBlur = 0; g.globalAlpha = on; g.fillText(ch, 0, 0); g.globalAlpha = 1; }
      else { g.fillStyle = css(color, .3); g.fillText(ch, 0, 0); g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 1; g.strokeText(ch, 0, 0); }
      g.restore();
    }
    g.restore();
  };
  const map = tex(W, H, (g) => draw(g, n, 0), { cap: 128 });
  let last = '';
  return { map, letters: n, paint(lit, flick = 0) { const key = lit + ':' + Math.round(flick * 6); if (key === last) return; last = key; const cv = map.image; draw(cv.getContext('2d'), lit, flick); map.needsUpdate = true; } };
}
/** A maintenance tag in yellow and black ("NO POWER", a bolt with a bar across it). About .8 x .5 m, the pivot is at the top middle so it can swing. */
const tagT = () => memo('noPowerTag', () => tex(128, 80, (g) => {
  rect(g, 0, 0, 128, 80, '#14101c');
  g.save(); g.beginPath(); g.rect(0, 0, 128, 80); g.clip(); g.fillStyle = '#e8b82a'; for (let k = -4; k < 12; k++) { g.beginPath(); g.moveTo(k * 16, 0); g.lineTo(k * 16 + 9, 0); g.lineTo(k * 16 - 11, 80); g.lineTo(k * 16 - 20, 80); g.fill(); } g.restore();
  rect(g, 8, 8, 112, 64, '#1a1424'); rect(g, 8, 8, 112, 3, 'rgba(255,255,255,.2)'); g.strokeStyle = '#05040c'; g.lineWidth = 2; g.strokeRect(8, 8, 112, 64);
  words(g, 'NO', 36, 26, 20, '#ff5a3a', { max: 40, glow: '#ff2a1a' }); words(g, 'POWER', 64, 54, 24, '#ffd23a', { max: 100, glow: '#ff9a30' });
  g.save(); g.translate(96, 26); g.fillStyle = '#ffd23a'; g.strokeStyle = '#05040c'; g.lineWidth = 2; g.lineJoin = 'round'; g.beginPath(); g.moveTo(4, -11); g.lineTo(-8, 3); g.lineTo(-1, 3); g.lineTo(-5, 12); g.lineTo(8, -3); g.lineTo(1, -3); g.closePath(); g.fill(); g.stroke();
  g.strokeStyle = '#ff2a1a'; g.lineWidth = 4; g.beginPath(); g.moveTo(-12, -12); g.lineTo(12, 12); g.stroke(); g.restore();
  rect(g, 4, 36, 4, 4, '#c8c4d4'); rect(g, 120, 36, 4, 4, '#c8c4d4'); speckle(g, 0, 0, 128, 80, 120, .35, .1, 1); grime(g, 0, 0, 128, 80, 8, .25);
}, { cap: 128 }));
/** The tag as a group (pivot at the top, hangs down by two short cords). `k` scales it. Returns the group; .userData.mat is its material. */
export function noPowerTag(parent, k = 1) {
  const g = group(parent), m = mat({ map: tagT(), glow: .45 }), body = new Build().ink('#ffffff');
  body.quad([-.4, -.62, .03], [.4, -.62, .03], [.4, -.1, .03], [-.4, -.1, .03]); body.quad([.4, -.62, -.03], [-.4, -.62, -.03], [-.4, -.1, -.03], [.4, -.1, -.03]);
  body.mesh(m, g); bevel(new Build().ink('#2a2832'), .84, .56, .05, 0, -.36, 0, .03).mesh(memo('tagFrame', () => mat({ env: .3 })), g);
  const cord = new Build().ink('#14101c').beam([-.28, -.1, 0], [0, .1, 0], .018, .018).beam([.28, -.1, 0], [0, .1, 0], .018, .018); cord.mesh(memo('tagCord', () => mat({})), g);
  g.scale.setScalar(k); g.userData.mat = m; return g;
}
/** o.big scales it (Pack-a-Punch); returns the group. Faces +z.
 *  o.live: a parent for the parts that change with the power (front, marquee sign, core and ring, the NO POWER tag). It must be placed exactly where `parent`'s machine is (the world does that).
 *  Everything else is static and gets merged by batch.js. g.userData.live = { front, sign (marqueeSign), mq (the sign's material), bulbs: [[x, y, z]] in machine space, core, ring, tag, k } when o.live is given. */
export function machine(parent, name, color, ic, sub, o = {}) {
  const k = o.big || 1, g = group(parent), live = o.live ? group(o.live) : g, c = o.body || tint(color, .42), pt = bevel;
  const body = new Build();
  pt(body.ink(c), 1.7 * k, 2.55 * k, 1.05 * k, 0, 1.4 * k, 0, .1 * k);                                                                 // main cabinet
  pt(body.ink('#14121a'), 1.82 * k, .2, 1.18 * k, 0, .1, 0, .04);                                                                       // plinth
  pt(body.ink(tint(color, .8)), 1.8 * k, .16 * k, 1.12 * k, 0, 2.7 * k, 0, .05 * k);                                                   // cap
  for (const sx of [-1, 1]) { body.ink(tint(color, .9)); body.box(.07 * k, 2.3 * k, .06 * k, sx * .88 * k, 1.4 * k, .54 * k); }          // coloured front trim
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) body.ink('#2a2832').box(.16, .12, .16, sx * .74 * k, .02, sz * .4 * k);            // feet
  body.mesh(memo('machBody', () => mat({ env: .35 })), g, { crease: 40 });
  // the painted front and the sign on its back: one mesh, so one material that the power can dim
  const frontM = mat({ map: machineFront(name, color, ic, sub), glow: .8 });
  new Build().ink('#ffffff').quad([-.8 * k, .26 * k, .535 * k], [.8 * k, .26 * k, .535 * k], [.8 * k, 2.52 * k, .535 * k], [-.8 * k, 2.52 * k, .535 * k])
    .quad([.8 * k, .5 * k, -.535 * k], [-.8 * k, .5 * k, -.535 * k], [-.8 * k, 2.4 * k, -.535 * k], [.8 * k, 2.4 * k, -.535 * k]).mesh(frontM, live);
  const mq = group(g, 0, 2.86 * k, .1 * k); mq.rotation.x = -.62;                                                                      // a lit marquee that leans out towards the camera
  bevel(new Build().ink(tint(color, .55)), 1.78 * k, .62 * k, .22 * k, 0, 0, 0, .05).mesh(memo('mqBody', () => mat({ env: .2 })), mq);
  const sign = marqueeSign(name, color, ic), mqM = mat({ map: sign.map, glow: 1.15 }), mqL = o.live ? group(live, 0, 2.86 * k, .1 * k) : mq; if (o.live) mqL.rotation.x = -.62;
  new Build().ink('#ffffff').quad([-.82 * k, -.27 * k, .115 * k], [.82 * k, -.27 * k, .115 * k], [.82 * k, .27 * k, .115 * k], [-.82 * k, .27 * k, .115 * k]).mesh(mqM, mqL);
  const bulbPos = [...Array(6)].map((_, i) => [(-.7 + i * .28) * k, 2.66 * k, .6 * k]);
  const bb = new Build().ink(o.live ? '#8a7648' : '#fff0a0'); for (const [x, y, z] of bulbPos) bb.box(.12 * k, .1 * k, .1 * k, x, y, z); const bulbs = bb.mesh(mat({ glow: o.live ? .1 : 1.6 }), g);   // the bulb sockets; a powered machine lights them with sprites (stationsfx.js)
  const L = { front: frontM, sign, mq: mqM, bulbs: bulbPos, k, g: live };
  if (o.pap) {                                                                                                                         // Pack-a-Punch: an energy core and a gun slot
    const coreM = mat({ glow: 1.6 }), ringM = mat({ glow: 1.2 });
    const core = new Build().ink('#d9b8ff').ball(.28 * k, .28 * k, .28 * k, 8, 5).mesh(coreM, live); core.position.set(0, 3.95 * k, 0); g.userData.core = core; L.core = core; L.coreM = coreM;
    const r = new Build().ink('#8a4aff'); r.at(0, 0, 0, Math.PI / 2, 0, 0).tube(.5 * k, .5 * k, .05, 16, -.025).at(); const ring = r.mesh(ringM, live); ring.position.set(0, 3.95 * k, 0); g.userData.ring = ring; L.ring = ring; L.ringM = ringM;
  }
  if (o.live) { const tag = noPowerTag(live, 1.5 * k); tag.position.set(.02 * k, 2.22 * k, .64 * k); tag.rotation.x = .12; L.tag = tag; g.userData.live = L; }
  g.userData.bulbs = bulbs; return g;
}

// ---------------------------------------------------------------- wall gun boards: the gun on pegs in front of its chalk outline, leaning out of the wall
function outline(g, kind, cx, cy, s) {
  g.save(); g.translate(cx, cy); g.scale(s, s); g.strokeStyle = 'rgba(255,255,255,.95)'; g.fillStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 2.4 / s * 1.2; g.lineJoin = 'round'; g.lineCap = 'round';
  const P = (pts) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); g.stroke(); };
  if (kind === 'pistol') { P([[-24, -8], [28, -8], [28, 4], [-4, 4], [-6, 8], [-12, 8], [-12, 30], [-24, 30], [-22, 4], [-24, 4]]); }
  else if (kind === 'smg') { P([[-30, -8], [26, -8], [26, -3], [48, -3], [48, 3], [26, 3], [26, 8], [4, 8], [4, 30], [-8, 30], [-8, 8], [-16, 8], [-18, 22], [-28, 22], [-26, 6], [-44, -4], [-44, -8]]); }
  else if (kind === 'rifle') { P([[-60, -6], [-30, -8], [26, -8], [60, -4], [60, 2], [26, 4], [8, 4], [8, 22], [-4, 22], [-4, 4], [-30, 6], [-36, 12], [-60, 10]]); P([[-14, -8], [14, -8], [14, -16], [-14, -16]]); }
  else if (kind === 'shotgun') { P([[-64, -6], [-30, -9], [30, -9], [66, -6], [66, -1], [30, 1], [-8, 1], [-12, 12], [-22, 12], [-24, 2], [-34, 7], [-64, 12]]); P([[8, 1], [30, 1], [30, 9], [8, 9]]); }
  else if (kind === 'revolver') { P([[-20, -9], [6, -9], [6, 7], [-6, 7], [-8, 12], [-12, 12], [-14, 28], [-28, 24], [-22, 6], [-26, -3]]); g.beginPath(); g.arc(14, 0, 11, 0, 6.3); g.fill(); g.stroke(); P([[24, -6], [60, -6], [60, 2], [24, 2]]); }
  else if (kind === 'typesetter') { P([[-54, -4], [-42, -8], [-42, -12], [24, -12], [24, -6], [40, -6], [40, 0], [58, 0], [58, 6], [40, 6], [40, 9], [6, 9], [6, 30], [-6, 30], [-8, 9], [-42, 9], [-42, 8], [-54, 4]]); P([[18, 9], [32, 9], [30, 26], [18, 26]]); for (let x = -36; x <= 12; x += 8) { g.beginPath(); g.moveTo(x, -12); g.lineTo(x, -5); g.stroke(); } }
  else if (kind === 'longshot') { P([[-62, -4], [-46, -6], [-34, -6], [-34, 8], [-46, 8], [-50, 22], [-60, 20]]); P([[-34, -7], [-4, -7], [-4, 7], [-8, 7], [-10, 26], [-22, 26], [-22, 7], [-34, 7]]); P([[-30, -17], [8, -17], [8, -10], [-30, -10]]); P([[-4, -3], [60, -3], [60, 3], [-4, 3]]); P([[60, -6], [70, -6], [70, 6], [60, 6]]); }
  else if (kind === 'thumper') { P([[-62, -2], [-34, -2], [-34, 5], [-48, 5], [-54, 24], [-62, 24]]); g.beginPath(); g.arc(-14, 0, 21, 0, 6.3); g.fill(); g.stroke(); g.beginPath(); g.arc(-14, 0, 6, 0, 6.3); g.stroke(); P([[6, -9], [62, -9], [62, 9], [6, 9]]); P([[58, -13], [72, -13], [72, 13], [58, 13]]); P([[26, 9], [36, 9], [34, 28], [26, 28]]); }
  else if (kind === 'raygun') { g.beginPath(); g.ellipse(-4, 0, 30, 15, 0, 0, 6.3); g.fill(); g.stroke(); P([[26, -8], [54, -4], [54, 4], [26, 8]]); for (const x of [8, 18, 28]) { g.beginPath(); g.moveTo(x, -16); g.lineTo(x, 16); g.stroke(); } P([[-26, 10], [-12, 10], [-16, 30], [-28, 30]]); g.beginPath(); g.moveTo(-4, -15); g.lineTo(-4, -26); g.lineTo(14, -15); g.stroke(); }
  g.restore();
}
const boardT = (kind, label, price) => memo('board' + kind, () => tex(128, 64, (g) => {
  rect(g, 0, 0, 128, 64, '#3a2630'); for (let r = 0; r < 8; r++) { const y = r * 8, off = r % 2 ? 8 : 0; rect(g, 0, y + 7, 128, 1, 'rgba(10,4,10,.7)'); for (let x = -off; x < 128; x += 16) rect(g, x + 15, y, 1, 8, 'rgba(10,4,10,.7)'); for (let x = -off; x < 128; x += 16) if (rnd() < .5) rect(g, x + 1, y + 1, 14, 6, 'rgba(255,255,255,.05)'); }
  shade(g, 0, 0, 128, 64, 'rgba(0,0,0,.35)', 'rgba(0,0,0,.05)'); blot(g, 64, 28, 52, 0xffd890, .22);
  outline(g, kind, 64, 27, .85); rect(g, 4, 46, 120, 14, '#14111a'); rect(g, 4, 46, 120, 2, '#ffd23a'); words(g, label, 38, 54, 10, '#fff8e0', { max: 62 }); words(g, '$' + price, 100, 54, 10, '#86e04a', { max: 40 });
  speckle(g, 0, 0, 128, 64, 160, .3, .08, 1);
}, { cap: 128 }));
/** A display board on the wall; faces +z. `kind` is the gun's model name. Returns the group. */
export function wallBoard(parent, kind, label, price) {
  const g = group(parent), bd = group(g, 0, 2.15, .62); bd.rotation.x = -.7;
  const f = new Build(); bevel(f.ink('#2a2632'), 3.5, 1.9, .16, 0, 0, 0, .04); for (const sx of [-1, 1]) for (const sy of [-1, 1]) f.ink('#b8b4c8').box(.1, .1, .06, sx * 1.62, sy * .82, .09);   // frame and bolts
  f.ink('#ffd23a').box(3.6, .07, .18, 0, .97, 0).box(3.6, .07, .18, 0, -.97, 0).box(.07, 2.0, .18, -1.8, 0, 0).box(.07, 2.0, .18, 1.8, 0, 0); f.mesh(mat({ glow: .5, env: .3 }), bd);
  new Build().ink('#ffffff').quad([-1.66, -.88, .09], [1.66, -.88, .09], [1.66, .88, .09], [-1.66, .88, .09]).mesh(mat({ map: boardT(kind, label, price), glow: .55 }), bd);
  new Build().ink('#3a3448').box(.14, 1.5, .14, -1.4, -1.35, -.3).box(.14, 1.5, .14, 1.4, -1.35, -.3).mesh(mat({ env: .3 }), g);
  const FIT = { typesetter: [2.6, .13], longshot: [1.85, .26], thumper: [2.35, .12] }[kind] || [kind === 'raygun' ? 2.5 : 2.7, 0];   // scale, and the model's middle along its barrel (the long guns are centred on the board)
  const gm = makeGun(kind, bd); gm.scale.setScalar(FIT[0]); gm.position.set(-FIT[1] * FIT[0], .25, .24); gm.rotation.y = Math.PI / 2;
  const pegs = new Build().ink('#b8b4c8').box(.08, .08, .22, -.7, .12, .16).box(.08, .08, .22, .7, .12, .16).mesh(mat({ env: .6 }), bd);
  return g;
}

// ---------------------------------------------------------------- kiosks on the south wall (special ammo, scrap upgrades): low, so the hero behind them stays in view, and painted for the camera
function kioskConsole(name, sub, color, ic, unit) {
  return tex(128, 96, (g) => {
    rect(g, 0, 0, 128, 96, '#120e1a'); shade(g, 0, 0, 128, 96, css(color, .55), '#0a0712'); rect(g, 4, 4, 120, 88, css(color, .2)); g.strokeStyle = css(color, 1.25); g.lineWidth = 3; g.strokeRect(5, 5, 118, 86);
    g.fillStyle = css(color, 1.1); g.beginPath(); g.arc(30, 40, 25, 0, 6.3); g.fill(); g.strokeStyle = '#0a0712'; g.lineWidth = 3.5; g.stroke(); icon(g, ic, 30, 40, 1.15, '#fff8e0');                       // badge with the icon
    words(g, name, 84, 24, name.length > 7 ? 15 : 20, '#fff8e0', { max: 64, glow: css(color, 1.4) }); if (sub) words(g, sub, 84, 43, 9, '#ffe8b0', { max: 64 });
    rect(g, 58, 54, 62, 15, '#0a0712'); rect(g, 60, 56, 58, 11, '#2c2438'); words(g, unit, 89, 62, 9, '#ffd23a', { max: 52 });                                                        // price slot
    for (let i = 0; i < 4; i++) { rect(g, 14 + i * 28, 77, 20, 10, i === 1 ? '#6dff9a' : css(color, 1.2)); rect(g, 14 + i * 28, 77, 20, 2, 'rgba(255,255,255,.5)'); }               // lit buttons
    speckle(g, 0, 0, 128, 96, 220, .25, .08, 1);
  }, { cap: 128 });
}
// the big lit sign over the kiosk, tilted towards the camera: a badge with the icon, the name in big letters, bulbs round the edge
function kioskSign(name, sub, color, ic) {
  return tex(128, 80, (g) => {
    shade(g, 0, 0, 128, 80, css(color, 1.15), css(color, .55)); rect(g, 0, 0, 128, 4, 'rgba(255,255,255,.5)'); rect(g, 5, 7, 118, 66, '#120e1a'); rect(g, 7, 9, 114, 62, css(color, .3)); g.strokeStyle = css(color, 1.3); g.lineWidth = 2; g.strokeRect(7, 9, 114, 62);
    for (let i = 0; i < 14; i++) { rect(g, 6 + i * 9, 1, 4, 4, i % 2 ? '#fff4b0' : '#ffb830'); rect(g, 6 + i * 9, 75, 4, 4, i % 2 ? '#ffb830' : '#fff4b0'); }
    g.fillStyle = css(color, 1.15); g.beginPath(); g.arc(30, 40, 23, 0, 6.3); g.fill(); g.strokeStyle = '#0a0712'; g.lineWidth = 3; g.stroke(); icon(g, ic, 30, 40, 1.1, '#fff8e0');
    words(g, name, 82, 40, name.length > 6 ? 21 : 28, '#fff8e0', { max: 66, glow: css(color, 1.4) });
    speckle(g, 0, 0, 128, 80, 120, .2, .08, 1);
  }, { cap: 128 });
}
function kioskRear(name, color) {
  return tex(128, 64, (g) => {
    rect(g, 0, 0, 128, 64, '#17131f'); shade(g, 0, 0, 128, 64, css(color, .45), '#0c0814'); for (let k = -2; k < 12; k++) { g.fillStyle = k % 2 ? 'rgba(20,16,30,.9)' : css('#ecbe28', 1, .85); g.beginPath(); g.moveTo(k * 14, 64); g.lineTo(k * 14 + 7, 64); g.lineTo(k * 14 + 21, 46); g.lineTo(k * 14 + 14, 46); g.fill(); }   // hazard stripe along the foot
    rect(g, 6, 8, 116, 30, '#0a0712'); g.strokeStyle = css(color, 1.2); g.lineWidth = 2; g.strokeRect(6.5, 8.5, 115, 29); words(g, name, 64, 23, name.length > 7 ? 15 : 20, '#fff8e0', { max: 104, glow: css(color, 1.4) }); speckle(g, 0, 0, 128, 64, 160, .3, .08, 1);
  }, { cap: 128 });
}
/** A low kiosk against the south wall: a body, a lectern top with its painted console sloping towards the camera, a lit marquee leaning out. Footprint 1.5 x 0.9. `o`: name, sub, color, ic (icon), unit ('COINS' or 'SCRAP'), body (colour), w. */
export function kiosk(parent, o) {
  const { name, sub = '', color, ic, unit = 'COINS' } = o, w = o.w || 1.5, hw = w / 2, g = group(parent), c = o.body || tint(color, .4), tr = tint(color, .9);
  const b = new Build();
  bevel(b.ink('#14121a'), w + .14, .14, 1.0, 0, .07, 0, .04);                                                                              // plinth
  bevel(b.ink(c), w, .84, .88, 0, .56, 0, .08);                                                                                            // cabinet
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.ink(tr).box(.07, .78, .06, sx * (hw - .03), .56, sz * .43);                        // coloured corner trim
  b.ink('#ffd23a').box(w - .1, .05, .03, 0, .24, -.46).ink('#14121a'); for (let i = 0; i < 6; i++) b.box(.1, .05, .035, -hw + .2 + i * (w - .4) / 5, .24, -.46);   // hazard bar on the street side
  b.mesh(memo('kioskBody', () => mat({ env: .35 })), g, { crease: 40 });
  const x = hw - .04, yN = .99, yF = 1.34, zN = .43, zF = -.38;                                                                              // lectern: low edge towards the camera (south, +z)
  new Build().ink('#ffffff').quad([-x, yN, zN], [x, yN, zN], [x, yF, zF], [-x, yF, zF], 3, 2).mesh(mat({ map: kioskConsole(name, sub, color, ic, unit), glow: .7 }), g);
  const wedge = new Build().ink(tint(color, .5)); wedge.tri([-x, yN, zN], [-x, yF, zF], [-x, yN, zF]); wedge.tri([x, yN, zN], [x, yN, zF], [x, yF, zF]); wedge.quad([x, yN, zF], [-x, yN, zF], [-x, yF, zF], [x, yF, zF]);
  wedge.mesh(memo('kioskWedge' + color, () => mat({ env: .3 })), g, { crease: 40 });
  new Build().ink('#ffffff').quad([-hw + .05, .2, zN + .02], [hw - .05, .2, zN + .02], [hw - .05, .92, zN + .02], [-hw + .05, .92, zN + .02]).mesh(mat({ map: kioskRear(name, color), glow: .55 }), g);   // the camera side of the cabinet
  const mq = group(g, 0, 1.85, .42); mq.rotation.x = -.5;                                                                                    // the sign, leaning back so it faces the camera
  bevel(new Build().ink(tint(color, .55)), w * 1.1, 1.2, .1, 0, 0, 0, .05).mesh(memo('kioskMq', () => mat({ env: .2 })), mq);
  new Build().ink('#ffffff').quad([-hw * 1.02, -.54, .056], [hw * 1.02, -.54, .056], [hw * 1.02, .54, .056], [-hw * 1.02, .54, .056]).mesh(mat({ map: kioskSign(name, sub, color, ic), glow: 1.15 }), mq);
  new Build().ink('#2a2832').box(.08, 1.0, .08, -hw * .66, 1.4, .38).box(.08, 1.0, .08, hw * .66, 1.4, .38).mesh(memo('kioskPost', () => mat({ env: .4 })), g);   // posts
  const bb = new Build().ink('#fff0a0'); for (let i = 0; i < 5; i++) bb.box(.1, .08, .08, (-.5 + i * .25) * w * .9, 1.0, -.43); g.userData.bulbs = bb.mesh(mat({ glow: 1.6 }), g);   // bulbs along the street edge
  g.userData.mq = mq; return g;
}
// ---------------------------------------------------------------- coins and cash: shared geometry for the instanced drops
const coinFace = () => memo('coinFace', () => tex(64, 64, (g) => {
  rect(g, 0, 0, 64, 64, '#d9a521'); const q = g.createRadialGradient(26, 24, 2, 32, 32, 34); q.addColorStop(0, '#fff0a0'); q.addColorStop(.55, '#f1c232'); q.addColorStop(1, '#a8761a'); g.fillStyle = q; g.beginPath(); g.arc(32, 32, 30, 0, 6.3); g.fill();
  g.strokeStyle = '#8a5c12'; g.lineWidth = 3; g.beginPath(); g.arc(32, 32, 27, 0, 6.3); g.stroke(); g.strokeStyle = '#ffe58a'; g.lineWidth = 2; g.beginPath(); g.arc(32, 32, 21, 0, 6.3); g.stroke();
  g.fillStyle = '#8a5c12'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.2832 - 1.5708, r = i % 2 ? 7 : 15; g.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); } g.closePath(); g.fill();
  g.fillStyle = '#ffe58a'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.2832 - 1.5708, r = i % 2 ? 5 : 12; g.lineTo(31 + Math.cos(a) * r, 31 + Math.sin(a) * r); } g.closePath(); g.fill();
}, { cap: 64 }));
/** A gold coin standing on its edge's axis (flat, axis y): rim plus two embossed faces. */
export function coinGeo(scale = 1) {
  const b = new Build(); b.region(.02, .02, .06, .06).ink('#ffffff').tube(.34 * scale, .34 * scale, .07 * scale, 18, -.035 * scale).region();
  disc(b.at(0, .036 * scale, 0), .31 * scale, 0, 18, true).at(); b.at(0, -.036 * scale, 0); disc(b, .31 * scale, 0, 18, false); b.at();
  return b.geo({ crease: 50 });
}
export const coinMat = () => memo('coinMat', () => mat({ map: coinFace(), glow: .7, env: .9 }));
/** Three coins in a stack, a little offset: for the mid-size drops. */
export function stackGeo() {
  const b = new Build(); for (const [x, y, z, r] of [[0, .035, 0, 0], [.04, .105, -.03, .5], [-.02, .175, .02, 1.1]]) { b.at(x, y, z, 0, r, 0); b.region(.02, .02, .06, .06).tube(.34, .34, .07, 16, -.035).region(); disc(b.at(x, y + .036, z, 0, r, 0), .31, 0, 16, true); }
  b.at(); return b.geo({ crease: 50 });
}
const noteT = () => memo('noteT', () => tex(64, 32, (g) => { rect(g, 0, 0, 64, 32, '#7ab86a'); rect(g, 3, 3, 58, 26, '#9ad08a'); g.strokeStyle = '#3a6a3a'; g.lineWidth = 1.5; g.strokeRect(3, 3, 58, 26); g.fillStyle = '#4a8a4a'; g.beginPath(); g.ellipse(32, 16, 9, 11, 0, 0, 6.3); g.fill(); words(g, '100', 14, 9, 8, '#2a5a2a'); words(g, '100', 50, 23, 8, '#2a5a2a'); rect(g, 29, 0, 6, 32, 'rgba(255,255,255,.18)'); speckle(g, 0, 0, 64, 32, 50, .2, .08, 1); }, { cap: 64 }));
/** A bundle of banknotes with a paper band (flat, axis y). */
export function cashGeo() {
  const b = new Build(), n = [[.0, .0, 0], [.012, .05, .02], [-.01, .1, -.015], [.008, .15, .01]];
  for (const [x, y, r] of n) bevel(b.ink(y > .08 ? '#b6e0a4' : '#8cc47c'), .78, .045, .38, x, y + .03, 0, .01);
  b.ink('#ece4d0'); bevel(b, .22, .27, .42, 0, .1, 0, .02); b.ink('#c8282c').box(.225, .05, .43, 0, .1, 0);
  const top = new Build().ink('#ffffff').quad([-.39, .238, .19], [.39, .238, .19], [.39, .238, -.19], [-.39, .238, -.19]);
  return { body: b.geo({ crease: 40 }), top: top.geo() };
}
export const cashMat = () => memo('cashMat', () => mat({ glow: .35, env: .15 }));
export const noteMat = () => memo('noteMat', () => mat({ map: noteT(), glow: .4 }));

// ---------------------------------------------------------------- pickups: each returns a group with `.userData.inner` that spins
const crossT = () => memo('crossT', () => tex(64, 64, (g) => { rect(g, 0, 0, 64, 64, '#f4f4f8'); rect(g, 22, 8, 20, 48, '#d8283a'); rect(g, 8, 22, 48, 20, '#d8283a'); rect(g, 24, 10, 16, 3, 'rgba(255,255,255,.4)'); speckle(g, 0, 0, 64, 64, 60, .2, .08, 1); }, { cap: 64 }));
const ammoT = () => memo('ammoT', () => tex(64, 64, (g) => { rect(g, 0, 0, 64, 64, '#5a7040'); g.strokeStyle = '#3a4a28'; g.lineWidth = 3; g.strokeRect(2, 2, 60, 60); words(g, 'AMMO', 32, 20, 16, '#f2d63a', { max: 52 }); for (let i = 0; i < 4; i++) { rect(g, 12 + i * 11, 34, 7, 20, '#d9a521'); rect(g, 12 + i * 11, 30, 7, 6, '#c8c0b0'); } speckle(g, 0, 0, 64, 64, 80, .25, .08, 1); }, { cap: 64 }));
export function makePickupItem(kind, gunName) {
  const g = group(), inner = group(g);
  if (kind === 1) {                                                           // ammo can
    bevel(new Build().ink('#5a7040'), .95, .56, .55, 0, 0, 0, .05).mesh(mat({ glow: .3, env: .25 }), inner, { crease: 40 });
    new Build().ink('#ffffff').quad([-.4, .281, .25], [.4, .281, .25], [.4, .281, -.25], [-.4, .281, -.25]).mesh(mat({ map: ammoT(), glow: .55 }), inner);
    new Build().ink('#3a3e4a').box(.07, .1, .08, -.3, .22, .28).box(.07, .1, .08, .3, .22, .28).beam([-.18, .28, 0], [.18, .28, 0], .04, .05).box(.04, .1, .04, -.19, .3, 0).box(.04, .1, .04, .19, .3, 0).mesh(mat({ env: .6 }), inner);   // latches and handle
  } else if (kind === 2) {                                                    // medkit
    bevel(new Build().ink('#f0f0f6'), .9, .56, .6, 0, 0, 0, .08).mesh(mat({ glow: .5, env: .3 }), inner, { crease: 45 });
    new Build().ink('#ffffff').quad([-.3, .285, .3], [.3, .285, .3], [.3, .285, -.3], [-.3, .285, -.3]).mesh(mat({ map: crossT(), glow: .7 }), inner);
    new Build().ink('#2a2832').beam([-.2, .3, 0], [.2, .3, 0], .045, .06).box(.05, .08, .05, -.21, .27, 0).box(.05, .08, .05, .21, .27, 0).mesh(mat({}), inner);
    new Build().ink('#d8283a').box(.08, .28, .02, 0, .0, .31).box(.28, .08, .02, 0, .0, .31).mesh(mat({ glow: .6 }), inner);
  } else if (kind === 3) {                                                    // rage core: a faceted red crystal in two spinning rings
    new Build().ink('#ff2a3c').ball(.3, .46, .3, 6, 3).mesh(mat({ glow: 1.3, env: .6 }), inner, { crease: 20 }); new Build().ink('#ffd0a0').ball(.14, .22, .14, 6, 3).mesh(mat({ glow: 1.8 }), inner);
    for (const [rx, rz] of [[.3, .0], [-.5, .9]]) { const r = new Build().ink('#ffe0a8').at(0, 0, 0, rx, 0, rz).loft([Build.ring(.62, .62, -.02, 18), Build.ring(.62, .62, .02, 18), Build.ring(.56, .56, .02, 18)], { cap: false }); r.mesh(mat({ glow: 1.1 }), inner); }
  } else if (kind === 7) {                                                    // scrap metal: bent plates, a brass gear and a bolt
    const b = new Build();
    b.at(-.06, .05, .04, 0, .5, .1); bevel(b.ink('#545c6c'), .52, .06, .34, 0, 0, 0, .02);
    b.at(.1, .1, -.05, 0, -.45, -.12); bevel(b.ink('#6a3e28'), .42, .06, .28, 0, 0, 0, .02);
    b.at(-.02, .16, .02, 0, .3, 0).ink('#8a6a28').tube(.15, .15, .05, 12, 0);
    for (let i = 0; i < 8; i++) { const a = i / 8 * 6.2832; b.at(-.02 + Math.cos(a) * .165, .185, .02 + Math.sin(a) * .165, 0, -a + .3, 0).box(.07, .05, .05); }
    b.at(-.02, .21, .02, 0, .3, 0).ink('#1a1620').tube(.06, .06, .01, 8, 0);
    b.at(.22, .12, .1, 0, 0, .5).ink('#8a8478').tube(.04, .04, .14, 6, -.07);
    b.mesh(mat({ glow: .05, env: .45 }), inner, { crease: 40 }); inner.scale.setScalar(1.5);
  } else {                                                                    // a gun on a hovering hex pad
    new Build().ink('#241e32').tube(.82, .78, .09, 6, -.32).ink('#ffd23a').tube(.86, .86, .035, 6, -.24).ink('#14101e').tube(.64, .64, .04, 6, -.205).mesh(mat({ glow: .6, env: .3 }), g);
    const gun = makeGun(gunName, inner); gun.scale.setScalar(gunName === 'minigun' ? 1.25 : 1.75); gun.position.set(0, .05, -.1); gun.rotation.y = Math.PI / 2;
  }
  g.userData.inner = inner; g.userData.kind = kind; return g;
}
