// Plays the sounds Blood synthesises. Blood renders each effect once into a buffer, and renders four music tracks in a worker.
// The tracks rotate (each one fades into the next near its end); while a boss is alive the boss track takes over.
import { SFX } from './layout.js';
const SR = 48000, MUSIC_GAIN = .22, BOSS_TRACK = 3, ROTATION = [0, 1, 2];
const VOL = { pistol: .55, smg: .34, rifle: .5, shotgun: .72, flame: .4, minigun: .3, hit: .34, kill: .5, coin: .34, pickup: .5, gate: .85, wave: .7, boss: .85, hurt: .75, heart: .6, over: .85, upgrade: .6, empty: .3, reload: .42, rage: .5, groan: .3, splat: .3 };
const GAP = { pistol: 0, smg: .03, rifle: .03, shotgun: 0, flame: .05, minigun: .03, hit: .045, kill: .05, coin: .05, splat: .08, groan: .5, empty: .2, hurt: .15 };
export class Sound {
  constructor(blood) { this.b = blood; this.bufs = {}; this.last = {}; this.live = 0; this.ready = false; this.raw = null; this.musicRaw = {}; this.musicBufs = {}; this.cur = null; this.playing = false; this.oi = 0; this.mpos = 0; this.rate = 1; }
  // renders the effects (quick) and starts the worker that renders the music; needs no AudioContext, so no click
  prepare() {
    if (this.raw) return this.raw; const scratch = this.b.scratch(48000 * 3), sfx = {};
    for (const [name, id] of Object.entries(SFX)) sfx[name] = this.b.sfx(id, scratch);
    this.raw = { sfx };
    try {
      this.worker = new Worker(new URL('./musicWorker.js', import.meta.url), { type: 'module' });
      this.worker.onmessage = ({ data }) => { this.musicRaw[data.track] = data.pcm; if (this.ready) this._makeBuffer(data.track); };
      this.worker.postMessage({ wasm: new URL('../wasm/deadink.wasm', import.meta.url).href, tracks: [0, 1, 2, 3] });
    } catch (e) { console.warn('music worker unavailable, rendering on the main thread', e); const sc = this.b.scratch(4400000); [0, 1, 2, 3].forEach((t, i) => setTimeout(() => { this.musicRaw[t] = this.b.music(sc, t); if (this.ready) this._makeBuffer(t); }, 600 + i * 900)); }
    return this.raw;
  }
  _makeBuffer(t) {
    const m = this.musicRaw[t]; if (!m || this.musicBufs[t]) return; const n = m.length / 2, L = new Float32Array(n), R = new Float32Array(n); for (let i = 0; i < n; i++) { L[i] = m[i * 2]; R[i] = m[i * 2 + 1]; }
    const mb = this.ctx.createBuffer(2, n, SR); mb.copyToChannel(L, 0); mb.copyToChannel(R, 1); this.musicBufs[t] = mb;
  }
  async start() {
    if (this.ready) { await this.ctx.resume(); return; }
    const ctx = this.ctx = new AudioContext({ sampleRate: SR, latencyHint: 'interactive' });
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.knee.value = 18; comp.ratio.value = 5; comp.attack.value = .004; comp.release.value = .2;
    this.master = ctx.createGain(); this.master.gain.value = .85; this.master.connect(comp); comp.connect(ctx.destination);
    this.sfxBus = ctx.createGain(); this.sfxBus.gain.value = 1; this.sfxBus.connect(this.master);
    this.musicBus = ctx.createGain(); this.musicBus.gain.value = 0; this.musicBus.connect(this.master);
    const { sfx } = this.prepare();
    for (const [name, d] of Object.entries(sfx)) { const buf = ctx.createBuffer(1, d.length, SR); buf.copyToChannel(d, 0); this.bufs[name] = buf; }
    for (const t of Object.keys(this.musicRaw)) this._makeBuffer(+t);
    this.ready = true;
  }
  play(name, o = {}) {
    if (!this.ready || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime, gap = GAP[name] ?? 0; if (t - (this.last[name] || -9) < gap) return; this.last[name] = t;
    if (this.live > 36) return;
    const src = this.ctx.createBufferSource(); src.buffer = this.bufs[name]; src.playbackRate.value = (o.rate ?? 1) * (1 + (Math.random() - .5) * (o.jitter ?? .08));
    const g = this.ctx.createGain(); g.gain.value = (VOL[name] ?? .5) * (o.gain ?? 1);
    let out = g; if (this.ctx.createStereoPanner && o.pan) { const p = this.ctx.createStereoPanner(); p.pan.value = Math.max(-.8, Math.min(.8, o.pan)); g.connect(p); out = p; }
    src.connect(g); out.connect(this.sfxBus); this.live++; src.onended = () => { this.live--; src.disconnect(); g.disconnect(); }; src.start();
  }
  // start a track and fade it in; the one that was playing fades out
  _play(track, fade = 1.6) {
    const buf = this.musicBufs[track]; if (!buf) return false; const ctx = this.ctx, t = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = track === BOSS_TRACK; src.playbackRate.value = this.rate;
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(track === BOSS_TRACK ? 1.08 : 1, t + fade); src.connect(g); g.connect(this.musicBus); src.start(t);
    const old = this.cur; if (old) { old.g.gain.cancelScheduledValues(t); old.g.gain.setValueAtTime(old.g.gain.value, t); old.g.gain.linearRampToValueAtTime(0, t + fade); setTimeout(() => { try { old.src.stop(); old.src.disconnect(); old.g.disconnect(); } catch { } }, fade * 1000 + 300); }
    this.cur = { src, g, track, dur: buf.duration }; this.mpos = 0; src.onended = () => { if (this.cur && this.cur.src === src && !src.loop && this.playing) this._next(); }; return true;
  }
  _next() { for (let k = 1; k <= ROTATION.length; k++) { const oi = (this.oi + k) % ROTATION.length; if (this._play(ROTATION[oi])) { this.oi = oi; return; } } if (this.cur) this.cur.src.loop = true; }
  // on: music wanted; rate: playback speed (it creeps up with the waves); boss: a boss is alive; dt: seconds since the last call
  music(on, rate = 1, boss = false, dt = 0) {
    if (!this.ready) return; const t = this.ctx.currentTime; this.rate = rate; this.wantMusic = on;
    if (on && !this.cur) { if (!this.playing) { this.playing = true; this.oi = (Math.random() * ROTATION.length) | 0; } if (!this._play(ROTATION[this.oi], .5)) this._next(); }   // retries every frame until the worker has a track ready
    this.musicBus.gain.cancelScheduledValues(t); this.musicBus.gain.setTargetAtTime(on && !this.mute ? MUSIC_GAIN : 0, t, on ? .5 : .6);
    if (!on && this.playing) { this.playing = false; const c = this.cur; this.cur = null; if (c) setTimeout(() => { try { c.src.stop(); c.src.disconnect(); c.g.disconnect(); } catch { } }, 2500); return; }
    if (!this.cur) return; this.cur.src.playbackRate.setTargetAtTime(rate, t, 1.5); this.mpos += dt * rate;
    if (boss && this.cur.track !== BOSS_TRACK) this._play(BOSS_TRACK, 1.0);
    else if (!boss && this.cur.track === BOSS_TRACK) this._next();
    else if (this.cur.track !== BOSS_TRACK && this.mpos > this.cur.dur - 2.2) this._next();
  }
  toggleMusic() { this.mute = !this.mute; if (this.ready) this.musicBus.gain.setTargetAtTime(this.mute || !this.wantMusic ? 0 : MUSIC_GAIN, this.ctx.currentTime, .15); return !this.mute; }
  pause(p) { if (this.ready) p ? this.ctx.suspend() : this.ctx.resume(); }
}
