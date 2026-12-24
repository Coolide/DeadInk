# Round 6: the arsenal (fists, the trunk, slots, Bandolier, Mule Kick)

The hero starts with empty hands. The first gun is in the trunk of the police car in the plaza. A run now begins like this: punch the dead that come for you, punch the trunk eight times, take the pistol that flies out, then buy the rest.

All rules are in `blood/arsenal.blood` (state, fists, trunk, slots, perks 4 and 5, the first two waves) with small edits in `blood/sim.blood` (`weapons`, `shop`, `update_pickups`, `start_wave`, `waves`, `perk_price`) and `blood/stations.blood` (stations 6 and 7). The shell only draws it: `web/src/arsenalfx.js` (events 80 to 85, the trunk prompt, effects), `web/src/arsenal_art.js` (the lid, the gun that flies out, the fist pose, the wraps, the bandolier sling).

## Numbers

| thing | value |
| --- | --- |
| punch | jab 1.1, hook 1.1, uppercut 1.8 damage (times rage 2, caliber 1 + 0.1 a level); recovery 0.30 s, 0.30 s, 0.52 s (times the fire rate perk and upgrade); the combo starts again at the jab 0.45 s after the last recovery |
| reach | 1.3 m from the hero's middle plus half the target's radius; jab: the nearest target in a 29 degree half angle; hook: everything in 60 degrees; uppercut: everything in 46 degrees, knock-back 7.5 m/s on small ones |
| kills | wave 1 shambler (3 health): three punches; wave 1 or 2 runner (about 1 health): one punch |
| trunk | 8 punches that land on it (a punch that hits a zombie goes to the zombie); the lid pops, the gun is in the air for 0.75 s and then lies on the ground as pickup kind 10 (value = gun id 0) |
| first waves | while the hero has never held a gun: wave 1 is 4 dead, one every 3.4 s, the first 2.4 s after the wave starts; wave 2 is at most 7, one every 2.2 s. The first break is 3 s. Once the hero has a gun (any way) everything is as before |
| slots | 1 at the start; Mule Kick I (1,500 coins) opens the second, II (4,000) the third; a gun bought with no free usable slot replaces the one in hand |
| Bandolier | +15 % magazine and +25 % reserve a level, four levels, priced like Quick Reload (800, 1,520, 2,240, 2,950); held guns get the difference at once; guns with endless ammunition keep it |
| machines | Mule Kick (station 7) in the street of zone 2 at x 1.4, z -6.6, facing the camera; Bandolier (station 6) on the north wall of zone 4 at x 42.3. Both start dead: hold E 5 s like the others |

## State and events

The arsenal block is 64 floats from `XB 7552` (`XAR` in `web/src/layout.js`). Events: 80 punch (a 0 miss, 1 zombie, 2 trunk; b the step; c how many were hit), 81 trunk hit (a left, b in all), 82 lid pops, 83 slot opened (a slots now), 84 gun taken (a gun, b slot), 85 no free slot (a gun id, or -1 and b the slot for a locked key). Pickup kind 10 is the gun from the trunk. H_NEAR 40 is the trunk prompt.

## For the tools

`window.DEADINK.arm(gun = 0)` puts a gun in slot 1 at once (Blood does it on its next step). `tools/render-lib.mjs` `boot()` calls it unless `armed: false`. `tools/arsenal.mjs` plays the real start with fists, the trunk, the machines and a scripted first minute.
