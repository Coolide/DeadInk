// The ground dressing of zones 1 to 4 (plaza, main street, pressworks yard, loading dock): one painted atlas (ground_cells.js) of worn road paint, stains, cracks, puddles, drains, litter and story pieces,
// and every decal of it merged into ONE transparent mesh (plus two additive ones for wet shine and glows, one of them flickering). The light is baked into the vertices with the same function the ground uses,
// so the dressing sits in the street's light. Nothing here has a collider: it is all flat paint on the ground, so no flow field, test or zone check can change.
// Layers: all of it lies at LAYER_Y over the floor (3.5 cm, like the older decals), is drawn with renderOrder 1 (under the blood, which is 2), writes no depth and gets a polygon offset, so it cannot flicker against the floor.
import { THREE, mat, bakeLight } from '../kit/ps2.js';
import { Atlas, lcg } from './paint.js';
import { CELLS, ADD_CELLS } from './ground_cells.js';
import { gameClock } from './clock.js';

export const PPM = 28;                    // texels per metre in the atlas (the game draws the ground at about 35 pixels per metre)
export const LAYER_Y = .035;
const hash = (a) => { const s = Math.sin(a * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

// ---------------------------------------------------------------- the builder
/**
 * `ctx`: { scene, stage, LAMPS }. Returns { add, glow, flick, finish, atlas }.
 * add(cell, x, z, rot, sx, sz, tint): a flat quad of the cell, centred on (x, z), turned `rot` radians about the vertical (0 leaves the picture's top pointing north, -z),
 * `sx`, `sz` times its natural size (default 1), tinted [r, g, b] (default white). glow(): the same, additive (a light on the ground). flick(): additive and flickering like a failing lamp.
 */
export function groundKit(ctx) {
  const { LAMPS } = ctx, A = new Atlas(1024, 1024, 5);
  for (const [name, [wm, hm, paint, k]] of Object.entries(CELLS)) A.add(name, wm * PPM * k, hm * PPM * k, paint);
  const map = A.build({ mip: true }), make = () => ({ P: [], U: [], C: [], B: [], N: [], I: [], n: 0 }), D = { blend: make(), add: make(), flick: make() };
  const addTo = (T, name, x, z, rot = 0, sx = 1, sz = sx, tint = [1, 1, 1], y = LAYER_Y) => {
    const c = CELLS[name]; if (!c) throw new Error('ground: no decal ' + name);
    (T.log || (T.log = [])).push([name, +x.toFixed(2), +z.toFixed(2), +(c[0] * sx).toFixed(2), +(c[1] * sz).toFixed(2)]);   // what lies where, for tools/flicker.mjs --decals
    const uv = A.uv(name), w = c[0] * sx, h = c[1] * sz, cs = Math.cos(rot), sn = Math.sin(rot), nx = Math.max(1, Math.ceil(w / 1.4)), nz = Math.max(1, Math.ceil(h / 1.4));
    const at = (u, v) => { const lx = (u - .5) * w, lz = (.5 - v) * h; return [x + lx * cs + lz * sn, y, z - lx * sn + lz * cs]; };   // u runs west to east, v south to north (picture up = north = -z), then turned by rot
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const p = at(i / nx, j / nz); T.P.push(...p); T.U.push(uv[0] + (uv[2] - uv[0]) * i / nx, uv[1] + (uv[3] - uv[1]) * j / nz); T.C.push(...tint); T.N.push(0, 1, 0); T.B.push(...bakeLight(p, [0, 1, 0], LAMPS, .95)); }
    const o = T.n; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = o + j * (nx + 1) + i, b = a + 1, d = a + nx + 1, e = d + 1; T.I.push(a, b, e, a, e, d); } T.n = o + (nx + 1) * (nz + 1);
  };
  const geo = (T) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(T.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(T.N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T.U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(T.C, 3)); g.setAttribute('bake', new THREE.Float32BufferAttribute(T.B, 3)); g.setIndex(T.I); return g; };
  return {
    atlas: A, map,
    add: (name, x, z, rot, sx, sz, tint) => { if (ADD_CELLS.has(name)) throw new Error('ground: ' + name + ' is an additive cell, use glow()'); addTo(D.blend, name, x, z, rot, sx, sz, tint); },
    glow: (name, x, z, rot, sx, sz, tint) => addTo(D.add, name, x, z, rot, sx, sz, tint, LAYER_Y + .004),
    flick: (name, x, z, rot, sx, sz, tint) => addTo(D.flick, name, x, z, rot, sx, sz, tint, LAYER_Y + .004),
    finish() {
      const out = [];
      for (const [kind, T] of Object.entries(D)) {
        if (!T.n) continue;
        const m = mat({ map, alpha: kind === 'blend' ? 'blend' : 'add', baked: true, glow: kind === 'blend' ? .06 : 0 }); m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -4;
        const mesh = new THREE.Mesh(geo(T), m); mesh.renderOrder = kind === 'blend' ? 1 : 1.5; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.userData.groundKit = kind; mesh.userData.decals = T.log || []; ctx.scene.add(mesh); ctx.stage.dry.push(mesh); out.push(mesh);
        if (kind === 'flick') mesh.onBeforeRender = () => { const t = gameClock.t; m.uniforms.uOp.value = .74 + .12 * Math.sin(t * 2.1) + .06 * Math.sin(t * 5.3 + 1.7); };   // a tired lamp: the pool breathes between about .56 and .92, never snapping off (hard on/off dips read as the flicker bug)
      }
      ctx.scene.userData.groundAtlas = A.tex.image; return out;
    },
  };
}

