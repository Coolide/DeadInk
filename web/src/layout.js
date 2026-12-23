// Mirrors the constants at the top of blood/sim.blood. Blood owns the numbers; this file only names the slots.
export const STATE_LEN = 4096;
export const H = { T: 0, PX: 1, PZ: 2, PVX: 3, PVZ: 4, HP: 5, FACE: 6, COINS: 7, SCORE: 8, WAVE: 9, TOSPAWN: 10, ALIVE: 11, ZONES: 12, GUN: 13, TGUN: 14, TLEFT: 15, AMMO: 16, RES: 17,
  CD: 18, RELOAD: 19, RAGE: 20, RNG: 21, SPAWNT: 22, STATE: 23, BREAK: 24, HURT: 25, COMBO: 26, COMBOT: 27, KILLS: 28, LEVEL: 29, EVN: 30, RECOIL: 31, BOSSHP: 32, BOSSMAX: 33, LEFT: 34,
  IN_MX: 40, IN_MZ: 41, IN_AX: 42, IN_AZ: 43, IN_FIRE: 44, PRICE0: 50, GUNUP0: 53, UPX: 55, UPZ: 56, GATE0: 57 };
export const ZB = 64, ZN = 140, ZS = 12, BB = 1792, BN = 96, BS = 8, PB = 2560, PN = 64, PS = 8, EB = 3072, EN = 120, ES = 6;
export const EV = { SHOT: 1, HIT: 2, KILL: 3, PICKUP: 4, HURT: 5, GATE: 6, WAVE: 7, BOSS: 8, OVER: 9, UPGRADE: 10, EMPTY: 11, RELOAD: 12, RAGE: 13, CLEAR: 14, SPAWN: 15 };
export const GUN_NAMES = ['pistol', 'smg', 'rifle', 'shotgun', 'flamer', 'minigun'];
export const SFX = { pistol: 0, smg: 1, rifle: 2, shotgun: 3, flame: 4, minigun: 5, hit: 6, kill: 7, coin: 8, pickup: 9, gate: 10, wave: 11, boss: 12, hurt: 13, heart: 14, over: 15, upgrade: 16, empty: 17, reload: 18, rage: 19, groan: 20, splat: 21 };
export const CB = 3800, CN = 40, CS = 5;   // props the hero and the dead cannot walk through: x, z, half width, half depth (-1 = circle), turn
