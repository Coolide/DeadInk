// The heroes' voice clips (made once with a text-to-speech model, tools/voices.mjs, kept as small mp3 files in web/voice/). Owner: the voice work package.
// Blood decides when to speak and raises E_QUIP (event 70: x, z, category, line, character); this file loads and plays the clip.
//   - index.json lists, for each character and category, the lines that have a clip (and their text). Clips load lazily: the index on the first user gesture, then only the
//     chosen character's clips, two at a time, decoded with the game's audio context. A clip that is missing or not decoded yet is skipped without a sound or an error.
//   - A line plays on its own bus (a little louder than the effects, scaled by the effects volume) and the music dips 4 dB while it plays (sound.duck in audio.js).
//   - A yellow caption with the line sits above the HUD for as long as the clip plays (the game stays readable with the sound off or the clips missing: nothing depends on them).
//   - voice.preview(i) plays a random line of character i through the same path (used by the menu).
import { H } from './layout.js';
import { chars } from './chars.js';
const BASE = new URL('../voice/', import.meta.url), VOICE_GAIN = 1.25, DUCK_DB = -4, URGENT = new Set(['death', 'boss']);
let ctx = null, index = null, indexP = null, cur = null, cap = null, capT = 0, bus = null, busCtx = null, active = 0;
const clips = new Map(), waiting = [], dbg = { log: [], plays: 0, missed: 0 };   // clip key -> AudioBuffer | Promise | null (missing)
const snd = () => ctx && ctx.sound, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function loadIndex() {
  return indexP || (indexP = fetch(new URL('index.json', BASE)).then((r) => (r.ok ? r.json() : null)).catch(() => null).then((j) => (index = j && Array.isArray(j.chars) ? j : { categories: [], chars: [] })));
}
// two decodes at a time
function pump() { while (active < 2 && waiting.length) { const job = waiting.shift(); active++; job().then(() => { active--; pump(); }); } }
const enqueue = (job) => new Promise((res) => { waiting.push(() => job().then(res, () => res(null))); pump(); });
function fetchClip(ch, cat, n) {
  const key = `${ch}/${cat}-${n}`, have = clips.get(key); if (have !== undefined) return have instanceof Promise ? have : Promise.resolve(have);
  const sound = snd(), e = index && index.chars[ch]; if (!sound || !sound.ready || !e) return Promise.resolve(null);   // nothing to decode with (yet): asked again later
  const p = enqueue(async () => { const r = await fetch(new URL(`${e.key}/${cat}-${n}.mp3`, BASE)); if (!r.ok) throw new Error('missing'); return sound.ctx.decodeAudioData(await r.arrayBuffer()); }).then((b) => { clips.set(key, b || null); return b || null; });
  clips.set(key, p); return p;
}
/** Loads the clips of one character (after the index and the audio context exist). */
async function warm(ch) {
  await loadIndex(); for (let i = 0; i < 120 && !(snd() && snd().ready); i++) await sleep(250);   // the context starts with the first click; wait up to 30 s
  const e = index.chars[ch]; if (!e) return; const jobs = [];
  for (const cat of index.categories) (e.cats[cat] || []).forEach((_, n) => jobs.push(fetchClip(ch, cat, n)));
  await Promise.all(jobs);
}
function captionEl() {
  if (cap) return cap; const host = document.getElementById('hud') || document.getElementById('root') || document.body; cap = document.createElement('div'); cap.id = 'quip'; cap.className = 'cap';
  cap.style.cssText = 'position:absolute;left:0;width:1600px;top:690px;text-align:center;pointer-events:none;opacity:0;transition:opacity .12s;white-space:nowrap'; host.appendChild(cap); return cap;
}
function caption(name, text, secs, low) {   // low: the death line sits under the game-over screen's retry prompt (top 700) instead of on the play area
  const c = captionEl(); c.style.top = low ? '762px' : '690px'; c.innerHTML = ''; const who = document.createElement('span'); who.className = 'cap w sm'; who.style.marginRight = '.6em'; who.textContent = name; c.appendChild(who); c.appendChild(document.createTextNode(text));
  c.style.opacity = '1'; clearTimeout(capT); capT = setTimeout(() => { c.style.opacity = '0'; }, Math.max(900, secs * 1000 + 350));
}
function voiceBus(sound) {
  if (!bus || busCtx !== sound.ctx) { busCtx = sound.ctx; bus = busCtx.createGain(); bus.gain.value = 0; bus.connect(sound.master); }
  bus.gain.setTargetAtTime(VOICE_GAIN * (sound.vol ? sound.vol.sfx : 1), busCtx.currentTime, .02); return bus;
}
/** Plays one line. opts.force plays on the title screen too (menu preview). Returns the seconds it will last, or 0 when nothing played. */
function say(cat, line, ch, opts = {}) {
  const sound = snd(); if (!sound || !sound.ready) return 0;
  if (!index) { loadIndex(); return 0; }
  const e = index.chars[ch], name = index.categories[cat], meta = e && name && e.cats[name] && e.cats[name][line]; if (!meta) { dbg.missed++; return 0; }
  if (!opts.force && (sound.quiet || sound.ctx.state !== 'running')) return 0;
  const buf = clips.get(`${ch}/${name}-${line}`);
  if (!(buf instanceof AudioBuffer)) {   // not decoded yet: an ordinary line is skipped; death and the boss wait up to 2 s for it
    const p = buf === undefined ? fetchClip(ch, name, line) : buf; if (URGENT.has(name) && !opts.late && p instanceof Promise) { const at = performance.now(); p.then((b) => { if (b && performance.now() - at < 2000) say(cat, line, ch, { ...opts, late: true }); }); }
    dbg.missed++; return 0;
  }
  const t = sound.ctx.currentTime; if (cur && cur.end > t) { if (!URGENT.has(name) && !opts.force) return 0; try { cur.src.stop(); } catch { } cur = null; }   // a line in progress is only cut off by death, the boss or a menu preview
  const f = ctx.f, hp = f && !opts.force ? f[H.HP] / Math.max(1, f[H.MAXHP]) : 1;
  let rate = 1 + (Math.random() - .5) * .04; if (name === 'hurt') rate *= 1.03; if (name === 'death') rate *= .97; if (ch === 4 && hp < .3) rate *= .9;   // Vinny's voice drops a little when he is hurt badly
  const src = sound.ctx.createBufferSource(); src.buffer = buf; src.playbackRate.value = rate; src.connect(voiceBus(sound)); const secs = buf.duration / rate; src.start();
  const mine = { src, end: t + secs }; cur = mine; src.onended = () => { src.disconnect(); if (cur === mine) cur = null; };
  if (sound.duck) sound.duck(DUCK_DB, secs + .1); caption(e.name, meta.t, secs, name === 'death');
  dbg.plays++; dbg.log.push({ cat: name, line, ch, t: f ? +f[H.T].toFixed(1) : 0, rate: +rate.toFixed(3), secs: +secs.toFixed(2) }); if (dbg.log.length > 60) dbg.log.shift(); return secs;
}
export const voice = {
  init(c) {
    ctx = c;
    const first = () => { removeEventListener('pointerdown', first, true); removeEventListener('keydown', first, true); loadIndex().then(() => warm(chars.selected)).catch(() => { }); };
    addEventListener('pointerdown', first, true); addEventListener('keydown', first, true);   // lazily, on the first user gesture
  },
  event(t, x, z, a, b, c) { if (t === 70) say(a | 0, b | 0, c | 0); return t >= 70; },
  /** Plays a random line of character i (the menu card). The audio context starts here if it has not yet. Resolves to the line's text, or null. */
  async preview(i) {
    try {
      const sound = snd(); if (!sound) return null; if (!sound.ready) await sound.start(); await loadIndex();
      const e = index.chars[i]; if (!e) return null; const all = []; for (const cat of index.categories) (e.cats[cat] || []).forEach((_, n) => all.push([cat, n]));
      if (!all.length) return null; const [cat, n] = all[(Math.random() * all.length) | 0]; await fetchClip(i, cat, n);
      const secs = say(index.categories.indexOf(cat), n, i, { force: true }); return secs ? e.cats[cat][n].t : null;
    } catch { return null; }
  },
  /** A new run: stop what is playing and load the chosen character's clips. */
  reset() {
    if (cur) { try { cur.src.stop(); } catch { } cur = null; } clearTimeout(capT); if (cap) cap.style.opacity = '0'; dbg.log.length = 0; dbg.plays = dbg.missed = 0;
    if (index || indexP) warm(chars.selected).catch(() => { }); else loadIndex().then(() => warm(chars.selected)).catch(() => { });
  },
  /** For the checks: what was played, and the loaded state. */
  debug() { return { ...dbg, index, loaded: [...clips.values()].filter((v) => v instanceof AudioBuffer).length, playing: !!(cur && snd() && cur.end > snd().ctx.currentTime) }; },
};
