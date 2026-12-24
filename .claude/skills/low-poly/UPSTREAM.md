# Upstream

- Source: https://github.com/artemnovitckii/claude-animation-skills, file `skills/low-poly/SKILL.md`
  (https://raw.githubusercontent.com/artemnovitckii/claude-animation-skills/main/skills/low-poly/SKILL.md)
- Commit: `e225238a715e5533c0c8f1579eb159a2b849760a` (HEAD of `main` when copied; committed 2026-12-14)
- Date copied: 2026-12-23
- Licence: MIT, Copyright (c) 2026 Artem Novitckii. `LICENSE` here is the upstream file, byte-identical at the commit above.
- `SKILL.md` is byte-identical to the upstream file at that commit.

## Caveat

The SKILL.md is a reference copy of the reel builder skill; the build scripts (`build.py`, `template.html`, `kit/`) are NOT included; Dead Ink only uses the look, ported to `web/kit/ps2.js` and the low-poly rules in `.claude/rules/look.md`.

The "First use" steps inside `SKILL.md` call `kit/setup.sh`, which does not exist here. That is why `.claude/settings.json` sets this skill to `user-invocable-only`: Claude does not load it on its own.
