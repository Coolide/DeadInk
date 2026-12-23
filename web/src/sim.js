// Loads the Blood wasm module. The state buffer lives in wasm memory; JS only writes inputs and reads results.
import { STATE_LEN } from './layout.js';
export async function loadBlood(url) {
  const { instance } = await WebAssembly.instantiate(await (await fetch(url)).arrayBuffer(), {});
  const e = instance.exports; e.__wasm_call_ctors?.();
  const ptr = e.blood_alloc(STATE_LEN * 4, 4);
  const view = () => new Float32Array(e.memory.buffer, ptr, STATE_LEN);
  return {
    e, view,
    init(seed) { e.init(ptr, STATE_LEN, seed >>> 0); },
    step(dt) { e.step(ptr, STATE_LEN, dt); },
    // renders a sound effect into wasm memory, returns a copy as Float32Array
    sfx(id, scratch) { const n = e.sfx(id, scratch.ptr, scratch.len); return new Float32Array(e.memory.buffer, scratch.ptr, n).slice(); },
    // interleaved stereo: left, right, left, right
    music(scratch, track = 0) { const n = e.music(scratch.ptr, scratch.len, track); return new Float32Array(e.memory.buffer, scratch.ptr, n * 2).slice(); },
    scratch(len) { return { ptr: e.blood_alloc(len * 4, 4), len }; },
  };
}
