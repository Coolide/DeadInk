// HUD art for the zombie game: perk shields, gun silhouettes, skulls, the stitched heart. Plain SVG strings, no images.
// Style: PS2-era sticker badges. A dark outline, a flat colour, a bone-white glyph with a hard drop shadow.
const INK = '#05040c', BONE = '#f1eddf';
const polar = (cx, cy, r, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
const burst = (cx, cy, ro, ri, n) => Array.from({ length: n * 2 }, (_, i) => polar(cx, cy, i % 2 ? ri : ro, (i / (n * 2)) * Math.PI * 2 - Math.PI / 2).map((v) => v.toFixed(1)).join(',')).join(' ');
const bullet = (rot, cx, cy, fill, stroke) => `<g transform="rotate(${rot} ${cx} ${cy})"><path d="M${cx} ${cy - 22}q5 6 5 12v22h-10v-22q0-6 5-12z" fill="${fill}" stroke="${stroke}" stroke-width="2.5" stroke-linejoin="round"/><rect x="${cx - 5}" y="${cy + 6}" width="10" height="3" fill="${stroke}"/></g>`;
const reloadArrow = () => { const cx = 32, cy = 30, r = 20, a0 = -0.9, a1 = 3.5, [x0, y0] = polar(cx, cy, r, a0), [x1, y1] = polar(cx, cy, r, a1), tx = -Math.sin(a1), ty = Math.cos(a1), nx = Math.cos(a1), ny = Math.sin(a1); const tip = [x1 + tx * 9, y1 + ty * 9], b1 = [x1 + nx * 7, y1 + ny * 7], b2 = [x1 - nx * 7, y1 - ny * 7];
  return `<path d="M${x0.toFixed(1)} ${y0.toFixed(1)}A${r} ${r} 0 1 1 ${x1.toFixed(1)} ${y1.toFixed(1)}" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round"/><polygon points="${tip.map((v) => v.toFixed(1))} ${b1.map((v) => v.toFixed(1))} ${b2.map((v) => v.toFixed(1))}" fill="currentColor"/>`; };
// the six perks: [shield colour, darker rim, glyph]. Index = perk id (0 fire rate, 1 juggernog, 2 stamina up, 3 quick reload, 4 bandolier, 5 mule kick)
const PERK_ART = [
  ['#b4552a', '#6e2c12', () => `<polygon points="${burst(32, 30, 19, 9, 8)}" fill="#f3d79a"/>${bullet(38, 32, 30, BONE, '#6e2c12')}${bullet(-38, 32, 30, BONE, '#6e2c12')}`],
  ['#c4283c', '#6a0f1e', () => `<path d="M26 8h12v14h14v12H38v14H26V34H12V22h14z" fill="currentColor"/>${bullet(32, 34, 30, '#c4283c', BONE)}`],
  ['#e0a21c', '#7a4c06', () => `<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="5"><path d="M36 20 31 34M35 24l10 4M35 24l-11 2M31 34l10 6-4 9M31 34l-9 7-9-3"/></g><circle cx="38" cy="13" r="5.5" fill="currentColor"/><g fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><ellipse cx="32" cy="52" rx="19" ry="5"/><ellipse cx="32" cy="52" rx="9" ry="2.6"/></g>`],
  ['#3a9a44', '#165c1f', () => `<g fill="currentColor">${reloadArrow()}</g><path d="M25 17h14v21l-2 4H27l-2-4z" fill="currentColor"/><g stroke="#3a9a44" stroke-width="2.2"><path d="M27 23h10M27 28h10M27 33h10"/></g>`],
  // bandolier: three rounds standing in a belt
  ['#1f9a8e', '#0c5a54', () => `${bullet(0, 17, 33, BONE, '#0c5a54')}${bullet(0, 32, 33, BONE, '#0c5a54')}${bullet(0, 47, 33, BONE, '#0c5a54')}<path d="M6 34h52v8H6z" fill="currentColor"/><path d="M6 38h52" stroke="#0c5a54" stroke-width="2"/><g fill="#0c5a54"><circle cx="11" cy="38" r="1.6"/><circle cx="53" cy="38" r="1.6"/></g>`],
  // mule kick: a horseshoe with three gun slots in it
  ['#c0307f', '#6a1244', () => `<path d="M16 12A17 19 0 1 0 48 12" fill="none" stroke="currentColor" stroke-width="8" stroke-linecap="round"/><g fill="#c0307f"><circle cx="12.5" cy="30" r="2"/><circle cx="14.5" cy="40" r="2"/><circle cx="51.5" cy="30" r="2"/><circle cx="49.5" cy="40" r="2"/></g><g fill="currentColor"><rect x="23" y="29" width="5" height="13" rx="1.5"/><rect x="29.5" y="24" width="5" height="18" rx="1.5"/><rect x="36" y="29" width="5" height="13" rx="1.5"/></g>`],
];
const SHIELD = 'M5 5H59V44Q59 48 56 51L32 72 8 51Q5 48 5 44Z';
export const perkBadge = (id, lv, ROMAN, isNew) => { const [c, rim, g] = PERK_ART[id], gl = g();
  return `<div class="perk${isNew ? ' new' : ''}"><svg viewBox="0 0 64 78" width="66" height="80"><path d="${SHIELD}" fill="${INK}" stroke="${INK}" stroke-width="5" stroke-linejoin="round" transform="translate(0 3)" opacity=".5"/><path d="${SHIELD}" fill="${c}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><path d="M9 9H55V43L32 65 9 43Z" fill="none" stroke="${rim}" stroke-width="2.5" opacity=".7"/><path d="M5 5H59V30H5Z" fill="#fff" opacity=".13"/><g transform="translate(1.6 2.2)" style="color:${INK}" opacity=".5">${gl}</g><g style="color:${BONE}">${gl}</g></svg><b>${ROMAN[lv]}</b></div>`; };

// gun silhouettes, barrel to the right, drawn on a 100 x 40 board
const GUN_ART = {
  pistol: '<rect x="14" y="9" width="62" height="12" rx="2"/><rect x="76" y="11" width="9" height="6"/><path d="M16 21h26l-3 17H25z"/><path d="M45 21v7h-7" fill="none" stroke="currentColor" stroke-width="3"/>',
  smg: '<rect x="10" y="12" width="62" height="12" rx="2"/><rect x="72" y="14" width="22" height="6"/><rect x="0" y="14" width="10" height="8"/><path d="M26 24h12l-1 14H24z"/><path d="M48 24h9l2 16h-10z"/>',
  rifle: '<path d="M0 15h22l6-4h46v10H28l-6 6H0z"/><rect x="74" y="13" width="24" height="5"/><rect x="40" y="21" width="9" height="15" rx="1"/><rect x="34" y="5" width="28" height="5" rx="2"/>',
  shotgun: '<path d="M0 14h20l4-3h14v13H24l-4 5H0z"/><rect x="38" y="11" width="60" height="5"/><rect x="38" y="17" width="56" height="5"/><rect x="50" y="24" width="24" height="6" rx="2"/>',
  flamer: '<rect x="2" y="5" width="28" height="28" rx="11"/><rect x="30" y="14" width="44" height="10"/><rect x="74" y="11" width="8" height="16"/><path d="M82 19 95 11 91 19 98 23 82 28z" fill="#ff9a30"/><path d="M36 24h10l-2 13H34z"/>',
  minigun: '<circle cx="30" cy="20" r="14"/><rect x="42" y="9" width="54" height="5"/><rect x="42" y="17" width="54" height="5"/><rect x="42" y="25" width="54" height="5"/><rect x="88" y="6" width="5" height="28"/><path d="M26 32h12l-3 8H24z"/>',
  revolver: '<rect x="20" y="9" width="40" height="13" rx="2"/><circle cx="46" cy="16" r="11"/><rect x="60" y="10" width="34" height="7"/><path d="M12 20h15l-4 18H6z"/><path d="M16 4l8 5-9 3z"/>',
  fist: '<rect x="30" y="8" width="42" height="26" rx="9"/><path d="M26 22h22l3 8-4 6H32q-6-2-6-8z"/><rect x="36" y="33" width="30" height="7" rx="2"/><path d="M43 10v11M53 9v11M63 10v11" fill="none" stroke="#05040c" stroke-width="2"/>',
  raygun: '<ellipse cx="34" cy="17" rx="27" ry="11"/><path d="M8 8l12 4-10 6z"/><rect x="58" y="10" width="7" height="16" rx="2"/><rect x="68" y="12" width="7" height="12" rx="2"/><rect x="75" y="14" width="14" height="8"/><circle cx="92" cy="18" r="6" fill="#7dffa6"/><path d="M24 26h13l-3 12H21z"/>',
};
// `tint` (a CSS colour) paints the silhouette: the Pack-a-Punch level colour of the gun in that slot
export const gunIcon = (name, w = 92, tint = '') => `<svg viewBox="0 0 100 40" width="${w}" height="${w * .4}" style="overflow:visible${tint ? ';color:' + tint : ''}"><g transform="translate(1.6 2.4)" fill="${INK}" opacity=".6" style="color:${INK}">${GUN_ART[name]}</g><g fill="currentColor">${GUN_ART[name]}</g></svg>`;
// Pack-a-Punch: the colour of each level (violet, cyan, gold) and three stars, lit up to the level, with roman numerals up to III
export const PAP_HUD = ['', '#c79bff', '#7fe6ff', '#ffd23a'];
export const PAP_ROMAN = ['', 'I', 'II', 'III'];
export const papStars = (level) => `<svg class="pstars l${level}" viewBox="0 0 54 18" width="54" height="18">${[0, 1, 2].map((i) => `<polygon points="${burst(9 + i * 18, 9.4, 8.2, 3.6, 5)}" fill="${i < level ? PAP_HUD[level] : '#2a2230'}" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>`).join('')}</svg>`;
// the four special bullet types: fire, cryo, arc, blast. Flat sticker glyphs for the ammo pill and the kiosk prompts
export const ELEM = [null,
  { name: 'FIRE', color: '#ff7a24', glyph: '<path d="M16 29C7 28 5 20 10 13c1 4 3 5 4 5 0-6 2-9 4-13 6 4 9 11 7 18-1 4-5 6-9 6z" fill="currentColor"/><path d="M16 28c-4 0-5-4-3-8 1 2 2 2 3 2 0-3 1-4 2-6 3 2 4 6 3 9-1 2-3 3-5 3z" fill="#fff0b0"/>' },
  { name: 'CRYO', color: '#6fd8ff', glyph: '<g stroke="currentColor" stroke-width="3.2" stroke-linecap="round" fill="none"><path d="M16 4v24M5.6 10l20.8 12M5.6 22l20.8-12"/><path d="M12 5l4 3 4-3M12 27l4-3 4 3M4.5 14l5 1 .5-5M27.5 18l-5-1-.5 5M4.5 18l5-1 .5 5M27.5 14l-5 1-.5-5"/></g>' },
  { name: 'ARC', color: '#b98aff', glyph: '<path d="M4 22l7-4-2-3 8-3-2-3 7-4" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="5" cy="23" r="3" fill="currentColor"/><circle cx="27" cy="5" r="3" fill="currentColor"/><path d="M14 26l4-6 3 2 3-5" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" opacity=".8"/>' },
  { name: 'BLAST', color: '#ffc83a', glyph: `<polygon points="${burst(16, 16, 14, 7, 8)}" fill="currentColor"/><polygon points="${burst(16, 16, 8, 4, 6)}" fill="#fff4c0"/>` },
];
export const elemIcon = (type, w = 30) => { const e = ELEM[type]; return e ? `<svg viewBox="0 0 32 32" width="${w}" height="${w}" style="color:${e.color};overflow:visible;filter:drop-shadow(0 2px 0 ${INK})">${e.glyph}</svg>` : ''; };
// scrap metal: a steel gear with a square hole
export const scrapIcon = (w = 34) => `<svg viewBox="0 0 32 32" width="${w}" height="${w}" style="overflow:visible;filter:drop-shadow(0 2px 0 ${INK})"><g fill="#aab4c6" stroke="${INK}" stroke-width="2" stroke-linejoin="round"><polygon points="${burst(16, 16, 14, 10.4, 8)}"/><circle cx="16" cy="16" r="9"/></g><circle cx="16" cy="16" r="9" fill="#7d889c"/><rect x="12" y="12" width="8" height="8" fill="${INK}"/><path d="M8 11a9 9 0 0 1 6-5" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="2" stroke-linecap="round"/></svg>`;

// threat skulls (they replace the wanted stars): lit ones have red eyes
export const skull = () => `<svg class="sk" viewBox="0 0 44 48" width="40" height="44"><path class="bone" d="M22 3C11 3 4 11 4 21c0 6 3 10 7 13v7h6v-4h3v4h4v-4h3v4h6v-7c4-3 7-7 7-13C40 11 33 3 22 3z" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><ellipse class="eye" cx="14.5" cy="22" rx="5" ry="6"/><ellipse class="eye" cx="29.5" cy="22" rx="5" ry="6"/><path d="M22 28l-3 6h6z" fill="${INK}"/><path d="M15 38v-4M22 40v-4M29 38v-4" stroke="${INK}" stroke-width="2"/></svg>`;

// the heart in the health bar: sewn shut
export const heartIcon = () => `<svg id="vheart" viewBox="0 0 48 44" width="52" height="48"><path d="M24 41C9 29 2 21 2 12 2 6 7 2 12 2c5 0 9 3 12 8 3-5 7-8 12-8 5 0 10 4 10 10 0 9-7 17-22 29z" fill="#b01428" stroke="${INK}" stroke-width="4" stroke-linejoin="round" paint-order="stroke"/><path d="M6 11l9 3-3 6 9 2-2 7 7 2" fill="none" stroke="${BONE}" stroke-width="2.2" stroke-linejoin="round" opacity=".85"/><path d="M10 9l4 5M17 13l-4 5M16 24l5-3M25 24l-1 5M22 31l7-1" stroke="${BONE}" stroke-width="2" stroke-linecap="round" opacity=".85"/><path d="M11 8c2-2 5-2 7 1" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="3" stroke-linecap="round"/></svg>`;

// a padlock for a gun slot that Mule Kick has not opened yet
export const lockIcon = (w = 26) => `<svg viewBox="0 0 24 28" width="${w}" height="${w * 28 / 24}" style="overflow:visible"><path d="M6 13V9a6 6 0 0 1 12 0v4" fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round"/><path d="M6 13V9a6 6 0 0 1 12 0v4" fill="none" stroke="#9a948a" stroke-width="3" stroke-linecap="round"/><rect x="2" y="12" width="20" height="14" rx="3" fill="#6a5a3a" stroke="${INK}" stroke-width="2.4"/><rect x="2" y="12" width="20" height="5" rx="3" fill="#fff" opacity=".18"/><circle cx="12" cy="18.5" r="2.4" fill="${INK}"/><rect x="11" y="19" width="2" height="4.5" fill="${INK}"/></svg>`;
export const GUN_KEYS = Object.keys(GUN_ART);
