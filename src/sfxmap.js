// Round 5 sound effects (ids 60 and up, rendered by blood/sfx2.blood; the id list is at the top of that file). Owner: the sfx work package.
// audio.js merges these into its own tables (SFX, VOL, GAP, VARIANTS), so the original maps stay untouched. Every name starts with lg_ ("lego").
// The lego.js event table (web/src/lego.js) decides when each one is played.
export const SFX2 = {   // name: id
  lg_tick0: 60, lg_tick1: 61, lg_tick2: 62, lg_tick3: 63, lg_tick4: 64, lg_tick5: 65,
  lg_tick6: 66, lg_tick7: 67, lg_tick0b: 68, lg_tick1b: 69, lg_tick2b: 70, lg_tick3b: 71,
  lg_tick4b: 72, lg_tick5b: 73, lg_tick6b: 74, lg_tick7b: 75, lg_hold_start: 76, lg_hold_start2: 77,
  lg_hold_cancel: 78, lg_hold_hit: 79, lg_powered0: 80, lg_powered1: 81, lg_powered2: 82, lg_powered3: 83,
  lg_powered4: 84, lg_powered5: 85, lg_powered_ta: 86, lg_drink0: 87, lg_drink1: 88, lg_drink2: 89,
  lg_drink3: 90, lg_pap1: 91, lg_pap2: 92, lg_pap3: 93, lg_buy: 94, lg_buy2: 95,
  lg_clip: 96, lg_clip2: 97, lg_deny: 98, lg_deny2: 99, lg_switch: 100, lg_switch2: 101,
  lg_switch3: 102, lg_heal: 103, lg_rageup: 104, lg_gunup: 105, lg_reload_out: 106, lg_reload_in: 107,
  lg_wave: 108, lg_clear: 109, lg_gate: 110, lg_combo: 111, lg_toast: 112, lg_toast2: 113,
  lg_scrap: 114, lg_scrap2: 115, lg_scrap3: 116, lg_upgrade: 117, lg_special: 118, lg_cycle: 119,
  lg_discard: 120, lg_place: 121, lg_wire: 122, lg_tload: 123, lg_tload2: 124, lg_gbuild: 125,
  lg_ginstall: 126, lg_gfix: 127, lg_part: 128, lg_part2: 129, lg_partdrop: 130, lg_kit: 131,
  lg_crate: 132, lg_scatter: 133, lg_scatter2: 134, lg_reload_out2: 135, lg_reload_in2: 136, lg_cycle2: 137, lg_partdrop2: 138, lg_heal2: 139, lg_hold_hit2: 140, lg_hold_cancel2: 141,
};
export const VOL2 = {   // name: gain (the buffers are all normalised to a 0.8 peak, so this sets the level the player gets)
  lg_tick0: 0.5, lg_tick1: 0.5, lg_tick2: 0.5, lg_tick3: 0.5, lg_tick4: 0.5, lg_tick5: 0.5,
  lg_tick6: 0.5, lg_tick7: 0.5, lg_hold_start: 0.55, lg_hold_cancel: 0.4, lg_hold_hit: 0.5, lg_powered0: 0.62,
  lg_powered1: 0.62, lg_powered2: 0.62, lg_powered3: 0.62, lg_powered4: 0.62, lg_powered5: 0.62, lg_powered_ta: 0.7,
  lg_drink0: 0.55, lg_drink1: 0.55, lg_drink2: 0.55, lg_drink3: 0.55, lg_pap1: 0.62, lg_pap2: 0.62,
  lg_pap3: 0.62, lg_buy: 0.5, lg_clip: 0.4, lg_deny: 0.45, lg_switch: 0.3, lg_heal: 0.5,
  lg_rageup: 0.5, lg_gunup: 0.5, lg_reload_out: 0.3, lg_reload_in: 0.42, lg_wave: 0.4, lg_clear: 0.5,
  lg_gate: 0.55, lg_combo: 0.3, lg_toast: 0.4, lg_scrap: 0.3, lg_upgrade: 0.55, lg_special: 0.5,
  lg_cycle: 0.35, lg_discard: 0.5, lg_place: 0.6, lg_wire: 0.55, lg_tload: 0.4, lg_gbuild: 0.6,
  lg_ginstall: 0.62, lg_gfix: 0.55, lg_part: 0.45, lg_partdrop: 0.4, lg_kit: 0.5, lg_crate: 0.5,
  lg_scatter: 0.5,
};
export const GAP2 = {   // name: minimum seconds between two plays
  lg_switch: 0.06, lg_clip: 0.06, lg_scrap: 0.045, lg_toast: 0.2, lg_deny: 0.15, lg_hold_start: 0.25,
  lg_hold_cancel: 0.25, lg_hold_hit: 0.3, lg_cycle: 0.08, lg_reload_out: 0.2, lg_reload_in: 0.2, lg_tload: 0.12,
  lg_part: 0.15, lg_partdrop: 0.12, lg_combo: 0.07, lg_scatter: 0.15, lg_heal: 0.2, lg_buy: 0.1,
  lg_tick0: 0.04, lg_tick1: 0.04, lg_tick2: 0.04, lg_tick3: 0.04, lg_tick4: 0.04, lg_tick5: 0.04,
  lg_tick6: 0.04, lg_tick7: 0.04, lg_wave: 0.5, lg_clear: 0.5, lg_gate: 0.5,
};
// name: [names of renders to pick from at random, never the same one twice in a row]. The hold ticks keep their pitch: both renders of a note are the same note.
export const VARIANTS2 = {
  lg_tick0: ['lg_tick0', 'lg_tick0b'],
  lg_tick1: ['lg_tick1', 'lg_tick1b'],
  lg_tick2: ['lg_tick2', 'lg_tick2b'],
  lg_tick3: ['lg_tick3', 'lg_tick3b'],
  lg_tick4: ['lg_tick4', 'lg_tick4b'],
  lg_tick5: ['lg_tick5', 'lg_tick5b'],
  lg_tick6: ['lg_tick6', 'lg_tick6b'],
  lg_tick7: ['lg_tick7', 'lg_tick7b'],
  lg_hold_start: ['lg_hold_start', 'lg_hold_start2'],
  lg_buy: ['lg_buy', 'lg_buy2'],
  lg_clip: ['lg_clip', 'lg_clip2'],
  lg_deny: ['lg_deny', 'lg_deny2'],
  lg_switch: ['lg_switch', 'lg_switch2', 'lg_switch3'],
  lg_toast: ['lg_toast', 'lg_toast2'],
  lg_scrap: ['lg_scrap', 'lg_scrap2', 'lg_scrap3'],
  lg_tload: ['lg_tload', 'lg_tload2'],
  lg_part: ['lg_part', 'lg_part2'],
  lg_scatter: ['lg_scatter', 'lg_scatter2'],
  lg_reload_out: ['lg_reload_out', 'lg_reload_out2'], lg_reload_in: ['lg_reload_in', 'lg_reload_in2'], lg_cycle: ['lg_cycle', 'lg_cycle2'], lg_partdrop: ['lg_partdrop', 'lg_partdrop2'],
  lg_heal: ['lg_heal', 'lg_heal2'], lg_hold_hit: ['lg_hold_hit', 'lg_hold_hit2'], lg_hold_cancel: ['lg_hold_cancel', 'lg_hold_cancel2'],
};

