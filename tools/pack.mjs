// Builds dist/: the game as plain static files, ready for any static web host (GitHub Pages, Netlify, Cloudflare Pages ...).
// Needs web/wasm/deadink.wasm (npm run build:wasm) and node_modules (npm install). No bundler: files are copied as they are.
import { cp, mkdir, rm, copyFile, writeFile, readdir, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { root } from './serve.mjs';
const out = join(root, 'dist'), web = join(root, 'web'), three = join(root, 'node_modules/three');
for (const need of [join(web, 'wasm/deadink.wasm'), join(three, 'build/three.module.js')]) if (!existsSync(need)) { console.error('missing ' + need.replace(root, '') + ' (run npm install and npm run build:wasm)'); process.exit(1); }
await rm(out, { recursive: true, force: true }); await mkdir(join(out, 'vendor/three/addons/utils'), { recursive: true });
await copyFile(join(web, 'game.html'), join(out, 'index.html'));
for (const f of ['icon.svg', 'icon-32.png', 'apple-touch-icon.png', 'icon-512.png']) await copyFile(join(web, f), join(out, f));   // the browser-tab logo (tools/icon.mjs draws it)
for (const d of ['src', 'kit', 'fonts', 'wasm']) await cp(join(web, d), join(out, d), { recursive: true });
if (existsSync(join(web, 'voice'))) await cp(join(web, 'voice'), join(out, 'voice'), { recursive: true });   // the hero voice clips (index.json and the mp3 files); the game also runs without them
await copyFile(join(three, 'build/three.module.js'), join(out, 'vendor/three/three.module.js'));
await copyFile(join(three, 'examples/jsm/utils/BufferGeometryUtils.js'), join(out, 'vendor/three/addons/utils/BufferGeometryUtils.js'));
await copyFile(join(three, 'LICENSE'), join(out, 'vendor/three/LICENSE'));
for (const f of ['LICENSE', 'NOTICE']) if (existsSync(join(root, f))) await copyFile(join(root, f), join(out, f));
await writeFile(join(out, '.nojekyll'), '');
let total = 0, files = 0; const walk = async (d) => { for (const e of await readdir(d, { withFileTypes: true })) { const p = join(d, e.name); if (e.isDirectory()) await walk(p); else { total += (await stat(p)).size; files++; } } }; await walk(out);
console.log(`dist/ ready: ${files} files, ${(total / 1048576).toFixed(2)} MB. Serve it with any static file server, for example: npx serve dist`);
