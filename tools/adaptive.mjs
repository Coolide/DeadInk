// The adaptive pixel size, end to end. Three situations, each on a hero that cannot die in the real game with a steady fight:
//   cpu     the CPU is the limit (the page runs 8 times slower): bigger pixels cannot help, so the size must not stay stepped (the GPU timer says the GPU is idle; without a timer a trial step is undone)
//   fill    the GPU fill rate is the limit (a loop of sines per pixel is drawn over the screen, DEADINK.fillHog): the size must step coarser and keep the step, the frames get faster
//   back    the fill load goes away: the size must come back to the fine size (a trial, kept)
// Usage: node tools/adaptive.mjs [--only cpu,fill,back] [--hog 500]
// Prints the size and the frame time every 5 s and PASS/FAIL lines. The numbers are from headless Chromium on one Mac.
import { chromium } from 'playwright';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { serve } from './serve.mjs';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const only = String(arg('only', 'cpu,fill,back')).split(','), hogN = +arg('hog', 800);
const { server, base } = await serve();
function exe() { const cache = join(process.env.HOME, 'Library/Caches/ms-playwright'); for (const d of readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse()) { const p = join(cache, d, 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'); if (existsSync(p)) return p; } }
let fails = 0; const verdict = (ok, text) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + text); };
async function session(throttle, fn) {
  const browser = await chromium.launch({ executablePath: exe(), args: ['--use-angle=metal', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', '--disable-audio-output', '--disable-gpu-vsync', '--disable-frame-rate-limit'] });
  const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 })).newPage(); const log = [];
  page.on('pageerror', (e) => log.push('PAGEERROR ' + e.message)); page.on('console', (m) => ['error', 'warning'].includes(m.type()) && log.push(m.type() + ' ' + m.text().slice(0, 200)));
  if (throttle > 1) await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: throttle });
  await page.goto(`${base}/web/game.html`); await page.waitForFunction(() => window.DEADINK, null, { timeout: 90000 }); await page.waitForTimeout(1500); await page.keyboard.press('Enter'); await page.waitForTimeout(1000); await page.evaluate(() => window.DEADINK.arm());
  await page.evaluate(() => { const D = window.DEADINK; const tick = () => { requestAnimationFrame(tick); const f = D.state(); f[5] = 99999; f[35] = 99999; f[12] = 4; f[13] = 5; f[14] = 5; f[15] = 9999; f[16] = 9999;
    let best = 1e9, bx = f[1] + 5, bz = f[2]; for (let i = 0; i < 100; i++) { const o = 128 + i * 20; if (!f[o]) continue; const d = (f[o + 2] - f[1]) ** 2 + (f[o + 3] - f[2]) ** 2; if (d < best) { best = d; bx = f[o + 2]; bz = f[o + 3]; } }
    const [sx, sy] = D.project(bx, 1.1, bz); D.mouse.x = sx; D.mouse.y = sy; D.mouse.moved = true; D.mouse.down = best < 1e9; if (f[9] < 8) f[9] = 8; }; requestAnimationFrame(tick); });
  const sample = async (secs, label) => { const rows = []; for (let t = 5; t <= secs; t += 5) { await page.waitForTimeout(5000); const r = await page.evaluate(() => { const D = window.DEADINK, s = D.soak(), a = s.adaptive; return { res: s.res.join('x'), coarse: s.coarse, mean: +a.lastMean.toFixed(1), busy: +a.lastBusy.toFixed(2), state: a.state, steps: a.steps, reverts: a.reverts, ups: a.ups, base: a.base, gpu: a.lastGpu, why: a.why }; }); rows.push(r); console.log(`  ${label} ${String(t).padStart(3)} s: size ${r.res} coarse ${r.coarse}  window ${r.mean} ms gpu ${r.gpu < 0 ? '-' : r.gpu.toFixed(1)} busy ${r.busy}  steps ${r.steps} undone ${r.reverts} finer ${r.ups}  ${r.why}`); } return rows; };
  const out = await fn(page, sample); await browser.close(); return { out, log };
}
const logs = [];
if (only.includes('cpu')) { console.log('cpu-bound (page 8x slower):'); const { out, log } = await session(8, async (page, sample) => sample(80, 'cpu')); logs.push(...log);
  const last = out[out.length - 1]; verdict(last.coarse === 0 || out.every((r) => r.coarse === 0 || r.state === 1), `cpu: the size is not left coarser when the CPU is the limit (final coarse ${last.coarse}, steps kept ${last.steps}, undone ${last.reverts}, windows ${out.map((r) => r.mean).join('/')})`); }
if (only.includes('fill') || only.includes('back')) {
  console.log(`fill-bound (${hogN} sines per pixel x 12 layers), then the load goes away:`);
  const { out, log } = await session(1, async (page, sample) => { await page.evaluate((n) => window.DEADINK.fillHog(n, 12), hogN); const a = await sample(45, 'fill'); await page.evaluate(() => window.DEADINK.fillHog(0)); const b = await sample(70, "back"); return { a, b }; }); logs.push(...log);
  const a = out.a, b = out.b, peak = Math.max(...a.map((r) => r.coarse)), first = Math.max(...a.map((r) => r.base)), kept = a[a.length - 1];
  if (only.includes('fill')) { verdict(first > 25, `fill: the load makes frames slow first (${first.toFixed(1)} ms in the window before the step, want over 25)`); verdict(peak > 0 && kept.coarse > 0 && kept.steps >= 1, `fill: it stepped coarser and kept the step (coarse ${kept.coarse}, kept ${kept.steps}, window ${kept.mean} ms)`); }
  if (only.includes('back')) { const end = b[b.length - 1]; verdict(end.coarse === 0 && end.ups >= 1, `back: with the load gone it came back to the fine size (coarse ${end.coarse}, finer steps ${end.ups}, window ${end.mean} ms)`); }
}
console.log(logs.length ? 'LOG:\n  ' + logs.join('\n  ') : 'no console errors'); if (logs.length) fails++;
console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); server.close(); process.exit(fails ? 1 : 0);
