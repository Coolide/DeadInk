// The "How it's built" pages on the title menu: five short pages drawn like an Excalidraw board, in a pixel font.
// Numbers on these pages were measured on this repo (see README) or come from the Blood project's own README and site.
import { rng, rect, body, hatch, ellipse, wave, arrow, line, stroke, boxSvg, P } from './sketch.js';
export const LEARN_TITLES = ['the stack', 'patterns', 'on the web', 'blood', 'skills & credits'];
const GOLD = '#ffd23a', BONE = '#f1eddf', DIM = '#bdb2a8', RED = '#ff6a5a', BLUE = '#6aa8ff', GREEN = '#86e04a', AMBER = '#e8a020', PURPLE = '#c79bff';
const FONT = "'Jersey 10',monospace";
const T = (x, y, s, txt, o = {}) => `<text x="${x}" y="${y}" font-size="${Math.round(s * 1.22)}" font-family="${FONT}" font-weight="400" fill="${o.c || BONE}" text-anchor="${o.a || 'start'}"${o.ls ? ` letter-spacing="${o.ls}"` : ''}>${txt}</text>`;
const box = (R, x, y, w, h, c) => `<path d="${body(R, x, y, w, h)}" fill="#160e12" fill-opacity=".94"/>${P(hatch(R, x + 6, y + 6, w - 12, h - 12, 16), c, 1.6, 'opacity=".2"')}${P(rect(R, x, y, w, h), c, 3.4)}`;
const arr = (R, x1, y1, x2, y2, label, lx, ly) => `${P(arrow(R, x1, y1, x2, y2), GOLD, 4)}${label ? T(lx ?? (x1 + x2) / 2, ly ?? y1 + 40, 21, label, { a: 'middle', c: DIM }) : ''}`;
const lines = (x, y, arrT, size = 25, gap = 40, c = BONE) => arrT.map((t, i) => T(x, y + i * gap, size, t, { c })).join('');
const chip = (R, x, y, w, big, small, c = GOLD) => `${box(R, x, y, w, 100, AMBER)}${T(x + w / 2, y + 54, 44, big, { w: 700, a: 'middle', c })}${T(x + w / 2, y + 84, 18, small, { a: 'middle', c: DIM, ls: 2 })}`;

// 1. the stack
const stack = () => { const R = rng(11); return `<svg viewBox="0 0 1600 620" width="1600" height="620">
${box(R, 60, 30, 400, 150, RED)}${T(90, 76, 22, 'BLOOD', { c: RED, ls: 4, w: 700 })}${T(90, 124, 42, 'sim.blood', { w: 700 })}${T(90, 160, 21, 'rules, zombies, guns, bosses', { c: DIM })}
${box(R, 60, 200, 400, 150, RED)}${T(90, 246, 22, 'BLOOD', { c: RED, ls: 4, w: 700 })}${T(90, 294, 42, 'sound.blood', { w: 700 })}${T(90, 330, 21, 'every sound and every song', { c: DIM })}
${arr(R, 466, 190, 576, 190, 'compile')}
${box(R, 580, 105, 230, 170, GOLD)}${T(695, 164, 22, 'WASM', { a: 'middle', c: GOLD, ls: 4, w: 700 })}${T(695, 212, 38, 'deadink', { a: 'middle', w: 700 })}${T(695, 254, 28, '429 KB', { a: 'middle', c: GREEN, w: 700 })}
${arr(R, 816, 190, 916, 190, 'state', 866, 232)}
${box(R, 920, 30, 330, 320, BLUE)}${T(950, 76, 21, 'SHELL · JAVASCRIPT', { c: BLUE, ls: 3, w: 700 })}${T(950, 124, 42, 'three.js', { w: 700 })}${lines(950, 174, ['draws the 3D scene', 'plays the sounds', 'shows the HUD', 'reads mouse and keys'], 23, 40)}
${arr(R, 1256, 190, 1356, 190, 'pixels', 1306, 232)}
${box(R, 1360, 90, 190, 200, GREEN)}${P(rect(R, 1388, 124, 134, 80), BONE, 3.4)}<path d="${body(R, 1394, 130, 122, 68)}" fill="#3a2a4a"/>${P(line(R, 1455, 208, 1455, 232), BONE, 4)}${P(line(R, 1424, 236, 1486, 236), BONE, 4)}${T(1455, 270, 20, 'YOUR SCREEN', { a: 'middle', c: GREEN, w: 700 })}
${P(line(R, 1000, 354, 1000, 398) + line(R, 1000, 398, 695, 398), GOLD, 4)}${P(arrow(R, 695, 398, 695, 284), GOLD, 4)}${T(850, 436, 21, 'mouse and keys go back in', { a: 'middle', c: DIM })}
${chip(R, 60, 476, 360, '0', 'AUDIO FILES')}${chip(R, 450, 476, 360, '0', 'ENGINES OR BUNDLERS')}${chip(R, 840, 476, 360, '60 Hz', 'FIXED STEP')}${chip(R, 1230, 476, 310, '2', 'FILES OF BLOOD')}
${T(800, 612, 24, 'Same seed + same inputs = same game. So Blood can test it with no browser.', { a: 'middle' })}</svg>`; };

