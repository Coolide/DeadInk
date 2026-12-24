import { WIN_X5, WIN_X6, HOLE_X5, HOLE_X6 } from './zonemap.js';
// Mirrors the constants at the top of blood/sim.blood. Blood owns the numbers; this file only names the slots.
export const STATE_LEN = 26200;
export const H = { T: 0, PX: 1, PZ: 2, PVX: 3, PVZ: 4, HP: 5, FACE: 6, COINS: 7, SCORE: 8, WAVE: 9, TOSPAWN: 10, ALIVE: 11, ZONES: 12, GUN: 13, TGUN: 14, TLEFT: 15, AMMO: 16, RES: 17,
  CD: 18, RELOAD: 19, RAGE: 20, RNG: 21, SPAWNT: 22, STATE: 23, BREAK: 24, HURT: 25, COMBO: 26, COMBOT: 27, KILLS: 28, LEVEL: 29, EVN: 30, RECOIL: 31, BOSSHP: 32, BOSSMAX: 33, LEFT: 34,
  MAXHP: 35, SLOT: 36, REGEN: 37, IN_SPEC: 38, IN_PLACE: 39,
  IN_MX: 40, IN_MZ: 41, IN_AX: 42, IN_AZ: 43, IN_FIRE: 44, IN_USE: 45, IN_SWITCH: 46, IN_RELOAD: 47,
  PRICE0: 50, NEAR: 60, NEARID: 61, NEARPRICE: 62, NEARFLAG: 63,
  SLOTG: 64, SLOTA: 67, SLOTR: 70, SLOTP: 73, PERK: 76,
  BSTATE: 80, BTIME: 81, BDX: 82, BDZ: 83, BKIND: 84, BPHASE: 85, BCD: 86, BIDX: 87, BTIER: 88, TELE: 92 };
