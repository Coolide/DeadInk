---
description: Start the Dead Ink dev server if it is not running, then open the game in the browser
allowed-tools: Bash(curl *) Bash(npm start) Bash(npm run build:wasm) Bash(open http://localhost:5173/web/game.html)
---
Open Dead Ink in the browser. The game is served at http://localhost:5173/web/game.html by `npm start` (`tools/serve.mjs`, port 5173).

1. Check the server: `curl -s -o /dev/null -w "%{http_code}" http://localhost:5173/web/game.html`. If it prints `200`, skip step 3.
2. Check that `web/wasm/deadink.wasm` exists. It is gitignored, so a fresh clone does not have it. If it is missing, run `npm run build:wasm` and report any error. If `node_modules/` is missing, tell the user to run `npm install` and stop.
3. Start the server as a background command: `npm start`. Wait about 2 seconds, then repeat step 1. If port 5173 is taken by something that is not this server, say so and stop. Do not kill other processes.
4. Run `open http://localhost:5173/web/game.html`.

Tell the user the URL, and that `npm start` keeps running in the background. Controls are in `AGENTS.md` (E buys, keys 1/2/3 or Q switch guns).
