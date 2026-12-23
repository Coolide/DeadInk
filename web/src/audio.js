// Plays the sounds Blood synthesises. Blood renders each effect and the music loop once into a buffer; the browser only mixes them.
// `prepare()` does the rendering (about a second) so it can run while the title screen is up; `start()` only needs the click.
import { SFX } from './layout.js';
const SR = 48000, MUSIC_GAIN = .22;
const VOL = { pistol: .55, smg: .34, rifle: .5, shotgun: .72, flame: .4, minigun: .3, hit: .34, kill: .5, coin: .34, pickup: .5, gate: .85, wave: .7, boss: .85, hurt: .75, heart: .6, over: .85, upgrade: .6, empty: .3, reload: .42, rage: .5, groan: .3, splat: .3 };
const GAP = { pistol: 0, smg: .03, rifle: .03, shotgun: 0, flame: .05, minigun: .03, hit: .045, kill: .05, coin: .05, splat: .08, groan: .5, empty: .2, hurt: .15 };
export class Sound {
  constructor(blood) { this.b = blood; this.bufs = {}; this.last = {}; this.live = 0; this.ready = false; this.musicRate = 1; this.raw = null; }
  // renders everything into plain arrays; needs no AudioContext, so no click
  prepare() {
    if (this.raw) return this.raw; const scratch = this.b.scratch(48000 * 3), sfx = {};
    for (const [name, id] of Object.entries(SFX)) sfx[name] = this.b.sfx(id, scratch);
    return this.raw = { sfx, music: this.b.music(this.b.scratch(3686400)) };   // music: interleaved stereo
  }
  async start() {
    if (this.ready) { await this.ctx.resume(); return; }
    const ctx = this.ctx = new AudioContext({ sampleRate: SR, latencyHint: 'interactive' });
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.knee.value = 18; comp.ratio.value = 5; comp.attack.value = .004; comp.release.value = .2;
    this.master = ctx.createGain(); this.master.gain.value = .85; this.master.connect(comp); comp.connect(ctx.destination);
    this.sfxBus = ctx.createGain(); this.sfxBus.gain.value = 1; this.sfxBus.connect(this.master);
    this.musicBus = ctx.createGain(); this.musicBus.gain.value = 0; this.musicBus.connect(this.master);
    const { sfx, music } = this.prepare();
    for (const [name, d] of Object.entries(sfx)) { const buf = ctx.createBuffer(1, d.length, SR); buf.copyToChannel(d, 0); this.bufs[name] = buf; }
    const n = music.length / 2, L = new Float32Array(n), R = new Float32Array(n); for (let i = 0; i < n; i++) { L[i] = music[i * 2]; R[i] = music[i * 2 + 1]; }
    const mb = ctx.createBuffer(2, n, SR); mb.copyToChannel(L, 0); mb.copyToChannel(R, 1); this.musicBuf = mb;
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
  music(on, rate = 1) {
    if (!this.ready) return; const t = this.ctx.currentTime;
    if (on && !this.msrc) { const s = this.msrc = this.ctx.createBufferSource(); s.buffer = this.musicBuf; s.loop = true; s.connect(this.musicBus); s.start(); }
    this.wantMusic = on; this.musicBus.gain.cancelScheduledValues(t); this.musicBus.gain.setTargetAtTime(on && !this.mute ? MUSIC_GAIN : 0, t, on ? .5 : .6);
    if (this.msrc) this.msrc.playbackRate.setTargetAtTime(rate, t, 1.5);
    if (!on && this.msrc) { const s = this.msrc; this.msrc = null; setTimeout(() => { try { s.stop(); } catch { } }, 2500); }
  }
  toggleMusic() { this.mute = !this.mute; if (this.ready) this.musicBus.gain.setTargetAtTime(this.mute || !this.wantMusic ? 0 : MUSIC_GAIN, this.ctx.currentTime, .15); return !this.mute; }
  pause(p) { if (this.ready) p ? this.ctx.suspend() : this.ctx.resume(); }
}