export const ZB = 128, ZN = 100, ZS = 20, BB = 2128, BN = 128, BS = 10, PB = 3408, PN = 96, PS = 8, EB = 4176, EN = 256, ES = 6;
export const CB = 5712, CN = 128, CS = 7;   // props the hero and the dead cannot walk through: x, z, half width, half depth (-1 = circle), turn (the sim adds cos and sin)
export const IB = 6608, IN = 40, IS = 6;   // things you buy with the use key: kind (1 perk machine, 2 wall gun, 3 Pack-a-Punch, 4 special ammo, 5 scrap upgrade, 6 turret dispenser, 7 turret ammo, 8 workbench, 9 generator pad), x, z, id, price
export const TB = 6848, TN = 8, TS = 16, GB = 6976, GBN = 64, XB = 7040, XN = 1024;   // turrets and the base block (base.blood), and a spare block
export const XG = 8048;   // x of gates 1 to 5 (5 floats at the end of the spare block XB), written by init; the price of gate k is H.PRICE0 + k
export const GW = 130, GH = 23, NC = 2990, FB0 = 8064, FB1 = 11054, FD0 = 14044, FD1 = 17034, FD2 = 20024, FQ = 23014;   // the flow field: 130 x 23 cells of 1 m from (-20, -11.5), blocked small, blocked big, distance small, distance big, distance to the generator, queue
export { GATE_X, GATE_PRICE, ZONE_COUNT, ZONE_NAMES, ZONE_SUB, zoneAt } from './zonemap.js';
// Header slots and events of the two feature packages live on their own lines, so the packages do not touch each other's lines.
export const HC = { SCRAP: 93, UPG_DMG: 94, UPG_RATE: 95, UPG_HP: 96, SPEC: 97, SPEC_N: 98, XC: 7936 };   // combat.blood: 93 to 101 (SPEC_N is 4 slots, rounds of fire, cryo, arc, blast); XC is a region of ZN floats, the burn damage a second of each zombie slot
export const HB = { PARTS: 102, GEN: 103, GENHP: 104, GENMAX: 105, KITS: 106, TAMMO: 107, PLACE: 108, SABT: 109, SABN: 110, PLACEOK: 111, PLACEWHY: 112, TNUM: 113, PLACEX: 114, PLACEZ: 115 };   // base.blood: 102 to 127
export const HR5 = { CHAR: 116, POW0: 117, HOLD: 123, HOLDP: 124, QUIPT: 125, QUIPL: 126, QUIPS: 127 };   // round 5 header slots: the character the shell picked (written after every init), power progress of 6 stations (0 fire rate, 1 juggernog, 2 stamina up, 3 quick reload, 4 pack-a-punch, 5 workbench), the station held and its progress, voice state
export const EV_S = { HOLDSTART: 60, HOLDTICK: 61, HOLDEND: 62, POWERED: 63, HOLDHIT: 64 };   // stations events, ids 60 to 69 (x, z, station id, progress or value)
export const EV_V = { QUIP: 70 };   // voice events, ids 70 to 79 (x, z, category, line, character)
// Round 6. Spare block XB ranges: radio 7296..7423, barricades 7424..7551, arsenal 7552..7615, zombies2 7616..7679, bosses2 7680..7743, guns2 7744..7807, free 7808..7935.
export const XR6 = { RADIO: 7296, BAR: 7424, ARSENAL: 7552, Z2: 7616, B2: 7680, GUNS2: 7744, FREE: 7808 };
export const EV_A = { PUNCH: 80, TRUNKHIT: 81, TRUNKOPEN: 82, SLOTUP: 83, GUNGET: 84, SLOTFULL: 85 };            // arsenal events 80 to 87
export const EV_BAR = { BOARDHIT: 88, BOARDBREAK: 89, BOARDUP: 90, CRAFT: 91, BOARDFULL: 92 };                // barricade events 88 to 95
export const EV_R = { RPART: 96, RBUILT: 97, TOWER: 98, RELAY: 99, RTX: 100, RTUNE: 101, RDROP: 102, RHOLD: 103 };   // radio events 96 to 103 (see the header of blood/radio.blood)
// radio (blood/radio.blood, spare block XR 7296..7423): slot names, where things stand, the H_NEAR kinds (60 tower console, 61 relay box, 62 build the radio). Pickup kind 9 is a radio part (value 0 antenna, 1 tuner, 2 speaker).
export const XRI = { RADIO: 7296, PARTS: 7297, TOWER: 7298, HOLD: 7299, HOLDP: 7300, TPROG: 7301, RPROG: 7302, RELAY: 7308, NRELAY: 7314, HEARD: 7315, PLAY: 7316, PLAYT: 7317, PLAYD: 7318, TUNE: 7319, TUNEID: 7320, COOL: 7321, QUIET: 7331, NEARK: 7332, STATUS: 7340, TABLE: 7360 };
export const RD = { TOWER: [42.2, -5.9], MAST: [42.2, -9.7], CABIN: [42.2, -7.6], RELAYS: [[-8.0, 7.2], [14.4, 7.2], [27.0, 7.0], [43.4, 7.6], [62.5, 6.5], [84.0, 7.4]], POLES: [[-6.1, 8.6], [16.0, 8.9], [25.2, 8.4], [41.4, 8.0], [64.2, 6.3], [85.9, 8.6]], REACH: 1.9, SCRAP: 2, T_TOWER: 5, T_RELAY: 4 };   // the tower console stand point (mast and cabin art is around it), the six relay boxes
export const EV_Z = { ZSPECIAL: 104, DOGROUND: 105 };                                                          // zombies events 104 to 107
export const EV_BOSS = { BOSS2ATK: 108, HELMET: 109 };                                                         // bosses events 108 to 111
export const XSPARE = { VOICE: 7040, STATIONS: 7168, COMBAT: 7936 };   // who owns which part of the spare block XB
export const EV_C = { DISCARD: 24, ARC: 25, IGNITE: 26, FREEZE: 27, SCRAP: 28, UPGRADE: 29, SPECIAL: 30, SPEC_CYCLE: 31, BLAST: 32, SPEC_OUT: 33, NOSCRAP: 34 };   // combat events, ids 24 to 39
export const EV_B = { TPLACE: 40, TFIRE: 41, TBREAK: 42, TWIRE: 43, TLOAD: 44, TEMPTY: 45, GHIT: 46, GBREAK: 47, GBUILD: 48, PART: 49, SABOT: 50, GINSTALL: 51, GFIX: 52, KITBUY: 53, CRATEBUY: 54, PARTDROP: 55, SABKILL: 56, THURT: 57, NOPLACE: 58, NEED: 59 };   // base events, ids 40 to 59
export const EV = { SHOT: 1, HIT: 2, KILL: 3, PICKUP: 4, HURT: 5, GATE: 6, WAVE: 7, BOSS: 8, OVER: 9, EMPTY: 11, RELOAD: 12, RAGE: 13, CLEAR: 14, SPAWN: 15, BOSSATK: 16, PERK: 17, WALL: 18, PAP: 19, SWITCH: 20, DENY: 21, SPLASH: 22, IMPACT: 23 };
export const GUN_NAMES = ['pistol', 'smg', 'rifle', 'shotgun', 'flamer', 'minigun', 'revolver', 'raygun'];
export const GUN_LABEL = ['PISTOL', 'SMG', 'RIFLE', 'SHOTGUN', 'FLAMETHROWER', 'MINIGUN', 'REVOLVER', 'RAY GUN'];
export const PERKS = [{ name: 'FIRE RATE', short: 'F', color: '#ffb020' }, { name: 'JUGGERNOG', short: 'J', color: '#e0302e' }, { name: 'STAMINA UP', short: 'S', color: '#3ab45a' }, { name: 'QUICK RELOAD', short: 'R', color: '#3a86f0' }];
export const BOSSES = ['THE PRESSMAN', 'THE FOREMAN', 'THE BINDER'];
export const SFX = { pistol: 0, smg: 1, rifle: 2, shotgun: 3, flame: 4, minigun: 5, hit: 6, kill: 7, coin: 8, pickup: 9, gate: 10, wave: 11, boss: 12, hurt: 13, heart: 14, over: 15, upgrade: 16, empty: 17, reload: 18, rage: 19, groan: 20, splat: 21, revolver: 22, raygun: 23, glass: 24, ping: 25, chip: 26, spawn: 27, zap: 28, hit2: 29, hit3: 30, hit4: 31, splat2: 32, ping2: 33, chip2: 34, ignite: 35, freeze: 36, arc: 37, blast: 38, scrap: 39, upgrade2: 40, discard: 41, special: 42, turret: 43, turret_empty: 44, place: 45, wire: 46, bench: 47, part: 48, gen_start: 49, gen_hit: 50, gen_break: 51, gen_fix: 52, saboteur: 53, turret_break: 54, turret2: 55, turret3: 56, scrap2: 57, scrap3: 58, part2: 59 };
// where the dead break in: the shop windows along the north wall (x), the west building's windows (z at x = -18.9) and the manholes in the south (x at z = 7.4). Blood picks from the same lists (win_x, west_z, hole_x), west to east.
export const WIN_X = [-11.3, -7.5, -4.3, -0.5, 2.7, 6.5, 9.7, 13.5, 16.7, 23.7, 27.5, 30.7, 34.5, 44.7, ...WIN_X5, ...WIN_X6], WEST_Z = [5.7, 2.0, -2.3, -6.0], HOLE_X = [-12.0, 4.0, 24.5, 36.5, ...HOLE_X5, ...HOLE_X6];
