// Shared boot code of the render tools (flicker.mjs, gates.mjs): starts the static server and Chromium, opens the game, enters play and returns small helpers.
import { chromium } from 'playwright';
import { existsSync, readdirSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { serve, root } from './serve.mjs';
export function exe() { const cache = join(process.env.HOME, 'Library/Caches/ms-playwright'); for (const d of readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse()) { const p = join(cache, d, 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'); if (existsSync(p)) return p; } }
export async function boot({ width = 1600, height = 900, query = 'q=1', play = true, init = null, kit = null, armed = true } = {}) {   // armed: put the pistol in slot 1 (DEADINK.arm()); the real start is with fists, `armed: false` plays it
  mkdirSync(join(root, 'shots'), { recursive: true });
  const { server, base } = await serve();
  const browser = await chromium.launch({ executablePath: exe(), args: ['--use-angle=metal', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', '--disable-audio-output'] });
  const page = await (await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 })).newPage();
  const log = []; page.on('pageerror', (e) => log.push('PAGEERROR ' + e.message)); page.on('console', (m) => ['error', 'warning'].includes(m.type()) && log.push(m.type() + ' ' + m.text().slice(0, 300)));
  page.on('response', (r) => r.status() >= 400 && log.push('HTTP ' + r.status() + ' ' + r.url().replace(base, '')));
  if (init) await page.addInitScript(init);
  if (kit) await page.route('**/web/kit/ps2.js', (r) => r.fulfill({ path: kit, contentType: 'text/javascript' }));   // a stand-in for the kit (the "before" numbers of flicker.mjs --kit)
  await page.goto(`${base}/web/game.html?${query}`); await page.waitForFunction(() => window.DEADINK, null, { timeout: 90000 });
  await page.waitForTimeout(800); if (play) { await page.keyboard.press('Enter'); await page.waitForTimeout(1200); if (armed) await page.evaluate(() => window.DEADINK.arm()); }
  const set = (o) => page.evaluate((o) => { const f = window.DEADINK.state(); for (const [k, v] of Object.entries(o)) f[+k] = v; }, o);
  const kill = () => page.evaluate(() => { const f = window.DEADINK.state(); for (let i = 0; i < 100; i++) f[128 + i * 20] = 0; f[11] = 0; f[10] = 0; });
  // an undisturbed hero: cannot die, no waves, no wave timer, every coin; z = number of open zones
  const calm = (z = 6) => set({ 12: z, 5: 100000, 35: 100000, 24: 99999, 9: 1, 7: 99999, 40: 0, 41: 0 });
  const goto = async (x, z, wait = 1500) => { await set({ 1: x, 2: z, 3: 0, 4: 0, 5: 100000 }); await page.waitForTimeout(wait); };
  const shot = (name, clip) => page.screenshot({ path: join(root, 'shots', name), ...(clip ? { clip } : {}) });
  const done = async (code) => { await browser.close(); server.close(); process.exit(code); };
  return { page, log, set, kill, calm, goto, shot, done, base, root };
}
