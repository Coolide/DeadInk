// Table-driven proof that every round 6 event of SPEC section 1.3 maps to a sound that exists, and that the right one is asked for. No browser: lego.js is given a fake context
// that records every sound.play(name, opts), the timers it sets are collected and run at once, and each row of the table fires one event with the arguments the spec gives it.
//   node tools/sfx-events.mjs        prints PASS or FAIL lines, exits 1 on a failure
// Four parts: (1) the contract table: event, arguments, the sounds that must be asked for (and the playback rate where pitch carries meaning); (2) every contract event id has at
// least one row; (3) a sweep: every event id from 1 to 111 is fired with a grid of arguments and every sound it asks for must exist in SFX or SFX2 and have a volume; (4) every
// round 6 sound is asked for by at least one row, apart from the ones other packages play (the gun shots through GUN_NAMES, the radio chain names).
import { SFX } from '../web/src/layout.js';
import { SFX2, SFX6, VARIANTS2 } from '../web/src/sfxmap.js';
import { lego, TX_VOICE, TUNE, OPEN } from '../web/src/lego.js';
import { VOL as AUDIO_VOL } from '../web/src/audio.js';
let fails = 0, passes = 0; const check = (name, ok, info = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  ' + info : '')); ok ? passes++ : fails++; };
const calls = [], timers = [];
globalThis.setTimeout = (fn, ms) => { timers.push([fn, ms]); return timers.length; }; globalThis.clearTimeout = () => { };
lego.init({ sound: { play: (name, o) => calls.push([name, o || {}]) }, f: new Float32Array(200), pan: () => 0 });
const fire = (ev) => { calls.length = 0; timers.length = 0; lego.event(...ev); let guard = 0; while (timers.length && guard++ < 50) { const [fn] = timers.shift(); fn(); } return calls.map(([n, o]) => ({ n, o })); };
const names = (c) => c.map((x) => x.n);
const E = (t, a = 0, b = 0, c = 0, x = 0, z = 0) => [t, x, z, a, b, c];
Math.random = () => .5;   // the dice rolls in lego.js (the ta-da, a scratch, a bark) are pinned to the middle
// ---- (1) the contract: [label, event, sounds that must be asked for, optional check of the playback rate of the first of them]
const near = (v, w) => Math.abs(v - w) < 1e-6;
const T = [];
const row = (label, ev, want, rate, dice) => T.push({ label, ev, want, rate, dice });   // dice: what Math.random answers for this row (the default is .5)
// arsenal 80 to 85
for (const [k, kn] of [[0, 'miss'], [1, 'zombie']]) for (let s = 0; s < 3; s++) row(`punch ${kn}, step ${s}`, E(80, k, s), [k === 0 ? `punch_miss${s}` : `punch_hit${s}`]);
row('punch on the trunk', E(80, 2, 1), ['punch_thud']);
row('trunk dent, 6 punches left of 8', E(81, 6, 8), ['trunk_dent']);
row('trunk dent with 2 left: the latch rattles too', E(81, 2, 8), ['trunk_dent', 'trunk_rattle']);
row('trunk opens', E(82), ['trunk_open']);
row('Mule Kick level 1: the second slot', E(83, 2), ['slot_up2']); row('Mule Kick level 2: the third slot', E(83, 3), ['slot_up3']);
row('gun get, slot 1', E(84, 0, 0), ['gun_get'], 1); row('gun get, slot 2 is a step higher', E(84, 8, 1), ['gun_get'], 1.122); row('gun get, slot 3 is two steps higher', E(84, 3, 2), ['gun_get'], 1.26);
row('slot full / locked key', E(85, 3), ['slot_locked']);
// barricade 88 to 92 (and the extras 93 to 95)
row('a board is pulled at', E(88, 4, 3, 1), ['board_creak']); row('a board is pulled at, and a claw scratches (the dice roll under .45)', E(88, 4, 3, 1), ['board_creak', 'board_scratch'], undefined, .1);
row('a board breaks', E(89, 4, 2, 1), ['board_break']); row('a shockwave takes three boards', E(89, 4, 0, 3), ['board_smash']);
for (let b = 1; b <= 4; b++) row(`board ${b} fitted: the hammer phrase`, E(90, 4, b, 0), [`hammer${b}`]);
row('craft: a barricade kit', E(91, 0, 2), ['craft_kit']); row('craft: the radio', E(91, 1, 0), ['radio_build']);
row('window whole again', E(92, 4, 50), ['board_full']);
row('extra: refused at the bench', E(93, 0, 2, 4), ['lg_deny']); row('extra: a dead one climbs out', E(94, 4, 1), ['window_climb']); row('extra: a hand reaches through', E(95, 4, 3, 1), ['board_reach']);
// radio 96 to 101 (and the extras 102, 103)
for (let p = 0; p < 3; p++) row(`radio part ${p}`, E(96, p, p + 1), [`radio_part${p}`]);
row('radio built', E(97), ['radio_build']);
row('tower: radio installed', E(98, 0), ['radio_install']); row('tower: powered', E(98, 1), ['radio_on']); row('tower: power lost', E(98, 2), ['radio_down']); row('tower: power back', E(98, 3), ['radio_on']);
row('relay 1 wired', E(99, 1, 1), ['radio_relay'], 1); row('relay 4 wired: three semitones above the first', E(99, 4, 4), ['radio_relay'], 2 ** (3 / 12));
row('relay 6 wired: the whole net', E(99, 6, 6), ['radio_relay', 'radio_relay_all'], 2 ** (5 / 12));
row('transmission 0 starts: DISPATCH', E(100, 0, 0, 20), ['radio_squelch', 'radio_static', 'radio_open']);
row('transmission 3 starts: DR OKOYE', E(100, 3, 0, 30), ['radio_squelch', 'radio_open_okoye']);
row('transmission 2 starts: BRANNIGAN', E(100, 2, 0, 30), ['radio_open_brannigan']); row('transmission 7 starts: SOLACE', E(100, 7, 0, 30), ['radio_open_solace']);
row('transmission ends', E(100, 3, 1, 0), ['radio_squelch2']); row('transmission cut off', E(100, 3, 1, 1), ['radio_cut']);
for (const [id, nm] of [[0, 'radio_tune'], [1, 'radio_tune'], [2, 'radio_tune_brannigan'], [3, 'radio_tune_okoye'], [7, 'radio_tune_solace'], [11, 'radio_tune_okoye']]) row(`tuning flourish before transmission ${id}`, E(101, id), [nm]);
row('extra: a radio part drops', E(102, 1), ['lg_partdrop']);
row('extra: radio hold starts', E(103, 1, 0, 0), ['lg_hold_start', 'lg_tick0']); row('extra: radio hold ticks', E(103, 1, 1, .5), ['lg_tick4']); row('extra: radio hold let go', E(103, 1, 2, .6), ['lg_hold_cancel']); row('extra: radio hold broken by a hit', E(103, 1, 3, .5), ['lg_hold_hit']); row('extra: radio hold refused', E(103, 1, 4, 3), ['lg_deny']);
// zombies 104, 105
row('crawler torn out of a body', E(104, 5, 0, 1), ['crawler_tear']); row('crawler up a manhole', E(104, 5, 0, 2), ['crawler_scrape']); row('crawler warning', E(104, 5, 4, .9), ['crawler_rustle']);
row('hound spawn', E(104, 6, 0, 0), ['hound_patter', 'hound_bark']); row('hound howl', E(104, 6, 1, 0), ['hound_howl']); row('max ammo dropped', E(104, 6, 5, 6), ['lg_partdrop']); row('max ammo taken', E(104, 6, 7, 3), ['maxammo_take']);
row('burner spawn', E(104, 7, 0, 0), ['burner_hiss']); row('burner explodes', E(104, 7, 2, 2.2), ['burner_boom']); row('fire pool: laid twice', E(104, 7, 3, 4), ['fire_pool', 'fire_pool']);
row('dog round', E(105, 6, 10), ['dog_round']);
// bosses 108, 109 and the intro 8
for (const [at, nm] of [[1, 'warden_windup'], [2, 'warden_slam'], [3, 'warden_charge_wind'], [4, 'warden_charge'], [5, 'shield_bash'], [6, 'turret_rip'], [7, 'shield_bash2'], [8, 'gen_hit']]) row(`Warden attack ${at}`, E(108, 3, at, 1), [nm]);
row('Houndmaster whistle (the lantern flares)', E(108, 4, 1, .95), ['whistle', 'lantern_clink']); row('Houndmaster summons 3', E(108, 4, 2, 3), ['hound_bark', 'hound_bark', 'hound_bark', 'hound_patter']);
row('Houndmaster big howl', E(108, 4, 3, 0), ['hound_howl']); row('Houndmaster chain wind-up', E(108, 4, 4, .6), ['chain_rattle']); row('Houndmaster chain lands', E(108, 4, 5, 4.4), ['chain_lash']);
row('Warden helmet breaks (and he roars)', E(109, 4), ['helmet_crack', 'warden_roar']);
row('Warden intro', E(8, 3, 4), ['warden_intro']); row('Houndmaster intro', E(8, 4, 5), ['houndmaster_intro']); row('an old boss: no new intro', E(8, 1, 1), []);
// the old events that changed
row('perk 4 Bandolier', E(17, 4, 1), ['perk_bandolier'], 1); row('perk 5 Mule Kick, level 2 is a little higher', E(17, 5, 2), ['perk_mulekick'], 1.035); row('perk 1 still has its own drink', E(17, 1, 1), ['lg_drink1']);
row('station 6 powered', E(63, 6, 1, 7), ['powered_band']); row('station 7 powered', E(63, 7, 1, 8), ['powered_mule']); row('station 2 powered (old)', E(63, 2, 1, 3), ['lg_powered2']);
row('a grenade blast (radius 3)', E(32, 3, 10, 0), ['grenade_boom']); row('an old blast round (radius 1.8)', E(32, 1.8, 6, 0), []);
for (const t of T) {
  Math.random = () => t.dice ?? .5; const c = fire(t.ev); Math.random = () => .5; const got = names(c), need = [...t.want], rest = [...got]; let ok = true;
  for (const w of need) { const i = rest.indexOf(w); if (i < 0) { ok = false; break; } rest.splice(i, 1); }
  if (ok && t.want.length === 0 && got.length > 0) ok = false;   // a row that wants nothing must get nothing
  let info = got.join(',') || '(nothing)';
  if (ok && t.rate !== undefined) { const r = c.find((x) => x.n === t.want[0]).o.rate ?? 1; ok = near(r, t.rate) || Math.abs(r - t.rate) < 1e-3; info += ` rate ${r.toFixed(3)}`; }
  check(`event ${t.ev[0]}: ${t.label}`, ok, info);
}
// ---- (2) every contract event id has a row
const CONTRACT = [80, 81, 82, 83, 84, 85, 88, 89, 90, 91, 92, 96, 97, 98, 99, 100, 101, 104, 105, 108, 109];
const covered = new Set(T.map((t) => t.ev[0])); check(`all ${CONTRACT.length} contract events (SPEC 1.3) have a row`, CONTRACT.every((id) => covered.has(id)), CONTRACT.filter((id) => !covered.has(id)).join(',') || '');
check('every contract event asks for at least one sound', CONTRACT.every((id) => T.filter((t) => t.ev[0] === id).some((t) => t.want.length > 0)));
// ---- (3) a sweep over every event id and a grid of arguments: nothing throws, every name asked for exists and has a volume
const exists = (n) => n in SFX || n in SFX2, hasVol = (n) => AUDIO_VOL[n] !== undefined; let swept = 0, bad = [], thrown = [];
const asked = new Set();
for (let t = 1; t <= 111; t++) for (const a of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]) for (const b of [0, 1, 2, 3, 4, 6, 8]) for (const c of [0, 1, 2, 4.4, 30]) {
  let got; try { got = fire(E(t, a, b, c)); } catch (e) { thrown.push(`${t}(${a},${b},${c}): ${e.message}`); continue; }
  swept++; for (const { n } of got) { asked.add(n); if (!exists(n)) bad.push(`${t}(${a},${b},${c}) asks for "${n}", which is not a sound`); else if (!hasVol(n)) bad.push(`"${n}" has no volume`); }
}
check(`sweep: ${swept} firings of events 1 to 111 with a grid of arguments throw nothing`, thrown.length === 0, thrown.slice(0, 3).join(' | '));
check('sweep: every sound asked for exists in SFX or SFX2 and has a volume', bad.length === 0, [...new Set(bad)].slice(0, 4).join(' | '));
// ---- (4) reachability: every round 6 sound is asked for by some event, or is on the list of ones other packages play
for (const t of T) { Math.random = () => t.dice ?? .5; for (const { n } of fire(t.ev)) asked.add(n); } Math.random = () => .5;
const alt = new Set(Object.values(VARIANTS2).flatMap((l) => l.slice(1)));
const GUNS = ['typesetter', 'longshot', 'thumper'];   // played from E_SHOT by game.js through GUN_NAMES[8 to 10]; radio_static (all four lengths) and radio_squelch are also the lore package's radio chain
const lonely = Object.keys(SFX6).filter((n) => !alt.has(n) && !asked.has(n) && !GUNS.includes(n) && !n.startsWith('radio_static'));
check('every round 6 sound is asked for by at least one event (or is a gun shot or a radio chain name)', lonely.length === 0, lonely.join(', ') || `${Object.keys(SFX6).length} names, ${[...asked].filter((n) => n in SFX6).length} asked for by events`);
// the names the other packages rely on (SPEC 1.2 and 2.8): the guns, and the radio names for the lore package
const must = { typesetter: 142, longshot: 143, thumper: 144, radio_static: 199, radio_squelch: 203, radio_tune: 205, radio_on: 194, perk_bandolier: 169, perk_mulekick: 170 };
check('the reserved names have their reserved ids (142 typesetter, 143 longshot, 144 thumper) and the radio and perk names exist', Object.entries(must).every(([n, id]) => SFX6[n] === id && SFX2[n] === id), JSON.stringify(must));
// the voice table follows SPEC 2.6: ids 0,1,4,10 DISPATCH, 3,5,8,11 OKOYE, 2,6,9 BRANNIGAN, 7 SOLACE
check('the transmission voice table follows SPEC 2.6', TX_VOICE.length === 12 && [0, 1, 4, 10].every((i) => TX_VOICE[i] === 0) && [3, 5, 8, 11].every((i) => TX_VOICE[i] === 1) && [2, 6, 9].every((i) => TX_VOICE[i] === 2) && TX_VOICE[7] === 3);
check('each voice has a tuning sweep and a carrier, all in the sound map', [...TUNE, ...OPEN].every((n) => n in SFX2) && TUNE.length === 4 && OPEN.length === 4);
console.log(`${passes} passed, ${fails} failed`); process.exit(fails ? 1 : 0);
