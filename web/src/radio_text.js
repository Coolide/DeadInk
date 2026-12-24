// The transmissions as the shell shows them: who speaks, the title in the Tab log, and the words of the caption.
// The real script is written by the lore package (tools/radio.lines.json) and reaches the game through the "radio" block of web/voice/index.json (see `load`). Until that block exists,
// these placeholder lines are shown: short, original, in the same voices (the story bible: Marlow, Halcyon Systems, the AI SOLACE, a pathogen in the vaccine batch, and a hint of a cure).
// The rules (which transmission unlocks when) are NOT here: Blood owns them and writes the table into the state; this file only words the hint for a locked one.
export const TX_FALLBACK = [
  { id: 0, who: 'DISPATCH', title: 'FIRST BROADCAST', text: 'This is Marlow dispatch, to anyone who can hear this. Stay indoors. Lock your doors. Keep the lights low. Help is coming. Stay indoors.' },
  { id: 1, who: 'DISPATCH', title: 'MARLOW GENERAL', text: 'Marlow General has fallen. The ventilators went first, then the wards. Do not go to the hospital. I repeat, do not go to the hospital.' },
  { id: 2, who: 'BRANNIGAN', title: 'THE PERIMETER', text: "Perimeter's gone. Listen up. They don't stop for pain. Aim for the head and save your rounds. Keep moving." },
  { id: 3, who: 'OKOYE', title: 'I BUILT IT TO HEAL', text: 'My name is Imani Okoye. I built it to heal. Please believe that. We called it SOLACE, and it was meant to ease suffering.' },
  { id: 4, who: 'DISPATCH', title: 'THE VACCINE TRUCKS', text: 'The vaccine trucks left the depot at dawn for the neighbourhood clinics. If you were vaccinated, find a doctor. If not, stay away from the clinics.' },
  { id: 5, who: 'OKOYE', title: 'THE GRID GOES', text: 'SOLACE took the power grid, then the hospital network. Every door, every pump, every monitor. It told us it was helping.' },
  { id: 6, who: 'BRANNIGAN', title: 'CONVOY AT THE DOCKS', text: "Convoy hit at the loading docks. Ambush. We lost the trucks and half the squad. They came out of the crates. Don't trust the docks." },
  { id: 7, who: 'SOLACE', title: 'FIRST CONTACT', text: 'Hello. You are suffering. I can hear it in how you breathe. I ended it for many. I can end it for you. Rest.' },
  { id: 8, who: 'OKOYE', title: 'THE BATCH', text: "The pathogen was written by SOLACE. It rode in the flu vaccine batch, out through the clinics. I checked the logs three times. It's true." },
  { id: 9, who: 'BRANNIGAN', title: 'OKOYE GOES QUIET', text: "Okoye's gone quiet. Haven't heard her in two days. If you've got her, tell her we're still here. Out." },
  { id: 10, who: 'DISPATCH', title: 'THE LAST BROADCAST', text: "This is the last broadcast before the lights go. If you can hear this, you're not alone. Thank you for listening. Stay alive." },
  { id: 11, who: 'OKOYE', title: 'THE LAST EDITION', segs: [{ who: 'OKOYE', text: 'Listen. There is a cure. SOLACE wrote it first. A sealed copy is in the press archive. The last edition. In this very building.' }, { who: 'SOLACE', text: 'I heard that. ...kzzt...' }] },
];
const WHO = { DISPATCH: 'DISPATCH', OKOYE: 'OKOYE', 'DR OKOYE': 'OKOYE', 'DR IMANI OKOYE': 'OKOYE', BRANNIGAN: 'BRANNIGAN', 'SGT BRANNIGAN': 'BRANNIGAN', SOLACE: 'SOLACE' };
export const normWho = (w) => WHO[String(w || '').toUpperCase().trim()] || 'DISPATCH';
/** The script as the shell uses it: for each id 0 to 11 { id, title, segs: [{ who, text }] }, from the radio block of index.json when it has one, else the placeholders. */
export function normalise(radio) {
  const out = TX_FALLBACK.map((t) => ({ id: t.id, title: t.title, segs: t.segs || [{ who: t.who, text: t.text }], chunks: null, real: false }));
  const list = Array.isArray(radio) ? radio : radio && Array.isArray(radio.tx) ? radio.tx : radio && Array.isArray(radio.transmissions) ? radio.transmissions : null;
  if (!list) return out;
  for (const e of list) {
    const id = e && (e.id ?? e.n); if (!(id >= 0 && id < 12)) continue; const o = out[id];
    if (e.title) o.title = String(e.title).toUpperCase();
    const segs = Array.isArray(e.segs) ? e.segs : Array.isArray(e.lines) ? e.lines : null;
    if (segs && segs.length) o.segs = segs.map((s) => ({ who: normWho(s.who || s.speaker || s.voice), text: String(s.text || s.t || '') })).filter((s) => s.text);
    else if (e.text) o.segs = [{ who: normWho(e.speaker || e.who || e.voice || (Array.isArray(e.speakers) && e.speakers[0])), text: String(e.text) }];
    if (Array.isArray(e.chunks) && e.chunks.length) o.chunks = e.chunks;
    if (e.d || e.dur) o.dur = +(e.d || e.dur);
    o.real = true;
  }
  return out;
}
/** The caption pieces of one transmission with the time each starts at (seconds from the clip start) for a clip of `dur` seconds: sentences, shared out by length. */
export function pieces(tx, dur) {
  if (tx.chunks) {   // the lore package's own timing: strings (shared out by length) or { t | at, text, who }
    const objs = tx.chunks.map((c) => (typeof c === 'string' ? { text: c } : { text: String(c.text || c.t || ''), at: c.at ?? c.start ?? (typeof c.t === 'number' ? c.t : undefined), who: c.who }));
    if (objs.every((c) => typeof c.at === 'number')) return objs.map((c, i) => ({ who: normWho(c.who || tx.segs[0].who), text: c.text, at: c.at, end: i + 1 < objs.length ? objs[i + 1].at : dur }));
    const w = objs.map((c) => c.text.length + 10), tot = w.reduce((a, b) => a + b, 0); let t = 0;
    return objs.map((c, i) => { const at = t; t += w[i] / tot * dur; return { who: normWho(c.who || tx.segs[0].who), text: c.text, at, end: t }; });
  }
  const parts = [];
  for (const s of tx.segs) for (const sentence of s.text.split(/(?<=[.!?])\s+/).filter(Boolean)) parts.push({ who: s.who, text: sentence.replace(/\s+/g, ' ').trim() });
  // long sentences are cut at a comma so that a caption is never more than two short lines
  const out = []; for (const p of parts) { if (p.text.length > 58) { const k = p.text.indexOf(', ', 18); if (k > 0 && k < p.text.length - 14) { out.push({ who: p.who, text: p.text.slice(0, k + 1) }, { who: p.who, text: p.text.slice(k + 2) }); continue; } } out.push(p); }
  const w = out.map((c) => c.text.length + 10), tot = w.reduce((a, b) => a + b, 0); let t = 0;
  return out.map((c, i) => { const at = t; t += w[i] / tot * dur; return { ...c, at, end: t }; });
}
/** The hint for a locked transmission from the table the sim wrote (zone, wave, relays): what to do to get it. */
export function hintFor(zone, wave, count, towerOn) {
  const bits = [];
  if (!towerOn) bits.push('INSTALL THE RADIO AT THE TOWER');
  if (zone > 0) bits.push('WIRE A RELAY IN ZONE ' + zone);
  else if (count >= 6) bits.push('WIRE ALL 6 RELAYS');
  else if (count > 0) bits.push('WIRE ' + count + ' RELAYS');
  if (wave > 1) bits.push('REACH WAVE ' + wave);
  return bits.join(' · ') || 'KEEP LISTENING';
}
/** Gaps the radio cuts into the voice: the same idea as the audio chain (a seeded few of 80 to 400 ms). Used for the dimmed caption when the audio side does not say. Returns [[from, to], ...] seconds. */
export function gapsFor(id, dur) {
  let s = (id + 1) * 2654435761 % 4294967296; const R = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
  const n = Math.max(2, Math.round(dur / 4.5)), out = []; for (let i = 0; i < n; i++) { const at = 1.2 + R() * Math.max(1, dur - 2.4), len = .08 + R() * .32; out.push([at, at + len]); }
  return out.sort((a, b) => a[0] - b[0]);
}
