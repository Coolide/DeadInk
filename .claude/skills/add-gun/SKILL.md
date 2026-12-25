---
name: add-gun
description: Checklist for adding a new gun to Dead Ink (sim stats, fire sound, hero model, wall board, labels, tests, flow test). Derived from how the revolver (id 6) and the ray gun (id 7) were added.
disable-model-invocation: true
argument-hint: "[gun-name] [wall-price] [short description of how it should feel]"
---
# Add a gun to Dead Ink

Gun to add: $ARGUMENTS

Ask for anything missing: a lower-case name, a display label, a wall price, which zone it is sold in, and whether it needs behaviour beyond a bullet (splash, pierce, burn). Then work through the steps in order. Game logic and all sound stay in Blood. The web shell only draws and plays.

Next free ids at the time this was written: gun id **11** (`GUN_NAMES` in `web/src/layout.js` has 11 entries, 0 to 10; the stats of ids 8 and up live in `blood/guns2.blood` as `gn_*` functions), sound effect id **255** (`SFX2` in `web/src/sfxmap.js` ends at id 254). Recheck both before you start.

## 1. Sim stats: `blood/sim.blood`
- Update the comment above `g_cd`: "guns: pistol 0, smg 1, ... ray gun 7".
- Add a `match` arm for the new id in every `g_*` function: `g_cd`, `g_mag`, `g_reload`, `g_cap`, `g_pellets`, `g_spread`, `g_speed`, `g_life`, `g_dmg`, `g_pierce`. A missing arm falls through to the `_` default, which is the minigun's numbers (cd 0.042, magazine 999, cap 9999, pellets 1, spread 0.09, speed 36, life 0.75, dmg 1, pierce 0). It does not fail.
- `g_pierce` also encodes behaviour in `update_bullets`: 50 up to 150 is the flamethrower, 150 and above is the ray gun (splash). Plain bullets use 0, 1 or 2 (pistol, rifle, revolver). Pick a value outside those bands unless you want that behaviour. New behaviour goes in `fire()` or `update_bullets()`.
- Almost nothing else in the sim is per gun (`fire()` sets the recoil for `g == 3` only). Buying works from the buy-point table (`IB`, kind 2, `id` = gun id, price from `world.js`). Magazine and reserve come from `mag_of` and `cap_of`. Pack-a-Punch and slots are generic.

## 2. Sim tests: `blood/sim.blood`
- Add a `test "..." { }` for the new gun. Copy the shape of `test "a ray gun blast hits the whole crowd, and a bullet in a wall leaves an impact"`: set `H_SLOTG`, `H_GUN`, `H_AMMO`, `H_RES`, spawn the dead with `spawn_at`, set `H_IN_FIRE`, `step`, assert kills and `H_AMMO`.
- If it can be bought, extend `test "slots, wall guns, perks and Pack-a-Punch"`.

## 3. Fire sound: `blood/sfx3.blood` (ids 142 and up; `sfx()` hands 60 and up to `sfx2`, which hands 142 and up to `sfx3`)
- Add `else if id == 255 { ... }` in `sfx3()`, an entry in its length function (`s3_ms`), and the id in the doc comment. The old ids below 60 are frozen: never change them. Models: id 22 (revolver) and id 23 (raygun). Keep it soft and natural.
- Tests: the round 5 sound tests at the end of `sfx2.blood` loop over every id from 60 up; widen their ranges to include the new id (peak must be above 0.3 and at most 0.81, soft start, clean end, its own branch). Add an explicit block for the new id in the "shots reach half strength within five milliseconds" test (copy the one for the revolver, id 22, in `sound.blood`).

## 4. Layout and ids: `web/src/layout.js`
- Append the lower-case name to `GUN_NAMES` and the label to `GUN_LABEL` (same index = gun id).
- Add `name: 255` to `SFX2` in `web/src/sfxmap.js` (not to `SFX` in `layout.js`), plus its `VOL2` gain. The key must equal the `GUN_NAMES` entry, because `web/src/game.js` plays `sound.play(GUN_NAMES[g])` (only `flamer` maps to `flame`).
- `STATE_LEN` does not change.
- Optional: `VOL` and `GAP` in `web/src/audio.js` (defaults are 0.5 and 0).

## 5. Hero model: `web/src/actors.js`
- Add the gun to the `GUNS` table (used by `web/src/mock3d.js`) and a `kind === 'name'` branch in `makeGun`: barrel along +z, grip at the origin, chamfered boxes, painted colours. Follow the revolver and ray gun branches.
- One-handed guns are listed in `poseShoot` (`const L = h.gunKind === 'pistol' || ...`). Add yours there if it is one-handed.

## 6. Wall board: `web/src/items.js` and `web/src/world.js`
- `items.js`: add a `kind === 'name'` icon in `outline()` (the silhouette on the board) and check the model scale in `wallBoard` (`kind === 'raygun' ? 2.5 : 2.7`).
- `world.js`: add `wallGun('name', 'LABEL', id, price, x, -10.88, 0)` next to the others. Existing: SMG -9.35, shotgun 4.65, revolver 11.65, rifle 25.65, ray gun 95.65 (the arena of zone 6). Pick `x` between the shop windows (`WIN_X`) and inside the zone you want. The gates are at x = -2.0, 20.6, 36.0, 49.3 and 74.4 (zones 1 to 6, the list `XG` in the state). There is room for 40 buy points (`IN`); the kiosks, workbench and dispenser of the other packages use some of them.

## 7. HUD and effects: `web/src/game.js`
- `GNAMES` next to `ZNAMES` is a copy of `GUN_LABEL`. Add the label.
- In the `EV.SHOT` handler the screen-shake array `[.07, .06, ...][g]` is indexed by gun id. Add a number, or the shake becomes NaN. The shell-casing line excludes guns 3, 4, 6 and 7. Add yours if it ejects no casing.
- Muzzle flash size and colour are chosen by `gun` in the render loop (`gun === 3 ? 2.2 : ...`, `gun === 7 ? [.4, 1, .6] : ...`).

## 8. Flow test: `tools/flow.mjs`
- In section "4. wall guns", add `await goto(x, -9.38, ...)`, a `shot('f3e-name.png')` and `await tap('KeyE')` after the existing ones. Print `slotG` as the ray gun line does. Note the hero has three slots, so a fourth purchase replaces the gun in hand.
- Special effects (splash, burn) also get a case in `tools/fx.mjs` (section 6 is the ray gun).

## 9. Docs
- `AGENTS.md`: the wall gun list, and the "(0-254 ...)" range of sound effect ids.

## 10. Verify
1. `cd blood && blood check`, then `blood test`.
2. `npm run build:wasm`, then `npm run smoke`.
3. `npm run flow`, then look at `shots/f3*.png`. The board must show the icon, name and price, and `slotG` must list the new id after the purchase.
4. `node tools/sfx-report.mjs`. The new effect must be listed, a gun's attack should be under 1 ms, and the peak must not clip.
5. Report "Checked" and "Not checked". You cannot listen, so say what the numbers show and nothing about how it sounds. `flow` pokes the state; it is not a playthrough.
