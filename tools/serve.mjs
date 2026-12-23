// Tiny static server for the web build. Maps /vendor/three to the pinned three.js in node_modules.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = fileURLToPath(new URL('..', import.meta.url));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.woff2': 'font/woff2', '.png': 'image/png', '.wasm': 'application/wasm', '.json': 'application/json' };
const ALIAS = [
  ['/web/vendor/three/addons/', join(root, 'node_modules/three/examples/jsm/')],
  ['/web/vendor/three/', join(root, 'node_modules/three/build/')],
];

export async function serve(port = 0) {
  const server = createServer(async (req, res) => {
    const url = decodeURIComponent(req.url.split('?')[0]);
    let file = null;
    for (const [prefix, dir] of ALIAS) if (url.startsWith(prefix)) { file = join(dir, normalize(url.slice(prefix.length)).replace(/^(\.\.[/\\])+/, '')); break; }
    file ??= join(root, normalize(url).replace(/^(\.\.[/\\])+/, ''));
    try { const body = await readFile(file); res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' }); res.end(body); }
    catch { res.writeHead(404); res.end('not found: ' + url); }
  }).listen(port, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  return { server, base: `http://127.0.0.1:${server.address().port}` };
}
if (import.meta.url === `file://${process.argv[1]}`) { const { base } = await serve(Number(process.env.PORT) || 5173); console.log(base + '/web/'); }
