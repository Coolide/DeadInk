// Opens "how it's built" from the title menu, screenshots the five pages (shots/l*.png) and checks the calm music and the way back.
import { chromium } from 'playwright';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { serve, root } from './serve.mjs';
const { server, base } = await serve();
const cache = join(process.env.HOME, 'Library/Caches/ms-playwright'); let exe;
for (const d of readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse()) { exe = join(cache, d, 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'); break; }
const browser = await chromium.launch({ executablePath: exe, args: ['--use-angle=metal', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', '--disable-audio-output'] });
const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage(); const log = [], fails = [];
page.on('pageerror', (e) => log.push('PAGEERROR ' + e.message));
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && log.push(m.type() + ' ' + m.text().slice(0, 200)));
const ok = (c, msg) => { console.log((c ? '  ok   ' : '  FAIL ') + msg); if (!c) fails.push(msg); };
await page.goto(`${base}/web/game.html`); await page.waitForFunction(() => window.DEADINK, null, { timeout: 60000 }); await page.waitForTimeout(1500);
await page.screenshot({ path: join(root, 'shots', 'l0-title.png') });
// count every sound effect the game asks for: 'all' = requests, 'audible' = requests that are not muted by the quiet flag
await page.evaluate(() => { const s = window.DEADINK.sound, orig = s.play.bind(s); window.__fx = { all: 0, audible: 0 }; s.play = (...a) => { window.__fx.all++; if (!s.quiet) window.__fx.audible++; return orig(...a); }; });
await page.click('[data-learn]'); await page.waitForTimeout(900);
await page.evaluate(() => { window.__fx.all = 0; window.__fx.audible = 0; });
await page.waitForTimeout(600);
const cur = () => page.evaluate(() => { const c = window.DEADINK.sound.cur; return c ? c.track : null; });
for (let i = 0; i < 5; i++) { await page.waitForTimeout(500); await page.screenshot({ path: join(root, 'shots', `l${i + 1}.png`) }); if (i < 4) await page.keyboard.press('ArrowRight'); }
await page.waitForTimeout(1500);
const during = await page.evaluate(() => ({ ...window.__fx }));
ok(during.all === 0, 'no sound effect is requested while the pages are open (' + during.all + ' requests: no shots, hits or deaths)');
ok((await cur()) === 7, 'the calm track (7) plays on the pages, track is ' + await cur());
await page.keyboard.press('Enter'); await page.waitForTimeout(500);
ok(await page.evaluate(() => window.DEADINK.mode) === 'title', 'Enter closes the pages and does not start the game');
await page.waitForTimeout(1600);
await page.evaluate(() => { window.__fx.all = 0; window.__fx.audible = 0; });
await page.waitForTimeout(3500);
const quiet = await page.evaluate(() => ({ ...window.__fx, mode: window.DEADINK.mode }));
ok(quiet.mode === 'title' && quiet.audible === 0, 'the demo behind the title is silent (' + quiet.audible + ' audible of ' + quiet.all + ' effect requests in 3.5 s)');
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
await page.evaluate(() => { window.__fx.all = 0; window.__fx.audible = 0; }); await page.mouse.move(1000, 450); await page.mouse.down(); await page.waitForTimeout(3500); await page.mouse.up();
const played = await page.evaluate(() => ({ ...window.__fx }));
ok(played.audible > 5, 'real play still makes sound: ' + played.audible + ' audible effects in 3.5 s of firing');
ok(log.length === 0, log.length ? log.join(' | ') : 'no console errors');
await browser.close(); server.close(); process.exit(fails.length ? 1 : 0);
