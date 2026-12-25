// The heroes' voice clips (made once with a text-to-speech model, tools/voices.mjs, kept as small mp3 files in web/voice/). Owner: the voice work package (round 6: the lore package).
// Blood decides when to speak and raises E_QUIP (event 70: x, z, category, line, character); this file loads and plays the clip.
// Round 6 adds the radio: E_RTUNE (101, a = transmission id) loads the next transmission and plays the tuning flourish, E_RTX (100, a = id, b = 0 start / 1 end) plays it through the radio chain (web/src/radiochain.js: band-pass,
//   soft clip, static, slow wobble and the cut-ins and cut-outs of the index) and ducks the music 6 dB; voice.radioState() is { id, t, gate } (t seconds into the transmission, gate true while the voice is cut) and voice.radioPlaying().
//   The recording on the police cruiser's radio (the first sentence of transmission 0) loops from the start of a run, louder near the car, and dies after 45 s, when the lid of the trunk opens or when the tower finds the first transmission.
//   The hint and reply categories (start, h_*, radio_*) are story lines: when another line is playing they wait for it instead of being skipped.
//   - index.json lists, for each character and category, the lines that have a clip (and their text). Clips load lazily: the index on the first user gesture, then only the
//     chosen character's clips, two at a time, decoded with the game's audio context. A clip that is missing or not decoded yet is skipped without a sound or an error.
//   - A line plays on its own bus (a little louder than the effects, scaled by the effects volume) and the music dips 4 dB while it plays (sound.duck in audio.js).
//   - A yellow caption with the line sits above the HUD for as long as the clip plays (the game stays readable with the sound off or the clips missing: nothing depends on them).
//   - voice.preview(i) plays a random line of character i through the same path (used by the menu).
import { H } from './layout.js';
import { chars } from './chars.js';
import { buildTransmission, buildTune, buildLoop, noiseBuffer } from './radiochain.js';
const BASE = new URL('../voice/', import.meta.url), VOICE_GAIN = 1.25, DUCK_DB = -4, URGENT = new Set(['death', 'boss']);
// the lines that stay when the player chose "hints and radio only": the start line and the pickup hints (the transmissions are the radio's own and always play)
const IMPORTANT = new Set(['start', 'h_scrap', 'h_part', 'h_radio', 'h_board', 'h_trunk']);
const dlg = (sound) => (sound.vol && sound.vol.voice != null ? sound.vol.voice : 1);   // the DIALOGUE slider, 0 to 1
const STORY = new Set(['start', 'h_scrap', 'h_part', 'h_radio', 'h_board', 'h_trunk', 'radio_on', 'radio_a', 'radio_b', 'radio_ai', 'radio_cure']);   // said once or after a transmission: they wait for a line in progress
const RADIO_GAIN = 1.3, RADIO_DUCK_DB = -6, LOOP_SECS = 45, LOOP_RANGE = 26, LOOP_LEVEL = .55;
let ctx = null, index = null, indexP = null, cur = null, cap = null, capT = 0, bus = null, busCtx = null, active = 0;
const clips = new Map(), waiting = [], dbg = { log: [], plays: 0, missed: 0 };   // clip key -> AudioBuffer | Promise | null (missing)
// the radio: the transmission that is playing, the buffers (the one playing and the one loaded ahead), the cruiser loop
let rbus = null, rbusCtx = null, noise = null, noiseCtx = null, rad = null, tuneH = null, loopH = null, loopBuf = null, loopDone = false, loopTimer = 0;
const txBufs = new Map(), rdbg = { plays: 0, tunes: 0, missed: 0, loops: 0, log: [] };
let heroEnd = -1, startSaid = false;   // the audio-clock time the last hero line ends, and whether the hero's start line has been said (the recording on the cruiser waits for it)
const heroSpeaking = (now) => !!(cur && cur.end > now);
const loopPlaying = () => { const s = snd(); return !!(loopH && s && s.ctx.currentTime < loopH.t0 + (loopBuf && loopBuf.duration ? loopBuf.duration : 6.3) + .4); };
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
// ---------------------------------------------------------------- the radio
/** The music duck, shared: a line or a transmission that starts while another duck is on keeps the deeper dip and the later end (the hero's death line must not undo the radio's 6 dB). */
let duckEnd = 0, duckDb = 0;
function duckFor(sound, db, secs) {
  if (!sound.duck) return; const now = sound.ctx.currentTime; if (duckEnd > now) { db = Math.min(db, duckDb); secs = Math.max(secs, duckEnd - now); }
  duckDb = db; duckEnd = now + secs; sound.duck(db, secs);
}
function radioBus(sound) {
  if (!rbus || rbusCtx !== sound.ctx) { rbusCtx = sound.ctx; rbus = rbusCtx.createGain(); rbus.gain.value = 0; rbus.connect(sound.master); }
  rbus.gain.setTargetAtTime(RADIO_GAIN * dlg(sound), rbusCtx.currentTime, .02); return rbus;
}
function radioNoise(sound) { if (!noise || noiseCtx !== sound.ctx) { noiseCtx = sound.ctx; noise = noiseBuffer(sound.ctx); } return noise; }
const txEntry = (id) => (index && index.radio && index.radio.tx.find((t) => t.id === id)) || null;
/** Decodes the clips of transmission id (all parts). Resolves to an array of AudioBuffers, or null when a part is missing. Only the playing one and the one loaded ahead are kept. */
function loadTx(id) {
  const e = txEntry(id), sound = snd(); if (!e || !sound || !sound.ready) return Promise.resolve(null);
  if (txBufs.has(id)) { const have = txBufs.get(id); return have instanceof Promise ? have : Promise.resolve(have); }
  const p = Promise.all(e.parts.map((pt) => enqueue(async () => { const r = await fetch(new URL(pt.f, BASE)); if (!r.ok) throw new Error('missing'); return sound.ctx.decodeAudioData(await r.arrayBuffer()); }))).then((bs) => (bs.every(Boolean) ? bs : null));
  txBufs.set(id, p); p.then((bs) => { if (!bs) txBufs.delete(id); else txBufs.set(id, bs); for (const k of [...txBufs.keys()]) if (txBufs.size > 2 && k !== id && !(rad && rad.id === k)) txBufs.delete(k); });
  return p;
}
function radioPlaying() { const sound = snd(); return !!(rad && sound && sound.ctx.currentTime <= rad.end); }   // a transmission (the recording on the cruiser is loopPlaying(): say() treats the two differently, a hint waits for the recording)
/** Fades the hero's line in progress out and frees the line slot. */
function fadeHero(fade) { const c = cur; if (!c) return; cur = null; duckEnd = 0;   /* its music duck ends with it: the radio that follows sets its own */ try { if (c.g) { c.g.gain.setTargetAtTime(0, c.g.context.currentTime, fade / 3); } setTimeout(() => { try { c.src.stop(); } catch { } }, fade * 1000 + 40); } catch { } }
function stopTune() { if (tuneH) { try { tuneH.stop(); } catch { } tuneH = null; } }
function stopLoop(fast) { if (loopH) { try { loopH.stop(fast ? .05 : .4); } catch { } loopH = null; } loopDone = true; }
/** Starts transmission id on the radio chain; resolves to the seconds it will take (0 when nothing played). */
async function startTx(id) {
  const sound = snd(); if (!sound || !sound.ready) return 0; if (!index) await loadIndex();
  const e = txEntry(id); if (!e) { rdbg.missed++; return 0; } if (sound.quiet || sound.ctx.state !== 'running') return 0;
  const bufs = await loadTx(id); if (!bufs) { rdbg.missed++; return 0; }
  stopLoop(false); stopTune(); if (rad) { try { rad.h.stop(.08); } catch { } rad = null; }
  if (heroSpeaking(sound.ctx.currentTime)) fadeHero(.12);   // the radio does not overlap a hero who is speaking
  const actx = sound.ctx, t0 = actx.currentTime + .06, h = buildTransmission(actx, radioBus(sound), e, bufs, { t0, noise: radioNoise(sound), seed: id });
  rad = { id, t0, end: h.end, h, e }; const secs = h.end - t0; duckFor(sound, RADIO_DUCK_DB, h.end - actx.currentTime + .1);
  rdbg.plays++; const f = ctx && ctx.f; rdbg.log.push({ id, secs: +secs.toFixed(2), gates: h.gates.length, parts: e.parts.length, t: f ? +f[H.T].toFixed(1) : 0 }); if (rdbg.log.length > 30) rdbg.log.shift(); return secs;
}
function endTx(id) { const sound = snd(); if (rad && rad.id === id && sound && sound.ctx.currentTime < rad.end - .3) { try { rad.h.stop(.15); } catch { } rad.end = sound.ctx.currentTime + .2; duckEnd = 0; if (sound.duck) sound.duck(RADIO_DUCK_DB, .2); } }
/** E_RTUNE: load the next transmission and, unless the sound package has rendered its own tuning sweep, play ours. */
function tuneTx(id) {
  const sound = snd(); if (!sound || !sound.ready) return; if (!index) { loadIndex().then(() => tuneTx(id)); return; }
  loadTx(id); stopLoop(false); if (sound.quiet || sound.ctx.state !== 'running' || (sound.bufs && sound.bufs.radio_tune)) return;
  stopTune(); tuneH = buildTune(sound.ctx, radioBus(sound), radioNoise(sound), { secs: 1.7 }); rdbg.tunes++;
}
/** The cruiser's recording: it plays ONE time, after the hero's start line has ended (or after 9 s when that line never came), and never over a hero speaking. Louder near the car. */
async function ensureLoop() {
  const sound = snd(); if (loopH || loopDone || !sound || !sound.ready || sound.quiet || sound.ctx.state !== 'running' || !index || !index.radio || !index.radio.loop || !ctx || !ctx.f) return;
  const t = ctx.f[H.T], now = sound.ctx.currentTime; if (t > LOOP_SECS - 8) { loopDone = true; return; }
  if (heroSpeaking(now) || now < heroEnd + .9) return;            // the hero is speaking (or just stopped): wait
  if (!startSaid && t < 9) return;                                 // the start line comes first (the sim raises it a couple of seconds in)
  if (!loopBuf) { loopBuf = 'loading'; try { const r = await fetch(new URL(index.radio.loop.f, BASE)); if (!r.ok) throw new Error('missing'); loopBuf = await sound.ctx.decodeAudioData(await r.arrayBuffer()); } catch { loopBuf = null; loopDone = true; return; } }
  if (loopBuf === 'loading' || loopH || loopDone) return;
  if (heroSpeaking(sound.ctx.currentTime)) return;                 // a line began while the clip loaded
  loopH = buildLoop(sound.ctx, radioBus(sound), radioNoise(sound), loopBuf, { once: true, secs: loopBuf.duration + .9 }); rdbg.loops++; loopDone = true;   // loopDone: it is started exactly once
  rdbg.loopLog = rdbg.loopLog || []; rdbg.loopLog.push({ t0: +loopH.t0.toFixed(2), end: +(loopH.t0 + loopBuf.duration).toFixed(2) });
}
function carAt() { try { const p = ctx.world.cop.g.position; return [p.x, p.z]; } catch { return [10.6, 7.2]; } }
function radioTick() {
  const sound = snd(); if (!sound || !sound.ready) return; const now = sound.ctx.currentTime;
  if (rad && now > rad.end + .05) rad = null;
  if (loopH) {
    if (now > loopH.end) { loopH = null; loopDone = true; return; }
    const f = ctx.f, [cx, cz] = carAt(), d = Math.hypot(f[H.PX] - cx, f[H.PZ] - cz), k = Math.max(.5, 1 - d / LOOP_RANGE); loopH.setLevel(sound.paused || sound.quiet ? 0 : k * k * LOOP_LEVEL * 1.5);   // a floor of 0.5: a one-time recording must be heard wherever the hero stands
  } else ensureLoop();
}
function voiceBus(sound) {
  if (!bus || busCtx !== sound.ctx) { busCtx = sound.ctx; bus = busCtx.createGain(); bus.gain.value = 0; bus.connect(sound.master); }
  bus.gain.setTargetAtTime(VOICE_GAIN * dlg(sound), busCtx.currentTime, .02); return bus;
}
/** Plays one line. opts.force plays on the title screen too (menu preview). Returns the seconds it will last, or 0 when nothing played. */
function say(cat, line, ch, opts = {}) {
  const sound = snd(); if (!sound || !sound.ready) return 0;
  if (!index) { loadIndex(); return 0; }
  const e = index.chars[ch], name = index.categories[cat], meta = e && name && e.cats[name] && e.cats[name][line]; if (!meta) { dbg.missed++; return 0; }
  if (!opts.force && (sound.quiet || sound.ctx.state !== 'running')) return 0;
  if (sound.important && !opts.force && !IMPORTANT.has(name)) { dbg.skipped = (dbg.skipped || 0) + 1; return 0; }   // "hints and radio only": no chatter, and no caption either
  const buf = clips.get(`${ch}/${name}-${line}`);
  if (!opts.force && !URGENT.has(name) && radioPlaying()) { dbg.missed++; return 0; }   // Blood does not speak over a transmission; this is the net for a clip that was late
  if (!(buf instanceof AudioBuffer)) {   // not decoded yet: an ordinary line is skipped; death, the boss and the story lines wait up to 2 s for it
    const p = buf === undefined ? fetchClip(ch, name, line) : buf; if ((URGENT.has(name) || STORY.has(name)) && !opts.late && p instanceof Promise) { const at = performance.now(); p.then((b) => { if (b && performance.now() - at < 2000) say(cat, line, ch, { ...opts, late: true }); }); }
    dbg.missed++; return 0;
  }
  const t = sound.ctx.currentTime;
  if (!opts.force && loopPlaying()) {   // the recording on the cruiser is playing: a hero does not talk over it
    if (URGENT.has(name)) stopLoop(true);
    else if (STORY.has(name) && !opts.again2) { const wait = Math.max(.2, loopH ? loopH.t0 + (loopBuf && loopBuf.duration || 6.3) - t + .5 : .8); setTimeout(() => say(cat, line, ch, { ...opts, again2: true }), wait * 1000); return 0; }
    else { dbg.missed++; return 0; }
  }
  if (cur && cur.end > t && STORY.has(name) && !opts.again && !opts.force) { setTimeout(() => say(cat, line, ch, { ...opts, again: true }), (cur.end - t) * 1000 + 150); return 0; }   // a story line waits for the line in progress, once
  if (cur && cur.end > t) { if (!URGENT.has(name) && !opts.force) return 0; try { cur.src.stop(); } catch { } cur = null; }   // a line in progress is only cut off by death, the boss or a menu preview
  const f = ctx.f, hp = f && !opts.force ? f[H.HP] / Math.max(1, f[H.MAXHP]) : 1;
  let rate = 1 + (Math.random() - .5) * .04; if (name === 'hurt') rate *= 1.03; if (name === 'death') rate *= .97; if (ch === 4 && hp < .3) rate *= .9;   // Vinny's voice drops a little when he is hurt badly
  const src = sound.ctx.createBufferSource(); src.buffer = buf; src.playbackRate.value = rate; const lg = sound.ctx.createGain(); src.connect(lg); lg.connect(voiceBus(sound)); const secs = buf.duration / rate; src.start();   // lg: this line's own gain, so the radio can fade it out instead of overlapping it
  const mine = { src, g: lg, end: t + secs }; cur = mine; heroEnd = Math.max(heroEnd, t + secs); if (name === 'start') startSaid = true; src.onended = () => { src.disconnect(); try { lg.disconnect(); } catch { } if (cur === mine) cur = null; };
  duckFor(sound, DUCK_DB, secs + .1); caption(e.name, meta.t, secs, name === 'death');
  dbg.plays++; dbg.log.push({ cat: name, line, ch, t: f ? +f[H.T].toFixed(1) : 0, at: +t.toFixed(2), rate: +rate.toFixed(3), secs: +secs.toFixed(2) }); if (dbg.log.length > 60) dbg.log.shift(); return secs;
}
export const voice = {
  init(c) {
    ctx = c; if (c.sound) c.sound.onVol = () => { const s = c.sound; if (bus && busCtx === s.ctx) bus.gain.setTargetAtTime(VOICE_GAIN * dlg(s), busCtx.currentTime, .03); if (rbus && rbusCtx === s.ctx) rbus.gain.setTargetAtTime(RADIO_GAIN * dlg(s), rbusCtx.currentTime, .03); };   // the slider moves the buses at once, also while a line plays
    const first = () => { removeEventListener('pointerdown', first, true); removeEventListener('keydown', first, true); loadIndex().then(() => warm(chars.selected)).catch(() => { }); };
    addEventListener('pointerdown', first, true); addEventListener('keydown', first, true);   // lazily, on the first user gesture
    if (!loopTimer) loopTimer = setInterval(radioTick, 200);
  },
  /** Blood's events for the voice: 70 is a hero line (consumed here); the radio events 100 and 101 and the trunk 82 are only listened to (the radio, arsenal and sound packages get them too). */
  event(t, x, z, a, b, c) {
    if (t === 70) say(a | 0, b | 0, c | 0);
    else if (t === 100) { if (b === 0) startTx(a | 0).catch(() => { }); else endTx(a | 0); } else if (t === 101) tuneTx(a | 0);
    else if (t === 82) stopLoop(true);   // the trunk lid pops: the recording on the cruiser's radio dies
    return t >= 70 && t < 80;
  },
  /** The transmission on the radio now: { id (-1: none), t (seconds in), d (seconds in all), gate (the voice is cut out this instant) }. */
  radioState() {
    const sound = snd(); if (!rad || !sound) return { id: -1, t: 0, d: 0, gate: false }; const now = sound.ctx.currentTime; if (now > rad.end) return { id: -1, t: 0, d: 0, gate: false };
    return { id: rad.id, t: +Math.max(0, now - rad.t0).toFixed(3), d: +(rad.end - rad.t0).toFixed(2), gate: rad.h.gates.some(([a, b]) => now >= a && now <= b) };
  },
  radioPlaying() { return radioPlaying(); },
  /** The recording on the cruiser's radio, for its subtitles: { on, t (seconds in), d (its length), gate (cut out this instant), chunks: [[from, to, text], ...] }. */
  loopState() {
    const sound = snd(); if (!loopH || !loopBuf || !sound || !index || !index.radio || !index.radio.loop) return { on: false };
    const now = sound.ctx.currentTime, t = now - loopH.t0, d = loopBuf.duration; if (t < 0 || t > d + .5) return { on: false };
    return { on: true, t: +t.toFixed(3), d: +d.toFixed(2), gate: loopH.gates.some(([a, b]) => now >= a && now <= b), chunks: index.radio.loop.ch, text: index.radio.loop.t };
  },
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
    if (rad) { try { rad.h.stop(.05); } catch { } rad = null; } stopTune(); stopLoop(true); loopDone = false; heroEnd = -1; startSaid = false; txBufs.clear(); rdbg.plays = rdbg.tunes = rdbg.missed = rdbg.loops = 0; rdbg.log.length = 0; rdbg.loopLog = [];
    if (index || indexP) warm(chars.selected).catch(() => { }); else loadIndex().then(() => warm(chars.selected)).catch(() => { });
  },
  /** For the checks: what was played, and the loaded state. */
  debug() { return { ...dbg, index, loaded: [...clips.values()].filter((v) => v instanceof AudioBuffer).length, playing: !!(cur && snd() && cur.end > snd().ctx.currentTime), radio: { ...rdbg, log: rdbg.log.slice(), loop: !!loopH, tune: !!tuneH, cached: [...txBufs.keys()] } }; },
};
