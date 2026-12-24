// Plays the sounds Blood synthesises. Blood renders each effect once into a buffer, and renders the music tracks in a worker.
// The tracks rotate (each one fades into the next near its end); while a boss is alive the boss track takes over.
// The calm track (7, "Still Water") is separate: calm(true) loops it on the menu pages and calm(false) fades it out; the game starting also ends it.
import { SFX } from './layout.js';
import { SFX2, VOL2, GAP2, VARIANTS2 } from './sfxmap.js';
const SR = 48000, MUSIC_GAIN = .22, BOSS_TRACK = 6, ROTATION = [0, 5, 1, 2, 4, 3];   // two guitar tracks, a score, two guitar tracks, a score
export const CALM_TRACK = 7;   // not in ROTATION: it only plays through calm()
const RENDER_ORDER = [CALM_TRACK, 0, 1, 2, 3, 4, 5, 6];   // the calm track first, so the menu page has music right after load; then the game tracks
export const TRACK_NAMES = { 0: 'Dead Ink', 1: 'Hollow Hours', 2: 'Wet Ink', 3: 'The Press Room', 4: 'Night Shift', 5: 'Printworks', 6: 'The Pressman', 7: 'Still Water' };
// sounds that have several renders: play() picks one at random (never the same one twice in a row)
export const VARIANTS = { hit: ['hit', 'hit2', 'hit3', 'hit4'], splat: ['splat', 'splat2'], ping: ['ping', 'ping2'], chip: ['chip', 'chip2'], turret: ['turret', 'turret2', 'turret3'], scrap: ['scrap', 'scrap2', 'scrap3'], part: ['part', 'part2'] };
export const VOL = { pistol: .95, smg: .6, rifle: .9, shotgun: .85, revolver: .65, flame: .4, minigun: .5, raygun: .5, hit: .38, kill: .55, splat: .36, glass: .8, ping: .4, chip: .5, spawn: .55, zap: .6, coin: .34, pickup: .5, gate: .85, wave: .7, boss: .85, hurt: .75, heart: .6, over: .85, upgrade: .6, empty: .3, reload: .42, rage: .5, groan: .3, ignite: .5, freeze: .75, arc: .8, blast: .75, scrap: .4, upgrade2: .85, discard: .7, special: .55, turret: .45, turret_empty: .3, place: .75, wire: .7, bench: .7, part: .5, gen_start: .9, gen_hit: .55, gen_break: .9, gen_fix: .85, saboteur: .7, turret_break: .9 };
export const GAP = { pistol: 0, smg: .03, rifle: .03, shotgun: 0, revolver: 0, flame: .05, minigun: .03, raygun: .04, hit: .045, kill: .05, coin: .05, splat: .08, glass: .1, ping: .04, chip: .035, spawn: .12, zap: .05, groan: .5, empty: .2, hurt: .15, ignite: .1, freeze: .1, arc: .08, blast: .06, scrap: .04, turret: .05, turret_empty: .25, part: .08, bench: .1, gen_hit: .12, saboteur: .3, turret_break: .1 };
Object.assign(VARIANTS, VARIANTS2); Object.assign(VOL, VOL2); Object.assign(GAP, GAP2);   // round 5 effects (sfxmap.js)
export class Sound {
  constructor(blood) { this.b = blood; this.bufs = {}; this.last = {}; this.live = 0; this.ready = false; this.raw = null; this.musicRaw = {}; this.musicBufs = {}; this.cur = null; this.playing = false; this.paused = false; this.vol = { master: .8, music: 1, sfx: 1 }; try { Object.assign(this.vol, JSON.parse(localStorage.getItem('deadink.vol') || '{}')); } catch { } this.oi = 0; this.mpos = 0; this.rate = 1; this.calmOn = false; }
  // renders the effects (quick) and starts the worker that renders the music; needs no AudioContext, so no click
  prepare() {
    if (this.raw) return this.raw; const scratch = this.b.scratch(48000 * 3), sfx = {};
    for (const [name, id] of Object.entries({ ...SFX, ...SFX2 })) sfx[name] = this.b.sfx(id, scratch);
    this.raw = { sfx };
    try {
      this.worker = new Worker(new URL('./musicWorker.js', import.meta.url), { type: 'module' });
      this.worker.onmessage = ({ data }) => { this.musicRaw[data.track] = data.pcm; if (this.ready) this._makeBuffer(data.track); };
      this.worker.postMessage({ wasm: new URL('../wasm/deadink.wasm', import.meta.url).href, tracks: RENDER_ORDER });
    } catch (e) { console.warn('music worker unavailable, rendering on the main thread', e); const sc = this.b.scratch(4400000); RENDER_ORDER.forEach((t, i) => setTimeout(() => { this.musicRaw[t] = this.b.music(sc, t); if (this.ready) this._makeBuffer(t); }, 600 + i * 900)); }
    return this.raw;
  }
  _makeBuffer(t) {
    const m = this.musicRaw[t]; if (!m || this.musicBufs[t]) return; const n = m.length / 2, mb = this.ctx.createBuffer(2, n, SR), L = mb.getChannelData(0), R = mb.getChannelData(1); for (let i = 0; i < n; i++) { L[i] = m[i * 2]; R[i] = m[i * 2 + 1]; }
    this.musicBufs[t] = mb; delete this.musicRaw[t];   // the raw copy is not needed any more: a track is about 15 MB
    if (t === CALM_TRACK && this.calmOn) this._startCalm();   // calm(true) was called before the worker had made it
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
    for (const t of Object.keys(this.musicRaw)) this._makeBuffer(+t);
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
  // start a track and fade it in; the one that was playing fades out
  _play(track, fade = 1.6) {
    const buf = this.musicBufs[track]; if (!buf) return false; const ctx = this.ctx, t = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = track === BOSS_TRACK || track === CALM_TRACK; src.playbackRate.value = track === CALM_TRACK ? 1 : this.rate;
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(track === BOSS_TRACK ? 1.08 : 1, t + fade); src.connect(g); g.connect(this.musicBus); src.start(t);
    const old = this.cur; if (old) this._fadeOut(old, fade);
    this.cur = { src, g, track, dur: buf.duration }; this.mpos = 0; src.onended = () => { if (this.cur && this.cur.src === src && !src.loop && this.playing) this._next(); }; return true;
  }
  // fade a playing track out over `fade` seconds, then stop and free it
  _fadeOut(c, fade) { const t = this.ctx.currentTime; c.g.gain.cancelScheduledValues(t); c.g.gain.setValueAtTime(c.g.gain.value, t); c.g.gain.linearRampToValueAtTime(0, t + fade); setTimeout(() => { try { c.src.stop(); c.src.disconnect(); c.g.disconnect(); } catch { } }, fade * 1000 + 300); }
  _next() { for (let k = 1; k <= ROTATION.length; k++) { const oi = (this.oi + k) % ROTATION.length; if (this._play(ROTATION[oi])) { this.oi = oi; return; } } if (this.cur) this.cur.src.loop = true; }
  // on: music wanted; rate: playback speed (it creeps up with the waves); boss: a boss is alive; dt: seconds since the last call
  music(on, rate = 1, boss = false, dt = 0) {
    if (!this.ready) return;
    if (this.calmOn) { if (!on) return; this.calm(false); }   // a menu page is open: music(false) leaves the calm track alone; the game starting fades it out and the rotation takes over
    const t = this.ctx.currentTime; this.rate = rate; this.wantMusic = on;
    if (on && !this.cur) { if (!this.playing) { this.playing = true; this.oi = (Math.random() * ROTATION.length) | 0; } if (!this._play(ROTATION[this.oi], .5)) this._next(); }   // retries every frame until the worker has a track ready
    this.musicBus.gain.cancelScheduledValues(t); this.musicBus.gain.setTargetAtTime(on && !this.mute ? this.musicGain : 0, t, on && !this.mute ? .5 : .12);
    if (!on && this.playing) { this.playing = false; const c = this.cur; this.cur = null; if (c) setTimeout(() => { try { c.src.stop(); c.src.disconnect(); c.g.disconnect(); } catch { } }, 2500); return; }
    if (!this.cur) return; this.cur.src.playbackRate.setTargetAtTime(rate, t, 1.5); this.mpos += dt * rate;
    if (boss && this.cur.track !== BOSS_TRACK) this._play(BOSS_TRACK, 1.0);
    else if (!boss && this.cur.track === BOSS_TRACK) this._next();
    else if (this.cur.track !== BOSS_TRACK && this.mpos > this.cur.dur - 2.2) this._next();
  }
  // the calm track for the menu pages ("How it's built"): `await sound.start()` from a click, then calm(true); calm(false) when the page closes.
  // calm(true) fades it in over 1.2 s (looping, through the music bus) and fades out any rotation or boss track; if the worker has not made it yet, it starts as soon as it arrives.
  // calm(false) fades it out over 0.8 s and leaves the music bus alone. Mute, pause, and the music and master volumes all work on it like on the game tracks.
  calm(on) {
    this.calmOn = !!on; if (!this.ready) return;   // start() carries on from here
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
    if (!this.ready) return; const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(.85 * this.vol.master, t, .03); this.sfxBus.gain.setTargetAtTime(this.vol.sfx, t, .03);
    if (this._wantsMusic || this.paused) this.musicBus.gain.setTargetAtTime(this.mute ? 0 : this.musicGain, t, .05);
  }
  // the music dips `db` decibels (negative) for `secs` seconds while a voice line plays, then comes back over 0.35 s; a second call before it ends starts again from the current level (the voice package)
  duck(db, secs) { if (!this.ready || !this.duckBus) return; const g = this.duckBus.gain, t = this.ctx.currentTime, lo = 10 ** (db / 20); g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(lo, t + .08); g.setValueAtTime(lo, t + Math.max(.08, secs)); g.linearRampToValueAtTime(1, t + Math.max(.08, secs) + .35); }
  // paused: the game keeps running underneath as a muffled, quieter mix, so the sliders can be heard
  pause(p) { this.paused = p; if (!this.ready) return; const t = this.ctx.currentTime; this.ctx.resume(); this.lp.frequency.setTargetAtTime(p ? 650 : 20000, t, p ? .08 : .12); this.musicBus.gain.setTargetAtTime(this.mute || !this._wantsMusic ? 0 : this.musicGain, t, .12); }
}
