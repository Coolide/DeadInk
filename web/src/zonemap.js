// The map of zones 5 (freight yard) and 6 (foundry) as plain data: no three.js, no DOM, so Node tools and the Blood tests can read the same numbers the art is built from.
// Blood owns the rules (blood/sim.blood). The gate positions, spawn lists and colliders below are mirrored there; `node tools/zonecheck.mjs` compares them.
export const GATE_X = [-2.0, 20.6, 36.0, 49.3, 74.4];          // where each gate stands. Gate k opens zone k + 2.
export const GATE_PRICE = [500, 1200, 2200, 3200, 4500];
export const ARENA = { x0: -19.3, x1: 101.5, z: 10.2 };
export const ZONE_NAMES = ['the plaza', 'main street', 'pressworks', 'loading dock', 'freight yard', 'the foundry'];
export const ZONE_SUB = ['', 'the street is open', 'the dead are in the yard now', 'the loading dock', 'the freight yard', 'the foundry'];
export const ZONE_COUNT = 6;
/** The zone (0 to 5) a hero standing at x is in. Gate 2's wall is 1.4 m thick, so its zone starts a little later. */
export function zoneAt(x) { let z = 0; for (let k = 0; k < GATE_X.length; k++) if (x > GATE_X[k] + (k === 1 ? .8 : 0)) z = k + 1; return z; }

// The north wall: shopfronts and works in 7 m bays. The panes the dead break out of are at the bay start + 1.7 and + 5.5 (see WIN_X).
export const WIN_X5 = [55.5, 58.7, 62.5, 65.7, 69.5];
export const WIN_X6 = [79.7, 83.5, 86.7, 90.5, 93.7, 97.5];
export const HOLE_X5 = [58.0];
export const HOLE_X6 = [78.5, 88.0, 96.0];

// ---------------------------------------------------------------- props
// type: what the art builder draws. x, z, rot: where. hx, hz: the collider (hz -1 = circle of radius hx; no collider when `solid` is false).
const P = (type, x, z, rot, hx, hz, o = {}) => ({ type, x, z, rot, hx, hz, solid: true, ...o });
const D = (type, x, z, rot = 0, o = {}) => ({ type, x, z, rot, hx: 0, hz: 0, solid: false, ...o });   // decoration only: nothing to bump into

// SPACING PASS (round 5): the first layout had 8 big masses in 23 m (a container in the middle of the plaza, a warehouse 8.8 m wide, the wagons end to end, two furnaces 11.8 m long).
// Now the masses stand against the walls and corners and the middle stays free: a 12 m circle to kite a crowd in each zone, 3.5 m lanes, 4 m of open floor in front of each gate door,
// and one block to run round (the warehouse; in the foundry the ladle and the furnaces). Pieces that touch each other or a wall are one deliberate mass. `node tools/spacing.mjs` measures it.
export const ZONE5 = [
  // gate 4: two walls with a 7.2 m door between them
  P('gatewall', 49.3, -6.9, 0, .8, 3.3, { gate: 4 }), P('gatewall', 49.3, 6.9, 0, .8, 3.3, { gate: 4 }),
  // the north-west corner: the crane's base and the gatehouse beside it (one mass against the gate wall)
  P('cranebase', 51.4, -9.0, 0, 1.3, 1.2),
  P('booth', 51.1, -6.6, 0, .95, .95),
  // the south-west corner: a container along the south wall and the forklift against the gate wall (one L-shaped mass; the forks point north)
  P('container', 53.35, 8.95, 0, 3.05, 1.22, { c: 0 }),
  P('forklift', 51.05, 6.3, Math.PI, .75, 1.3),
  // the warehouse, the one block to run round (its doors face the camera)
  P('warehouse', 65.8, -2.0, 0, 3.6, 3.0),
  // the siding: two wagons coupled, up to the east wall
  P('wagon', 64.0, 8.9, 0, 3.1, 1.3, { kind: 'tank' }), P('wagon', 70.4, 8.9, 0, 3.1, 1.3, { kind: 'flat' }),
];
export const ZONE6 = [
  P('gatewall', 74.4, -6.9, 0, .8, 3.3, { gate: 5 }), P('gatewall', 74.4, 6.9, 0, .8, 3.3, { gate: 5 }),
  // the long furnace on the north side (the mouths face the channel) and a short holding furnace on the south side; between them the channel lane
  P('furnace', 85.5, -4.25, 0, 5.9, 1.75, { n: 0 }), P('furnace', 90.0, 4.25, 0, 2.0, 1.75, { n: 1 }),
  P('ladle', 96.5, 0, 0, 1.4, -1),                                    // the casting pit: a ladle on its stand, a pillar to run round in the last-stand arena; the slag pots wait against the end wall, in front of the great doors
  P('slagpot', 100.95, -5.3, 0, .9, -1), P('slagpot', 100.95, 5.3, 0, .9, -1),
];
export const ZONE_PROPS = [...ZONE5, ...ZONE6];

