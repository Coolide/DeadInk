// Capture the 3D mockups with Playwright on the real GPU (Metal).
// Usage: node tools/shoot3d.mjs [title play gate cast arsenal]
import { chromium } from 'playwright';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { serve, root } from './serve.mjs';

const shots = { title: '11-title', play: '12-gameplay', gate: '13-zone-unlock', cast: '14-cast', arsenal: '15-arsenal' };
const want = process.argv.slice(2);
const { server, base } = await serve();

// Prefer the full Chromium: it uses the Metal GPU. The headless shell falls back to software GL unless told otherwise.
function exe() {
  const cache = join(process.env.HOME, 'Library/Caches/ms-playwright');
  for (const d of readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse()) {
    const p = join(cache, d, 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing');
    if (existsSync(p)) return p;
  }
  return undefined;
}
const browser = await chromium.launch({ executablePath: exe(), args: ['--use-angle=metal', '--enable-unsafe-swiftshader'] });
for (const [name, file] of Object.entries(shots)) {
  if (want.length && !want.includes(name)) continue;
  const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 })).newPage();
  const log = [];
  page.on('response', (r) => r.status() >= 400 && log.push('HTTP ' + r.status() + ' ' + r.url().replace(base, '')));
  page.on('pageerror', (e) => log.push('PAGEERROR ' + e.message));
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && log.push(m.type() + ' ' + m.text().slice(0, 300)));
  const t0 = Date.now();
  await page.goto(`${base}/web/mock3d.html#${name}`);
  try { await page.waitForSelector('body[data-ready="1"]', { timeout: 60000 }); } catch { log.push('TIMEOUT waiting for scene'); }
  await page.waitForTimeout(400);
  await page.screenshot({ path: join(root, 'mockups', file + '.png') });
  console.log(`${name} -> mockups/${file}.png  (${Date.now() - t0} ms)${log.length ? '\n   ' + log.join('\n   ') : ''}`);
  await page.close();
}
await browser.close(); server.close();
