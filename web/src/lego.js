// The satisfying small sounds (brick clicks, snaps, gulps, dings). Owner: the sfx work package.
// event(...) is called for EVERY event Blood raises, before the normal handler, and its sounds are layered on top of the old ones.
// `ctx` is { sound, f, pan, ... } given once to init(). Keep it cheap: it runs inside the frame loop, and a kill (the most frequent event) only does a compare.
// The sounds themselves are rendered by blood/sfx2.blood (ids 60 to 141, names starting with lg_) and blood/sfx3.blood (ids 142 to 248, the round 6 names), listed in sfxmap.js. Nothing is synthesised here.
// Round 6 (events 80 to 111 of SPEC section 1.3, plus the old events the new things change: 8 boss intro, 17 perk drink, 32 blast, 63 station powered) is the block marked ROUND 6 below.
import { H } from './layout.js';
let ctx = null;
const st = { combo: 1, toasts: [], timers: [], toastWatch: false, holdStep: -1 };
const pan = (x) => { try { return ctx.pan(x) || 0; } catch { return 0; } };
const TONE = .012;   // playback-rate jitter for tuned sounds (the default, 8 percent, would detune a bell by up to 70 cents)
const play = (name, p = 0, gain = 1, rate = 1, jitter) => ctx.sound.play(name, { pan: p, gain, rate, jitter });
const later = (fn, ms) => { const id = setTimeout(() => { st.timers = st.timers.filter((t) => t !== id); fn(); }, ms); st.timers.push(id); };
const popcount = (v) => { v |= 0; let c = 0; while (v) { c += v & 1; v >>= 1; } return c; };
// a pentatonic ladder for the kill combo, in semitones above the base bell (G5): the combo climbs 2 to 8
const LADDER = [0, 0, 0, 2, 4, 7, 9, 12, 14];
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
// ROUND 6 tables. The radio voice of each transmission (SPEC 2.6: 0 DISPATCH, 1 DR OKOYE, 2 SGT BRANNIGAN, 3 SOLACE; the last one opens with Okoye): the tuning sweep before it lands on that voice's note and the carrier opens on the same note.
export const TX_VOICE = [0, 0, 2, 1, 0, 1, 2, 3, 1, 2, 0, 1];
export const TUNE = ['radio_tune', 'radio_tune_okoye', 'radio_tune_brannigan', 'radio_tune_solace'];
export const OPEN = ['radio_open', 'radio_open_okoye', 'radio_open_brannigan', 'radio_open_solace'];
const SLOT_RATE = [1, 1.122, 1.26];   // the gun that fills slot 1, 2 or 3 is a step higher (C D E)
// the messages that pop up top left (#toast) get a small bubble sound, at most three in a second and a half so a stream of them cannot chatter
function watchToast() {
  st.toastWatch = true;
  try {
    const t = typeof document !== 'undefined' && document.getElementById('toast'); if (!t) return;
    new MutationObserver(() => { const now = performance.now(); st.toasts = st.toasts.filter((q) => now - q < 1500); if (st.toasts.length >= 3) return; st.toasts.push(now); play('lg_toast', 0, 1); }).observe(t, { childList: true });
  } catch { }
}
// Each handler gets (x, z, a, b, c) as written by Blood. The numbers behind a, b and c are in the comments of game.js, combatfx.js, basefx.js and blood/stations.blood.
const ON = {
  // ---- hold to power (stations): the start press, then one rising note per eighth of the hold (C D E F G A B C), then the flourish
  60: (x, z, a, b) => { const p = pan(x); play('lg_hold_start', p, .8); play(`lg_tick${Math.min(7, Math.max(0, Math.floor(b * 8 + 1e-3)))}`, p, .8, 1, .004); },
  61: (x, z, a, b, c) => { const step = Math.min(7, Math.max(0, (c | 0) || Math.floor(b * 8 + 1e-3))); play(`lg_tick${step}`, pan(x), 1, 1, .004); },
  62: (x, z, a, b) => { if (b < .999) play('lg_hold_cancel', pan(x), 1); },
  63: (x, z, a, b, c) => {   // a station is powered (0 to 5 as before; 6 the Bandolier machine and 7 the Mule Kick machine have their own)
    const raw = a | 0; if (raw === 6) return void play('powered_band', pan(x), 1, 1, TONE); if (raw === 7) return void play('powered_mule', pan(x), 1, 1, TONE);
    const id = Math.min(5, Math.max(0, raw)); const ta = (c | 0) >= 6 || Math.random() < .08; play(ta ? 'lg_powered_ta' : `lg_powered${id}`, pan(x), 1, 1, TONE);
  },
  64: (x) => { play('lg_hold_hit', pan(x), 1); },
  // ---- the old events
  3: (x, z, a) => {   // a kill: the combo (in the tens) climbs, and each new step of the chain is one small bell higher; staying at the top is silent
    const combo = Math.floor(a / 10);
    if (combo > st.combo && combo >= 2) play('lg_combo', 0, .8 + combo * .05, 2 ** ((LADDER[Math.min(8, combo)] || 0) / 12), TONE);
    st.combo = combo;
  },
  4: (x, z, a) => {   // a pick-up: 1 ammo, 2 health, 3 rage, 4 to 6 timed guns (coins, kind 0, have their own sound)
    const k = a | 0; if (k === 1) play('lg_clip', 0, .9); else if (k === 2) play('lg_heal', 0, 1, 1, TONE); else if (k === 3) play('lg_rageup', 0, 1, 1, TONE); else if (k >= 4) play('lg_gunup', 0, 1, 1, TONE);
  },
  5: () => { st.combo = 1; },   // hurt: the chain starts again
  6: (x) => { play('lg_gate', pan(x), 1); },   // a gate opens: the stack of bricks tumbles
  7: () => { play('lg_wave', 0, 1, 1, TONE); },   // a wave starts
  12: () => {   // the reload starts with a magazine coming out; when the reload is nearly done, the new one snaps in
    play('lg_reload_out', 0, .8);
    const left = ctx.f[H.RELOAD];
    if (left > .35) later(() => { const r = ctx.f[H.RELOAD]; if (r > 0 && r < .5) play('lg_reload_in', 0, 1); }, (left - .12) * 1000);
  },
  14: () => { play('lg_clear', 0, .9, 1, TONE); },   // wave cleared
  17: (x, z, a, b) => {   // a perk is drunk: one snap and bell per colour; Bandolier (4) and Mule Kick (5) have their own, a little higher for each level (b)
    const id = a | 0, up = 1 + .035 * (Math.max(1, b | 0) - 1);
    if (id === 4) play('perk_bandolier', 0, 1, up, TONE); else if (id === 5) play('perk_mulekick', 0, 1, up, TONE); else play(`lg_drink${Math.min(3, Math.max(0, id))}`, 0, 1, 1, TONE);
  },
  18: (x, z, a, b, c) => { if (c) play('lg_clip', 0, 1); else play('lg_buy', 0, 1, 1, TONE); },   // a wall gun is bought (c: it was an ammo refill)
  19: (x, z, a) => { play(`lg_pap${Math.min(3, Math.max(1, a | 0))}`, 0, 1, 1, TONE); },   // Pack-a-Punch, level 1 to 3
  20: () => { play('lg_switch', 0, 1); },   // a gun switch
  21: () => { play('lg_deny', 0, 1); },   // not enough coins
  // ---- combat (24 to 39)
  24: () => { play('lg_discard', 0, 1); },   // a timed gun is dropped
  28: (x, z, a) => { play('lg_scrap', 0, 1); if ((a | 0) >= 3) later(() => play('lg_scrap', 0, .8), 70); },   // scrap picked up (a pieces)
  29: (x, z, a, b) => { play('lg_upgrade', 0, 1, 2 ** ((Math.max(1, b | 0) - 1) / 12), TONE); },   // an upgrade is bought: each level one semitone higher
  30: () => { play('lg_special', 0, 1, 1, TONE); },   // special ammo bought
  31: (x, z, a) => { play('lg_cycle', 0, 1, a ? 1 + (a - 1) * .09 : .8); },   // the ammo type is cycled (a: 0 off, 1 to 4)
  33: () => { play('lg_deny', 0, .8); },   // the last special round is gone
  34: () => { play('lg_deny', 0, .9); },   // not enough scrap
  // ---- the base (40 to 59)
  40: (x) => { play('lg_place', pan(x), 1, 1, TONE); },   // a turret is placed
  42: (x) => { play('lg_scatter', pan(x), .9); },   // a turret is lost
  43: (x) => { play('lg_wire', pan(x), 1, 1, TONE); },   // a turret is wired
  44: (x) => { play('lg_tload', pan(x), 1); },   // a turret is loaded
  45: (x) => { play('lg_deny', pan(x), .6); },   // a turret is out of ammo
  47: (x) => { play('lg_scatter', pan(x), 1.2, .85); },   // the generator breaks: a bigger, lower scatter
  48: (x) => { play('lg_gbuild', pan(x), 1, 1, TONE); },   // the generator is built
  49: (x, z, a, b) => {   // a generator part is picked up: each one a step up C D E G; the fourth also gets the small fanfare
    const n = Math.min(4, Math.max(1, popcount(b))); play('lg_part', 0, 1, [1, 1, 1.122, 1.26, 1.498][n], TONE); if (n === 4) later(() => play('lg_clear', 0, .7, 1, TONE), 200);
  },
  51: (x) => { play('lg_ginstall', pan(x), 1, 1, TONE); },   // the generator is installed
  52: (x) => { play('lg_gfix', pan(x), 1, 1, TONE); },   // the generator is repaired
  53: () => { play('lg_kit', 0, 1, 1, TONE); },   // a turret kit is bought
  54: () => { play('lg_crate', 0, 1, 1, TONE); },   // an ammo crate is bought
  55: (x) => { play('lg_partdrop', pan(x), 1); },   // a part falls out of a zombie
  56: (x) => { play('lg_scatter', pan(x), .8, 1.12); },   // a saboteur is destroyed
  58: () => { play('lg_deny', 0, .7); },   // cannot place
  59: () => { play('lg_deny', 0, .7); },   // a rule says no (turret limit, parts missing, no generator)
  // ======== ROUND 6 ========
  // ---- the boss comes in (the old 'boss' sting still plays): a is the boss kind, 3 the Warden and 4 the Houndmaster
  8: (x, z, a) => { const k = a | 0; if (k === 3) play('warden_intro', 0, 1); else if (k === 4) play('houndmaster_intro', 0, 1); },
  // ---- a blast: the Thumper's grenade (radius 3 and up; the old blast rounds are 1.8) adds a deeper boom to the old blast sound
  32: (x, z, a) => { if (a >= 2.4) play('grenade_boom', pan(x), 1); },
  // ---- arsenal (80 to 87): a is 0 miss, 1 a zombie, 2 the trunk; b the combo step 0 jab, 1 hook, 2 uppercut
  80: (x, z, a, b) => { const p = pan(x), step = clamp(b | 0, 0, 2), k = a | 0; if (k === 0) play(`punch_miss${step}`, p, 1); else if (k === 1) play(`punch_hit${step}`, p, 1); else play('punch_thud', p, 1); },
  81: (x, z, a, b) => {   // the trunk lid is dented (a punches left, b in all): it gives, the metal gets looser (the dent drops in pitch) and the latch chatters for the last three
    const left = Math.max(0, a), total = Math.max(1, b), p = pan(x);
    if (left > 0) play('trunk_dent', p, 1, 1 - .1 * (1 - left / total));
    if (left > 0 && left <= 3) later(() => play('trunk_rattle', p, .65 + .12 * (4 - left)), 70);
  },
  82: (x) => { play('trunk_open', pan(x), 1); },
  83: (x, z, a) => { play((a | 0) >= 3 ? 'slot_up3' : 'slot_up2', 0, 1); },
  84: (x, z, a, b) => { play('gun_get', 0, 1, SLOT_RATE[clamp(b | 0, 0, 2)], TONE); },   // b is the slot the gun went into
  85: () => { play('slot_locked', 0, 1); },
  // ---- barricade (88 to 95)
  88: (x, z, a, b) => { const p = pan(x); play('board_creak', p, 1); if (Math.random() < .45) later(() => play('board_scratch', p, .8), 60); },   // a dead hand pulls at a board
  89: (x, z, a, b, c) => { play((c | 0) >= 2 ? 'board_smash' : 'board_break', pan(x), 1); },   // a board breaks (c boards: a shockwave takes the lot)
  90: (x, z, a, b) => { play(`hammer${clamp(b | 0, 1, 4)}`, pan(x), 1, 1, 0); },   // a board is fitted (b boards now): a rhythm of four taps that lands on the tonic, one rung higher for each board; no pitch jitter, the tonic is the point
  91: (x, z, a) => { const k = a | 0; if (k === 0) play('craft_kit', 0, 1); else if (k === 1) play('radio_build', 0, 1); },   // crafted: 0 a barricade kit, 1 the radio (2, the generator, already has its own sound)
  92: (x) => { const p = pan(x); later(() => play('board_full', p, 1, 1, TONE), 300); },   // the window is whole again: the flourish follows the last hammer phrase (its fourth tap lands at 290 ms)
  93: () => { play('lg_deny', 0, .7); },   // refused at the bench (extra to the contract)
  94: (x) => { play('window_climb', pan(x), 1); },   // a dead one climbs out of the empty frame (extra)
  95: (x) => { play('board_reach', pan(x), 1); },   // a hand comes through the planks (extra)
  // ---- radio (96 to 103)
  96: (x, z, a) => { play(`radio_part${clamp(a | 0, 0, 2)}`, 0, 1); },
  97: () => { play('radio_build', 0, 1); },
  98: (x, z, a) => { const k = a | 0, p = pan(x); if (k === 0) play('radio_install', p, 1); else if (k === 1) play('radio_on', p, 1); else if (k === 2) play('radio_down', p, 1); else if (k === 3) play('radio_on', p, .7, 1.12); },   // 0 radio installed, 1 tower powered, 2 power lost, 3 power back
  99: (x, z, a, b) => { const p = pan(x), n = Math.max(1, b | 0); play('radio_relay', p, 1, 2 ** ((n - 1) / 12), 0); if (n >= 6) later(() => play('radio_relay_all', 0, 1), 380); },   // a relay is wired: a semitone higher for every one; the sixth brings the whole net up
  100: (x, z, a, b, c) => {   // a transmission starts (b 0: the squelch opens, a burst of static and the carrier on the voice's note) or ends (b 1: the squelch closes; c 1 means it was cut off)
    const v = TX_VOICE[clamp(a | 0, 0, 11)];
    if ((b | 0) === 0) { play('radio_squelch', 0, 1); play('radio_static', 0, .7); play(OPEN[v], 0, 1, 1, 0); } else if ((c | 0) === 1) play('radio_cut', 0, 1); else play('radio_squelch2', 0, 1);
  },
  101: (x, z, a) => { play(TUNE[TX_VOICE[clamp(a | 0, 0, 11)]], 0, 1, 1, 0); },   // the tuning sweep: it ends on the note of the voice that speaks next, and the carrier at the start opens on the same note
  102: (x) => { play('lg_partdrop', pan(x), .9, 1.15); },   // a radio part falls out of a zombie (extra)
  103: (x, z, a, b, c) => {   // the radio package's hold (the tower console, the relay boxes): the same press, rising scale, release and scatter as the stations (extra)
    const ph = b | 0, p = pan(x);
    if (ph === 0) { st.holdStep = clamp(Math.floor(c * 8 + 1e-3), 0, 7); play('lg_hold_start', p, .8); play(`lg_tick${st.holdStep}`, p, .8, 1, .004); }
    else if (ph === 1) { const step = clamp(Math.floor(c * 8 + 1e-3), 0, 7); if (step > st.holdStep) { st.holdStep = step; play(`lg_tick${step}`, p, 1, 1, .004); } }
    else if (ph === 2) { if (c < .999) play('lg_hold_cancel', p, 1); st.holdStep = -1; }
    else if (ph === 3) { play('lg_hold_hit', p, 1); st.holdStep = -1; }
    else if (ph === 4) play('lg_deny', p, .7);
  },
  // ---- the new dead (104, 105): a kind, b what, c value
  104: (x, z, a, b, c) => {
    const kind = a | 0, what = b | 0, p = pan(x);
    if (kind === 5) {   // crawler: 0 appears (c 1 torn out of a body, 2 up a manhole), 4 warning
      if (what === 0) { if ((c | 0) === 1) play('crawler_tear', p, 1); else play('crawler_scrape', p, (c | 0) === 2 ? 1 : .7); } else if (what === 4) play('crawler_rustle', p, 1);
    } else if (kind === 6) {   // hound: 0 appears (a run of paws, and a bark now and then), 1 howl, 5 max ammo drops, 7 max ammo is taken
      if (what === 0) { play('hound_patter', p, .7); if (Math.random() < .55) play('hound_bark', p, 1); } else if (what === 1) play('hound_howl', p, 1);
      else if (what === 5) play('lg_partdrop', p, 1, .9); else if (what === 7) play('maxammo_take', 0, 1);
    } else if (kind === 7) {   // burner: 0 appears, 2 explodes, 3 fire pool (twice, so it lasts as long as the pool: 2.4 s a time, the second laid 1.9 s after the first)
      if (what === 0) play('burner_hiss', p, .8); else if (what === 2) play('burner_boom', p, 1);
      else if (what === 3) { play('fire_pool', p, 1); if (c > 3.4) later(() => play('fire_pool', p, .9), 1900); }
    }
  },
  105: () => { play('dog_round', 0, 1); },   // a dog round begins (the howl comes with the ZSPECIAL howl event)
  // ---- the new bosses (108, 109): the Warden is kind 3 and the Houndmaster kind 4; b is the attack, c a number
  108: (x, z, a, b, c) => {
    const kind = a | 0, at = b | 0, p = pan(x);
    if (kind === 3) {   // 1 baton wind-up, 2 slam, 3 charge wind-up, 4 charge, 5 charge ended on a prop, 6 a turret ripped, 7 the bash hit the hero, 8 the generator is torn at
      if (at === 1) play('warden_windup', p, 1); else if (at === 2) play('warden_slam', p, 1); else if (at === 3) play('warden_charge_wind', p, 1); else if (at === 4) play('warden_charge', p, 1);
      else if (at === 5) play('shield_bash', p, 1); else if (at === 6) play('turret_rip', p, 1); else if (at === 7) play('shield_bash2', p, 1); else if (at === 8) play('gen_hit', p, .8);
    } else if (kind === 4) {   // 1 whistle wind-up (the lantern flares with it), 2 pack summoned (c hounds), 3 big howl, 4 chain wind-up, 5 chain lands
      if (at === 1) { play('whistle', p, 1); later(() => play('lantern_clink', p, .9), 260); }
      else if (at === 2) { const n = clamp(c | 0, 1, 4); for (let i = 0; i < n; i++) later(() => play('hound_bark', p, .9), 40 + i * 95); play('hound_patter', p, .8); }
      else if (at === 3) play('hound_howl', p, 1); else if (at === 4) play('chain_rattle', p, 1); else if (at === 5) play('chain_lash', p, 1);
    }
  },
  109: (x) => { const p = pan(x); play('helmet_crack', p, 1); later(() => play('warden_roar', p, 1), 280); },   // the helmet breaks and he roars
};
export const lego = {
  init(c) { ctx = c; },
  event(t, x, z, a, b, c) {
    const h = ON[t]; if (!h) return;
    if (!st.toastWatch) watchToast();
    h(x, z, a, b, c);
  },
  // a new game: forget the combo ladder and any reload still waiting to click in
  reset() { for (const id of st.timers) clearTimeout(id); st.timers = []; st.combo = 1; st.toasts = []; st.holdStep = -1; },
};
