// Round 6, the barricade work package's shell side. Round 6 base: an empty module (every hook does nothing); the owner fills it in.
// ctx is the same context createCombatFx and createBaseFx get ({ THREE, scene, stage, world, hero, el, hud, blood, sound, f, emit, spray, mist, burst, toast, banner, say, pop, ... }).
export function createBarricadeFx(ctx) {
  return {
    colliders: [], interactables: [],                 // extra solid props / things to buy this module adds (written into the state after every init)
    key(e, f) { return false; },                      // a key press this module wants (true = used)
    reset() { },                                      // a new run
    event(t, x, z, a, b, c) { return false; },        // an event raised by Blood (true = handled, so the older handlers skip it)
    zombie(i, z, f) { },                              // called for each live zombie rig every frame (tint, scale, extra parts)
    nearLabel(near, id, f, fl) { return null; },      // the prompt for an H_NEAR kind this module owns: { name, price?, ... }
    frame(dt, f) { },                                 // every frame, after the game's own update
    hud(f) { },                                       // HUD updates (DOM)
  };
}
