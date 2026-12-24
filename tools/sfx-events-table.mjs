// The contract table of the round 6 events: rows of { label, ev, want, rate, dice }: the event, the sounds that must be asked for, the playback rate of the first of them and what Math.random answers.
// Shared by tools/sfx-events.mjs (a fake context, no browser) and tools/lego.mjs (the real game: the event goes through handleEvents). Arguments are x z a b c as Blood writes them; E(t, a, b, c) puts x and z at 0.
export const E = (t, a = 0, b = 0, c = 0, x = 0, z = 0) => [t, x, z, a, b, c];
// ---- (1) the contract: [label, event, sounds that must be asked for, optional check of the playback rate of the first of them]
export const T = [];
const row = (label, ev, want, rate, dice, merge) => T.push({ label, ev, want, rate, dice, merge });   // merge: the old handler in game.js or stationsfx.js does not know these ids until the arsenal package merges (perk 4 and 5, station 6 and 7): the browser tool keeps its page errors apart   // dice: what Math.random answers for this row (the default is .5)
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
row('perk 4 Bandolier', E(17, 4, 1), ['perk_bandolier'], 1, undefined, true); row('perk 5 Mule Kick, level 2 is a little higher', E(17, 5, 2), ['perk_mulekick'], 1.035, undefined, true); row('perk 1 still has its own drink', E(17, 1, 1), ['lg_drink1']);
row('station 6 powered', E(63, 6, 1, 7), ['powered_band'], undefined, undefined, true); row('station 7 powered', E(63, 7, 1, 8), ['powered_mule'], undefined, undefined, true); row('station 2 powered (old)', E(63, 2, 1, 3), ['lg_powered2']);
row('a grenade blast (radius 3)', E(32, 3, 10, 0), ['grenade_boom']); row('an old blast round (radius 1.8)', E(32, 1.8, 6, 0), []);
