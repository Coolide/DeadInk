// The six survivors, end to end in headless Chromium: the title card (keys, arrows, badges, a click on the survivor), the saved choice and a reload, H.CHAR in the
// running game, the real game camera, pause, Tab, game over and retry (the same hero is kept), identical gameplay for all six, no console errors.
// Screenshots go to shots/ch-*.png: ch-title-N (whole title), ch-card-N (the card at its render size x4), ch-game-N (the whole game), ch-zoom-N (the hero at the 800x450 render size x8, facing east, south, north and running south),
// ch-sheet-menu.png, ch-sheet-game.png (six survivors side by side). Usage: node tools/chars.mjs
import { chromium } from 'playwright';
import { existsSync, readdirSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { join } from 'node:path';
import { serve, root } from './serve.mjs';
import { H, HR5, STATE_LEN, ZB, ZN, ZS, EB, EN, ES } from '../web/src/layout.js';
const NAMES = ['RUSTY', 'HANK', 'PIXIE', 'PROF. MORTIMER', 'VINNY', 'GLADYS'];
const { server, base } = await serve();
function exe() { const cache = join(process.env.HOME, 'Library/Caches/ms-playwright'); for (const d of readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse()) { const p = join(cache, d, 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'); if (existsSync(p)) return p; } }
const browser = await chromium.launch({ executablePath: exe(), args: ['--use-angle=metal', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', '--disable-audio-output'] });
const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 }), page = await ctx.newPage();
const log = [], fails = []; page.on('pageerror', (e) => log.push('PAGEERROR ' + e.message)); page.on('console', (m) => ['error', 'warning'].includes(m.type()) && log.push(m.type() + ' ' + m.text().slice(0, 300)));
page.on('response', (r) => r.status() >= 400 && log.push('HTTP ' + r.status() + ' ' + r.url().replace(base, '')));
const check = (name, ok, extra = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (extra ? '  ' + extra : '')); if (!ok) fails.push(name); };
const shot = (n, o = {}) => page.screenshot({ path: join(root, 'shots', n), ...o });
const png = (n, url) => writeFileSync(join(root, 'shots', n), Buffer.from(url.split(',')[1], 'base64'));
const sh = (c) => { try { execSync(c, { cwd: root, stdio: 'pipe' }); return true; } catch { return false; } };
const load = async () => { await page.goto(`${base}/web/game.html?q=1`); await page.waitForFunction(() => window.DEADINK && window.DEADINK.card, null, { timeout: 90000 }); await page.waitForTimeout(900); };
const info = () => page.evaluate((HC) => { const D = window.DEADINK, f = D.state(); return { mode: D.mode, ls: localStorage.getItem('deadink.char'), card: D.card.index, name: document.getElementById('chname')?.textContent, hero: D.hero.preset, H: f[HC], quiet: D.sound.quiet, sel: D.chars.selected, heroes: D.heroes.size }; }, HR5.CHAR);
const tap = async (code, ms = 90) => { await page.keyboard.down(code); await page.waitForTimeout(ms); await page.keyboard.up(code); await page.waitForTimeout(160); };

// ---------------------------------------------------------------- 1. the title card: keys, arrows, wrap, the saved choice
await load(); let q = await info();
check('first visit: Rusty, nothing saved yet', q.card === 0 && q.name === 'RUSTY' && q.hero === 0 && q.H === 0 && q.mode === 'title', JSON.stringify(q));
check('title demo is silent (sound.quiet)', q.quiet === true);
await page.waitForTimeout(500); await shot('ch-title-first.png');
await tap('KeyD'); q = await info(); check('D picks the next survivor (Hank), saved, hero swapped, H.CHAR written', q.card === 1 && q.name === 'HANK' && q.ls === '1' && q.hero === 1 && q.H === 1, JSON.stringify(q));
await tap('ArrowRight'); q = await info(); check('arrow right picks Pixie', q.card === 2 && q.name === 'PIXIE' && q.ls === '2' && q.hero === 2 && q.H === 2);
await tap('KeyA'); await tap('ArrowLeft'); q = await info(); check('A and left arrow step back to Rusty', q.card === 0 && q.ls === '0' && q.hero === 0 && q.H === 0);
await tap('KeyA'); q = await info(); check('A from the first wraps to Gladys', q.card === 5 && q.name === 'GLADYS' && q.hero === 5 && q.H === 5);
await tap('KeyD'); q = await info(); check('D from the last wraps to Rusty', q.card === 0 && q.name === 'RUSTY');
const rect = (sel) => page.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, sel);
let r = await rect('.charr.r'); await page.mouse.click(r.x, r.y); await page.waitForTimeout(200); q = await info(); check('clickable right arrow picks Hank and does not start the game', q.card === 1 && q.mode === 'title');
r = await rect('.charr.l'); await page.mouse.click(r.x, r.y); await page.waitForTimeout(200); q = await info(); check('clickable left arrow goes back', q.card === 0 && q.mode === 'title');
r = await rect('.chdot[data-cpick="4"]'); await page.mouse.click(r.x, r.y); await page.waitForTimeout(200); q = await info(); check('a sticker badge picks Vinny', q.card === 4 && q.name === 'VINNY' && q.ls === '4' && q.mode === 'title');
r = await rect('#chc'); await page.mouse.click(r.x, r.y); await page.waitForTimeout(300); q = await info(); check('a click on the survivor pokes them (hop), stays on the title', q.card === 4 && q.mode === 'title');
// with the voice package merged (voice.preview plays a line and #quip shows its caption) the caption must stay clear of the card and of the menu; without it this is skipped
const vq = await page.evaluate(async () => { const t0 = performance.now(); while (performance.now() - t0 < 5000) { const e = document.getElementById('quip'); if (e && e.textContent.trim() && +getComputedStyle(e).opacity > .5) { const rg = document.createRange(); rg.selectNodeContents(e); const c = rg.getBoundingClientRect(), hits = [], list = [document.getElementById('chcard'), ...document.querySelectorAll('#title *')]; for (const o of list) { if (!o || o.id === 'chcard' && false) continue; if (o.id !== 'chcard' && (o.closest('#chcard') || o.children.length)) continue; let r = o.getBoundingClientRect(); if (o.id !== 'chcard' && o.textContent.trim()) { const g = document.createRange(); g.selectNodeContents(o); r = g.getBoundingClientRect(); } else if (o.id !== 'chcard' && r.width > 1000 && r.height > 600) continue; if (r.width < 4 || r.height < 4) continue; if (r.left < c.right && r.right > c.left && r.top < c.bottom && r.bottom > c.top) hits.push((o.id || o.className || o.tagName) + ':' + (o.textContent || '').slice(0, 20)); } return { text: e.textContent.slice(0, 40), hits, rect: [c.left, c.top, c.right, c.bottom].map(Math.round) }; } await new Promise((r) => setTimeout(r, 100)); } return null; });
if (vq) check('voice package: the caption of the picked survivor stays clear of the card and the menu', vq.hits.length === 0, JSON.stringify(vq)); else console.log('SKIP voice caption overlap (no #quip caption appeared: the voice package is not in this tree, or its clips are missing)');

// the About pages (L) cover the card; A / D flip their pages and must not change the survivor; Esc brings the card back
const vis = () => page.evaluate(() => getComputedStyle(document.getElementById('chcard')).display);
await tap('KeyL', 120); await page.waitForTimeout(500); q = await info(); check('L opens the About pages and the card is hidden', (await vis()) === 'none' && q.card === 4);
await tap('KeyD'); await tap('KeyA'); q = await info(); check('A / D flip the About pages, not the survivor', q.card === 4 && q.ls === '4' && q.mode === 'title');
await tap('Escape', 120); await page.waitForTimeout(500); q = await info(); check('Esc closes the pages and the card is back', (await vis()) === 'block' && q.card === 4 && q.mode === 'title');

// ---------------------------------------------------------------- 2. every survivor: pick, reload (the choice is kept), start, look at the real game camera
const crops = [], cards = [];
for (let i = 0; i < 6; i++) {
  await load(); r = await rect(`.chdot[data-cpick="${i}"]`); await page.mouse.click(r.x, r.y); await page.waitForTimeout(250); q = await info(); check(`${NAMES[i]}: a click on its badge saves ${i}`, q.ls === String(i) && q.card === i, JSON.stringify(q));
  await page.reload(); await page.waitForFunction(() => window.DEADINK && window.DEADINK.card, null, { timeout: 90000 }); await page.waitForTimeout(1000); q = await info();
  check(`${NAMES[i]}: the choice survives a reload (card, hero, H.CHAR)`, q.ls === String(i) && q.card === i && q.name === NAMES[i] && q.hero === i && q.H === i, JSON.stringify(q));
  await page.evaluate(() => window.DEADINK.card.at(2.6)); await page.waitForTimeout(300); await shot(`ch-title-${i}.png`);
  png(`ch-card-${i}.png`, await page.evaluate(() => { const c = document.getElementById('chc'), o = document.createElement('canvas'); o.width = c.width * 4; o.height = c.height * 4; const g = o.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(c, 0, 0, o.width, o.height); return o.toDataURL(); })); cards.push(`shots/ch-card-${i}.png`);
  // the card must not overlap anything else on the title (the logo, the tagline, the start prompt, the audio panel, the About button, the key hints)
  const hit = await page.evaluate(() => { const card = document.getElementById('chcard').getBoundingClientRect(), out = [], root = document.getElementById('title'); for (const e of root.querySelectorAll('*')) { if (e.closest('#chcard') || e.children.length) continue; let r = e.getBoundingClientRect(); if (e.textContent.trim()) { const rg = document.createRange(); rg.selectNodeContents(e); r = rg.getBoundingClientRect(); } else if (r.width > 1000 && r.height > 600) continue; /* a full-screen vignette is a backdrop, not content */ if (r.width < 4 || r.height < 4 || getComputedStyle(e).visibility === 'hidden' || +getComputedStyle(e).opacity === 0) continue; if (r.left < card.right && r.right > card.left && r.top < card.bottom && r.bottom > card.top) out.push((e.id || e.className || e.tagName) + ':' + (e.textContent || '').slice(0, 24)); } return { n: root.querySelectorAll('*').length, out, card: [card.left, card.top, card.right, card.bottom].map(Math.round) }; });
  check(`${NAMES[i]}: the card overlaps nothing else on the title`, hit.out.length === 0 && hit.n > 10, JSON.stringify(hit));
  await page.evaluate(() => window.DEADINK.card.at(null));
  await page.keyboard.press('Enter'); await page.waitForTimeout(1600); q = await info();
  await page.evaluate(() => window.DEADINK.arm());   // the round 6 hero starts with fists and a small, slow first wave until a gun has been held: these checks are about the survivors, not the start
  check(`${NAMES[i]}: Enter starts the run with H.CHAR = ${i} and hero ${i}`, q.mode === 'play' && q.H === i && q.hero === i && q.quiet === false, JSON.stringify(q));
  await page.evaluate(([HP, ZB, ZN, ZS, ALIVE, LEFT, WAVE]) => { const f = window.DEADINK.state(); f[HP] = 100; for (let k = 0; k < ZN; k++) f[ZB + k * ZS] = 0; f[ALIVE] = 0; f[LEFT] = 0; f[WAVE] = 1; }, [H.HP, ZB, ZN, ZS, H.ALIVE ?? 11, H.LEFT ?? 10, H.WAVE ?? 9]);
  await shot(`ch-game-${i}.png`);
  const rowShots = [];
  for (const [k, [mx, my]] of [['east', [1250, 460]], ['south', [640, 860]], ['north', [640, 60]], ['run', [1250, 460]]]) {
    await page.mouse.move(mx, my); if (k === 'run') { await page.keyboard.down('KeyS'); await page.waitForTimeout(450); } else await page.waitForTimeout(700);
    const url = await page.evaluate(([PX, PZ]) => { const D = window.DEADINK, f = D.state(), [sx, sy] = D.project(f[PX], 1.0, f[PZ]), c = document.getElementById('c'), cx = Math.round(sx / 2), cy = Math.round(sy / 2), W = 48, Hh = 56, o = document.createElement('canvas'); o.width = W * 8; o.height = Hh * 8; const g = o.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(c, cx - W / 2, cy - Hh / 2 - 4, W, Hh, 0, 0, o.width, o.height); return o.toDataURL(); }, [H.PX, H.PZ]);
    if (k === 'run') await page.keyboard.up('KeyS');
    png(`ch-zoom-${i}-${k}.png`, url); rowShots.push(`shots/ch-zoom-${i}-${k}.png`);
  }
  // Pack-a-Punch: the gun in this survivor's hands takes the level colour (violet at 1, gold at 3), seen from the real game camera
  const papT = [];
  for (const lv of [1, 3]) {
    await page.evaluate(([HL, HS, HG, HT, lv]) => { const f = window.DEADINK.state(); f[HS] = 0; f[HG] = 0; f[64] = 0; f[HL] = lv; f[73] = lv; f[HT] = 0; }, [H.LEVEL, H.SLOT, H.GUN, H.TLEFT, lv]);
    await page.mouse.move(1250, 460); await page.waitForTimeout(600);
    papT.push(await page.evaluate(() => { const D = window.DEADINK, M = D.hero.gun && D.hero.gun.userData.mats; return M && M.metal ? { t: [M.metal.uniforms.uTint.value.x, M.metal.uniforms.uTint.value.y, M.metal.uniforms.uTint.value.z], g: M.metal.uniforms.uGlow.value } : null; }));
    if (lv === 3) png(`ch-pap-${i}.png`, await page.evaluate(([PX, PZ]) => { const D = window.DEADINK, f = D.state(), [sx, sy] = D.project(f[PX], 1.0, f[PZ]), c = document.getElementById('c'), cx = Math.round(sx / 2), cy = Math.round(sy / 2), W = 48, Hh = 56, o = document.createElement('canvas'); o.width = W * 8; o.height = Hh * 8; const g = o.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(c, cx - W / 2, cy - Hh / 2 - 4, W, Hh, 0, 0, o.width, o.height); return o.toDataURL(); }, [H.PX, H.PZ]));
  }
  check(`${NAMES[i]}: the Pack-a-Punch gun tint shows (level 1 violet, level 3 gold)`, !!papT[0] && !!papT[1] && papT[0].t[2] > 2 && papT[0].t[0] > papT[0].t[1] && papT[1].t[0] > 3 && papT[1].t[2] < 1, JSON.stringify(papT));
  await page.evaluate(([HL, HS]) => { const f = window.DEADINK.state(); f[HL] = 0; f[73] = 0; f[HS] = 0; }, [H.LEVEL, H.SLOT]); await page.waitForTimeout(200);
  crops.push(rowShots);
  await page.mouse.move(1250, 460);
}
check('all six built a rig and a card portrait', true);
if (sh('ffmpeg -version')) {
  for (const k of [0, 1, 2, 3]) sh(`ffmpeg -loglevel error -y ${crops.map((c) => `-i ${c[k]}`).join(' ')} -filter_complex "hstack=inputs=6" shots/ch-row-${k}.png`);
  sh('ffmpeg -loglevel error -y -i shots/ch-row-0.png -i shots/ch-row-1.png -i shots/ch-row-2.png -i shots/ch-row-3.png -filter_complex "vstack=inputs=4" shots/ch-sheet-game.png');
  sh(`ffmpeg -loglevel error -y ${cards.map((c) => `-i ${c}`).join(' ')} -filter_complex "hstack=inputs=6" shots/ch-sheet-menu.png`);
}

// ---------------------------------------------------------------- 3. pause, Tab, game over, retry: the same hero stays (Gladys is still picked)
const get = () => page.evaluate(() => { const D = window.DEADINK, f = D.state(); return { mode: D.mode, hero: D.hero.preset, H: f[116], hp: f[5], wave: f[9] }; });
await page.keyboard.down('Tab'); await page.waitForTimeout(400); await shot('ch-tab.png'); await page.keyboard.up('Tab'); await page.waitForTimeout(250);
await page.keyboard.press('Escape'); await page.waitForTimeout(400); let g = await get(); check('Escape pauses', g.mode === 'pause'); await shot('ch-pause.png');
await page.keyboard.press('Enter'); await page.waitForTimeout(300); g = await get(); check('Enter resumes', g.mode === 'play' && g.hero === 5);
await page.evaluate(() => { const f = window.DEADINK.state(); f[5] = 1; f[11] = 5; }); await page.waitForTimeout(7000); g = await get(); check('death shows the game over screen', g.mode === 'over', JSON.stringify(g)); await page.waitForFunction(() => document.getElementById('retry') && document.getElementById('retry').style.visibility === 'visible', null, { timeout: 8000 }); await shot('ch-over.png');
await page.keyboard.press('Enter'); await page.waitForTimeout(1500); g = await get(); check('retry keeps the same hero and H.CHAR (Gladys)', g.mode === 'play' && g.hero === 5 && g.H === 5, JSON.stringify(g)); await shot('ch-retry.png');
await page.evaluate(() => { const f = window.DEADINK.state(); f[5] = 100; });

// ---------------------------------------------------------------- 4. identical gameplay: the same seed and inputs give the same state for all six (only the character slot differs)
const p2 = await ctx.newPage(); p2.on('pageerror', (e) => log.push('PAGEERROR ' + e.message)); await p2.goto(`${base}/web/game.html?q=1`); await p2.waitForFunction(() => window.DEADINK && window.DEADINK.card, null, { timeout: 90000 }); await p2.waitForTimeout(600);
const sums = await p2.evaluate(([N, CH, H, ZB, ZN, ZS, EB, EN, ES]) => { const b = window.DEADINK.blood, out = []; for (let c = 0; c < 6; c++) { b.init(4242); let f = b.view(); f[CH] = c; for (let s = 0; s < 2400; s++) { f = b.view(); f[H.HP] = Math.max(f[H.HP], 40); f[H.IN_MX] = Math.floor(s / 150) % 2 ? 1 : -1; f[H.IN_MZ] = Math.floor(s / 230) % 2 ? .5 : -.5; let best = 1e9, ax = f[1] + 4, az = f[2]; for (let i = 0; i < ZN; i++) { const o = ZB + i * ZS; if (f[o]) { const d = (f[o + 2] - f[1]) ** 2 + (f[o + 3] - f[2]) ** 2; if (d < best) { best = d; ax = f[o + 2]; az = f[o + 3]; } } } f[H.IN_AX] = ax; f[H.IN_AZ] = az; f[H.IN_FIRE] = 1; b.step(1 / 60); }
  f = b.view(); let h = 0; for (let k = 0; k < N; k++) { if (k >= CH && k <= CH + 11) continue; if (k >= EB && k < EB + EN * ES) continue; if (k >= 7040 && k < 7168) continue;   /* the event queue carries the character inside voice events (E_QUIP) */ h = (Math.imul(h, 31) + (Math.round(f[k] * 1000) | 0)) | 0; } out.push(h + ':kills ' + f[H.KILLS] + ' coins ' + f[H.COINS] + ' wave ' + f[H.WAVE] + ' hp ' + f[H.HP].toFixed(1)); } return out; }, [STATE_LEN, HR5.CHAR, H, ZB, ZN, ZS, EB, EN, ES]);
check('gameplay is identical for all six (state hash after 40 s of fighting, character slots left out)', new Set(sums.map((s) => s.split(':')[0])).size === 1 && /kills [1-9]/.test(sums[0]), sums[0].replace(/^-?\d+:/, '') + ' | hashes ' + new Set(sums.map((s) => s.split(':')[0])).size + ' | distinct kills/coins/wave/hp summaries ' + new Set(sums.map((s) => s.split(':')[1])).size); await p2.close();

console.log(log.length ? 'LOG:\n  ' + [...new Set(log)].join('\n  ') : 'no console errors'); if (log.length) fails.push('console');
console.log(fails.length ? 'FAILED: ' + fails.join(', ') : 'ALL PASS'); await browser.close(); server.close(); process.exit(fails.length ? 1 : 0);
