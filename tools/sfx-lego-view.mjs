// Draws the round 5 lego effects as pictures, so they can be looked at instead of listened to: for each effect a waveform (top, peak per pixel column) and a
// spectrogram (below, 0 to 8 kHz, brighter = louder, FFT 512, hop 64). Writes shots/lego-view-<n>.png (a sheet of up to 8 effects each).
//   node tools/sfx-lego-view.mjs                 the key effects
//   node tools/sfx-lego-view.mjs lg_tick0 lg_gate  the named effects (any name in SFX2, including the round 6 ones)
//   node tools/sfx-lego-view.mjs --tag guns typesetter longshot   writes shots/lego-view-guns-1.png
import { chromium } from 'playwright';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadBlood } from '../web/src/sim.js';
import { SFX2 } from '../web/src/sfxmap.js';
import { root } from './serve.mjs';
const wasm = readFileSync(join(root, 'web/wasm/deadink.wasm'));
globalThis.fetch = async () => ({ arrayBuffer: async () => wasm.buffer.slice(wasm.byteOffset, wasm.byteOffset + wasm.byteLength) });
const b = await loadBlood('x'), sc = b.scratch(48000 * 3);
const args = process.argv.slice(2), ti = args.indexOf('--tag'), tag = ti >= 0 ? args.splice(ti, 2)[1] + '-' : '';   // --tag name: write shots/lego-view-name-<n>.png instead of shots/lego-view-<n>.png
const want = args.length ? args : ['lg_tick0', 'lg_tick7', 'lg_hold_start', 'lg_hold_hit', 'lg_powered0', 'lg_powered_ta', 'lg_drink1', 'lg_pap2', 'lg_gate', 'lg_gbuild', 'lg_place', 'lg_buy', 'lg_scrap', 'lg_switch', 'lg_toast', 'lg_combo'];
const data = want.map((n) => { if (!(n in SFX2)) throw new Error('unknown effect ' + n); return { name: n, pcm: Array.from(b.sfx(SFX2[n], sc)) }; });
function exe() { const cache = join(process.env.HOME, 'Library/Caches/ms-playwright'); for (const d of readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse()) { const p = join(cache, d, 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'); if (existsSync(p)) return p; } }
const browser = await chromium.launch({ executablePath: exe(), args: ['--disable-audio-output'] });
const page = await (await browser.newContext({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 })).newPage();
await page.setContent('<body style="margin:0;background:#111"><canvas id=c width=1600 height=1000></canvas></body>');
for (let sheet = 0; sheet * 8 < data.length; sheet++) {
  const part = data.slice(sheet * 8, sheet * 8 + 8);
  await page.evaluate((part) => {
    const cv = document.getElementById('c'), g = cv.getContext('2d'); g.fillStyle = '#111'; g.fillRect(0, 0, 1600, 1000); g.font = '14px monospace';
    const N = 512, win = new Float32Array(N).map((_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / (N - 1)));
    const fft = (re, im) => { const n = re.length; for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } } for (let len = 2; len <= n; len <<= 1) { const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang); for (let i = 0; i < n; i += len) { let cr = 1, ci = 0; for (let j = 0; j < len / 2; j++) { const ur = re[i + j], ui = im[i + j], vr = re[i + j + len / 2] * cr - im[i + j + len / 2] * ci, vi = re[i + j + len / 2] * ci + im[i + j + len / 2] * cr; re[i + j] = ur + vr; im[i + j] = ui + vi; re[i + j + len / 2] = ur - vr; im[i + j + len / 2] = ui - vi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } } } };
    part.forEach(({ name, pcm }, k) => {
      const col = k % 2, row = (k / 2) | 0, x0 = 20 + col * 790, y0 = 12 + row * 245, W = 760, Hw = 70, Hs = 140;
      g.fillStyle = '#ddd'; g.fillText(`${name}  ${(pcm.length / 48).toFixed(0)} ms`, x0, y0 + 12);
      g.fillStyle = '#222'; g.fillRect(x0, y0 + 18, W, Hw); g.fillStyle = '#7fd'; const per = pcm.length / W;
      for (let x = 0; x < W; x++) { let lo = 0, hi = 0; for (let i = (x * per) | 0; i < Math.min(pcm.length, ((x + 1) * per) | 0 + 1); i++) { lo = Math.min(lo, pcm[i]); hi = Math.max(hi, pcm[i]); } g.fillRect(x0 + x, y0 + 18 + Hw / 2 - hi * Hw / 2, 1, Math.max(1, (hi - lo) * Hw / 2)); }
      // spectrogram: columns across time, rows 0 to 8 kHz (bins 0 to 85 of 93.75 Hz; round 5 used 171 bins, which drew 0 to 16 kHz under 0 to 8 kHz labels)
      const hop = Math.max(16, Math.floor((pcm.length - N) / W)), bins = 86; g.fillStyle = '#000'; g.fillRect(x0, y0 + 18 + Hw + 6, W, Hs);
      for (let x = 0; x < W; x++) {
        const s = x * hop; if (s + N > pcm.length) break; const re = new Float64Array(N), im = new Float64Array(N); for (let i = 0; i < N; i++) re[i] = pcm[s + i] * win[i]; fft(re, im);
        for (let y = 0; y < Hs; y++) { const bin = 1 + Math.floor(y / Hs * (bins - 1)), m = Math.sqrt(re[bin] * re[bin] + im[bin] * im[bin]) / (N / 4), db = 20 * Math.log10(m + 1e-6), v = Math.max(0, Math.min(1, (db + 70) / 70)); g.fillStyle = `rgb(${Math.min(255, v * 2.4 * 255)},${Math.max(0, Math.min(255, (v - .35) * 2.2 * 255))},${Math.max(0, Math.min(255, (v - .7) * 3.3 * 255 + 40 * v))})`; g.fillRect(x0 + x, y0 + 18 + Hw + 6 + Hs - 1 - y, 1, 1); }
      }
      g.fillStyle = '#888'; for (const f of [1000, 2000, 4000, 8000]) { const yy = y0 + 18 + Hw + 6 + Hs - (f / 8000) * Hs; g.fillRect(x0, yy, 6, 1); g.fillText(f / 1000 + 'k', x0 + 8, yy + 4); }
    });
  }, part);
  const el = await page.$('#c'); await el.screenshot({ path: join(root, 'shots', `lego-view-${tag}${sheet + 1}.png`) }); console.log(`wrote shots/lego-view-${tag}${sheet + 1}.png: ${part.map((p) => p.name).join(', ')}`);
}
await browser.close();
