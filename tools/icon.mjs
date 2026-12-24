// Draws the browser-tab logo: a 16x16 pixel skull with dripping ink, in the game's gold, bone and blood colours.
// Writes web/icon.svg (crisp pixels, any size) and the PNGs that older browsers and phones ask for (rendered in Chromium from the SVG).
// Run `node tools/icon.mjs` after changing the map below. The files are committed; pack.mjs copies them.
import { writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { join } from 'node:path';
import { root } from './serve.mjs';
import { exe } from './render-lib.mjs';

// one letter per pixel: . night, g gold frame, b bone, B bone shadow, k socket, r ink red, R dark ink, h highlight
const MAP = [
  'gggggggggggggggg',
  'g..............g',
  'g....bbbbbb....g',
  'g...bbbbbbbb...g',
  'g..bbbhhbbbbb..g',
  'g..bbbbbbbbbB..g',
  'g..bkkkbbkkkB..g',
  'g..bkkkbbkkkB..g',
  'g..bbkkbbkkbB..g',
  'g...bbbkkbbB...g',
  'g...bBbbbbBB...g',
  'g....bkbkbk....g',
  'g...rr.rrr.r...g',
  'g...r..rRr.r...g',
  'g...r...R..R...g',
  'gggggggggggggggg',
];
const COL = { '.': '#150b2a', g: '#e8a020', b: '#f1ead2', B: '#b9ad92', k: '#150b2a', r: '#d4161f', R: '#8a0e18', h: '#ffffff' };
let rects = '';
MAP.forEach((row, y) => [...row].forEach((c, x) => { if (c !== '.' || true) rects += `<rect x="${x}" y="${y}" width="1" height="1" fill="${COL[c]}"/>`; }));
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges"><title>Dead Ink</title>${rects}</svg>\n`;
await writeFile(join(root, 'web/icon.svg'), svg);

const browser = await chromium.launch({ executablePath: exe(), args: ['--disable-audio-output'] });
const page = await browser.newPage();
for (const [file, size] of [['icon-32.png', 32], ['apple-touch-icon.png', 180], ['icon-512.png', 512]]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<body style="margin:0;background:#150b2a"><img src="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}" style="width:${size}px;height:${size}px;image-rendering:pixelated;display:block"></body>`);
  await page.screenshot({ path: join(root, 'web', file), clip: { x: 0, y: 0, width: size, height: size } });
}
await browser.close();
console.log('wrote web/icon.svg, icon-32.png, apple-touch-icon.png, icon-512.png');
