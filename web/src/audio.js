// Plays the sounds Blood synthesises. Blood renders each effect once into a buffer. The music (13 tracks) is NOT all kept: a worker renders one track at a time, a little before it is needed,
// and at most MUSIC_LIVE_MAX (3) game-track AudioBuffers exist at once (the one playing, the next one, and the boss or victory track); the calm menu track is kept only while a menu is up,
// and the worker is closed after each batch, so its wasm memory goes with it.
// The tracks rotate (each one fades into the next near its end); the angry track (12) joins the rotation from wave 6; while a boss is alive the boss track takes over, and when it dies
// the rotation jumps into the tutti of track 11 (VICTORY). The calm track (7, "Still Water") is separate: calm(true) loops it on the menu pages and calm(false) fades it out; the game
// starting also ends it.
import { SFX, H } from './layout.js';
import { SFX2, VOL2, GAP2, VARIANTS2 } from './sfxmap.js';
const SR = 48000, MUSIC_GAIN = .22, BOSS_TRACK = 6;
export const ROTATION = [0, 8, 1, 11, 5, 9, 4, 10, 3, 2];   // moods alternate: rock, glam-funk, dark score, inspirational, moody guitar, bass-boosted score, fast guitar, emotional, epic score, heavy chug
export const CALM_TRACK = 7;   // not in ROTATION: it only plays through calm()
export const ANGRY = { track: 12, from: 6, every: (wave) => (wave >= 12 ? 2 : 3), tempo: 2.5 };   // Redline: from wave 6 every 3rd track, from wave 12 every 2nd; its tempo follows the wave 2.5 times as fast as the others (it is the one that gets faster)
export const FAST = new Set([0, 3, 4]);   // the fast guitar and score tracks (144 to 171 BPM): the angry track waits one slot when one of them is playing, so two loud fast tracks never run into each other
export const VICTORY = { track: 11, at: 30.72 };   // after a boss dies the rotation starts track 11 at 30.72 s, the first bar of its tutti (bar 16 of 125 BPM)
export const MUSIC_LIVE_MAX = 3;
const RENDER_ORDER = [CALM_TRACK];   // rendered at load, so the menu page has music at once; every other track is rendered when the rotation asks for it
export const TRACK_NAMES = { 0: 'Dead Ink', 1: 'Hollow Hours', 2: 'Wet Ink', 3: 'The Press Room', 4: 'Night Shift', 5: 'Printworks', 6: 'The Pressman', 7: 'Still Water', 8: 'Gravity Well', 9: 'Undertow', 10: 'Last Edition', 11: 'First Light', 12: 'Redline' };
// sounds that have several renders: play() picks one at random (never the same one twice in a row)
export const VARIANTS = { hit: ['hit', 'hit2', 'hit3', 'hit4'], splat: ['splat', 'splat2'], ping: ['ping', 'ping2'], chip: ['chip', 'chip2'], turret: ['turret', 'turret2', 'turret3'], scrap: ['scrap', 'scrap2', 'scrap3'], part: ['part', 'part2'] };
export const VOL = { pistol: .95, smg: .6, rifle: .9, shotgun: .85, revolver: .65, flame: .4, minigun: .5, raygun: .5, hit: .38, kill: .55, splat: .36, glass: .8, ping: .4, chip: .5, spawn: .55, zap: .6, coin: .34, pickup: .5, gate: .85, wave: .7, boss: .85, hurt: .75, heart: .6, over: .85, upgrade: .6, empty: .3, reload: .42, rage: .5, groan: .3, ignite: .5, freeze: .75, arc: .8, blast: .75, scrap: .4, upgrade2: .85, discard: .7, special: .55, turret: .45, turret_empty: .3, place: .75, wire: .7, bench: .7, part: .5, gen_start: .9, gen_hit: .55, gen_break: .9, gen_fix: .85, saboteur: .7, turret_break: .9 };
export const GAP = { pistol: 0, smg: .03, rifle: .03, shotgun: 0, revolver: 0, flame: .05, minigun: .03, raygun: .04, hit: .045, kill: .05, coin: .05, splat: .08, glass: .1, ping: .04, chip: .035, spawn: .12, zap: .05, groan: .5, empty: .2, hurt: .15, ignite: .1, freeze: .1, arc: .08, blast: .06, scrap: .04, turret: .05, turret_empty: .25, part: .08, bench: .1, gen_hit: .12, saboteur: .3, turret_break: .1 };
Object.assign(VARIANTS, VARIANTS2); Object.assign(VOL, VOL2); Object.assign(GAP, GAP2);   // round 5 effects (sfxmap.js)
export class Sound {
  constructor(blood) { this.b = blood; this.bufs = {}; this.last = {}; this.live = 0; this.ready = false; this.raw = null; this.musicRaw = {}; this.musicBufs = {}; this.cur = null; this.playing = false; this.paused = false; this.vol = { master: .8, music: 1, sfx: 1, voice: 1 }; try { Object.assign(this.vol, JSON.parse(localStorage.getItem('deadink.vol') || '{}')); } catch { } this.oi = 0;
    try { this.important = localStorage.getItem('deadink.talk') === 'key'; } catch { this.important = false; } /* true: the heroes only say the start line and the hints, and the radio plays; the chatter (kills, hurt, perks, bosses ...) is skipped */ this.mpos = 0; this.rate = 1; this.calmOn = false; this._quiet = false; this.asked = new Set(); this.inflight = 0; this.worker = null; this.next = null; this.first = null; this.since = 0; this.planned = false; this.bossFetch = false; this.stats = { renders: 0, dropped: 0, peakBufs: 0, closed: 0, victories: 0 }; }
  // renders the effects (quick) and asks the worker for the calm track and the track the game will start with; needs no AudioContext, so no click
  prepare() {
    if (this.raw) return this.raw; const scratch = this.b.scratch(48000 * 3), sfx = {};
    for (const [name, id] of Object.entries({ ...SFX, ...SFX2 })) sfx[name] = this.b.sfx(id, scratch);
    this.raw = { sfx };
    this.first = ROTATION[(Math.random() * ROTATION.length) | 0]; this.oi = ROTATION.indexOf(this.first);
    for (const t of RENDER_ORDER) this._want(t); this._want(this.first);   // the calm track first, then the one the game starts with
    return this.raw;
  }
  // the sound has a quiet flag for the title screen (the demo game behind the menu is silent): going quiet asks for the calm track, which the About pages play
  get quiet() { return this._quiet; }
  set quiet(v) { v = !!v; const was = this._quiet; this._quiet = v; if (v && !was && !this.playing) this._want(CALM_TRACK); if (!v && was) this._trim(); }
  // which tracks may be in memory right now
  _keepSet() {
    const k = new Set(); if (this.cur) k.add(this.cur.track);
    if (this.next != null) k.add(this.next);
    if (this.first != null && (!this.playing || !this.cur)) k.add(this.first);   // the first track is wanted until it is playing
    if (this._quiet || this.calmOn) k.add(CALM_TRACK);
    if (this.bossFetch) k.add(BOSS_TRACK);
    if (this.cur && this.cur.track === BOSS_TRACK) k.add(VICTORY.track);
    return k;
  }
  // frees every AudioBuffer nobody wants (a playing or fading source keeps its own buffer until it is stopped)
  _trim() { const keep = this._keepSet(); for (const t of Object.keys(this.musicBufs)) if (!keep.has(+t)) delete this.musicBufs[t]; }
  // asks for a render unless the track is here or on its way; false when the cap of live game tracks says wait
  _want(t) {
    if (this.musicBufs[t] || this.asked.has(t)) return true;
    const live = Object.keys(this.musicBufs).filter((k) => +k !== CALM_TRACK).length + [...this.asked].filter((k) => k !== CALM_TRACK).length;
    if (t !== CALM_TRACK && live >= MUSIC_LIVE_MAX) return false;
    this.asked.add(t); this.inflight++; this._send(t); return true;
  }
  _send(t) {
    if (this.noWorker) { this.scratchMain = this.scratchMain || this.b.scratch(4400000); setTimeout(() => this._arrived(t, this.b.music(this.scratchMain, t)), 300); return; }
    const w = this._worker(); if (!w) return this._send(t);
    clearTimeout(this.idleTimer); w.postMessage({ wasm: new URL('../wasm/deadink.wasm', import.meta.url).href, tracks: [t] });
  }
  _worker() {
    if (this.worker) return this.worker;
    try {
      const w = this.worker = new Worker(new URL('./musicWorker.js', import.meta.url), { type: 'module' });
      w.onmessage = ({ data }) => this._arrived(data.track, data.pcm);
      w.onerror = (e) => { console.warn('music worker failed, rendering on the main thread', e.message); this.noWorker = true; try { w.terminate(); } catch { } this.worker = null; for (const t of [...this.asked]) this._send(t); };
      return w;
    } catch (e) { console.warn('music worker unavailable, rendering on the main thread', e); this.noWorker = true; return null; }
  }
  _arrived(t, pcm) {
    this.asked.delete(t); this.inflight--; this.stats.renders++;
    if (this._keepSet().has(t)) { this._makeBuffer(t, pcm); if (t === CALM_TRACK && this.calmOn && this.ready) this._startCalm(); } else this.stats.dropped++;   // dropped: nobody wants it any more
    if (!this.inflight) { clearTimeout(this.idleTimer); this.idleTimer = setTimeout(() => { if (!this.inflight && this.worker) { this.worker.terminate(); this.worker = null; this.stats.closed++; } }, 1500); }
  }
  // the interleaved samples go straight into an AudioBuffer (no AudioContext needed), and the 17 MB copy is dropped by the caller
  _makeBuffer(t, pcm) {
    if (this.musicBufs[t]) return; const n = pcm.length / 2; let mb = null;
    try { mb = new AudioBuffer({ numberOfChannels: 2, length: n, sampleRate: SR }); } catch { mb = this.ctx ? this.ctx.createBuffer(2, n, SR) : null; }
    if (!mb) { this.musicRaw[t] = pcm; return; }   // no AudioBuffer constructor and no context yet: start() builds it
    const L = mb.getChannelData(0), R = mb.getChannelData(1); for (let i = 0; i < n; i++) { L[i] = pcm[i * 2]; R[i] = pcm[i * 2 + 1]; }
    this.musicBufs[t] = mb; delete this.musicRaw[t]; this.stats.peakBufs = Math.max(this.stats.peakBufs, Object.keys(this.musicBufs).length);
  }
  async start() {
    if (this.ready) { await this.ctx.resume(); return; }
    const ctx = this.ctx = new AudioContext({ sampleRate: SR, latencyHint: 'interactive' });
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.knee.value = 18; comp.ratio.value = 5; comp.attack.value = .004; comp.release.value = .2;
    this.master = ctx.createGain(); this.master.gain.value = .85 * this.vol.master; this.lp = ctx.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 20000; this.lp.Q.value = .4; this.master.connect(this.lp); this.lp.connect(comp); comp.connect(ctx.destination);
    this.sfxBus = ctx.createGain(); this.sfxBus.gain.value = this.vol.sfx; this.sfxBus.connect(this.master);
    this.musicBus = ctx.createGain(); this.musicBus.gain.value = 0; this.duckBus = ctx.createGain(); this.musicBus.connect(this.duckBus); this.duckBus.connect(this.master);
    const { sfx } = this.prepare();
    for (const [name, d] of Object.entries(sfx)) { const buf = ctx.createBuffer(1, d.length, SR); buf.copyToChannel(d, 0); this.bufs[name] = buf; }
    for (const t of Object.keys(this.musicRaw)) this._makeBuffer(+t, this.musicRaw[t]);
    this.ready = true;
    if (this.calmOn) this._startCalm();   // calm(true) came before the context existed
  }
  play(name, o = {}) {
    if (!this.ready || this.ctx.state !== 'running' || this.quiet) return;   // quiet: the demo game behind the title menu makes no sound
    const t = this.ctx.currentTime, gap = GAP[name] ?? 0; if (t - (this.last[name] || -9) < gap) return; this.last[name] = t;
    if (this.live > 36) return;
    const vs = VARIANTS[name]; let pick = name; if (vs) { const lv = this.lv || (this.lv = {}); let i = (Math.random() * vs.length) | 0; if (i === lv[name]) i = (i + 1 + ((Math.random() * (vs.length - 1)) | 0)) % vs.length; lv[name] = i; pick = vs[i]; }
    const src = this.ctx.createBufferSource(); src.buffer = this.bufs[pick] || this.bufs[name]; src.playbackRate.value = (o.rate ?? 1) * (1 + (Math.random() - .5) * (o.jitter ?? .08));
    const g = this.ctx.createGain(); g.gain.value = (VOL[name] ?? .5) * (o.gain ?? 1);
    let out = g; if (this.ctx.createStereoPanner && o.pan) { const p = this.ctx.createStereoPanner(); p.pan.value = Math.max(-.8, Math.min(.8, o.pan)); g.connect(p); out = p; }
    src.connect(g); out.connect(this.sfxBus); this.live++; src.onended = () => { this.live--; src.disconnect(); g.disconnect(); }; src.start();
  }
  // start a track (at `offset` seconds) and fade it in; the one that was playing fades out
  _play(track, fade = 1.6, offset = 0) {
    const buf = this.musicBufs[track]; if (!buf) return false; const ctx = this.ctx, t = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = track === BOSS_TRACK || track === CALM_TRACK; src.playbackRate.value = this._eff(track, this.rate);
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(track === BOSS_TRACK ? 1.08 : 1, t + fade); src.connect(g); g.connect(this.musicBus); src.start(t, offset);
    const old = this.cur; if (old) this._fadeOut(old, fade);
    this.cur = { src, g, track, dur: buf.duration, from: offset }; this.mpos = offset; this.planned = false; if (this.next === track || track === BOSS_TRACK) this.next = null; this._trim();
    src.onended = () => { if (this.cur && this.cur.src === src && !src.loop && this.playing) { this.cur.ended = true; this._next(); } }; return true;
  }
  // playback speed: the wave makes everything a little faster (rate); the angry track follows the wave ANGRY.tempo times as far; the calm track never changes
  _eff(track, rate) { return track === CALM_TRACK ? 1 : track === ANGRY.track ? 1 + (rate - 1) * ANGRY.tempo : rate; }
  _wave() { try { return this.b.view()[H.WAVE] | 0; } catch { return 1; } }
  // fade a playing track out over `fade` seconds, then stop and free it
  _fadeOut(c, fade) { const t = this.ctx.currentTime; c.g.gain.cancelScheduledValues(t); c.g.gain.setValueAtTime(c.g.gain.value, t); c.g.gain.linearRampToValueAtTime(0, t + fade); setTimeout(() => { try { c.src.stop(); c.src.disconnect(); c.g.disconnect(); } catch { } this._trim(); }, fade * 1000 + 300); }
  // the track after this one: the angry one every 3rd (from wave 6) or 2nd (from wave 12) slot (one slot later after a FAST track), otherwise the next in ROTATION that is not the one playing
  _pickNext() {
    const w = this._wave(), now = this.cur && this.cur.track;
    this.since = w < ANGRY.from ? 0 : this.since + 1;   // picks since the angry track last played (it starts counting at wave 6)
    if (this.since >= ANGRY.every(w) && now !== ANGRY.track && !FAST.has(now)) { this.since = 0; return ANGRY.track; }   // due; if a fast track is playing it is still due at the next slot
    for (let k = 1; k <= ROTATION.length; k++) { const oi = (this.oi + k) % ROTATION.length; if (ROTATION[oi] !== now) { this.oi = oi; return ROTATION[oi]; } }
  }
  // choose and ask for the next track while this one is still early in its run, so the worker is not hurried
  _plan() { if (this.next == null) this.next = this._pickNext(); if (this._want(this.next)) this.planned = true; }
  _next() {
    if (this.next == null) this.next = this._pickNext();
    if (this._play(this.next)) return;
    this._want(this.next);
    if (this.cur && this.cur.ended) { this.first = this.next; this.next = null; this.cur = null; this._trim(); }   // it ran out while the game was paused and the next one is not rendered yet: music() starts it as soon as it is
    else if (this.cur) this.cur.src.loop = true;   // not here yet: keep playing what is playing (it is asked for again every frame)
  }
  // the boss is dead: jump straight into the tutti of the inspirational track, if it is rendered (the boss fight is the time it was asked for)
  _afterBoss() {
    const v = VICTORY; if (this.musicBufs[v.track] && this._play(v.track, .25, v.at)) { this.oi = ROTATION.indexOf(v.track); this.stats.victories++; return; }
    this._next();
  }
  // the first track of a game: the one asked for at load (or the one that was planned when the last game ended), or any that is already rendered
  _pickFirst() {
    if (!this.musicBufs[this.first]) { const have = ROTATION.filter((t) => this.musicBufs[t]); if (have.length) this.first = have[0]; }
    if (this.first == null) this.first = ROTATION[(Math.random() * ROTATION.length) | 0];
    this.oi = ROTATION.indexOf(this.first); this._want(this.first);
  }
  // on: music wanted; rate: playback speed (it creeps up with the waves); boss: a boss is alive; dt: seconds since the last call
  music(on, rate = 1, boss = false, dt = 0) {
    if (!this.ready) return;
    if (this.calmOn) { if (!on) return; this.calm(false); }   // a menu page is open: music(false) leaves the calm track alone; the game starting fades it out and the rotation takes over
    const t = this.ctx.currentTime; this.rate = rate; this.wantMusic = on;
    if (on && !this.cur) { if (!this.playing) { this.playing = true; this._pickFirst(); } if (!this._play(this.first, .5)) { for (const k of ROTATION) if (this.musicBufs[k] && this._play(k, .5)) break; } }   // retries every frame until the worker has a track ready
    this.musicBus.gain.cancelScheduledValues(t); this.musicBus.gain.setTargetAtTime(on && !this.mute ? this.musicGain : 0, t, on && !this.mute ? .5 : .12);
    if (!on && this.playing) {   // game over: the next game starts with the track that was planned (never the angry one: the waves start again at 1), or with a new pick that is rendered now
      this.playing = false; const c = this.cur; this.cur = null; const n = this.next;
      this.first = n != null && n !== ANGRY.track && this.musicBufs[n] ? n : ROTATION[(Math.random() * ROTATION.length) | 0]; this.next = null; this.bossFetch = false; this._trim(); this._want(this.first);
      if (c) setTimeout(() => { try { c.src.stop(); c.src.disconnect(); c.g.disconnect(); } catch { } this._trim(); }, 2500); return;
    }
    if (!this.cur) return; const eff = this._eff(this.cur.track, rate); this.cur.src.playbackRate.setTargetAtTime(eff, t, 1.5); this.mpos += dt * eff;
    this.bossFetch = boss || this._wave() % 5 === 4 || this.cur.track === BOSS_TRACK; if (this.bossFetch) this._want(BOSS_TRACK);   // the boss comes on every 5th wave: it is rendered during the 4th
    if (this.cur.track === BOSS_TRACK) this._want(VICTORY.track);
    if (boss && this.cur.track !== BOSS_TRACK) this._play(BOSS_TRACK, 1.0);
    else if (!boss && this.cur.track === BOSS_TRACK) this._afterBoss();
    else if (this.cur.track !== BOSS_TRACK) { if (!this.planned && this.mpos - this.cur.from > 3) this._plan(); if (this.mpos > this.cur.dur - 2.2) this._next(); }
  }
  // the calm track for the menu pages ("How it's built"): `await sound.start()` from a click, then calm(true); calm(false) when the page closes.
  // calm(true) fades it in over 1.2 s (looping, through the music bus) and fades out any rotation or boss track; if the worker has not made it yet, it starts as soon as it arrives.
  // calm(false) fades it out over 0.8 s and leaves the music bus alone. Mute, pause, and the music and master volumes all work on it like on the game tracks.
  calm(on) {
    this.calmOn = !!on; if (on) this._want(CALM_TRACK);
    if (!this.ready) return;   // start() carries on from here
    if (on) this._startCalm();
    else if (this.cur && this.cur.track === CALM_TRACK) { const c = this.cur; this.cur = null; this._fadeOut(c, .8); }
  }
  _startCalm() {
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => { });
    if (this.cur && this.cur.track === CALM_TRACK) return;   // already playing
    if (!this.musicBufs[CALM_TRACK]) return;   // _makeBuffer calls this again when it arrives
    const t = this.ctx.currentTime; this.musicBus.gain.cancelScheduledValues(t); this.musicBus.gain.setTargetAtTime(this.mute ? 0 : this.musicGain, t, .15);
    this._play(CALM_TRACK, 1.2);
  }
  get _wantsMusic() { return this.wantMusic || this.calmOn; }   // the game music or the calm track is wanted
  toggleMusic() { this.mute = !this.mute; if (this.ready) this.musicBus.gain.setTargetAtTime(this.mute || !this._wantsMusic ? 0 : this.musicGain, this.ctx.currentTime, .15); return !this.mute; }
  get musicGain() { return MUSIC_GAIN * this.vol.music * (this.paused ? .55 : 1); }
  // volume sliders: master, music and effects, 0 to 1, remembered between visits
  setVol(k, v) {
    this.vol[k] = Math.max(0, Math.min(1, v)); try { localStorage.setItem('deadink.vol', JSON.stringify(this.vol)); } catch { }
    if (this.onVol) this.onVol();   // voice.js: the dialogue buses follow the DIALOGUE slider
    if (!this.ready) return; const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(.85 * this.vol.master, t, .03); this.sfxBus.gain.setTargetAtTime(this.vol.sfx, t, .03);
    if (this._wantsMusic || this.paused) this.musicBus.gain.setTargetAtTime(this.mute ? 0 : this.musicGain, t, .05);
  }
  // the "hints and radio only" switch (remembered between visits): the heroes' chatter is skipped, the start line, the hints and the transmissions are not
  setImportant(on) { this.important = !!on; try { localStorage.setItem('deadink.talk', this.important ? 'key' : 'all'); } catch { } return this.important; }
  // the music dips `db` decibels (negative) for `secs` seconds while a voice line plays, then comes back over 0.35 s; a second call before it ends starts again from the current level (the voice package)
  duck(db, secs) { if (!this.ready || !this.duckBus) return; const g = this.duckBus.gain, t = this.ctx.currentTime, lo = 10 ** (db / 20); g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(lo, t + .08); g.setValueAtTime(lo, t + Math.max(.08, secs)); g.linearRampToValueAtTime(1, t + Math.max(.08, secs) + .35); }
  // paused: the game keeps running underneath as a muffled, quieter mix, so the sliders can be heard
  pause(p) { this.paused = p; if (!this.ready) return; const t = this.ctx.currentTime; this.ctx.resume(); this.lp.frequency.setTargetAtTime(p ? 650 : 20000, t, p ? .08 : .12); this.musicBus.gain.setTargetAtTime(this.mute || !this._wantsMusic ? 0 : this.musicGain, t, .12); }
}
