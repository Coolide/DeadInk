// Small 3D dressing for zones 1 to 4 (round 5, props-a): the things that lie on the ground or stand against the walls, built from one painted swatch sheet, so the whole lot is ONE merged mesh (it is added to `props`,
// which game.js batches). Rules it keeps:
//  - nothing here has a collider and nothing inside the playfield is taller than the shin (about .24 m): pallets, sacks, bags, tyres, suitcases, newspaper bundles, tins, fruit, planks, hoses. The hero walks over them.
//  - anything taller stands in the margins the sim never lets a body into (|z| > 10.2, x < -19.3), or sits on top of / right against an existing prop that already has a collider.
//  - layers are at least 1 cm apart (no coplanar faces), and nothing thinner than about 3 cm.
// Every piece also lays a soft contact shadow on the ground (ground.js cell 'soft', shifted away from the sun like the key light of the street), so it sits in the picture.
import { THREE, Build, mat, tex, rect, shade, words } from '../kit/ps2.js';
import { lcg, chips, grain } from './paint.js';
import { bevel, disc } from './props.js';

// ---------------------------------------------------------------- the swatch sheet: 8 x 8 cells of 32 x 32 texels
const NAMES = ['wood', 'woodOld', 'card', 'cardPrint', 'bagK', 'bagG', 'tyre', 'rust', 'galv', 'yellow', 'redPl', 'bluePl', 'burlap', 'rope', 'paper', 'news',
  'glassG', 'glassB', 'can', 'chrome', 'clothR', 'clothB', 'orange', 'apple', 'leaf', 'chip', 'foam', 'lantern', 'hose', 'cable', 'safety', 'tin',
  'inkC', 'inkM', 'inkY', 'inkK', 'plateD', 'checker', 'tape', 'white', 'greenPl', 'soil', 'leather', 'denim', 'brass', 'bone', 'paperTorn', 'grass'];
