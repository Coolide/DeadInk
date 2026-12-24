// Loads dist/ from a plain static file server (python3 -m http.server, no Node server code) under the sub-path /DeadInk/, the way GitHub Pages serves a project site,
// and checks that the game boots and plays. A path that only works from the server root would fail here.
// With DEADINK_URL set (npm run check:live) it tests that address instead, for example the GitHub Pages site.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdtempSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { root } from './serve.mjs';
const live = process.env.DEADINK_URL, port = 8099; let srv = { kill() {} };
if (!live) { const site = mkdtempSync(join(tmpdir(), 'deadink-site-')); symlinkSync(join(root, 'dist'), join(site, 'DeadInk')); srv = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1', '--directory', site], { stdio: 'ignore' }); await new Promise((r) => setTimeout(r, 900)); }
const cache = join(process.env.HOME, 'Library/Caches/ms-playwright'); let exe;
for (const d of readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse()) { exe = join(cache, d, 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'); break; }
const browser = await chromium.launch({ executablePath: exe, args: ['--use-angle=metal', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', '--disable-audio-output'] });
const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage(); const log = []; let reqs = 0;
page.on('response', (r) => { reqs++; if (r.status() >= 400) log.push('HTTP ' + r.status() + ' ' + r.url()); });
page.on('pageerror', (e) => log.push('PAGEERROR ' + e.message));
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && log.push(m.type() + ' ' + m.text().slice(0, 200)));
await page.goto(live || `http://127.0.0.1:${port}/DeadInk/`);
await page.waitForFunction(() => window.DEADINK, null, { timeout: 60000 });
await page.keyboard.press('Enter'); await page.waitForTimeout(3500);
// the voice clips: index.json and every clip it lists must be served from the sub-path (a 404 here is also caught by the response listener above)
const vc = await page.evaluate(async () => { try { const ix = await (await fetch('voice/index.json')).json(); let n = 0, bad = 0; for (const c of ix.chars) for (const cat of ix.categories) for (let i = 0; i < (c.cats[cat] || []).length; i++) { n++; const r = await fetch(`voice/${c.key}/${cat}-${i}.mp3`, { method: 'HEAD' }); if (!r.ok) bad++; } if (ix.radio) { const fs = [...ix.radio.tx.flatMap((t) => t.parts.map((p) => p.f)), ix.radio.loop.f]; for (const f of fs) { n++; const r = await fetch(`voice/${f}`, { method: 'HEAD' }); if (!r.ok) bad++; } } return { n, bad }; } catch (e) { return { n: 0, bad: -1 }; } });   // the heroes' clips and the radio's (ix.radio)
if (!vc.n || vc.bad) log.push(`voice: ${vc.n} clips listed, ${vc.bad} not served`);
console.log(`voice clips served: ${vc.n}`);
const st = await page.evaluate(() => { const s = window.DEADINK.state(); return { mode: window.DEADINK.mode, wave: s[9], t: +s[0].toFixed(1) }; });
console.log('requests', reqs, JSON.stringify(st), log.length ? 'PROBLEMS:\n' + log.join('\n') : 'no errors');
await browser.close(); srv.kill(); process.exit(log.length || st.mode !== 'play' ? 1 : 0);