// 2. patterns: small sketches, 150 x 116
const icon = (kind, seed) => { const R = rng(seed); let g = '';
  if (kind === 0) g = `${P(rect(R, 28, 8, 94, 34), RED, 3.6)}${P(rect(R, 28, 74, 94, 34), BLUE, 3.6)}${P(arrow(R, 75, 46, 75, 71, 12), GOLD, 4)}`;
  if (kind === 1) g = [30, 56, 40, 64, 26, 50, 44, 34].map((h, i) => P(rect(R, 18 + i * 15, 88 - h, 10, h), i % 2 ? GOLD : AMBER, 3)).join('') + P(line(R, 12, 98, 138, 98), BONE, 3.6);
  if (kind === 2) g = `${P(ellipse(R, 75, 58, 46, 46), BONE, 3.6)}${P(line(R, 75, 58, 75, 26), GOLD, 4.4)}${P(line(R, 75, 58, 100, 74), GOLD, 4.4)}<circle cx="75" cy="58" r="4" fill="${BONE}"/>`;
  if (kind === 3) g = [28, 56, 84].map((p) => P(line(R, 14, p, 136, p) + line(R, p + 22, 8, p + 22, 108), BONE, 1.4, 'opacity=".22"')).join('') + `${P(arrow(R, 16, 18, 86, 52, 14), GOLD, 4)}${P(arrow(R, 16, 100, 86, 66, 14), GOLD, 4)}${P(arrow(R, 136, 20, 108, 48, 12), GOLD, 4)}<path d="${body(R, 88, 50, 18, 18)}" fill="${RED}"/>${P(ellipse(R, 97, 59, 11, 11), RED, 3)}`;
  if (kind === 4) g = [RED, GOLD, GREEN, BLUE].map((c, i) => P(rect(R, 20 + i * 28, 62 - i * 9, 22, 28), c, 3.4)).join('') + P(arrow(R, 14, 104, 134, 104, 14), BONE, 3.6);
  if (kind === 5) g = P(wave(R, 12, 58, 126, 26, 3), GOLD, 4.2) + P(wave(R, 12, 58, 126, 12, 5), RED, 2.6, 'opacity=".8"');
  return `<svg viewBox="0 0 150 116" width="150" height="116">${g}</svg>`; };
