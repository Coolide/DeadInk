// The six playable characters: their names, taglines, voices and looks. Owner: the chars work package (looks and menu), the voice package reads name/voice/line tags.
// The selection is remembered in localStorage ('deadink.char'). Blood only needs the index (header slot H.CHAR) to choose which lines the hero says.
export const PRESETS = [
  { id: 0, key: 'rusty', name: 'RUSTY', tag: 'night-shift pressman', voice: 'Nate (en)', look: null },
  { id: 1, key: 'hank', name: 'HANK', tag: 'the foreman, hard hat and a grudge', voice: 'Hank (en)', look: null },
  { id: 2, key: 'pixie', name: 'PIXIE', tag: 'punk, green mohawk, no manners', voice: 'Pixie (en)', look: null },
  { id: 3, key: 'mortimer', name: 'PROF. MORTIMER', tag: 'mad scientist, mostly mad', voice: 'Mortimer (en)', look: null },
  { id: 4, key: 'vinny', name: 'VINNY', tag: 'slick, gold chain, big mouth', voice: 'Vinny (en)', look: null },
  { id: 5, key: 'gladys', name: 'GLADYS', tag: 'sweet granny, savage aim', voice: 'Loretta (en)', look: null },
];
export const chars = {
  selected: 0,
  load() { try { const v = +localStorage.getItem('deadink.char'); this.selected = v >= 0 && v < PRESETS.length ? v | 0 : 0; } catch { } return this.selected; },
  select(i) { this.selected = ((i % PRESETS.length) + PRESETS.length) % PRESETS.length; try { localStorage.setItem('deadink.char', String(this.selected)); } catch { } return this.selected; },
};
