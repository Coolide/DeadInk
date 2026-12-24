---
paths:
  - "web/src/{world,props,items,actors}.js"
  - "web/kit/**"
---
# The look: PS2 kit plus low-poly

The game looks like a 2001 to 2005 console game on a TV, with a PS1/N64-style low-poly layer on top. The kit is `web/kit/ps2.js`, taken from artemnovitckii/claude-animation-skills (MIT; see `.claude/skills/ps2/UPSTREAM.md`).

## Rules of the look
- Render small and scale up by a whole number with nearest-neighbour filtering. Never scale by a fraction.
- Snap vertices to the render grid (`uSnap` in the kit), and dither to 15 bits.
- Textures are painted in code (`tex`, `rect`, `speckle`, `grime`, `shade`, `blot`, `words`), then squeezed to at most `cap` pixels (default 96) and drawn with nearest filtering. `soft: true` is only for glows and soft shadows. No image files.
- Models are chamfered boxes and lofts, never bare rectangles: `bevel` in `props.js`, then small hardware on top, as on the police car (`car` in the kit).
- Light is per vertex (2 m x 2 m patches), fog is thick, the ground is wet and mirrors the neon.
- Captions are yellow with a thin black outline. HUD art is in `web/src/hud.js`: perk shields, gun silhouettes, skull threat row (no wanted stars), sewn heart and health gauge. There is no radar. The wave counter uses Butcherman. The About pages use `web/src/sketch.js` and the Jersey 10 font.
- Bold shapes and big letters, because the render is small.

## Props must be solid
- Every prop the hero can bump into needs a collider in `web/src/world.js`: `col(x, z, hx, hz, rot)`. `hz = -1` makes a circle of radius `hx`. Match the collider to the model's footprint.
- Only cones are decoration without a collider. Stacked crates collide at the bottom crate only.
- The cap is 48 colliders (`CN` in `layout.js`). More are dropped silently.
- The dead find their way round colliders with a flow field on a 1 m grid (one map for small walkers, one for big ones). Very narrow gaps between props may leave them stuck.
- After adding or moving a prop run `node tools/props.mjs` (the hero stops where the model ends), then `node tools/stuck.mjs` (the dead reach the hero).

## Editing the kit
- Change `web/kit/ps2.js` only at places marked `DEADINK`. Keep the attribution header at the top of the file.