/** The sim's collider rows [x, z, half width, half depth, turn] for everything solid. */
export function zoneColliders() { return ZONE_PROPS.filter((p) => p.solid).map((p) => [p.x, p.z, p.hx, p.hz, p.rot]); }

// The colliders of zones 1 to 4 as web/src/world.js lists them (the same rows as `load_props` in blood/sim.blood), so the Node tools can walk the whole map.
export const OLD = [[-14, -7, .55, .55, 0], [-12.6, -7.6, .44, .44, .5], [-13.4, -6, .385, .385, .2], [-15.6, -7.4, .43, -1, 0], [-16.4, -6.4, .43, -1, 0], [-9, 2.4, 1.3, .4, .2], [9.5, -3.4, 1.3, .4, -.3], [14, 4, 1.3, .4, 1.3], [17.6, -8, .55, .55, 0], [18.3, -7, .44, .44, .3], [17, 8.2, .43, -1, 0], [26, -8.4, .715, .715, 0], [27.4, -8.2, .55, .55, 0], [45, -8, .43, -1, 0], [45.9, -7.2, .43, -1, 0], [45.4, 8.4, .43, -1, 0], [-10, -7.2, .95, 2.2, 1.25], [10.6, 7.2, .95, 2.2, -.55], [30, -6, 2.2, 1.1, 0], [41, 5.4, 2.2, 1.1, .2], [31, 6.6, 2.2, 1.1, -.15], [44, -3, .9, .8, .5], [44, -1.2, .9, .8, .5], [44, .6, .9, .8, .5], [27, 9.6, .25, -1, 0], [38, 9.6, .25, -1, 0], [27, -9.6, .25, -1, 0], [38, -9.6, .25, -1, 0]];

// ---------------------------------------------------------------- dressing: decoration only, no collider, never read by the sim
// Rows are [type, x, z, rot, a, b] and are built by web/src/dress5.js. Pieces up to WALK_MAX tall are steps the dead and the hero walk over, so they may lie anywhere.
// Taller ones (DRESS_HALF gives half the footprint, x then z, before the turn) must stand where nobody can go: beyond the fence line |z| > 10.25 (the arena stops at 10.2).
// `node tools/ground5.mjs` checks every row against these rules before it opens the browser.
export const WALK_MAX = .36;
export const DRESS_H = { tyre: .24, coil: .16, chock: .15, planks: .2, sandbags: .3, pail: .3, cone: .5, kerb: .21, rubble: .25, carton: .12, bpallet: .12, sleepers: .3, cablerun: .1, hoseline: .14, bridge: .2, ingots: .35, mould: .2, coal: .34, chain: .2, slag: .2,
  drum: .9, drums: 1.15, cabledrum: 1.1, tyrestack: .96, barrier: .8, crates: 1.7, skip: 1.0 };
