// Renders Blood music tracks off the main thread, so the game never stutters while they are made. audio.js asks for one track at a time (`tracks: [t]`) a little before it is needed; the
// requests are handled in order. The worker keeps its wasm instance between requests and audio.js closes it (terminate) when it has been idle, which frees the wasm memory (the render
// scratch, the reverb send and the mix buffers are about 60 MB).
import { loadBlood } from './sim.js';
let blood = null, scratch = null, chain = Promise.resolve();
self.onmessage = ({ data }) => {
  chain = chain.then(async () => {
    if (!blood) { blood = await loadBlood(data.wasm); scratch = blood.scratch(4400000); }   // 4.4M floats = 2.2M frames: the longest track (Still Water) is 2.16M
    for (const t of data.tracks) { const pcm = blood.music(scratch, t); self.postMessage({ track: t, pcm }, [pcm.buffer]); }
  }).catch((e) => { setTimeout(() => { throw e; }); });   // surfaces as a worker error, which audio.js answers by rendering on the main thread
};
