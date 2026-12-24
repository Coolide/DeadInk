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
import { E, T } from './sfx-events-table.mjs';
let fails = 0, passes = 0; const check = (name, ok, info = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  ' + info : '')); ok ? passes++ : fails++; };
const calls = [], timers = [];
globalThis.setTimeout = (fn, ms) => { timers.push([fn, ms]); return timers.length; }; globalThis.clearTimeout = () => { };
lego.init({ sound: { play: (name, o) => calls.push([name, o || {}]) }, f: new Float32Array(200), pan: () => 0 });
const fire = (ev) => { calls.length = 0; timers.length = 0; lego.event(...ev); let guard = 0; while (timers.length && guard++ < 50) { const [fn] = timers.shift(); fn(); } return calls.map(([n, o]) => ({ n, o })); };
const near = (v, w) => Math.abs(v - w) < 1e-6;
Math.random = () => .5;   // the dice rolls in lego.js (the ta-da, a scratch, a bark) are pinned to the middle
const names = (c) => c.map((x) => x.n);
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