// ---------------------------------------------------------------- where everything goes. x runs west to east, z negative is north (the shop fronts), positive is south.
const PI = Math.PI, NEON = { pink: [1, .24, .43], cyan: [.22, .9, 1], amber: [1, .64, .23], violet: [.48, .36, 1], yellow: [1, .82, .23] };
export function dressGround(g, o = {}) {
  const R = lcg(4242), rr = (a, b) => a + R() * (b - a), pick = (a) => a[Math.min(a.length - 1, R() * a.length | 0)], TAU = 6.2832;
  const add = (c, x, z, rot = 0, s = 1, t) => g.add(c, x, z, rot, s, s, t);
  const ring = (cells, n, cx, cz, rad, rotJit = TAU) => { for (let i = 0; i < n; i++) { const a = R() * TAU, d = Math.sqrt(R()) * rad; add(pick(cells), cx + Math.cos(a) * d, cz + Math.sin(a) * d, R() * rotJit); } };
  const scatter = (cells, n, x0, x1, z0, z1) => { for (let i = 0; i < n; i++) add(pick(cells), rr(x0, x1), rr(z0, z1), R() * TAU); };
  const wet = (x, z, col, s = 1, v = 0) => { add('puddle' + (1 + (v | 0) % 3), x, z, rr(-.3, .3), s); g.glow('streak', x, z - .2 * s, 0, 1.6 * s, .8 * s, col); };       // a puddle with the sign's colour running down it
  // ---- the paint every zone shares: parking bays along the south wall, the dashes and the hazard bands at the gate lines
  for (let k = -3; k <= 3; k++) add('bay', k * 5.2, 6.4);
  for (let z = -9; z <= 9; z += 3.2) add('dash', 0, z);
  add('thresh', 20.6, 0); add('thresh3', 36, 0);
  // ---- soot along the foot of the walls
  for (const x of [-16, -8, 0, 8, 16, 24, 32, 40, 46]) add('soot', x, -10.5, 0);
  for (const x of [-16, -8, 0, 8, 16, 24, 32, 40, 46]) add('soot', x, 10.05, PI);
  add('soot', -19.7, -5, PI / 2); add('soot', -19.7, 4, PI / 2);
  zone1(); zone2(); zone3(); zone4();

  // ================================================================ zone 1: the plaza, what is left of the night market
  function zone1() {
    // the stall the wreck ploughed into (north-west): its awning, its fruit, its lanterns, a chalkboard, the splinters of its crates
    ring(['orange', 'orange', 'apple'], 14, -12.4, -4.6, 1.9); ring(['leaf'], 6, -12.8, -4.4, 2.2); add('lantern', -10.6, -3.5, .3); add('lantern', -9.0, -5.2, 1.2); add('lantern', -13.4, -2.6, 2.2);
    add('chalk', -8.2, -3.6, -.5); for (const [x, z, r] of [[-15.3, -5.0, .6], [-11.6, -6.2, 1.9], [-14.0, -4.5, .1], [-12.4, -8.6, 1.3]]) add('plank', x, z, r);
    // the car: skid arcs, scorch, oil under the hood, glass
    add('skid2', -7.4, -5.3, -.05); add('burn', -8.6, -6.9, 0, .8); add('oil2', -11.0, -8.2, .4); g.add('shards', -8.2, -8.4, .3, 1, 1);
    // a puddle under each neon sign, the sign's colour running down it
    wet(-11.4, -7.6, NEON.pink, 1.0, 0); wet(-18.2, -6.4, NEON.cyan, .8, 1);
    // the sodium lamp that is dying: a flickering pool of orange light on the wet asphalt
    g.flick('pool', -6, 8.2, 0, 1, 1, [1, .62, .26]);
    // the plaza floor: cracks, patches, oil, puddles
    scatter(['crack1', 'crack2', 'crack3', 'crack4'], 9, -19, -2.5, -9, 9); scatter(['patch1', 'patch2'], 3, -17, -3, -7, 7); scatter(['oil1', 'oil3'], 3, -17, -3, -1, 8);
    add('puddle2', -4.3, 2.8, .3, 1.1); add('puddle3', -15.8, 3.3, 1.2, .9);
    // litter: the corners and the edges, a heap by the bin
    for (const [x, z] of [[-19.1, -9.7], [-19.0, 9.3], [-3.0, 9.5]]) ring(['news1', 'news2', 'news3', 'page', 'bag', 'box', 'cup', 'flyer'], 6, x, z, 1.1);
    ring(['news1', 'news2', 'page', 'bag', 'box', 'cup'], 8, -16.2, 7.6, 1.6); scatter(['news1', 'news2', 'news3', 'page', 'cup', 'flyer', 'box'], 14, -18.5, -3, -8.5, 8.5);
    // a string of festoon lights that came down with the stall, some bulbs still lit
    add('wire', -6.4, -8.6, .15); g.flick('bulbs', -6.4, -8.6, .15, 1, 1, [1, .86, .52]); add('wire', -2.9, -8.1, -.3); g.glow('bulbs', -2.9, -8.1, -.3, 1, 1, [1, .86, .52]);
    add('arrow', -5.2, 2.4, -PI / 2);
  }
  // ================================================================ zone 2: main street after the evacuation
  function zone2() {
    scatter(['crack1', 'crack2', 'crack3', 'crack4'], 10, -1.5, 20, -9, 9); scatter(['patch1', 'patch2'], 3, 0, 19, -7, 7); scatter(['oil1', 'oil2', 'oil3'], 4, 0, 19, -7, 7);
    wet(10, -7.6, NEON.amber, 1.0, 2); add('puddle1', 17.4, 3.6, .2, 1.2); add('puddle3', 2.4, -2.4, 1.8, .9);
    add('arrow', 4, -1.6, -PI / 2); add('arrow', 16.5, 1.6, -PI / 2);
    scatter(['notice', 'news1', 'news2', 'page', 'bag', 'cup', 'flyer'], 26, 0, 20, -9, 9);
    add('tape', 11.6, -2.7, .06); add('tape', 14.7, -2.9, -.04);
    add('case1', 13.4, -1.0, .4); add('case2', 12.2, 1.1, -.5); add('umbrella', 6.2, -4.5, .3); add('shoe', 14.0, 1.9, 2); add('shoe', 14.4, 2.4, 3.6); add('scarf', 9.2, 2.0, .5);
    g.add('shards', 12.4, 5.4, .2, 1, 1);
  }
  // ================================================================ zone 3: the pressworks yard
  function zone3() {
    scatter(['crack1', 'crack2', 'crack3', 'crack4'], 8, 21, 35.5, -9, 9); scatter(['sheetP1', 'sheetP2', 'sheetP3', 'plate', 'core', 'news1'], 14, 21.5, 35, -9, 9);
    // the floor of a working yard: stencilled bays and a forklift lane with tyre tracks
    add('t_presshall', 28.4, -2.4, 0); add('t_inkstore', 24.4, -5.2, 0); add('t_paperbay', 24.2, 4.2, 0); add('t_forkliftlane', 28.6, 1.1, 0);
    for (const x of [23.2, 27.2, 31.2, 34.6]) { add('yline', x, -.3, PI / 2); add('yline', x, 2.5, PI / 2); }
    add('tread', 25.0, -2.9, .05); add('tread', 31.4, 3.4, -.08); add('tread', 22.8, 1.6, .02); add('stopbar', 22.4, -.2, PI / 2); add('corner', 21.8, 8.6, 0);
    // ink everywhere: a spill under each press, the knocked bucket and its trail to the drain
    add('inkC', 28.0, -4.4, .4, 1.1); add('inkY', 32.4, -4.5, 2, .9); add('inkK', 30.6, 5.0, 1.1, 1); add('inkM', 25.7, 2.6, .3, 1.3); add('inkK', 29.8, -3.0, 0, .5);
    g.add('trail', 23.8, 3.3, -.35, 1, 1, [.9, .15, .5]); add('drain', 21.7, 4.6, .3); add('drain', 33.4, -1.1, 0); add('gutter', 33.4, .5, PI / 2);
    add('oil1', 27.0, -5.4, .6); add('oil2', 31.2, 5.1, 1.9); add('burn', 34.4, 2.4, 0, .7); add('hatch', 22.6, -7.6, 0, .9);
  }
  // ================================================================ zone 4: the loading dock
  function zone4() {
    scatter(['crack1', 'crack2', 'crack3', 'crack4'], 8, 36.5, 49, -9, 9); scatter(['plank', 'strap', 'wrap', 'pallet'], 10, 37, 48.5, -9, 9);
    // dock bays and rules painted on the floor, a truck's tracks, wheel chocks that held nothing
    add('t_dock2', 41.2, -2.6, 0); add('t_dock3', 41.4, 2.0, 0); add('t_loadonly', 46.8, 4.9, 0); add('t_keepclear', 38.6, 3.4, 0); add('t_exit', 37.9, -3.9, 0); add('stopbar', 37.0, -.2, PI / 2); add('hatch', 46.4, -3.6, 0, 1);
    for (const x of [39.5, 43.6]) add('yline', x, 6.3, PI / 2); add('yline', 39.5, -7.0, PI / 2); add('tread', 44.5, 6.8, .12); add('tread', 40.9, 5.5, -.1); add('tread', 47.0, 2.0, 1.5, .8);
    add('chock', 44.6, 5.6, .1); add('chock', 44.6, 7.8, -.1); add('chock', 45.5, -5.9, .2); add('strap', 42.1, 5.0, .4); add('wrap', 45.4, -4.3, .3); add('wrap', 40.1, 4.4, 1.4, 1.2);
    add('inkK', 45.5, -7.4, .5, 1.2); add('oil3', 43.4, -.4, .2); add('oil1', 39.6, 6.4, 1.7); add('burn', 47.6, 8.4, 0, .6); add('drain', 40.9, -4.6, 0); add('gutter', 40.9, -3.7, PI / 2);
  }
}
