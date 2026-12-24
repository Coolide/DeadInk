# Upstream

- Source: https://github.com/anomalyco/blood, folder `skills/blood`
- Copied from: the Blood toolchain v0.0.20 (`share/skill/`: `SKILL.md`, `references/`, `examples/`)
- Date copied: 2026-12-23
- Licence: MIT, Copyright (c) 2026 Anomaly. `LICENSE` here is the upstream file (fetched from `raw.githubusercontent.com/anomalyco/blood/HEAD/LICENSE`, repo HEAD `719a5d24e0847f1eaa13ffa1684cbdcf8fa12785`). It is byte-identical to the `LICENSE` shipped in the toolchain.
- Status: Blood is pre-alpha. There is no back-compat before 1.0, so the syntax in this skill matches v0.0.20 only.

## Differences from upstream

- Upstream tag `v0.0.20` is commit `aca318dd3399d2e5fd63f1c4ac201eb34419c615`. 19 of the 20 copied files are byte-identical to that tag.
- `SKILL.md` differs in two version stamps (lines 16 and 160): the git tag says `0.0.19`, the toolchain copy says `0.0.20`. This folder keeps the toolchain copy unchanged.
- Not copied: `pkg.sig` and `std.sig` (about 2 MB of symbol indexes) and `.version`. The upstream helper scripts `check-examples`, `gen-errors` and `gen-std-sig` are not part of the toolchain copy.

## Updating

After a toolchain upgrade, copy `SKILL.md`, `references/` and `examples/` again from the new toolchain's `share/skill/` and update the version and date above. Do not edit the copied files by hand.