export const DRESS_HALF = { drum: [.3, .3], drums: [.6, .56], cabledrum: [.32, .55], tyrestack: [.52, .52], barrier: [.34, 1.1], crates: [.45, .45], skip: [.46, .9] };
export const DRESS_ROUND = ['drum', 'tyrestack'];   // round in plan: the turn does not matter
export const DRESS_EXEMPT = ['cone'];     // the one tall thing a hero may walk through: cones are decoration without a collider in every zone
export const DRESS5 = [
  // the gate: cones round the hazard blocks, a half-built sandbag wall, tape of cable across the threshold
  ['cone', 51.5, -4.2, 0], ['cone', 51.5, 3.9, 0, 0, 0], ['cone', 53.2, 3.9, 0], ['cone', 53.0, -4.4, 0, 0, 0],
  ['sandbags', 53.7, -5.3, .08, 5], ['sandbags', 51.3, -4.6, 1.5, 3], ['cablerun', 54.6, 3.4, .12, 4.4],
  // the crane's corner: coils, tyres and a bucket in the pocket between the base and the fence
  ['coil', 53.2, -9.4, .4, 0], ['pail', 53.2, -7.9, 0, 0, '#d8a020'], ['tyre', 53.6, -8.6, 0, 1], ['rubble', 53.9, -7.3, 0, 0, 5],
  // the plaza: a loose tyre, planks and cartons round the red box, a broken pallet, a crumpled hi-vis cone
  ['tyre', 54.0, 2.0, 1.1], ['tyre', 58.1, 3.2, .4, 1], ['planks', 53.4, -2.4, .3], ['carton', 54.0, -4.9, .5], ['carton', 57.8, 2.7, 1.0], ['bpallet', 52.4, 1.6, .7], ['cone', 57.6, -4.8, 0, 0, .0], ['pail', 57.6, 4.4, 0, 0, '#2e5a9a'],
  // the forklift corner (the pallets that stood here are now a broken pallet and cartons you walk over)
  ['tyre', 53.0, 6.3, .2], ['tyre', 58.7, 9.6, 1.0, 1], ['planks', 57.6, 9.3, .5], ['pail', 55.2, 6.6, 0, 0, '#c8302a'], ['coil', 54.2, 5.7, .5, 0, '#17151c'], ['hoseline', 56.8, 6.4, .1], ['bpallet', 52.8, 4.7, .3], ['carton', 52.5, 5.4, .8],
  // the loading bays: wheel stops, a loose pallet, rubble where the slab broke
  ['kerb', 63.4, 4.5, Math.PI / 2, 1.8], ['kerb', 65.8, 4.5, Math.PI / 2, 1.8], ['kerb', 68.2, 4.5, Math.PI / 2, 1.8], ['bpallet', 70.7, 3.3, .4], ['rubble', 70.2, 4.4, 0, 0, 6], ['carton', 62.9, 6.0, .3],
  ['cone', 59.2, 5.6, 0], ['cone', 60.0, 5.6, 0, 0, .3], ['cone', 68.8, 5.6, 0], ['sandbags', 70.9, 5.9, 1.57, 3],
  // the north lane: coils, buckets, a flattened box, tyres
  ['coil', 61.4, -7.3, 0, 0, '#d9741c'], ['coil', 70.6, -9.2, 0, 0, '#17151c'], ['pail', 66.8, -9.4, 0, 0, '#c8302a'], ['pail', 60.2, -9.6, 0, 0, '#d8a020'], ['tyre', 64.6, -9.3, .7], ['tyre', 65.4, -8.7, 0, 1], ['carton', 62.6, -9.2, .3], ['rubble', 63.5, -8.0, 0, 0, 5], ['bpallet', 68.5, -8.9, .2],
  // the east lane and the gate-5 threshold
  ['tyre', 72.3, -5.6, .6], ['tyre', 73.2, 5.2, .2, 1], ['cone', 72.2, -4.1, 0], ['cone', 72.2, 4.1, 0], ['rubble', 73.3, -2.4, 0, 0, 6], ['coil', 73.0, 2.9, .5, 0, '#d9741c'], ['planks', 72.6, 0.8, 1.4],
  // the siding: chocks at the wagon wheels, sleepers stacked at both ends, a hose
  ['chock', 60.4, 8.2, Math.PI], ['chock', 60.4, 9.6, Math.PI], ['sleepers', 59.4, 6.2, 0, 4], ['hoseline', 60.0, 6.8, 0],
  // behind the fence (nobody walks there): drums, jersey barriers, crates, tyres, a cable drum, a skip
  ['drum', 51.6, 10.95, 0, '#2e5a9a'], ['drum', 52.2, 11.05, 1, '#c8302a'], ['drum', 52.0, 11.35, 2, '#7a5a38'], ['drum', 52.9, 11.0, 3, '#d8a020'],
  ['crates', 55.4, 10.98, .1, 2, .85], ['crates', 56.5, 11.0, -.1, 1, .85], ['barrier', 59.0, 11.0, Math.PI / 2, 2.2], ['barrier', 61.4, 11.0, Math.PI / 2, 2.2, ], ['barrier', 63.8, 11.0, Math.PI / 2, 2.2],
  ['tyrestack', 66.0, 11.05, 0, 4], ['tyrestack', 67.1, 11.1, 0, 3], ['cabledrum', 69.0, 11.0, 0], ['skip', 72.2, 11.0, Math.PI / 2],
  // against the north wall: drums and barriers (the lamps hang above)
  ['drum', 54.6, -10.65, 0, '#3a7a4a'], ['drum', 55.3, -10.65, 1, '#c8302a'], ['barrier', 58.6, -10.62, Math.PI / 2, 2.2], ['barrier', 61.0, -10.62, Math.PI / 2, 2.2], ['drum', 64.5, -10.65, 2, '#2e5a9a'], ['drum', 65.2, -10.65, 3, '#d8a020'], ['drum', 70.0, -10.65, 0, '#7a5a38'], ['drum', 70.7, -10.65, 1, '#2e5a9a'],
];
export const DRESS6 = [
  // coal at the furnace feeds, heaped against the west gate wall and the east flanks
  ['coal', 78.1, -4.3, 0, .9], ['coal', 93.4, 3.3, 0, .6], ['coal', 92.9, -3.6, 0, .7], ['coal', 84.0, -8.5, 0, 1.0], ['coal', 96.0, 8.4, 0, .7],
  // ingots on trays in front of the doors, moulds along the pour line, a heap of slag lumps and the odd cone
  ['ingots', 100.1, -3.3, 0, 1], ['ingots', 100.2, 3.3, 0, 0], ['mould', 93.0, -8.4, 0, 3], ['mould', 82.0, 8.4, 0, 2], ['mould', 91.2, 8.3, .1, 4], ['slag', 81.4, -1.9, 0, 5], ['slag', 86.2, 1.8, 0, 5], ['slag', 89.8, -1.9, 0, 5], ['slag', 84.0, 1.7, 0, 4], ['slag', 94.0, 3.0, 0, 5],
  ['cone', 93.7, -3.9, 0], ['cone', 93.7, 3.9, 0], ['cone', 99.4, -2.8, 0], ['cone', 99.4, 2.8, 0], ['cone', 80.2, -6.4, 0], ['cone', 80.2, 6.4, 0],
  // chains coiled by the pots and at the foot of each furnace, floor pipes with ramps where a lane has to cross them
  ['chain', 96.6, -6.4, .4], ['chain', 96.9, 6.5, 2.4], ['chain', 80.8, -8.9, 1.0], ['chain', 86.5, 9.0, 3.1], ['chain', 76.6, -5.4, 0], ['bridge', 82.6, -8.0, 0, 3.6], ['bridge', 92.0, 8.0, 0, 3.6], ['bridge', 77.4, 3.2, Math.PI / 2, 2.6],
  ['sandbags', 76.4, -8.6, 1.57, 3], ['rubble', 90.2, -7.2, 0, 0, 5], ['rubble', 78.4, 7.4, 0, 0, 5], ['planks', 88.0, -9.2, .2], ['coil', 98.4, -8.6, .3, 0, '#17151c'], ['coil', 79.1, 9.1, 1.0, 0, '#d9741c'], ['pail', 87.4, -9.4, 0, 0, '#d8a020'], ['pail', 95.4, 9.2, 0, 0, '#c8302a'],
  // behind the fence (nobody walks there): drums, barriers, crates, a skip; and drums against the north wall under the pipes
  ['drum', 76.2, 10.95, 0, '#c8302a'], ['drum', 76.8, 11.05, 1, '#2e5a9a'], ['barrier', 80.0, 11.0, Math.PI / 2, 2.2], ['barrier', 82.4, 11.0, Math.PI / 2, 2.2], ['crates', 86.5, 10.98, .1, 2, .85], ['cabledrum', 90.4, 11.0, 0], ['tyrestack', 93.2, 11.05, 0, 4], ['skip', 96.4, 11.0, Math.PI / 2], ['drums', 99.6, 10.97, 0],
  ['drum', 77.5, -10.65, 0, '#7a5a38'], ['drum', 78.2, -10.65, 1, '#c8302a'], ['drum', 85.6, -10.65, 2, '#2e5a9a'], ['barrier', 89.4, -10.62, Math.PI / 2, 2.2], ['drum', 94.2, -10.65, 3, '#d8a020'], ['drum', 94.9, -10.65, 0, '#3a7a4a'],
];
