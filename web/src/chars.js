// The six playable characters: their names, taglines, voices and looks. Owner: the chars work package (looks and menu), the voice package reads name/voice/line tags.
// The selection is remembered in localStorage ('deadink.char'). Blood only needs the index (header slot H.CHAR) to choose which lines the hero says.
// `look` is plain data. person: options for the kit's person() (body, head size, colours). mood: the face worn in play. moods: the faces prepared (the menu idles use the others).
// accent: the colour of the menu backdrop and sticker. quirk: the small line under the tag on the menu card. The meshes (hats, hair, coats, bags) are built in heroes.js from `key`.
// Everything here is cosmetic: Blood never reads more than the index, so the six play exactly the same.
export const PRESETS = [
  { id: 0, key: 'rusty', name: 'RUSTY', tag: 'night-shift pressman', voice: 'Nate (en)',
    look: { person: { skin: '#d9a07c', hair: '#2a1c18', style: 'cap', cap: '#a8202a', top: '#e8b82a', pants: '#2a3048', head: 1.55, build: 1.12, shades: true, moods: ['grit', 'smug'] }, mood: 'grit', accent: '#9a58f0', quirk: 'tips his cap at the dead' } },
  { id: 1, key: 'hank', name: 'HANK', tag: 'the foreman, hard hat and a grudge', voice: 'Hank (en)',
    look: { person: { skin: '#cf9670', hair: '#4a3020', style: 'bald', top: '#6a7486', pants: '#5a4a36', shoes: '#3a2a1c', head: 1.5, build: 1.34, size: 1.05, stubble: true, moods: ['grit', 'smug'] }, mood: 'grit', accent: '#2a7ae0', quirk: 'has seen worse shifts. not many.' } },
  { id: 2, key: 'pixie', name: 'PIXIE', tag: 'punk, green mohawk, no manners', voice: 'Pixie (en)',
    look: { person: { skin: '#f1cdbb', hair: '#38ff6a', style: 'bald', top: '#16141c', pants: '#7a1424', shoes: '#0e0c12', head: 1.6, build: .88, size: .95, sleeve: 'short', lips: '#5a2a5a', moods: ['grit', 'shock'] }, mood: 'grit', accent: '#2fd460', quirk: 'blows bubbles. then pops them.' } },
  { id: 3, key: 'mortimer', name: 'PROF. MORTIMER', tag: 'mad scientist, mostly mad', voice: 'Mortimer (en)',
    look: { person: { skin: '#ecc3aa', old: true, hair: '#eeeef2', style: 'bald', top: '#f0f0ea', pants: '#3c3e4c', shoes: '#4a3020', head: 1.7, build: .95, glasses: true, frames: '#14121c', lips: '#b86a6a', moods: ['shock', 'smug'] }, mood: 'shock', accent: '#6ae8ff', quirk: 'results may vary. so may he.' } },
  { id: 4, key: 'vinny', name: 'VINNY', tag: 'slick, gold chain, big mouth', voice: 'Vinny (en)',
    look: { person: { skin: '#c98f66', hair: '#1c1418', style: 'bald', top: '#efe8de', pants: '#232838', shoes: '#0e0c12', head: 1.5, build: 1.16, size: 1.02, moods: ['smug', 'grit'] }, mood: 'smug', accent: '#d94a8c', quirk: 'knows a guy. the guy is dead.' } },
  { id: 5, key: 'gladys', name: 'GLADYS', tag: 'sweet granny, savage aim', voice: 'Loretta (en)',
    look: { person: { skin: '#e8bfa4', old: true, hair: '#cfd2dc', style: 'bald', top: '#b79ad8', pants: '#4a5a60', shoes: '#7a5a44', head: 1.5, build: 1.04, size: .9, pearls: true, lips: '#d84a64', moods: ['focus', 'smug'] }, mood: 'focus', accent: '#f09a50', quirk: 'keeps a peppermint for emergencies' } },
];
export const chars = {
  selected: 0,
  load() { try { const v = +localStorage.getItem('deadink.char'); this.selected = v >= 0 && v < PRESETS.length ? v | 0 : 0; } catch { } return this.selected; },
  select(i) { this.selected = ((i % PRESETS.length) + PRESETS.length) % PRESETS.length; try { localStorage.setItem('deadink.char', String(this.selected)); } catch { } return this.selected; },
};
