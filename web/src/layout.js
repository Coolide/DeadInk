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
// arsenal state (blood/arsenal.blood, 64 floats from XR6.ARSENAL): UNARMED 1 with fists, EVER 1 once a gun was held, TRUNK 0 shut 1 open 2 not needed, TRUNKHP punches left, TRUNKMAX, STEP next punch (0 jab 1 hook 2 uppercut), STEPT combo timer,
// BAND Bandolier level, MULE Mule Kick level, TX TZ the trunk spot, SWT seconds since the last punch, SWK its kind, SWH what it hit (0 nothing 1 a zombie 2 the trunk), ARM input (gun id + 1), POW6 POW7 power progress of stations 6 and 7, GIVE seconds until the gun out of the trunk can be taken
export const XAR = { UNARMED: 7552, EVER: 7553, TRUNK: 7554, TRUNKHP: 7555, TRUNKMAX: 7556, STEP: 7557, STEPT: 7558, BAND: 7559, MULE: 7560, TX: 7561, TZ: 7562, SWT: 7563, SWK: 7564, SWH: 7565, ARM: 7566, POW6: 7567, POW7: 7568, GIVE: 7569, FULLT: 7570, PUNCHES: 7571, FISTKILLS: 7572 };
export const EV_BAR = { BOARDHIT: 88, BOARDBREAK: 89, BOARDUP: 90, CRAFT: 91, BOARDFULL: 92, BARNEED: 93, BARCLIMB: 94, BARREACH: 95 };   // barricade events 88 to 95 (93 refused at the bench, 94 a dead one climbs out, 95 a hand reaches through)
export const BARX = { KITS: 7424, LOOSE: 7425, FITP: 7426, FITW: 7427, HOLD: 7432, FITTED: 7433, TORN: 7434, ATK: 7437, BOARDS: 7440, TEAR: 7469, MARK: 7498, SHOCK: 7544, WN: 29 };   // barricade.blood: kits carried, loose boards, fitting progress, window held + 1, boards of window i, tear seconds of window i, 3 marks per float (window + 1 of each zombie slot), the boss shockwave (+1 x, +2 radius)
export const EV_R = { RPART: 96, RBUILT: 97, TOWER: 98, RELAY: 99, RTX: 100, RTUNE: 101 };                     // radio events 96 to 103
export const EV_Z = { ZSPECIAL: 104, DOGROUND: 105 };                                                          // zombies events 104 to 107
export const ZL = { DOG: 0, PACK: 1, DKILLS: 2, DROUNDS: 3, TORN: 4, MAXAMMO: 5, HOWL: 6, NBURN: 7, NCRAWL: 8, NHOUND: 9, BLASTS: 11, Q: 12, P: 28, PBURN: 52, POOL_R: 1.7, POOL_T: 4, BLAST_R: 2.2 };   // zombies2.blood: offsets into the block XR6.Z2 (Q: 4 crawlers on their way up, P: 6 fire pools of 4 floats: seconds left, x, z). MAX AMMO is a pickup of kind 1 with value 2.
export const EV_BOSS = { BOSS2ATK: 108, HELMET: 109 };                                                         // bosses events 108 to 111
export const B2 = { HELM: 7680, HMAX: 7681, LAST: 7682, HSTATE: 7683, HHIT: 7684, CHAIN: 7685, PACK: 7686, WHISTLES: 7687, TELT: 7688, BASH: 7689, RIPS: 7690, SIDE: 7691, FLARE: 7692, SLAMS: 7693, GENHIT: 7694, HELMT: 7695, BAR: 7544 };   // bosses2.blood: the Warden's helmet (hp left, max, state 0 none 1 on 2 broken, hits it took), the Houndmaster's pack and flare, the telegraph length; BAR is the Warden's shockwave (seconds left, x, radius) in the barricade block                                                         // bosses events 108 to 111
export const XSPARE = { VOICE: 7040, STATIONS: 7168, COMBAT: 7936 };   // who owns which part of the spare block XB
export const EV_C = { DISCARD: 24, ARC: 25, IGNITE: 26, FREEZE: 27, SCRAP: 28, UPGRADE: 29, SPECIAL: 30, SPEC_CYCLE: 31, BLAST: 32, SPEC_OUT: 33, NOSCRAP: 34 };   // combat events, ids 24 to 39
export const EV_B = { TPLACE: 40, TFIRE: 41, TBREAK: 42, TWIRE: 43, TLOAD: 44, TEMPTY: 45, GHIT: 46, GBREAK: 47, GBUILD: 48, PART: 49, SABOT: 50, GINSTALL: 51, GFIX: 52, KITBUY: 53, CRATEBUY: 54, PARTDROP: 55, SABKILL: 56, THURT: 57, NOPLACE: 58, NEED: 59 };   // base events, ids 40 to 59
export const EV = { SHOT: 1, HIT: 2, KILL: 3, PICKUP: 4, HURT: 5, GATE: 6, WAVE: 7, BOSS: 8, OVER: 9, EMPTY: 11, RELOAD: 12, RAGE: 13, CLEAR: 14, SPAWN: 15, BOSSATK: 16, PERK: 17, WALL: 18, PAP: 19, SWITCH: 20, DENY: 21, SPLASH: 22, IMPACT: 23 };
export const GUN_NAMES = ['pistol', 'smg', 'rifle', 'shotgun', 'flamer', 'minigun', 'revolver', 'raygun', 'typesetter', 'longshot', 'thumper'];   // ids 8 to 10: guns2.blood (sound names for sfx ids 142 to 144)
export const GUN_LABEL = ['PISTOL', 'SMG', 'RIFLE', 'SHOTGUN', 'FLAMETHROWER', 'MINIGUN', 'REVOLVER', 'RAY GUN', 'TYPESETTER', 'LONGSHOT', 'THUMPER'];
export const PERKS = [{ name: 'FIRE RATE', short: 'F', color: '#ffb020' }, { name: 'JUGGERNOG', short: 'J', color: '#e0302e' }, { name: 'STAMINA UP', short: 'S', color: '#3ab45a' }, { name: 'QUICK RELOAD', short: 'R', color: '#3a86f0' },
  { name: 'BANDOLIER', short: 'B', color: '#2ec4b6' }, { name: 'MULE KICK', short: 'M', color: '#d8479f' }];   // ids 4 and 5 are the arsenal package's: their levels are in XAR.BAND and XAR.MULE, not in the header
