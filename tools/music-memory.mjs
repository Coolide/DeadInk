// Memory and start-up time of the music, in a real browser: how long until the calm track and the first game track exist, and how much memory the page uses while the rotation plays.
//   node tools/music-memory.mjs [--hops 14] [--tag name]
// It uses only what both the round 4 and the round 5 audio.js have (Sound.musicBufs, musicRaw, cur, mpos), so the same file measures either checkout: copy it into the other tools/ folder.
// Memory numbers: the JS heap (performance.memory, precise mode), the AudioBuffers (frames x 2 channels x 4 bytes, from musicBufs) and the resident size of the page's renderer process
// (ps, summed over the processes of this browser only; it includes the music worker's wasm memory and every AudioBuffer). Nobody listens here.
import { chromium } from 'playwright';
import { existsSync, readdirSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { serve } from './serve.mjs';
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; };
const HOPS = +arg('hops', 14), TAG = arg('tag', 'run');
const { server, base } = await serve();
function exe() { const cache = join(process.env.HOME, 'Library/Caches/ms-playwright'); for (const d of readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse()) { const p = join(cache, d, 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'); if (existsSync(p)) return p; } }
const profile = `/tmp/r5music-mem-${process.pid}`;
const ctx = await chromium.launchPersistentContext(profile, { executablePath: exe(), viewport: { width: 1000, height: 600 }, args: ['--use-angle=metal', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', '--disable-audio-output', '--enable-precise-memory-info'] });
const page = ctx.pages()[0] || await ctx.newPage(), log = [];
page.on('pageerror', (e) => log.push('PAGEERROR ' + e.message)); page.on('console', (m) => ['error'].includes(m.type()) && log.push(m.text().slice(0, 200)));
const rssMb = () => { try { const out = execFileSync('ps', ['-axo', 'rss=,command='], { encoding: 'utf8', maxBuffer: 1 << 26 }); let kb = 0; for (const l of out.split('\n')) if (l.includes(profile) && l.includes('--type=renderer')) kb += parseInt(l.trim(), 10) || 0; return kb / 1024; } catch { return 0; } };
let maxRss = 0, stop = false; (async () => { while (!stop) { maxRss = Math.max(maxRss, rssMb()); await new Promise((r) => setTimeout(r, 250)); } })();
await page.addInitScript(() => {
  window.__seen = {}; window.__peak = { bufs: 0, mb: 0, heap: 0 }; const t0 = performance.now();
  setInterval(() => { const s = window.DEADINK && window.DEADINK.sound; if (!s) return; const ks = [...new Set([...Object.keys(s.musicBufs), ...Object.keys(s.musicRaw || {})])]; let mb = 0; for (const k of Object.keys(s.musicBufs)) { const b = s.musicBufs[k]; mb += b.length * b.numberOfChannels * 4 / 1048576; } for (const k of Object.keys(s.musicRaw || {})) mb += s.musicRaw[k].length * 4 / 1048576; for (const k of ks) if (!(k in window.__seen)) window.__seen[k] = Math.round(performance.now() - t0); const p = window.__peak; p.bufs = Math.max(p.bufs, ks.length); p.mb = Math.max(p.mb, mb); if (performance.memory) p.heap = Math.max(p.heap, performance.memory.usedJSHeapSize); }, 20);
});
const S = (fn, a) => page.evaluate(fn, a);
const cdp = await ctx.newCDPSession(page), gcHeapMb = async () => { await cdp.send('HeapProfiler.collectGarbage'); return await S(() => performance.memory.usedJSHeapSize / 1048576); };   // the JS heap after a forced collection: what is really kept
const t0 = Date.now(); await page.goto(`${base}/web/game.html?q=1`); await page.waitForFunction(() => window.DEADINK, null, { timeout: 90000 }); const loaded = Date.now() - t0;
// ---- start-up: calm track, then the first game track (any track but 7)
await page.waitForFunction(() => { const s = window.DEADINK.sound; const has = (k) => s.musicBufs[k] || (s.musicRaw && s.musicRaw[k]); return has(7) && [0, 1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 12].some(has); }, null, { timeout: 120000, polling: 50 });
const seen = await S(() => window.__seen), game = Object.keys(seen).filter((k) => +k !== 7).map((k) => seen[k]).sort((a, b) => a - b)[0];
console.log(`[${TAG}] game ready (DEADINK object) after ${loaded} ms; calm track built ${seen[7]} ms after page start, first game track ${game} ms after page start`);
await page.waitForTimeout(8000); const rssIdle = rssMb(), heapIdle = await gcHeapMb();
const idle = await S(() => { const s = window.DEADINK.sound; return { bufs: [...Object.keys(s.musicBufs).map((k) => k + ' (AudioBuffer)'), ...Object.keys(s.musicRaw || {}).map((k) => k + ' (raw)')].join(', '), mb: Object.values(s.musicBufs).reduce((a, b) => a + b.length * 8 / 1048576, 0) + Object.values(s.musicRaw || {}).reduce((a, b) => a + b.length * 4 / 1048576, 0) }; });
console.log(`[${TAG}] title idle (8 s later): music in memory ${idle.bufs || '-'} = ${idle.mb.toFixed(0)} MB, JS heap after a collection ${heapIdle.toFixed(0)} MB, renderer RSS ${rssIdle.toFixed(0)} MB`);
// ---- play and rotate through HOPS tracks (each hop ends the playing track early by moving its position)
await page.keyboard.press('Enter'); await S(() => setInterval(() => { const f = window.DEADINK.state(); if (window.DEADINK.mode === 'play') f[5] = 9999; }, 100));
await page.waitForFunction(() => window.DEADINK.sound.cur && window.DEADINK.sound.cur.track !== 7, null, { timeout: 60000 });
const heard = [], series = []; let stuck = 0;
for (let k = 0; k < HOPS; k++) {
  const cur0 = await S(() => window.DEADINK.sound.cur.track); heard.push(cur0);
  // let the director ask for the next track (round 5), then end this one
  await S(() => { const s = window.DEADINK.sound; if (s.next !== undefined) s.mpos = Math.max(s.mpos, (s.cur.from || 0) + 3.4); });
  await page.waitForTimeout(250);
  await page.waitForFunction(() => { const s = window.DEADINK.sound; return s.next === undefined || !!(s.next != null && s.musicBufs[s.next]); }   /* a boolean: waitForFunction keeps a handle on what it returns, and a handle on an AudioBuffer keeps it alive */, null, { timeout: 40000, polling: 100 }).catch(() => { stuck++; });
  await S(() => { const s = window.DEADINK.sound; s.mpos = s.cur.dur - 2.5; });
  await page.waitForFunction((c) => window.DEADINK.sound.cur && window.DEADINK.sound.cur.track !== c, cur0, { timeout: 30000, polling: 100 }).catch(() => { stuck++; });
  await page.waitForTimeout(1800); if (k % 2 === 1) series.push(Math.round(await gcHeapMb()));
}
await page.waitForTimeout(5000);
const rssEnd = rssMb(), heapEnd = await gcHeapMb(), end = await S(() => { const s = window.DEADINK.sound; return { bufs: Object.keys(s.musicBufs).join(','), mb: Object.values(s.musicBufs).reduce((a, b) => a + b.length * 8 / 1048576, 0), heap: 0, peak: window.__peak, worker: !!s.worker, stats: s.stats || null }; });
stop = true; await new Promise((r) => setTimeout(r, 400));
console.log(`[${TAG}] after ${HOPS} hops, tracks heard ${heard.join(',')}${stuck ? ` (${stuck} waits timed out)` : ''}`);
console.log(`[${TAG}] JS heap after a collection, every 2nd hop (MB): ${series.join(' ')}`);
console.log(`[${TAG}] end of run: AudioBuffers ${end.bufs} = ${end.mb.toFixed(0)} MB, JS heap after a collection ${heapEnd.toFixed(0)} MB, renderer RSS ${rssEnd.toFixed(0)} MB, worker alive: ${end.worker}`);
console.log(`[${TAG}] peaks over the whole run: ${end.peak.bufs} AudioBuffers at once (${end.peak.mb.toFixed(0)} MB), JS heap ${(end.peak.heap / 1048576).toFixed(0)} MB, renderer RSS ${maxRss.toFixed(0)} MB${end.stats ? `, stats ${JSON.stringify(end.stats)}` : ''}`);
console.log(log.length ? `[${TAG}] console errors:\n  ${log.join('\n  ')}` : `[${TAG}] no console errors`);
await ctx.close(); server.close(); try { rmSync(profile, { recursive: true, force: true }); } catch { }
process.exit(log.length ? 1 : 0);
