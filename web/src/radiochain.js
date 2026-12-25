// The radio chain: the transmissions are clean text-to-speech clips (web/voice/radio/); this file makes them sound like a bad AM radio, in the browser, when they play. Owner: the lore work package.
//   voice  -> band-pass 300 to 3,400 Hz (a high-pass and a low-pass, a little presence) -> soft clip (tanh) -> a gate gain -> a slow wobble of the signal strength (two slow sines on the gain) -> the radio bus
//   noise  -> the same band-pass -> a gain that is a faint bed, swells into a burst of static at every cut-in and cut-out, at the start and at the end (and does not stop on "signal lost")
//   cut-ins: the gates are [start, length] pairs inside each part (80 to 400 ms, made by tools/voices.mjs --index, seeded by the transmission id and placed before small words); the voice is muted for each one and static fills it.
//     When the index has no gates for a part, a seeded fallback (mulberry32 of the id) makes some. Same transmission, same cuts, every time.
//   SOLACE has a faint pitch-shifted echo (the same clip 3.5 percent slower, 130 ms late) and a slow tremolo; Brannigan's radio is harsher (more drive, a narrower band); Okoye's battery is low (more static).
//   a tuning sweep (noise through a band-pass that sweeps, with a thin heterodyne whistle) when the tower finds the next transmission, and the cruiser's looped recording (buildLoop) that plays at the start of a run.
// Everything is built from the Web Audio nodes of the context it is given, so tools/voice-check.mjs can render the same chain in an OfflineAudioContext and measure it (level, cut-ins, tail).
// The static is the only sound made here, and it is part of the degradation of a recorded voice (noise through the same filter), not a game sound effect: those are rendered by Blood.
export const SPEAKER = {
  dispatch: { hp: 320, lp: 3300, pre: 1.5, bed: .028, wob: 1, out: .29 },
  okoye: { hp: 300, lp: 3200, pre: 1.5, bed: .042, wob: 1.5, out: .27 },
  brannigan: { hp: 420, lp: 2900, pre: 2.4, bed: .05, wob: 1, out: .2 },
  solace: { hp: 300, lp: 3700, pre: 1.2, bed: .016, wob: .6, out: .5, echo: true, trem: true },
};   // out: the level after the clipping, so every voice lands near -25.5 dBFS median (measured by tools/voice-check.mjs); the radio bus (1.3) then adds 2.3 dB: a hero line plays at about -24.4 in the same measure
const mulberry = (a) => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
/** Two seconds of white noise from a fixed seed (the same hiss on every run). */
export function noiseBuffer(actx, secs = 2.4) {
  const n = Math.floor(actx.sampleRate * secs), b = actx.createBuffer(1, n, actx.sampleRate), d = b.getChannelData(0); let s = 22222;
  for (let i = 0; i < n; i++) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; d[i] = s / 2147483648 - 1; } return b;
}
const curves = new Map();
function clipCurve(k) { const key = k.toFixed(2); if (!curves.has(key)) { const n = 1024, c = new Float32Array(n), m = Math.tanh(k); for (let i = 0; i < n; i++) c[i] = Math.tanh(k * (i / (n - 1) * 2 - 1)) / m; curves.set(key, c); } return curves.get(key); }
function band(actx, hp, lp) {
  const a = actx.createBiquadFilter(), b = actx.createBiquadFilter(); a.type = 'highpass'; a.frequency.value = hp; a.Q.value = .7; b.type = 'lowpass'; b.frequency.value = lp; b.Q.value = .8; a.connect(b); return { in: a, out: b };
}
/** Gates [start, length] for a part that has none in the index: about one every 3.4 s, seeded by the transmission id. */
export function fallbackGates(id, part, d) {
  const r = mulberry(1000 + id * 31 + part * 7), n = Math.max(2, Math.min(6, Math.round((d - 2.5) / 3.4))), lo = 1, hi = d - 1.2, out = [];
  for (let k = 0; k < n && hi > lo + 1; k++) { const t = lo + (k + .2 + r() * .6) * (hi - lo) / n; out.push([+t.toFixed(2), +(.08 + .32 * Math.pow(r(), 1.4)).toFixed(2)]); } return out;
}
/** A piecewise-linear envelope on an AudioParam from [time, value] points (sorted, strictly rising times). */
function envelope(param, pts) {
  pts.sort((a, b) => a[0] - b[0]); let last = -1; const clean = []; for (const p of pts) { const t = Math.max(0, p[0], last + .001); clean.push([t, p[1]]); last = t; }
  param.setValueAtTime(clean[0][1], clean[0][0]); for (let i = 1; i < clean.length; i++) param.linearRampToValueAtTime(clean[i][1], clean[i][0]);
}
/** The burst points of a static swell at time T: up in 6 ms, held, then back to the bed over `len`. */
function burst(pts, T, len, peak, bed) { peak *= .8; pts.push([T - .006, bed], [T, peak], [T + len * .55, peak * .55], [T + len + .05, bed]); }
/**
 * Builds one transmission on `actx`, starting at ctx time t0, into `dest`.
 *   tx: the index entry { id, d, tail, parts: [{ sp, d, at, g, cut }] }; bufs: one decoded AudioBuffer per part; o: { vol, noise (AudioBuffer), seed }; o.noNoise and o.noGates are for tools/voice-check.mjs (measure the voice alone, and the cuts as a difference)
 * Returns { end (ctx time the chain is silent), voiceEnd, gates [[abs start, abs end]] (the mutes, in ctx time), t0, stop(), peakNoise }.
 */