export const PERK_MAX = [4, 4, 4, 4, 4, 2];                                                                      // most levels of each perk (Mule Kick: the second and the third gun slot)
/** The level of perk `id` in state `f` (the perks 4 and 5 live in the arsenal block). */
export const perkLvl = (f, id) => (id < 4 ? f[H.PERK + id] : id === 4 ? f[XAR.BAND] : f[XAR.MULE]) | 0;
// The police car in the plaza whose trunk holds the first gun (mirrors AR_CAR_X, AR_CAR_Z, AR_CAR_YAW and AR_TRUNK_AT in blood/arsenal.blood): x, z of its middle, the turn about y (the nose faces (sin yaw, cos yaw), the tail is the trunk), metres from the middle to the trunk spot.
export const COP = { x: -6.0, z: 5.0, yaw: 1.5708, trunkAt: 2.75 };
export const BOSSES = ['THE PRESSMAN', 'THE FOREMAN', 'THE BINDER', 'THE WARDEN', 'THE HOUNDMASTER'];
export const BOSS_TAGS = ['the press runs red', 'he charges, then he slams', 'he calls the dead to him', 'break his helmet, then hurt him', 'he whistles and the pack comes'];   // the line under the name in the boss intro banner
export const SFX = { pistol: 0, smg: 1, rifle: 2, shotgun: 3, flame: 4, minigun: 5, hit: 6, kill: 7, coin: 8, pickup: 9, gate: 10, wave: 11, boss: 12, hurt: 13, heart: 14, over: 15, upgrade: 16, empty: 17, reload: 18, rage: 19, groan: 20, splat: 21, revolver: 22, raygun: 23, glass: 24, ping: 25, chip: 26, spawn: 27, zap: 28, hit2: 29, hit3: 30, hit4: 31, splat2: 32, ping2: 33, chip2: 34, ignite: 35, freeze: 36, arc: 37, blast: 38, scrap: 39, upgrade2: 40, discard: 41, special: 42, turret: 43, turret_empty: 44, place: 45, wire: 46, bench: 47, part: 48, gen_start: 49, gen_hit: 50, gen_break: 51, gen_fix: 52, saboteur: 53, turret_break: 54, turret2: 55, turret3: 56, scrap2: 57, scrap3: 58, part2: 59 };
// where the dead break in: the shop windows along the north wall (x), the west building's windows (z at x = -18.9) and the manholes in the south (x at z = 7.4). Blood picks from the same lists (win_x, west_z, hole_x), west to east.
export const WIN_X = [-11.3, -7.5, -4.3, -0.5, 2.7, 6.5, 9.7, 13.5, 16.7, 23.7, 27.5, 30.7, 34.5, 44.7, ...WIN_X5, ...WIN_X6], WEST_Z = [5.7, 2.0, -2.3, -6.0], HOLE_X = [-12.0, 4.0, 24.5, 36.5, ...HOLE_X5, ...HOLE_X6];
