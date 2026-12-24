// The round 6 feature modules behind one object, so game.js has a single place to call (the same hooks createCombatFx and createBaseFx have).
// Each module is owned by one work package: arsenalfx (melee, trunk, slots, new perks), barfx (barricades), radiofx (radio, tower, relays), zfx (new dead), bossfx (new bosses).
import { createArsenalFx } from './arsenalfx.js';
import { createBarricadeFx } from './barfx.js';
import { createRadioFx } from './radiofx.js';
import { createZombiesFx } from './zfx.js';
import { createBossesFx } from './bossfx.js';
export function createR6Fx(ctx) {
  const mods = [createArsenalFx(ctx), createBarricadeFx(ctx), createRadioFx(ctx), createZombiesFx(ctx), createBossesFx(ctx)];
  return {
    mods,
    get colliders() { return mods.flatMap((m) => m.colliders || []); },
    get interactables() { return mods.flatMap((m) => m.interactables || []); },
    key(e, f) { for (const m of mods) if (m.key && m.key(e, f)) return true; return false; },
    reset() { for (const m of mods) m.reset && m.reset(); },
    event(t, x, z, a, b, c) { for (const m of mods) if (m.event && m.event(t, x, z, a, b, c)) return true; return false; },
    zombie(i, z, f) { for (const m of mods) m.zombie && m.zombie(i, z, f); },
    nearLabel(near, id, f, fl) { for (const m of mods) { const l = m.nearLabel && m.nearLabel(near, id, f, fl); if (l) return l; } return null; },
    frame(dt, f) { for (const m of mods) m.frame && m.frame(dt, f); },
    sprites(air, t, f) { for (const m of mods) m.sprites && m.sprites(air, t, f); },   // inside the render pass, between air.begin() and air.end(): additive glows, puffs, rings
    hud(f) { for (const m of mods) m.hud && m.hud(f); },
  };
}