const IDX = Object.fromEntries(NAMES.map((n, i) => [n, i]));
const PAINT = {
  wood: (g, R) => { for (let i = 0; i < 4; i++) { rect(g, i * 8, 0, 8, 32, ['#b58a58', '#a47a4c', '#b98f5e', '#a97f50'][i]); rect(g, i * 8, 0, 1, 32, 'rgba(24,12,6,.7)'); rect(g, i * 8 + 1, 0, 1, 32, 'rgba(255,232,196,.25)'); } for (let k = 0; k < 10; k++) rect(g, R() * 30, R() * 28, 1, 3 + R() * 8, 'rgba(70,40,18,.3)'); rect(g, 3, 2, 2, 2, '#2a2230'); rect(g, 3, 28, 2, 2, '#2a2230'); },
  woodOld: (g, R) => { rect(g, 0, 0, 32, 32, '#8a8078'); for (let i = 0; i < 4; i++) { rect(g, i * 8, 0, 1, 32, 'rgba(10,8,12,.6)'); } for (let k = 0; k < 14; k++) rect(g, R() * 30, R() * 30, 1, 3 + R() * 10, 'rgba(30,26,30,.35)'); for (let k = 0; k < 20; k++) rect(g, R() * 32, R() * 32, 2, 1, 'rgba(210,200,190,.2)'); },
  card: (g, R) => { rect(g, 0, 0, 32, 32, '#b8946a'); for (let y = 0; y < 32; y += 3) rect(g, 0, y, 32, 1, 'rgba(110,76,40,.35)'); rect(g, 12, 0, 8, 32, 'rgba(214,190,140,.8)'); rect(g, 12, 0, 8, 1, 'rgba(0,0,0,.25)'); rect(g, 19, 0, 1, 32, 'rgba(0,0,0,.2)'); grain(g, 0, 0, 32, 32, 40, R, .25, .1, 1); },
  cardPrint: (g, R) => { rect(g, 0, 0, 32, 32, '#c0a074'); rect(g, 0, 22, 32, 4, '#c8282c'); words(g, 'INK', 16, 10, 9, '#2a1a10', { max: 26 }); rect(g, 4, 28, 12, 2, '#2a1a10'); grain(g, 0, 0, 32, 32, 40, R, .25, .1, 1); },
  bagK: (g, R) => { rect(g, 0, 0, 32, 32, '#16141e'); for (let k = 0; k < 5; k++) rect(g, R() * 28, R() * 28, 1 + R() * 2, 6 + R() * 12, 'rgba(180,190,255,.28)'); rect(g, 6, 4, 6, 2, 'rgba(210,220,255,.5)'); },
  bagG: (g, R) => { rect(g, 0, 0, 32, 32, '#27432f'); for (let k = 0; k < 5; k++) rect(g, R() * 28, R() * 28, 1 + R() * 2, 6 + R() * 12, 'rgba(190,255,200,.25)'); rect(g, 6, 4, 6, 2, 'rgba(210,255,220,.45)'); },
  tyre: (g, R) => { rect(g, 0, 0, 32, 32, '#1c1a22'); for (let y = 0; y < 32; y += 4) { rect(g, 0, y, 32, 2, 'rgba(0,0,0,.55)'); for (let x = (y / 4 % 2) * 3; x < 32; x += 6) rect(g, x, y + 2, 2, 2, 'rgba(70,68,80,.55)'); } grain(g, 0, 0, 32, 32, 30, R, .3, .15, 1); },
  rust: (g, R) => { rect(g, 0, 0, 32, 32, '#7a4a30'); for (let k = 0; k < 24; k++) rect(g, R() * 30, R() * 30, 2 + R() * 6, 1 + R() * 3, R() < .5 ? 'rgba(170,90,40,.5)' : 'rgba(40,24,18,.5)'); },
  galv: (g, R) => { rect(g, 0, 0, 32, 32, '#9a9eb0'); shade(g, 0, 0, 32, 32, 'rgba(255,255,255,.2)', 'rgba(0,0,0,.25)'); grain(g, 0, 0, 32, 32, 90, R, .25, .3, 1); },
  yellow: (g, R) => { rect(g, 0, 0, 32, 32, '#d8a820'); chips(g, 0, 0, 32, 32, R, .6, 3); rect(g, 0, 0, 32, 2, 'rgba(255,240,180,.35)'); grain(g, 0, 0, 32, 32, 40, R, .3, .1, 1); },
  redPl: (g, R) => { rect(g, 0, 0, 32, 32, '#b02828'); for (let y = 4; y < 30; y += 8) for (let x = 3; x < 30; x += 7) rect(g, x, y, 5, 4, '#4a1010'); rect(g, 0, 0, 32, 2, 'rgba(255,200,200,.35)'); },
  bluePl: (g, R) => { rect(g, 0, 0, 32, 32, '#2a58a8'); for (let y = 4; y < 30; y += 8) for (let x = 3; x < 30; x += 7) rect(g, x, y, 5, 4, '#0c1c40'); rect(g, 0, 0, 32, 2, 'rgba(200,220,255,.35)'); },
  burlap: (g, R) => { rect(g, 0, 0, 32, 32, '#a88a58'); for (let y = 0; y < 32; y += 2) rect(g, 0, y, 32, 1, 'rgba(90,66,30,.35)'); for (let x = 0; x < 32; x += 2) rect(g, x, 0, 1, 32, 'rgba(90,66,30,.25)'); rect(g, 8, 12, 16, 8, 'rgba(160,30,36,.8)'); words(g, 'RICE', 16, 16, 6, '#f0e8d4', { max: 14 }); },
  rope: (g, R) => { rect(g, 0, 0, 32, 32, '#b8a070'); for (let x = -32; x < 32; x += 5) { g.strokeStyle = 'rgba(80,60,30,.6)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, 32); g.lineTo(x + 32, 0); g.stroke(); } },
  paper: (g, R) => { rect(g, 0, 0, 32, 32, '#ece6d8'); for (let y = 0; y < 32; y += 2) rect(g, 0, y, 32, 1, `rgba(90,80,70,${.1 + R() * .12})`); rect(g, 13, 0, 5, 32, '#3a6ac8'); rect(g, 13, 0, 1, 32, 'rgba(255,255,255,.35)'); rect(g, 0, 0, 32, 2, 'rgba(255,255,255,.4)'); },
  news: (g, R) => { rect(g, 0, 0, 32, 32, '#cfc6b4'); rect(g, 2, 3, 28, 6, '#2a2430'); words(g, 'LAST', 16, 6, 6, '#e8e0d0', { max: 24 }); rect(g, 3, 12, 11, 8, 'rgba(70,64,76,.6)'); for (let y = 12; y < 30; y += 3) rect(g, 16, y, 13, 1, 'rgba(50,44,56,.6)'); for (let y = 22; y < 30; y += 3) rect(g, 3, y, 11, 1, 'rgba(50,44,56,.6)'); },
  glassG: (g, R) => { rect(g, 0, 0, 32, 32, '#2a6a3a'); rect(g, 6, 0, 3, 32, 'rgba(200,255,210,.45)'); rect(g, 12, 14, 12, 8, '#e8e0c8'); },
  glassB: (g, R) => { rect(g, 0, 0, 32, 32, '#6a3a1a'); rect(g, 6, 0, 3, 32, 'rgba(255,220,180,.45)'); rect(g, 12, 14, 12, 8, '#e8e0c8'); },
  can: (g, R) => { rect(g, 0, 0, 32, 32, '#c8ccd8'); rect(g, 0, 10, 32, 10, '#c8282c'); rect(g, 6, 0, 3, 32, 'rgba(255,255,255,.45)'); rect(g, 0, 0, 32, 2, '#7a7e90'); },
  chrome: (g, R) => { shade(g, 0, 0, 32, 32, '#f0f2ff', '#5a5e78'); rect(g, 8, 0, 3, 32, 'rgba(255,255,255,.7)'); },
  clothR: (g, R) => { for (let i = 0; i < 8; i++) rect(g, i * 4, 0, 4, 32, i % 2 ? '#e8e0d0' : '#c4262e'); for (let k = 0; k < 6; k++) rect(g, R() * 30, R() * 30, 3, 6, 'rgba(0,0,20,.18)'); },
  clothB: (g, R) => { for (let i = 0; i < 8; i++) rect(g, i * 4, 0, 4, 32, i % 2 ? '#e8e0d0' : '#24366a'); for (let k = 0; k < 6; k++) rect(g, R() * 30, R() * 30, 3, 6, 'rgba(0,0,20,.18)'); },
  orange: (g, R) => { rect(g, 0, 0, 32, 32, '#e8801c'); grain(g, 0, 0, 32, 32, 60, R, .25, .3, 1); rect(g, 8, 6, 5, 3, '#ffc060'); },
  apple: (g, R) => { rect(g, 0, 0, 32, 32, '#b8242c'); grain(g, 0, 0, 32, 32, 40, R, .25, .3, 1); rect(g, 8, 6, 5, 3, '#ff7a70'); },
  leaf: (g, R) => { rect(g, 0, 0, 32, 32, '#4a8a34'); for (let k = 0; k < 8; k++) rect(g, R() * 30, R() * 30, 5, 1, 'rgba(210,240,150,.5)'); },
  chip: (g, R) => { rect(g, 0, 0, 32, 32, '#8a8696'); grain(g, 0, 0, 32, 32, 150, R, .35, .3, 2); },
  foam: (g, R) => { rect(g, 0, 0, 32, 32, '#ece8f0'); grain(g, 0, 0, 32, 32, 80, R, .15, .1, 2); },
  lantern: (g, R) => { rect(g, 0, 0, 32, 32, '#d02a30'); for (let y = 0; y < 32; y += 6) rect(g, 0, y, 32, 1, '#7a1018'); rect(g, 10, 0, 6, 32, 'rgba(255,170,120,.3)'); },
  hose: (g, R) => { rect(g, 0, 0, 32, 32, '#e07a1c'); rect(g, 0, 8, 32, 3, 'rgba(255,220,150,.5)'); for (let x = 0; x < 32; x += 4) rect(g, x, 0, 1, 32, 'rgba(120,50,0,.35)'); },
  cable: (g, R) => { rect(g, 0, 0, 32, 32, '#16141e'); rect(g, 0, 8, 32, 3, 'rgba(150,150,190,.4)'); },
  safety: (g, R) => { rect(g, 0, 0, 32, 32, '#ff7a1a'); rect(g, 0, 12, 32, 6, '#eee8dc'); },
  tin: (g, R) => { rect(g, 0, 0, 32, 32, '#b0b4c4'); rect(g, 0, 8, 32, 14, '#1a1822'); words(g, 'INK', 16, 15, 8, '#f4efe0', { max: 24 }); rect(g, 0, 0, 32, 2, '#e8ecff'); },
  inkC: (g) => { rect(g, 0, 0, 32, 32, '#18b6ee'); rect(g, 4, 4, 8, 4, 'rgba(255,255,255,.55)'); },
  inkM: (g) => { rect(g, 0, 0, 32, 32, '#e0287a'); rect(g, 4, 4, 8, 4, 'rgba(255,255,255,.5)'); },
  inkY: (g) => { rect(g, 0, 0, 32, 32, '#f0cc20'); rect(g, 4, 4, 8, 4, 'rgba(255,255,255,.55)'); },
  inkK: (g) => { rect(g, 0, 0, 32, 32, '#1a1822'); rect(g, 4, 4, 8, 4, 'rgba(160,170,255,.4)'); },
  plateD: (g, R) => { rect(g, 0, 0, 32, 32, '#4a4e60'); grain(g, 0, 0, 32, 32, 70, R, .3, .2, 1); rect(g, 0, 0, 32, 1, 'rgba(255,255,255,.2)'); },
  checker: (g, R) => { rect(g, 0, 0, 32, 32, '#6a6e80'); for (let y = 2; y < 32; y += 6) for (let x = (y / 6 % 2) * 3; x < 32; x += 6) { rect(g, x, y, 4, 1, 'rgba(255,255,255,.4)'); rect(g, x, y + 1, 4, 1, 'rgba(0,0,0,.35)'); } },
  tape: (g) => { rect(g, 0, 0, 32, 32, '#1c1a24'); g.fillStyle = '#e8b82a'; for (let k = -4; k < 12; k++) { g.beginPath(); g.moveTo(k * 8, 32); g.lineTo(k * 8 + 4, 32); g.lineTo(k * 8 + 12, 0); g.lineTo(k * 8 + 8, 0); g.fill(); } },
  white: (g) => { rect(g, 0, 0, 32, 32, '#e8e4ee'); },
  greenPl: (g, R) => { rect(g, 0, 0, 32, 32, '#2f7a46'); rect(g, 0, 0, 32, 3, 'rgba(210,255,220,.3)'); grain(g, 0, 0, 32, 32, 30, R, .25, .1, 1); },
  soil: (g, R) => { rect(g, 0, 0, 32, 32, '#3a281c'); grain(g, 0, 0, 32, 32, 70, R, .3, .25, 2); },
  leather: (g, R) => { rect(g, 0, 0, 32, 32, '#6a3a24'); rect(g, 0, 0, 32, 2, 'rgba(255,200,150,.25)'); rect(g, 0, 14, 32, 1, 'rgba(0,0,0,.4)'); grain(g, 0, 0, 32, 32, 40, R, .25, .1, 1); },
  denim: (g, R) => { rect(g, 0, 0, 32, 32, '#2a3e72'); for (let y = 0; y < 32; y += 2) rect(g, 0, y, 32, 1, 'rgba(255,255,255,.07)'); rect(g, 15, 0, 1, 32, 'rgba(230,180,80,.7)'); },
  brass: (g) => { shade(g, 0, 0, 32, 32, '#f0d070', '#8a6a20'); },
  bone: (g) => { rect(g, 0, 0, 32, 32, '#e6dcc4'); rect(g, 0, 0, 32, 3, 'rgba(255,255,255,.4)'); },
  paperTorn: (g, R) => { rect(g, 0, 0, 32, 32, '#d8d0c0'); for (let y = 2; y < 32; y += 3) rect(g, 2, y, 12 + R() * 16, 1, 'rgba(60,54,70,.55)'); },
  grass: (g, R) => { rect(g, 0, 0, 32, 32, '#3a5a2a'); for (let k = 0; k < 24; k++) rect(g, R() * 30, R() * 30, 1, 4 + R() * 6, R() < .5 ? '#6a9a3a' : '#25401c'); },
};
let SHEET = null;
export const sheetTex = () => SHEET ||= tex(256, 256, (g) => { g.clearRect(0, 0, 256, 256); NAMES.forEach((n, i) => { const R = lcg(900 + i * 37); g.save(); g.beginPath(); g.rect((i % 8) * 32, ((i / 8) | 0) * 32, 32, 32); g.clip(); g.translate((i % 8) * 32, ((i / 8) | 0) * 32); PAINT[n](g, R); g.restore(); }); }, { cap: 256 });
/** uv rectangle of a swatch, inset so nearest sampling stays inside the cell */
export const swatch = (n) => { const i = IDX[n]; if (i === undefined) throw new Error('dress: no swatch ' + n); const x = (i % 8) * 32, y = ((i / 8) | 0) * 32; return [(x + 1.5) / 256, 1 - (y + 30.5) / 256, (x + 30.5) / 256, 1 - (y + 1.5) / 256]; };

// ---------------------------------------------------------------- the pieces. `D` is the Build every piece draws into; each piece lays a contact shadow on the ground through `g` (the ground kit).
// Build.at(x, y, z, rx, ry, rz) REPLACES the transform, so every shape sets its own; `at` below is the same with the yaw first. Rotations apply roll (rz), then yaw (ry), then pitch (rx).
export function makeDress(parent, g) {
  const D = new Build().ink('#ffffff'), sw = (n, c = '#ffffff') => D.region(...swatch(n)).ink(c), at = (x, y, z, ry = 0, rx = 0, rz = 0) => D.at(x, y, z, rx, ry, rz), done = () => D.at();
  const C = Math.cos, S = Math.sin, loc = (x, z, ry, dx, dz) => [x + dx * C(ry) + dz * S(ry), z - dx * S(ry) + dz * C(ry)];     // a point dx along and dz across a piece turned by ry
  /** a soft contact shadow of a thing w x d metres and h tall at (x, z), turned ry: pushed away from the sun (east and north) by its height */
  const shadow = (x, z, w, d, h, ry = 0) => g && g.add('soft', x + .45 * h, z - .55 * h, ry, w * 1.25 + h * .5 + .12, d * 1.25 + h * .5 + .12);
  const torus = (R, r, n = 14, m = 6) => { const rings = []; for (let i = 0; i <= n; i++) { const a = i / n * 6.2832, c = C(a), s = S(a), ring = []; for (let j = 0; j < m; j++) { const b = j / m * 6.2832 + 1.5708; ring.push([(R + r * C(b)) * c, r * S(b), -(R + r * C(b)) * s]); } rings.push(ring); } D.loft(rings, { cap: false }); };   // a ring lying flat, centre at the current origin
  const P = {};
  P.board = (x, z, ry, l = 1, w = .1, y = 0, tilt = 0, c = 'wood', col = '#ffffff') => { at(x, y + .025, z, ry, 0, tilt); sw(c, col).box(l, .05, w, 0, 0, 0); done(); shadow(x, z, l, w, .05 + y, ry); };   // 5 cm thick: its top is above the floor decals (3.5 cm), so paint never lies over it
  P.plank = P.board;
  P.pole = (x, z, ry, l = 1.8, r = .035, c = 'woodOld', y = 0) => { at(x, r + y, z, ry, 0, Math.PI / 2); sw(c, '#e0d4c0').tube(r, r, l, 7, -l / 2); done(); shadow(x, z, l, r * 2, r * 2, ry + Math.PI / 2); };
  P.pallet = (x, z, ry = 0, broken = 0, y = 0) => {
    at(x, y, z, ry); sw('woodOld', '#d8c8b0'); for (const zz of [-.42, 0, .42]) D.box(1.2, .075, .1, 0, .0375, zz);                  // three stringers: it is hollow underneath
    for (let i = 0; i < 5; i++) if (!(broken && i === 2)) { sw('wood', i % 2 ? '#e8d8c0' : '#ffffff'); D.box(.1, .026, 1.0, -.5 + i * .25, .088, 0); }   // five deck boards (one missing when it is broken)
    done(); shadow(x, z, 1.2, 1.0, .1 + y, ry); if (broken) P.board(...loc(x, z, ry, -.15, .55), ry + 1.1, .8, .1, 0, .1);
  };
  P.sack = (x, z, ry = 0, s = 1, c = 'burlap') => { sw(c).at(x, .1 * s, z, 0, ry, 0).ball(.34 * s, .1 * s, .2 * s, 8, 4); const [rx, rz] = loc(x, z, ry, .3 * s, 0); sw('rope').at(rx, .1 * s, rz, 0, ry, 0).ball(.07 * s, .06 * s, .1 * s, 6, 3); done(); shadow(x, z, .7 * s, .4 * s, .2 * s, ry); };
  P.bag = (x, z, ry = 0, s = 1, c = 'bagK') => { sw(c).at(x, .12 * s, z, 0, ry, 0).ball(.24 * s, .15 * s, .21 * s, 8, 5); sw(c, '#d0d0e0').at(x, .26 * s, z, 0, ry, 0).tube(.045 * s, .015 * s, .08 * s, 6, 0); done(); shadow(x, z, .5 * s, .44 * s, .2 * s, ry); };
  P.box = (x, z, ry, w, h, d, c = 'card', y = 0, tilt = 0) => { at(x, y + h / 2, z, ry, 0, tilt); sw(c); bevel(D, w, h, d, 0, 0, 0, .025); done(); shadow(x, z, w, d, h + y, ry); };
  P.tyre = (x, z, y = 0, ry = 0, s = 1) => { at(x, y + .09 * s, z, ry); sw('tyre'); torus(.25 * s, .09 * s, 14, 6); sw('rust', '#9a8a80').tube(.2 * s, .2 * s, .012, 12, -.01); done(); shadow(x, z, .68 * s, .68 * s, .2 * s + y, 0); };
  P.tin = (x, z, c = 'tin', y = 0, ry = 0, lying = false, h = .13, r = .085) => { if (lying) { at(x, r + y, z, ry, 0, Math.PI / 2); sw(c).tube(r, r, h, 10, -h / 2); done(); shadow(x, z, h, r * 2, r * 2, ry + Math.PI / 2); } else { at(x, y, z, ry); sw(c).tube(r, r, h, 10, 0); sw('galv').tube(r + .01, r + .01, .02, 10, h - .01).tube(r + .01, r + .01, .02, 10, 0); done(); shadow(x, z, r * 2, r * 2, h + y, 0); } };
  P.bottle = (x, z, ry, c = 'glassG') => { at(x, .04, z, ry, 0, Math.PI / 2); sw(c).tube(.04, .04, .16, 8, -.1).tube(.04, .016, .06, 8, .06).tube(.018, .018, .04, 8, .12); done(); shadow(x, z, .26, .09, .08, ry + Math.PI / 2); };
  P.can = (x, z, ry = 0) => { at(x, .035, z, ry, 0, Math.PI / 2); sw('can').tube(.035, .035, .12, 8, -.06); done(); shadow(x, z, .13, .07, .07, ry + Math.PI / 2); };
  P.fruit = (x, z, c = 'orange', y = 0, r = .055) => { sw(c).at(x, r + y, z, 0, 0, 0).ball(r, r * .92, r, 6, 4); done(); };
  P.crateOpen = (x, z, ry = 0, tip = 0, fruits = 0, c = 'wood') => {                                                                          // an open fruit crate, low slatted sides, maybe tipped, with fruit
    at(x, .12, z, ry, 0, tip); sw(c); D.box(.5, .02, .36, 0, -.1, 0); for (const s of [-1, 1]) { for (const yy of [-.04, .04, .1]) D.box(.5, .025, .025, 0, yy, s * .17); D.box(.025, .2, .36, s * .24, 0, 0); } for (const x2 of [-.2, .2]) D.box(.04, .22, .04, x2, 0, .18).box(.04, .22, .04, x2, 0, -.18);
    done(); shadow(x, z, .5, .36, .24, ry);
    for (let i = 0; i < fruits; i++) { const [fx, fz] = loc(x, z, ry, (i % 4 - 1.5) * .1 + (tip ? (tip > 0 ? .3 : -.3) : 0), ((i / 4 | 0) - .5) * .1 + (tip ? .12 : 0)); P.fruit(fx, fz, i % 3 ? 'orange' : 'apple', tip ? 0 : .08 + (i % 2) * .04); }
  };
  P.bundle = (x, z, ry, w = .5, d = .36, h = .2, c = 'news', y = 0) => { at(x, y + h / 2, z, ry); sw(c); bevel(D, w, h, d, 0, 0, 0, .02); sw('rope'); D.box(.03, h + .03, d + .03, -w * .2, 0, 0).box(.03, h + .03, d + .03, w * .2, 0, 0); done(); shadow(x, z, w, d, h + y, ry); };
  P.sheets = (x, z, ry, w = .5, d = .36, h = .2, y = 0) => { at(x, y + h / 2, z, ry); sw('paper'); bevel(D, w, h, d, 0, 0, 0, .012); sw('news').box(w * .55, .012, d * .6, 0, h / 2 + .01, 0, { faces: 'u' }); done(); shadow(x, z, w, d, h + y, ry); };
  P.coil = (x, z, c = 'hose', loops = 3, R = .4, r = .04) => { for (let k = 0; k < loops; k++) { at(x, r + k * r * 1.7, z); sw(c); torus(R - k * r * 2.2, r, 14, 6); } done(); shadow(x, z, R * 2 + .1, R * 2 + .1, r * 2 * loops, 0); };
  P.suitcase = (x, z, ry, c = 'leather', w = .62, d = .4, h = .2, tilt = 0) => { at(x, h / 2, z, ry, 0, tilt); sw(c); bevel(D, w, h, d, 0, 0, 0, .04); sw('brass').box(.06, .04, .02, -.14, 0, d / 2 + .012).box(.06, .04, .02, .14, 0, d / 2 + .012).box(.18, .03, .06, 0, h / 2 + .012, 0); sw('woodOld', '#403830').box(.025, h * .9, d + .024, w * .36, 0, 0).box(.025, h * .9, d + .024, -w * .36, 0, 0); done(); shadow(x, z, w, d, h, ry); };
  P.planter = (x, z, ry = 0, dead = true) => { at(x, 0, z, ry); sw('bone', '#a8a0a8'); bevel(D, .9, .46, .42, 0, .23, 0, .04); sw('soil').box(.8, .02, .34, 0, .46, 0); done(); if (dead) { sw('grass', '#8a8a4a'); for (let i = 0; i < 7; i++) { const [px, pz] = loc(x, z, ry, -.3 + i * .1, 0); D.at(px, .5 + (i % 3) * .04, pz, .15 * (i % 3 - 1), ry, .3 * (i % 2 - .5)).box(.03, .3 + (i % 3) * .08, .03, 0, 0, 0); } done(); } shadow(x, z, .9, .42, .6, ry); };
  P.bollard = (x, z, c = 'yellow') => { at(x, 0, z); sw(c); D.tube(.1, .09, .78, 10, 0); sw('white').tube(.102, .102, .05, 10, .6); sw('chrome').tube(.07, .07, .03, 8, .78); done(); shadow(x, z, .22, .22, .8, 0); };
  P.hydrant = (x, z) => { at(x, 0, z); sw('inkM', '#e0402a'); bevel(D, .36, .08, .36, 0, .04, 0, .02); D.tube(.12, .11, .56, 10, .06).ball(.13, .1, .13, 8, 4); done(); at(x, .74, z); sw('inkM', '#e0402a').ball(.13, .1, .13, 8, 4); sw('yellow', '#e0b040').tube(.06, .06, .05, 8, .08); done(); at(x, .52, z, 0, 0, Math.PI / 2); sw('inkM', '#e0402a').tube(.07, .07, .4, 8, -.2); sw('chrome').tube(.08, .08, .03, 8, .17).tube(.08, .08, .03, 8, -.2); done(); shadow(x, z, .4, .4, .85, 0); };
  P.meter = (x, z, ry = 0) => { at(x, 0, z, ry); sw('plateD'); D.tube(.03, .03, .98, 6, 0); sw('galv'); bevel(D, .2, .3, .14, 0, 1.12, 0, .03); sw('chrome').box(.12, .12, .01, 0, 1.14, .08); sw('inkK').box(.14, .05, .01, 0, 1.23, .08); done(); shadow(x, z, .2, .14, 1.2, ry); };
  P.bench = (x, z, ry = 0) => { at(x, 0, z, ry); sw('woodOld', '#b09878'); for (let i = 0; i < 4; i++) D.box(1.5, .035, .1, 0, .44, -.15 + i * .1); for (const yy of [.52, .62, .72]) D.box(1.5, .035, .06, 0, yy, -.22); sw('plateD'); for (const sx of [-.62, .62]) { D.box(.06, .44, .52, sx, .22, 0); D.box(.05, .5, .05, sx, .5, -.22); } done(); shadow(x, z, 1.6, .6, .75, ry); };
  P.bin = (x, z, c = 'greenPl') => { at(x, 0, z); sw(c); D.tube(.26, .3, .85, 12, 0); sw('plateD').tube(.31, .31, .06, 12, .84); done(); shadow(x, z, .62, .62, .9, 0); };
  P.sandbag = (x, y, z, ry = 0, s = 1) => { sw('burlap', '#cdb88a').at(x, y + .09 * s, z, 0, ry, 0).ball(.3 * s, .1 * s, .17 * s, 8, 4); done(); };
  P.lantern = (x, z, y = 0) => { sw('lantern').at(x, y + .1, z, 0, 0, 0).ball(.09, .1, .09, 8, 5); sw('brass').at(x, y + .205, z, 0, 0, 0).tube(.03, .03, .02, 6, 0); done(); shadow(x, z, .2, .2, .2 + y, 0); };
  P.cloth = (x, z, ry, w, d, h, c = 'clothR') => {                                                                                              // cloth draped over two poles: a low tent with a sag in the middle
    at(x, 0, z, ry); sw(c); const a = [-w / 2, .02, -d / 2], b = [w / 2, .02, -d / 2], cc = [w / 2, .02, d / 2], dd = [-w / 2, .02, d / 2], r0 = [-w * .45, h, 0], r1 = [w * .45, h * .85, 0];
    D.quad(dd, cc, r1, r0, 4, 2, [0, 0, 1, 1]); D.quad(b, a, r0, r1, 4, 2, [0, 0, 1, 1]); D.tri(a, dd, r0, [0, 0], [1, 0], [.5, 1]); D.tri(cc, b, r1, [0, 0], [1, 0], [.5, 1]); done(); shadow(x, z, w, d, h * 1.1, ry);
  };
  P.roller = (x, z, ry, l = 1.2, r = .12) => { at(x, r + .09, z, ry, 0, Math.PI / 2); sw('chrome', '#d8dcec').tube(r, r, l, 14, -l / 2); sw('galv').tube(.05, .05, l + .24, 8, -l / 2 - .12); done(); at(x, 0, z, ry); sw('woodOld', '#c0a888'); for (const s of [-.4, .4]) bevel(D, .12, .09, r * 2 + .1, s * l * .5, .045, 0, .02); done(); shadow(x, z, l + .2, r * 2 + .2, .3, ry); };
  P.bike = (x, z, ry) => { for (const dx of [-.52, .52]) { const [wx, wz] = loc(x, z, ry, dx, 0); at(wx, .02, wz, ry); sw('cable'); torus(.3, .02, 14, 5); } at(x, 0, z, ry); sw('inkC', '#3a86f0'); D.beam([-.5, .06, 0], [0, .17, 0], .035, .035).beam([0, .17, 0], [.45, .06, 0], .035, .035).beam([-.5, .06, 0], [.45, .06, 0], .035, .035).beam([.45, .06, 0], [.52, .22, -.1], .03, .03); sw('chrome').box(.03, .03, .4, .52, .22, -.1); sw('leather').box(.18, .035, .08, -.22, .21, 0); done(); shadow(x, z, 1.4, .6, .25, ry); };
  P.handTruck = (x, z, ry) => {                                                                                                                 // a hand truck knocked flat: two rails, rungs, a toe plate, two wheels
    at(x, 0, z, ry); sw('inkC', '#d03a2a'); for (const s of [-.17, .17]) D.beam([-.55, .05, s], [.55, .05, s], .04, .04); for (const xx of [-.3, .1, .4]) D.box(.035, .035, .34, xx, .05, 0); sw('plateD'); D.box(.3, .02, .36, .66, .02, 0); done();
    for (const s of [-.23, .23]) { const [wx, wz] = loc(x, z, ry, -.5, s); at(wx, .1, wz, ry, Math.PI / 2, 0); sw('tyre'); D.tube(.1, .1, .05, 10, -.025); sw('galv').tube(.04, .04, .06, 6, -.03); done(); } shadow(x, z, 1.3, .5, .15, ry);
  };
  P.teddy = (x, z, ry = 0) => { const b = '#c89a60'; sw('leather', b).at(x, .09, z, 0, ry, 0).ball(.1, .09, .08, 8, 4); sw('leather', '#d8aa70').at(x, .12, z, 0, ry, 0).ball(.08, .075, .07, 8, 4); const [hx, hz] = loc(x, z, ry, 0, .13); sw('leather', b).at(hx, .1, hz, 0, ry, 0).ball(.07, .065, .065, 8, 4);
    for (const s2 of [-1, 1]) { const [ex, ez] = loc(x, z, ry, s2 * .05, .15); sw('leather', b).at(ex, .15, ez, 0, ry, 0).ball(.025, .025, .02, 5, 3); const [ax, az] = loc(x, z, ry, s2 * .13, .02); sw('leather', b).at(ax, .06, az, 0, ry, .5 * s2).ball(.04, .035, .07, 6, 3); const [lx, lz] = loc(x, z, ry, s2 * .07, -.1); sw('leather', b).at(lx, .05, lz, 0, ry, 0).ball(.045, .04, .06, 6, 3); }
    sw('inkK').at(...[...loc(x, z, ry, 0, .19)].reduce((a, v, i) => i ? [a[0], .1, v] : [v], []), 0, ry, 0).ball(.015, .015, .012, 4, 3); done(); shadow(x, z, .4, .4, .2, ry); };
  P.checkerPlate = (x, z, ry, w = 1.4, d = .8) => { at(x, .025, z, ry); sw('checker'); bevel(D, w, .05, d, 0, 0, 0, .012); done(); shadow(x, z, w, d, .05, ry); };
  P.pot = (x, z, c = 'inkK', ry = 0, lying = false) => { if (lying) { at(x, .12, z, ry, 0, Math.PI / 2 * .98); sw(c).tube(.1, .11, .12, 10, -.06); done(); shadow(x, z, .24, .24, .14, ry); } else { at(x, 0, z, ry); sw(c).tube(.1, .11, .12, 10, 0); sw('galv').tube(.115, .115, .015, 10, .12); done(); shadow(x, z, .24, .24, .14, 0); } };
  return { P, sw, at, done, loc, finish() { const m = mat({ map: sheetTex() }); D.mesh(m, parent, { crease: 50 }); return m; } };
}