// ---------------------------------------------------------------- round 6 (ids 142 and up, rendered by blood/sfx3.blood; the id list is at the top of that file). Owner: the sfx3 package.
// The names are plain (no lg_ prefix): the three guns must be named after GUN_NAMES (E_SHOT plays GUN_NAMES[g]), the radio names are the ones the lore package plays from its radio chain.
// They are merged into the maps above, so audio.js (which already merges SFX2, VOL2, GAP2 and VARIANTS2) needs no change.
export const SFX6 = {   // name: id
  typesetter: 142, longshot: 143, thumper: 144, typesetter2: 145, typesetter3: 146, longshot2: 147, thumper2: 148,
  punch_miss0: 149, punch_miss1: 150, punch_miss2: 151, punch_hit0: 152, punch_hit0b: 153, punch_hit1: 154, punch_hit1b: 155, punch_hit2: 156,
  punch_thud: 157, punch_thud2: 158, trunk_dent: 159, trunk_dent2: 160, trunk_dent3: 161, trunk_rattle: 162, trunk_open: 163, gun_get: 164,
  slot_up2: 165, slot_up3: 166, slot_locked: 167, slot_locked2: 168, perk_bandolier: 169, perk_mulekick: 170, powered_band: 171, powered_mule: 172,
  hammer1: 173, hammer2: 174, hammer3: 175, hammer4: 176, board_creak: 177, board_creak2: 178, board_creak3: 179, board_scratch: 180, board_scratch2: 181,
  board_break: 182, board_break2: 183, board_smash: 184, board_full: 185, craft_kit: 186, window_climb: 187, board_reach: 188,
  radio_part0: 189, radio_part1: 190, radio_part2: 191, radio_build: 192, radio_install: 193, radio_on: 194, radio_down: 195, radio_relay: 196, radio_relay2: 197, radio_relay_all: 198,
  radio_static: 199, radio_static2: 200, radio_static3: 201, radio_static4: 202, radio_squelch: 203, radio_squelch2: 204,
  radio_tune: 205, radio_tune_okoye: 206, radio_tune_brannigan: 207, radio_tune_solace: 208, radio_open: 209, radio_open_okoye: 210, radio_open_brannigan: 211, radio_open_solace: 212, radio_cut: 213,
  crawler_scrape: 214, crawler_scrape2: 215, crawler_scrape3: 216, crawler_rustle: 217, crawler_tear: 218, hound_bark: 219, hound_bark2: 220, hound_bark3: 221, hound_howl: 222,
  hound_patter: 223, hound_patter2: 224, dog_round: 225, maxammo_take: 226, burner_hiss: 227, burner_boom: 228, burner_boom2: 229, fire_pool: 230,
  helmet_crack: 231, warden_roar: 232, warden_windup: 233, warden_slam: 234, warden_charge_wind: 235, warden_charge: 236, shield_bash: 237, shield_bash2: 238, turret_rip: 239,
  whistle: 240, whistle2: 241, lantern_clink: 242, lantern_clink2: 243, chain_rattle: 244, chain_lash: 245, warden_intro: 246, houndmaster_intro: 247, grenade_boom: 248,
  window_climb2: 249, board_reach2: 250, burner_hiss2: 251, punch_hit2b: 252, craft_kit2: 253, chain_rattle2: 254,
  //SFX6-END
};
export const VOL6 = {   // name: gain (the buffers are all normalised to a 0.8 peak, so this sets the level the player gets)
  typesetter: 0.55, longshot: 0.9, thumper: 0.85,
  punch_miss0: 0.34, punch_miss1: 0.36, punch_miss2: 0.4, punch_hit0: 0.55, punch_hit1: 0.6, punch_hit2: 0.75,
  punch_thud: 0.55, trunk_dent: 0.55, trunk_rattle: 0.45, trunk_open: 0.65, gun_get: 0.6,
  slot_up2: 0.55, slot_up3: 0.6, slot_locked: 0.4, perk_bandolier: 0.55, perk_mulekick: 0.55, powered_band: 0.62, powered_mule: 0.62,
  hammer1: 0.55, hammer2: 0.55, hammer3: 0.55, hammer4: 0.6, board_creak: 0.5, board_scratch: 0.4, board_break: 0.7, board_smash: 0.8, board_full: 0.6, craft_kit: 0.55, window_climb: 0.45, board_reach: 0.5,
  radio_part0: 0.32, radio_part1: 0.32, radio_part2: 0.32, radio_build: 0.6, radio_install: 0.7, radio_on: 0.65, radio_down: 0.6, radio_relay: 0.55, radio_relay_all: 0.65,
  radio_static: 0.35, radio_static2: 0.35, radio_static3: 0.35, radio_static4: 0.35, radio_squelch: 0.4, radio_squelch2: 0.4,
  radio_tune: 0.42, radio_tune_okoye: 0.42, radio_tune_brannigan: 0.42, radio_tune_solace: 0.42, radio_open: 0.45, radio_open_okoye: 0.45, radio_open_brannigan: 0.45, radio_open_solace: 0.45, radio_cut: 0.5,
  crawler_scrape: 0.45, crawler_rustle: 0.4, crawler_tear: 0.6, hound_bark: 0.5, hound_howl: 0.6, hound_patter: 0.35, dog_round: 0.55, maxammo_take: 0.6, burner_hiss: 0.45, burner_boom: 0.75, fire_pool: 0.35,
  helmet_crack: 0.7, warden_roar: 0.8, warden_windup: 0.5, warden_slam: 0.9, warden_charge_wind: 0.5, warden_charge: 0.55, shield_bash: 0.85, shield_bash2: 0.75, turret_rip: 0.7,
  whistle: 0.3, lantern_clink: 0.4, chain_rattle: 0.45, chain_lash: 0.6, warden_intro: 0.8, houndmaster_intro: 0.8, grenade_boom: 0.85,
  //VOL6-END
};
export const GAP6 = {   // name: minimum seconds between two plays
  typesetter: 0.03, longshot: 0.2, thumper: 0.2,
  punch_miss0: 0.08, punch_miss1: 0.08, punch_miss2: 0.08, punch_hit0: 0.06, punch_hit1: 0.06, punch_hit2: 0.06,
  punch_thud: 0.08, trunk_dent: 0.08, trunk_rattle: 0.2, slot_locked: 0.12,
  hammer1: 0.2, hammer2: 0.2, hammer3: 0.2, hammer4: 0.2, board_creak: 0.12, board_scratch: 0.15, board_break: 0.1, board_smash: 0.2, window_climb: 0.15, board_reach: 0.2,
  radio_relay: 0.2, radio_static: 0.05, radio_static2: 0.05, radio_static3: 0.05, radio_static4: 0.05, radio_squelch: 0.05, radio_squelch2: 0.05, radio_cut: 0.3,
  crawler_scrape: 0.2, crawler_rustle: 0.4, hound_bark: 0.12, hound_howl: 0.8, hound_patter: 0.25, burner_boom: 0.1, fire_pool: 0.5, helmet_crack: 0.5, warden_roar: 0.8, warden_slam: 0.3, warden_charge: 0.5, shield_bash: 0.2, lantern_clink: 0.3, chain_rattle: 0.3, grenade_boom: 0.1,
  //GAP6-END
};
export const VARIANTS6 = {   // name: [names of renders to pick from at random, never the same one twice in a row]
  typesetter: ['typesetter', 'typesetter2', 'typesetter3'], longshot: ['longshot', 'longshot2'], thumper: ['thumper', 'thumper2'],
  punch_hit0: ['punch_hit0', 'punch_hit0b'], punch_hit1: ['punch_hit1', 'punch_hit1b'], punch_thud: ['punch_thud', 'punch_thud2'],
  trunk_dent: ['trunk_dent', 'trunk_dent2', 'trunk_dent3'], slot_locked: ['slot_locked', 'slot_locked2'],
  board_creak: ['board_creak', 'board_creak2', 'board_creak3'], board_scratch: ['board_scratch', 'board_scratch2'], board_break: ['board_break', 'board_break2'],
  radio_relay: ['radio_relay', 'radio_relay2'], radio_static: ['radio_static', 'radio_static2', 'radio_static3', 'radio_static4'],
  crawler_scrape: ['crawler_scrape', 'crawler_scrape2', 'crawler_scrape3'], hound_bark: ['hound_bark', 'hound_bark2', 'hound_bark3'], hound_patter: ['hound_patter', 'hound_patter2'],
  burner_boom: ['burner_boom', 'burner_boom2'], whistle: ['whistle', 'whistle2'], lantern_clink: ['lantern_clink', 'lantern_clink2'],
  window_climb: ['window_climb', 'window_climb2'], board_reach: ['board_reach', 'board_reach2'], burner_hiss: ['burner_hiss', 'burner_hiss2'], punch_hit2: ['punch_hit2', 'punch_hit2b'],
  craft_kit: ['craft_kit', 'craft_kit2'], chain_rattle: ['chain_rattle', 'chain_rattle2'],
  //VARIANTS6-END
};
Object.assign(SFX2, SFX6); Object.assign(VOL2, VOL6); Object.assign(GAP2, GAP6); Object.assign(VARIANTS2, VARIANTS6);