export function buildTransmission(actx, dest, tx, bufs, o = {}) {
  const t0 = o.t0 ?? actx.currentTime + .05, noise = o.noise || noiseBuffer(actx), mix = actx.createGain(); mix.gain.value = o.vol ?? 1; mix.connect(dest);
  const sources = [], nodes = [mix], gates = [], first = SPEAKER[tx.parts[0].sp] || SPEAKER.dispatch;
  // the voice bus: the slow wobble of the signal strength (two sines, a few percent), deeper when the speaker is weak
  const vbus = actx.createGain(); vbus.gain.value = .92; vbus.connect(mix); nodes.push(vbus);
  const lfo = (f, depth, target) => { const os = actx.createOscillator(), g = actx.createGain(); os.frequency.value = f; g.gain.value = depth; os.connect(g); g.connect(target); os.start(t0); sources.push(os); nodes.push(g); };
  const w = first.wob; lfo(.27 + (tx.id % 5) * .043, .045 * w, vbus.gain); lfo(.71 + (tx.id % 3) * .09, .03 * w, vbus.gain);
  // static: one looping noise source through the band-pass, its gain is the whole envelope (bed, bursts)
  const nb = band(actx, 300, 3400), ng = actx.createGain(); ng.gain.value = 0; const ns = actx.createBufferSource(); ns.buffer = noise; ns.loop = true; ns.connect(nb.in); nb.out.connect(ng); ng.connect(mix); sources.push(ns); nodes.push(ng);
  const rnd = mulberry(5000 + (o.seed ?? tx.id)); ns.start(t0, rnd() * (noise.duration - .1));
  const bed = first.bed, pts = [[t0 - .02, 0], [t0, .22], [t0 + .16, bed * 1.6], [t0 + .5, bed]]; let voiceEnd = t0;
  tx.parts.forEach((p, k) => {
    const sp = SPEAKER[p.sp] || SPEAKER.dispatch, at = t0 + (p.at || 0), buf = bufs[k]; if (!buf) return;
    const src = actx.createBufferSource(); src.buffer = buf; const bp = band(actx, sp.hp, sp.lp), pk = actx.createBiquadFilter(); pk.type = 'peaking'; pk.frequency.value = 1700; pk.Q.value = .9; pk.gain.value = 3;
    const pre = actx.createGain(), shaper = actx.createWaveShaper(), post = actx.createBiquadFilter(), gate = actx.createGain(), trim = actx.createGain(); pre.gain.value = sp.pre; trim.gain.value = sp.out ?? .4; shaper.curve = clipCurve(sp.pre * 1.25 + .4); shaper.oversample = '2x'; gate.gain.value = 1;
    post.type = 'lowpass'; post.frequency.value = sp.lp + 250; post.Q.value = .7;   // the little speaker: the clipping's harmonics above the band are filtered again
    src.connect(bp.in); bp.out.connect(pk); pk.connect(pre); pre.connect(shaper); shaper.connect(post); post.connect(gate); gate.connect(trim); trim.connect(vbus); sources.push(src); nodes.push(pre, shaper, post, gate, trim, pk);
    if (sp.echo) {   // SOLACE: a faint copy, 3.5 percent slower and 130 ms late, so it drifts away from the voice the longer it speaks
      const es = actx.createBufferSource(), eg = actx.createGain(); es.buffer = buf; es.playbackRate.value = .965; eg.gain.value = .25; es.connect(eg); eg.connect(bp.in); es.start(at + .13); sources.push(es); nodes.push(eg);
      const tr = actx.createOscillator(), tg = actx.createGain(); tr.frequency.value = .85; tg.gain.value = .09; tr.connect(tg); tg.connect(vbus.gain); tr.start(t0); sources.push(tr); nodes.push(tg);
    }
    src.start(at); const dEnd = at + buf.duration; voiceEnd = Math.max(voiceEnd, dEnd);
    // the gates of this part (mutes): the gain goes 1 -> 0 in 6 ms, stays, comes back in 9 ms; static fills the gap
    const list = o.noGates ? [] : (p.g && p.g.length ? p.g : p.g ? [] : fallbackGates(tx.id, k, buf.duration)).slice(); const gp = [[at - .1, 1]];
    for (const [gt, gl] of list) { const a = at + gt; gp.push([a - .006, 1], [a, 0], [a + gl, 0], [a + gl + .009, 1]); gates.push([a, a + gl]); burst(pts, a, gl + .04, .3 + .22 * (gl / .4), bed); }
    if (p.cut && !o.noGates) { const a = dEnd - p.cut; gp.push([a - .006, 1], [a, 0], [dEnd + .4, 0]); gates.push([a, dEnd]); burst(pts, a + .02, .3, .34, bed); }   // the next speaker steps on this one
    envelope(gate.gain, gp);
  });
  // the end: a squelch, or the signal being lost (the static swells, then dies away over three seconds)
  const lost = tx.tail === 'lost', endAt = voiceEnd + .08;
  if (lost) pts.push([endAt, bed], [endAt + .5, .3], [endAt + 1.4, .25], [endAt + 3.0, 0]); else burst(pts, endAt, .22, .38, bed), pts.push([endAt + .4, 0]);
  pts.push([endAt + (lost ? 3.1 : .5), 0]); if (o.noNoise) ng.gain.value = 0; else envelope(ng.gain, pts.filter((p) => p[0] > t0 - .05));
  const end = endAt + (lost ? 3.1 : .5); for (const s of sources) { try { s.stop(end + .1); } catch { } }
  let stopped = false;
  return {
    t0, end, voiceEnd, gates, nodes, tx,
    stop(fade = .06) { if (stopped) return; stopped = true; const t = actx.currentTime; try { mix.gain.cancelScheduledValues(t); mix.gain.setValueAtTime(mix.gain.value, t); mix.gain.linearRampToValueAtTime(0, t + fade); } catch { } setTimeout(() => { for (const s of sources) { try { s.stop(); } catch { } } for (const n of nodes) { try { n.disconnect(); } catch { } } }, fade * 1000 + 80); },
  };
}
/** The tuning flourish: noise through a sweeping band-pass and a thin whistle, `secs` long, ending in a short lock-in click. Returns { end, stop() }. */
export function buildTune(actx, dest, noise, o = {}) {
  const t0 = o.t0 ?? actx.currentTime + .02, secs = o.secs ?? 1.7, g = actx.createGain(); g.gain.value = o.vol ?? .8; g.connect(dest);
  const ns = actx.createBufferSource(), bp = actx.createBiquadFilter(), ng = actx.createGain(); ns.buffer = noise; ns.loop = true; bp.type = 'bandpass'; bp.Q.value = 5;
  bp.frequency.setValueAtTime(520, t0); bp.frequency.exponentialRampToValueAtTime(2500, t0 + secs * .42); bp.frequency.exponentialRampToValueAtTime(900, t0 + secs * .7); bp.frequency.exponentialRampToValueAtTime(1500, t0 + secs);
  envelope(ng.gain, [[t0, 0], [t0 + .12, .26], [t0 + secs * .8, .2], [t0 + secs, .02], [t0 + secs + .06, 0]]); ns.connect(bp); bp.connect(ng); ng.connect(g);
  const os = actx.createOscillator(), og = actx.createGain(); os.type = 'sine'; os.frequency.setValueAtTime(760, t0); os.frequency.exponentialRampToValueAtTime(1900, t0 + secs * .5); os.frequency.exponentialRampToValueAtTime(1180, t0 + secs);
  envelope(og.gain, [[t0, 0], [t0 + .2, .035], [t0 + secs * .85, .02], [t0 + secs, 0]]); os.connect(og); og.connect(g);
  ns.start(t0, 0.3); os.start(t0); ns.stop(t0 + secs + .1); os.stop(t0 + secs + .1);
  return { end: t0 + secs + .1, stop() { try { g.gain.setTargetAtTime(0, actx.currentTime, .02); } catch { } } };
}
/**
 * The recording on the police cruiser's radio, looped from the start of a run: the first sentence of transmission 0, spoken by a dispatcher who is not live. It cuts in and out like a weak signal for `secs` seconds,
 * then the battery dies (a last burst and silence). setLevel(0..1) follows the hero's distance to the car. Returns { setLevel, stop(), end }.
 */
