// The game clock for effects that animate inside draw callbacks (the dying lamp pool, drifting newsprint): game.js writes it once per frame (clockT, which stops while the game is paused),
// so a paused or frozen game freezes them too. Nothing that is drawn should read performance.now(): it keeps running when the game does not.
export const gameClock = { t: 0 };
// a blink that fades instead of snapping: 0..1, soft square wave from sin(phase); `w` is the half width of the fade in sine units (0.3 is about 70 ms at 2.6 Hz)
export const softBlink = (phase, w = .3) => { const u = Math.min(1, Math.max(0, (Math.sin(phase) + w) / (2 * w))); return u * u * (3 - 2 * u); };
