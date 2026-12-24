// The hero's voice clips (generated once with a text-to-speech model, kept as small mp3 files under web/voice/). Owner: the voice work package.
// Blood decides when to speak and raises E_QUIP (event 70: x, z, category, line, character); this file plays the clip.
// event(...) returns true for the events it handled. preview(i) plays one line of character i (used by the menu).
let ctx = null;
export const voice = {
  init(c) { ctx = c; },
  event(t, x, z, a, b, c) { return false; },
  preview(i) { },
  reset() { },
};
