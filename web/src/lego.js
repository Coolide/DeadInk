// The satisfying small sounds (brick clicks, snaps, gulps, dings). Owner: the sfx work package.
// event(...) is called for EVERY event Blood raises, before the normal handler, and its sounds are layered on top of the old ones.
// `ctx` is { sound, f, pan } given once to init(). Keep it cheap: it runs inside the frame loop.
let ctx = null;
export const lego = {
  init(c) { ctx = c; },
  event(t, x, z, a, b, c) { },
  reset() { },
};
