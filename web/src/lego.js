// The satisfying small sounds (brick clicks, snaps, gulps, dings). Owner: the sfx work package.
// event(...) is called for EVERY event Blood raises, before the normal handler, and its sounds are layered on top of the old ones.
// `ctx` is { sound, f, pan, ... } given once to init(). Keep it cheap: it runs inside the frame loop, and a kill (the most frequent event) only does a compare.
// The sounds themselves are rendered by blood/sfx2.blood (ids 60 and up, names in sfxmap.js, all starting with lg_). Nothing is synthesised here.
import { H } from './layout.js';
let ctx = null;
const st = { combo: 1, toasts: [], timers: [], toastWatch: false };
const pan = (x) => { try { return ctx.pan(x) || 0; } catch { return 0; } };
const TONE = .012;   // playback-rate jitter for tuned sounds (the default, 8 percent, would detune a bell by up to 70 cents)
const play = (name, p = 0, gain = 1, rate = 1, jitter) => ctx.sound.play(name, { pan: p, gain, rate, jitter });
const later = (fn, ms) => { const id = setTimeout(() => { st.timers = st.timers.filter((t) => t !== id); fn(); }, ms); st.timers.push(id); };
const popcount = (v) => { v |= 0; let c = 0; while (v) { c += v & 1; v >>= 1; } return c; };
// a pentatonic ladder for the kill combo, in semitones above the base bell (G5): the combo climbs 2 to 8
const LADDER = [0, 0, 0, 2, 4, 7, 9, 12, 14];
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
  63: (x, z, a, b, c) => { const id = Math.min(5, Math.max(0, a | 0)); const ta = (c | 0) >= 6 || Math.random() < .08; play(ta ? 'lg_powered_ta' : `lg_powered${id}`, pan(x), 1, 1, TONE); },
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
  17: (x, z, a) => { play(`lg_drink${Math.min(3, Math.max(0, a | 0))}`, 0, 1, 1, TONE); },   // a perk is drunk: one snap and bell per colour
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
};
export const lego = {
  init(c) { ctx = c; },
  event(t, x, z, a, b, c) {
    const h = ON[t]; if (!h) return;
    if (!st.toastWatch) watchToast();
    h(x, z, a, b, c);
  },
  // a new game: forget the combo ladder and any reload still waiting to click in
  reset() { for (const id of st.timers) clearTimeout(id); st.timers = []; st.combo = 1; st.toasts = []; },
};
