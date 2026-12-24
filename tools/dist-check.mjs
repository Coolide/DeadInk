// Loads dist/ from a plain static file server (python3 -m http.server, no Node server code) and checks that the game boots and plays.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { root } from './serve.mjs';
const port = 8099, srv = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1', '--directory', join(root, 'dist')], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 900));
const cache = join(process.env.HOME, 'Library/Caches/ms-playwright'); let exe;
for (const d of readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse()) { exe = join(cache, d, 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'); break; }
const browser = await chromium.launch({ executablePath: exe, args: ['--use-angle=metal', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage(); const log = []; let reqs = 0;
page.on('response', (r) => { reqs++; if (r.status() >= 400) log.push('HTTP ' + r.status() + ' ' + r.url()); });
page.on('pageerror', (e) => log.push('PAGEERROR ' + e.message));
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && log.push(m.type() + ' ' + m.text().slice(0, 200)));
await page.goto(`http://127.0.0.1:${port}/index.html`);
await page.waitForFunction(() => window.DEADINK, null, { timeout: 60000 });
await page.keyboard.press('Enter'); await page.waitForTimeout(3500);
const st = await page.evaluate(() => { const s = window.DEADINK.state(); return { mode: window.DEADINK.mode, wave: s[9], t: +s[0].toFixed(1) }; });
console.log('requests', reqs, JSON.stringify(st), log.length ? 'PROBLEMS:\n' + log.join('\n') : 'no errors');
await browser.close(); srv.kill(); process.exit(log.length || st.mode !== 'play' ? 1 : 0);
