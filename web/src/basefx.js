// Base defense visuals and HUD: turrets, the generator and its workbench, cables, placement, saboteurs, the part and power readouts.
// Owner: the base-defense work package. game.js calls these hooks; the defaults do nothing.
// ctx: same as combatfx.js
export function createBaseFx(ctx) {
  return {
    colliders: [],        // [x, z, half width, half depth (-1 = circle), turn]: added to the sim's props after combat's
    interactables: [],    // [kind, x, z, id, price, 0]: kinds 6 to 9 are yours
    event(t, x, z, a, b, c) { return false; },   // true when you handled event id t (40 to 59 are yours)
    frame(dt, f) { },
    zombie(i, zomb, f) { },
    nearLabel(kind, id, f, flags) { return null; },   // { name } for the buy prompt of kinds 6 to 9, or null
    key(e, f) { return false; },                  // true if you used the key (the place-turret key)
    hud(f) { },
    reset() { },
  };
}