const pcard = (i, title, line_, c) => `<div class="pcard skb" data-skb="${c}">${icon(i, 40 + i)}<div class="lh">${title}</div><p>${line_}</p></div>`;
const patterns = () => `<div class="pgrid">${[
  ['thin shell', 'Blood makes every rule. JavaScript only draws and listens.', GOLD],
  ['one state array', 'A flat list of numbers is the whole game. Both sides share the layout.', AMBER],
  ['fixed 60 Hz step', 'The sim ticks at a steady rate. The screen draws as fast as it can.', BLUE],
  ['flow field', 'The dead read a map of distances to you. No path per zombie.', GREEN],
  ['event queue', 'Blood says what happened. The shell turns it into blood, sparks and sound.', RED],
  ['synth, not samples', 'Every sound is maths, rendered once in a background worker.', PURPLE],
].map(([t, l, c], i) => pcard(i, t, l, c)).join('')}</div>`;

// 3. on the web
const web = () => { const R = rng(23); return `<svg viewBox="0 0 1600 620" width="1600" height="620">
${box(R, 60, 60, 300, 190, RED)}${T(210, 112, 21, 'YOUR COMPUTER', { a: 'middle', c: RED, ls: 3, w: 700 })}${T(210, 164, 34, 'npm run pack', { a: 'middle', w: 700 })}${T(210, 208, 20, 'copies the files, no bundler', { a: 'middle', c: DIM })}
${arr(R, 366, 155, 466, 155)}
${box(R, 470, 60, 330, 190, GOLD)}${T(635, 112, 21, 'THE dist/ FOLDER', { a: 'middle', c: GOLD, ls: 3, w: 700 })}${T(635, 168, 58, '4.1 MB', { a: 'middle', c: GREEN, w: 700 })}${T(635, 208, 20, 'plain files, about 150', { a: 'middle', c: DIM })}
${arr(R, 806, 155, 906, 155, 'upload', 856, 196)}
${box(R, 910, 60, 330, 190, BLUE)}${T(1075, 112, 21, 'ANY STATIC HOST', { a: 'middle', c: BLUE, ls: 3, w: 700 })}${T(1075, 158, 28, 'GitHub Pages', { a: 'middle', w: 700 })}${T(1075, 194, 28, 'Netlify · Cloudflare', { a: 'middle', w: 700 })}${T(1075, 232, 17, 'examples, not tested here', { a: 'middle', c: DIM })}
${arr(R, 1246, 155, 1346, 155)}
${box(R, 1350, 60, 200, 190, GREEN)}${T(1450, 112, 21, 'BROWSER', { a: 'middle', c: GREEN, ls: 3, w: 700 })}${T(1450, 158, 24, 'WebAssembly', { a: 'middle', w: 700 })}${T(1450, 192, 24, 'WebGL', { a: 'middle', w: 700 })}${T(1450, 226, 24, 'Web Audio', { a: 'middle', w: 700 })}
${box(R, 60, 306, 740, 250, AMBER)}${T(90, 354, 23, 'WHAT IS INSIDE', { c: GOLD, ls: 4, w: 700 })}${lines(90, 402, ['index.html and the game code (JavaScript)', 'deadink.wasm: the rules, every effect and song, 429 KB', 'voice/: 84 short hero voice lines (mp3)', 'three.js, the one library: 1.3 MB', 'five fonts and their licence texts'], 24, 40)}
${box(R, 840, 306, 700, 250, RED)}${T(870, 354, 23, 'WHAT IT DOES NOT NEED', { c: RED, ls: 4, w: 700 })}${lines(870, 402, ['a server or a database', 'accounts, an API, or any backend', 'a build step for the JavaScript', 'checked: loads from a plain file server'], 24, 40)}
${T(800, 596, 20, 'Tested in Chromium only. Other browsers are not tested.', { a: 'middle', c: DIM })}</svg>`; };

