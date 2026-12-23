// Renders the Blood music tracks off the main thread, so the game never stutters while they are made.
import { loadBlood } from './sim.js';
self.onmessage = async ({ data }) => {
  const b = await loadBlood(data.wasm), scratch = b.scratch(4400000);
  for (const t of data.tracks) { const pcm = b.music(scratch, t); self.postMessage({ track: t, pcm }, [pcm.buffer]); }
  self.close();   // all tracks are made: free the worker and its wasm memory (the reverb and mix buffers are about 50 MB)
};
