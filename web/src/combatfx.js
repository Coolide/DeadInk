// Combat visuals and HUD: bullet elements (burn, cryo, arc, blast), scrap, the upgrade and special-ammo kiosks, Pack-a-Punch colour in the hand.
// Owner: the combat work package. game.js calls these hooks; the defaults do nothing.
// ctx: { THREE, scene, stage, world, hero, el, hud, blood, sound, emit, spray, mist, burst, pan, toast, banner, say, pop, fmt, clock }
// (anything not created yet is a getter, so read it when you need it, not at import time)
export function createCombatFx(ctx) {
  return {
    colliders: [],        // [x, z, half width, half depth (-1 = circle), turn]: added to the sim's props after world.colliders
    interactables: [],    // [kind, x, z, id, price, 0]: kinds 4 and 5 are yours
    event(t, x, z, a, b, c) { return false; },   // true when you handled event id t (24 to 39 are yours)
    frame(dt, f) { },                             // once per frame, after the sim step and the events
    zombie(i, zomb, f) { },                       // for every live zombie, after it was posed (burning, frozen, shocked tints and particles)
    nearLabel(kind, id, f, flags) { return null; },   // { name } for the buy prompt of kinds 4 and 5, or null
    key(e, f) { return false; },                  // true if you used the key (the special-ammo key)
    hud(f) { },                                   // keep your HUD elements up to date
    reset() { },                                  // a new run starts
  };
}