// 4. blood
const mark = (ok, seed) => { const R = rng(seed); return `<svg class="mk" viewBox="0 0 20 20" width="22" height="22">${ok ? P(stroke(R, 2, 11, 8, 17) + stroke(R, 8, 17, 18, 3), GREEN, 3.6) : P(stroke(R, 3, 3, 17, 17) + stroke(R, 17, 3, 3, 17), RED, 3.6)}</svg>`; };
const col = (title, c, ok, items, s) => `<div class="bcol skb" data-skb="${c}"><div class="lh" style="color:${c}">${title}</div>${items.map((t, i) => `<div class="bi">${mark(ok, s + i)}<span>${t}</span></div>`).join('')}</div>`;
const blood = () => `<div class="bwrap">${col('what is cool', GREEN, true, [
  'No garbage collector and no lifetime marks. Ownership is checked when you build.',
  'A function lists the services it needs, so a test can swap in fakes. Our rules run in 140 tests with no browser.',
  'It compiles to WebAssembly. All the rules, every effect and every song here fit in 429 KB.',
  'A re-check after an edit took 0.3 s on this repo.',
  'The compiler is written in Blood, and the repo ships a skill file for AI coding agents.',
], 300)}${col('what hurts', RED, false, [
  'Pre-alpha. Nothing is promised to stay the same before 1.0.',
  'The ownership checker has known gaps. Its makers say so up front.',
  'Very young: the first public release came in December 2026. Outside pull requests are closed.',
  'Launch talk on Hacker News: how much was written by AI, and a 49 MB bootstrap built on private CI.',
  'We hit rough edges too: no .min() on integers, typed locals for arrays, u64 loop counters, and lint still warns.',
], 340)}</div><div class="src">sources: blood-lang.org · github.com/anomalyco/blood · launch coverage on dev.to and innovative-production.jp</div>`;

// 5. skills and credits
const scard = (tag, name, src, use, c) => `<div class="scard skb" data-skb="${c}"><div class="stag skb" data-skb="${c}" data-solid="1">${tag}</div><div><div class="lh">${name}</div><div class="ss">${src}</div><div class="su">${use}</div></div></div>`;
const credits = () => `<div class="cwrap"><div class="cl"><div class="ch">skills used from github</div>
${scard('B', 'blood', 'github.com/anomalyco/blood', 'teaches an AI agent the language · MIT', RED)}
${scard('P', '/ps2', 'github.com/artemnovitckii/claude-animation-skills', 'the HUD, gold title and wet-street look · MIT', BLUE)}
${scard('L', '/low-poly', 'same repo', 'chunky pixels and wobbly vertices · MIT', AMBER)}</div>
<div class="cr"><div class="ch">made by</div><a class="xhandle skb" data-skb="${GOLD}" href="https://x.com/khalidontech" target="_blank" rel="noopener noreferrer"><span class="xlogo skb" data-skb="#ffffff" data-solid="1">X</span>@khalidontech</a><div class="ss" style="margin-top:12px">x.com/khalidontech</div>
<div class="cnote">Open source under the MIT licence.<br>Music and every sound effect are made in Blood.<br>Fonts: Jersey 10, Newsreader, Archivo Black, Inter, Butcherman (OFL).</div></div></div>`;

export const LEARN_PAGES = [stack, patterns, web, blood, credits];
export const learnPage = (i) => LEARN_PAGES[i]();
export const chevron = (d) => { const R = rng(90 + d); return `<svg viewBox="0 0 40 40" width="40" height="40">${P(d < 0 ? stroke(R, 25, 8, 12, 20) + stroke(R, 12, 20, 25, 32) : stroke(R, 15, 8, 28, 20) + stroke(R, 28, 20, 15, 32), BONE, 4.4)}</svg>`; };

// draws the sketched outline behind every box that asks for one (data-skb = its colour), at the size the browser gave it
export function sketchify(root, base = 1) {
  let n = base * 100;
  for (const el of root.querySelectorAll('[data-skb]')) { el.querySelector(':scope > .skbg')?.remove(); const w = el.offsetWidth, h = el.offsetHeight; if (w < 4 || h < 4) continue; el.insertAdjacentHTML('afterbegin', boxSvg(w, h, el.dataset.skb, n++, !!el.dataset.solid)); }
}
