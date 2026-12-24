// Publishes the static build to the gh-pages branch, which GitHub Pages serves at https://<user>.github.io/<repo>/.
// It builds dist/ with tools/pack.mjs, copies it into a temporary git worktree on gh-pages and pushes that branch.
// Your working copy and main are not touched. Run it again after any change you want online: npm run deploy:pages
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync, cpSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { root } from './serve.mjs';
const git = (args, cwd = root, opts = {}) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], ...opts }).trim();
const dirty = git(['status', '--porcelain']);
if (dirty) { console.error('main has uncommitted changes. Commit them first, so what goes online matches a commit:\n' + dirty); process.exit(1); }
execFileSync('node', [join(root, 'tools/pack.mjs')], { cwd: root, stdio: 'inherit' });
const from = git(['rev-parse', '--short', 'HEAD']), dir = mkdtempSync(join(tmpdir(), 'deadink-pages-'));
let hasRemote = false;
try { git(['fetch', '-q', 'origin', 'gh-pages']); hasRemote = true; } catch { /* first deploy: the branch does not exist yet */ }
try {
  if (hasRemote) git(['worktree', 'add', '-q', '-B', 'gh-pages', dir, 'origin/gh-pages']); else git(['worktree', 'add', '-q', '--orphan', '-b', 'gh-pages', dir]);
  for (const f of readdirSync(dir)) if (f !== '.git') rmSync(join(dir, f), { recursive: true, force: true });
  cpSync(join(root, 'dist'), dir, { recursive: true });
  git(['add', '-A'], dir);
  if (!git(['status', '--porcelain'], dir)) console.log('gh-pages already has this exact build. Nothing to deploy.');
  else { git(['commit', '-q', '-m', `Deploy build of main ${from}`], dir); git(['push', '-q', 'origin', 'gh-pages'], dir); console.log(`Pushed gh-pages (build of main ${from}).`); }
} finally { try { git(['worktree', 'remove', '--force', dir]); } catch { /* already gone */ } if (existsSync(dir)) rmSync(dir, { recursive: true, force: true }); git(['worktree', 'prune']); }
const url = git(['remote', 'get-url', 'origin']).match(/[:/]([^/:]+)\/([^/]+?)(\.git)?$/);
if (url) console.log(`Live at https://${url[1].toLowerCase()}.github.io/${url[2]}/ once Pages is switched on (Settings > Pages > Deploy from a branch > gh-pages, / (root)).`);
