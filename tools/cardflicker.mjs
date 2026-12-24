// Measures the shimmer on the title card's turntable: the game clock is frozen, then advanced one 60 Hz frame at a time, the card canvas is grabbed after
// every frame and, in two bands on either side of the survivor's feet (where only the pad and the floor are; the survivor's own idle show is held still so a swinging hammer does not count), the pixels that change between two frames are counted.
// A still pad changes nothing. Usage: node tools/cardflicker.mjs [--save]   (writes shots/card-pad-<i>.png crops with --save)
import { boot } from './render-lib.mjs';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
const save = process.argv.includes('--save');
const INIT = () => { const raf = window.requestAnimationFrame.bind(window); window.__fts = null; window.__lastTs = 0; window.requestAnimationFrame = (cb) => raf((ts) => { window.__lastTs = ts; cb(window.__fts == null ? ts : window.__fts); }); };
const g = await boot({ play: false, init: INIT });
let bad = 0; const check = (name, ok, extra = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (extra ? '  ' + extra : '')); if (!ok) bad++; };
await g.page.waitForFunction(() => window.DEADINK && window.DEADINK.card, null, { timeout: 60000 }); await g.page.waitForTimeout(1500);
const LIMIT = Number(process.env.PAD_LIMIT || 40);   // changed pixels per frame, per band, on average (of about 2000 in a band)
const res = [];
for (let i = 0; i < 6; i++) {
  await g.page.evaluate((i) => { window.DEADINK.card.pick(i); window.__fts = window.__lastTs; }, i); await g.page.waitForTimeout(1500); await g.page.evaluate(() => window.DEADINK.card.at(2.5));   // the survivor's idle show is held still: only the pad, the floor and the drifting sparks can change   // the full spin when a survivor steps on is over after .75 s
  const out = await g.page.evaluate(async () => {
    const cv = window.DEADINK.card.canvas, W = cv.width, H = cv.height, c2 = document.createElement('canvas'); c2.width = W; c2.height = H; const x2 = c2.getContext('2d', { willReadFrequently: true });
    const bands = [[14, 150, 66, 56], [110, 150, 66, 56]];   // x, y, w, h in render pixels: either side of the feet
    const frames = [], png = [];
    for (let k = 0; k < 40; k++) { window.__fts += 1000 / 60; await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); x2.drawImage(cv, 0, 0); frames.push(bands.map(([x, y, w, h]) => x2.getImageData(x, y, w, h).data)); if (k === 20) png.push(c2.toDataURL('image/png')); }
    const per = bands.map((_, b) => { let ch = 0, tg = 0; for (let k = 1; k < frames.length; k++) { const A = frames[k - 1][b], B = frames[k][b]; for (let p = 0; p < A.length; p += 4) { const d = Math.max(Math.abs(A[p] - B[p]), Math.abs(A[p + 1] - B[p + 1]), Math.abs(A[p + 2] - B[p + 2])); if (d > 24) ch++; } }
      for (let k = 1; k < frames.length - 1; k++) { const A = frames[k - 1][b], B = frames[k][b], C = frames[k + 1][b]; for (let p = 0; p < A.length; p += 4) { const d1 = Math.abs(A[p] - B[p]) + Math.abs(A[p + 1] - B[p + 1]), d2 = Math.abs(B[p] - C[p]) + Math.abs(B[p + 1] - C[p + 1]), d3 = Math.abs(A[p] - C[p]) + Math.abs(A[p + 1] - C[p + 1]); if (d1 > 40 && d2 > 40 && d3 < 20) tg++; } }
      return { changedPerFrame: +(ch / (frames.length - 1)).toFixed(1), flipsBackPerFrame: +(tg / (frames.length - 2)).toFixed(1) }; });
    return { per, png: png[0] };
  });
  res.push(out); if (save) writeFileSync(join(g.root, 'shots', `card-pad-${i}.png`), Buffer.from(out.png.split(',')[1], 'base64'));
  const worst = Math.max(...out.per.map((p) => p.changedPerFrame)), flips = Math.max(...out.per.map((p) => p.flipsBackPerFrame));
  check(`survivor ${i}: the pad bands barely change from frame to frame`, worst <= LIMIT, `changed/frame ${out.per.map((p) => p.changedPerFrame).join(' & ')}, flip-and-back/frame ${out.per.map((p) => p.flipsBackPerFrame).join(' & ')}`);
}
check('no console errors', g.log.length === 0, g.log.join(' | '));
await g.done(bad ? 1 : 0);
