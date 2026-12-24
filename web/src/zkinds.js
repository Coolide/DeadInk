// What the shell needs to know about each kind of the dead, in one place (kind ids as in Blood: 0 shambler, 1 runner, 2 brute, 3 boss, 4 saboteur, 5 crawler, 6 hound, 7 burner).
// The rules are Blood's (z_hp, z_pts, ... in blood/sim.blood); these numbers are looks and mirror what Blood pays: the score pops use ZK_PTS.
export const ZK_NAMES = ['shambler', 'runner', 'brute', 'pressman', 'saboteur', 'crawler', 'hound', 'burner'];
export const ZK_PTS = [100, 150, 600, 5000, 900, 130, 160, 450];                  // z_pts
export const bigKind = (k) => k >= 2 && k <= 4;                                  // brute, boss, saboteur: big gore, a thud, little knock-back (the burner and the new ones are not)
export const canFly = (k) => k !== 4;                                            // the ragdoll (the saboteur is a plain rig the crowd does not draw)
export const ZK_LIFT = [.16, .16, .3, .3, .3, .15, .2, .16];                     // how high a body's middle plane lies above the ground (corpses.js, ragdoll.js)
export const ZK_FLY = [1, 1.15, .5, .14, 1, .8, 1.1, .7];                        // how far a hit throws each kind (ragdoll.js): a runner is light, a brute heavy, the boss only slumps
export const ZK_SIZE = [1, 1, 1.5, 2.1, 1, .5, .8, 1.12];                        // body length against a man's (ragdoll.js: where the middle of the lying body is)
export const ZK_SHADOW = [.72, .72, 1.2, 2.2, .72, .55, .85, .85];               // blob shadow sizes (game.js)
