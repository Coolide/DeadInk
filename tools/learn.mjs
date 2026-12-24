// Opens "how it's built" from the title menu, screenshots the five pages (shots/l*.png) and checks the calm music and the way back.
import { chromium } from 'playwright';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { serve, root } from './serve.mjs';
const { server, base } = await serve();
const cache = join(process.env.HOME, 'Library/Caches/ms-playwright'); let exe;
for (const d of readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse()) { exe = join(cache, d, 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'); break; }
const browser = await chromium.launch({ executablePath: exe, args: ['--use-angle=metal', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage(); const log = [], fails = [];
page.on('pageerror', (e) => log.push('PAGEERROR ' + e.message));
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && log.push(m.type() + ' ' + m.text().slice(0, 200)));
const ok = (c, msg) => { console.log((c ? '  ok   ' : '  FAIL ') + msg); if (!c) fails.push(msg); };
await page.goto(`${base}/web/game.html`); await page.waitForFunction(() => window.DEADINK, null, { timeout: 60000 }); await page.waitForTimeout(1500);
await page.screenshot({ path: join(root, 'shots', 'l0-title.png') });
await page.click('[data-learn]'); await page.waitForTimeout(1500);
const cur = () => page.evaluate(() => { const c = window.DEADINK.sound.cur; return c ? c.track : null; });
for (let i = 0; i < 5; i++) { await page.waitForTimeout(500); await page.screenshot({ path: join(root, 'shots', `l${i + 1}.png`) }); if (i < 4) await page.keyboard.press('ArrowRight'); }
await page.waitForTimeout(1500);
ok((await cur()) === 7, 'the calm track (7) plays on the pages, track is ' + await cur());
await page.keyboard.press('Enter'); await page.waitForTimeout(500);
ok(await page.evaluate(() => window.DEADINK.mode) === 'title', 'Enter closes the pages and does not start the game');
await page.waitForTimeout(1600);
const after = await cur();
ok(after !== 7, 'the calm track is gone after the pages close (current track: ' + after + ')');
await page.keyboard.press('KeyL'); await page.waitForTimeout(800); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
ok(await page.evaluate(() => window.DEADINK.mode) === 'title', 'L opens and Esc closes');
await page.click('[data-learn]'); await page.waitForTimeout(400);
await page.evaluate(() => document.querySelector('a.xhandle') && 0);
ok(await page.evaluate(() => document.querySelector('a.xhandle') === null), 'link is on the last page only');
for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight');
ok(await page.evaluate(() => (document.querySelector('a.xhandle') || {}).href === 'https://x.com/khalidontech'), 'credits page links to https://x.com/khalidontech');
await page.keyboard.press('Escape'); await page.keyboard.press('Enter'); await page.waitForTimeout(800);
ok(await page.evaluate(() => window.DEADINK.mode) === 'play', 'the game still starts after the pages');
ok(log.length === 0, log.length ? log.join(' | ') : 'no console errors');
await browser.close(); server.close(); process.exit(fails.length ? 1 : 0);
