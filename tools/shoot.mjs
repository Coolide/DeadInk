// Capture the mockup frames with Playwright.
// Usage: node tools/shoot.mjs [frame ...]   (default: all)
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const MIME = { '.html': 'text/html', '.woff2': 'font/woff2', '.js': 'text/javascript', '.png': 'image/png' };

const server = createServer(async (req, res) => {
  const p = normalize(decodeURIComponent(req.url.split('?')[0])).replace(/^(\.\.[/\\])+/, '');
  try {
    const body = await readFile(join(root, p));
    res.writeHead(200, { 'content-type': MIME[extname(p)] ?? 'application/octet-stream' });
    res.end(body);
  } catch { res.writeHead(404); res.end('not found'); }
}).listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const base = `http://127.0.0.1:${server.address().port}`;

const frames = {
  title: { file: '01-title.png', scale: 1 },
  play: { file: '02-gameplay-16x9.png', scale: 1 },
  video: { file: '03-short-9x16.png', scale: 2 },
  roster: { file: '04-cast.png', scale: 1 },
};
const want = process.argv.slice(2);
// Playwright may want a newer Chromium build than the cache holds. Fall back to the newest cached one.
async function launch() {
  try { return await chromium.launch(); } catch (e) {
    const { readdirSync, existsSync } = await import('node:fs');
    const cache = join(process.env.HOME, 'Library/Caches/ms-playwright');
    const dirs = readdirSync(cache).filter((d) => d.startsWith('chromium_headless_shell-')).sort().reverse();
    for (const d of dirs) {
      const exe = join(cache, d, 'chrome-headless-shell-mac-arm64/chrome-headless-shell');
      if (existsSync(exe)) { console.log(`(using cached ${d})`); return chromium.launch({ executablePath: exe }); }
    }
    throw e;
  }
}
const browser = await launch();
for (const [name, { file, scale }] of Object.entries(frames)) {
  if (want.length && !want.includes(name)) continue;
  const ctx = await browser.newContext({ viewport: { width: 1700, height: 1000 }, deviceScaleFactor: scale });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(`${base}/mockups/mock.html#${name}`);
  await page.waitForSelector('body[data-ready="1"]');
  await page.waitForTimeout(250);
  await page.locator('#stage').screenshot({ path: join(root, 'mockups', file) });
  console.log(`${name} -> mockups/${file}${errors.length ? '  ERRORS: ' + errors.join(' | ') : ''}`);
  await ctx.close();
}
await browser.close();
server.close();