export function buildLoop(actx, dest, noise, buf, o = {}) {
  const t0 = o.t0 ?? actx.currentTime + .05, secs = o.secs ?? 45, gap = 1.3, n = Math.floor((buf.duration + gap) * buf.sampleRate), pad = actx.createBuffer(1, n, buf.sampleRate); pad.copyToChannel(buf.getChannelData(0), 0);
  const out = actx.createGain(); out.gain.value = 0; out.connect(dest);
  const src = actx.createBufferSource(); src.buffer = pad; src.loop = !o.once; const bp = band(actx, 380, 2800), pre = actx.createGain(), sh = actx.createWaveShaper(), gate = actx.createGain(); pre.gain.value = 1.9; sh.curve = clipCurve(2.8); sh.oversample = '2x'; const trim = actx.createGain(); trim.gain.value = .3;   // the radio of a parked car, small and harsh
  src.connect(bp.in); bp.out.connect(pre); pre.connect(sh); sh.connect(gate); gate.connect(trim); trim.connect(out);
  const ns = actx.createBufferSource(), nb = band(actx, 380, 2800), ng = actx.createGain(); ns.buffer = noise; ns.loop = true; ns.connect(nb.in); nb.out.connect(ng); ng.connect(out);
  const r = mulberry(777), gp = [[t0 - .1, 1]], pts = [[t0 - .02, 0], [t0, .05]], bed = .05, gates = []; let t = t0 + 2.2;   // gates: the [from, to] audio times of the cut-ins (the subtitles dim in them)
  while (t < t0 + secs - 2) { const gl = .08 + .3 * Math.pow(r(), 1.5); gp.push([t - .006, 1], [t, 0], [t + gl, 0], [t + gl + .009, 1]); gates.push([t, t + gl]); burst(pts, t, gl + .03, .24, bed); t += gl + 1.1 + r() * 2.6; }
  const die = t0 + secs; gp.push([die - .006, 1], [die, 0], [die + 5, 0]); pts.push([die - .05, bed], [die, .5], [die + .3, .22], [die + .9, 0]); envelope(gate.gain, gp); envelope(ng.gain, pts);
  src.start(t0); ns.start(t0, r() * 1.5); src.stop(die + .1); ns.stop(die + 1.1);
  out.gain.setValueAtTime((o.level ?? 0) * (o.vol ?? 1), t0);   // o.level: the level it starts at (tools/voice-check.mjs); the game sets it from the distance
  return {
    end: die + 1.1, die, t0, gates, once: !!o.once,   // o.once: the recording plays one time (the game), not over and over (the tool that checks the chain)
    setLevel(v, ramp = .25) { try { out.gain.setTargetAtTime(Math.max(0, Math.min(1, v)) * (o.vol ?? 1), actx.currentTime, ramp / 3); } catch { } },
    stop(fade = .08) { try { const tt = actx.currentTime; out.gain.cancelScheduledValues(tt); out.gain.setValueAtTime(out.gain.value, tt); out.gain.linearRampToValueAtTime(0, tt + fade); } catch { } setTimeout(() => { try { src.stop(); ns.stop(); } catch { } try { out.disconnect(); } catch { } }, fade * 1000 + 60); },
  };
}
