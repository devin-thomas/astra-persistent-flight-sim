# FLT-047 | Break the yellow outline around each island

**All worlds · Proposed.** [Queue](../graphics/README.md#queue) · [Cost and review rules](../graphics/PROOF.md) · [Technique decisions](../graphics/DECISIONS.md)

## What you can see

A continuous bright fringe outlines steep rock and shallow flats equally. The sea has no trace of where it meets land.

## Work

Derive a stable signed coastal distance or equivalent depth and slope field in cell space. Split exposed headland, sheltered cove, shoal and engineered edge. Advance short, interrupted foam tongues with approach direction and wave phase. Darken wet rock above the waterline; attenuate ripples and glitter by footprint. Use the same shoreline for optical depth, land and foam.

**Start in:** [src/view/scenery.ts](../../src/view/scenery.ts) · [src/engine/world.ts](../../src/engine/world.ts) · [src/view/air.ts](../../src/view/air.ts) · [src/experiments/registry.ts](../../src/experiments/registry.ts)

## Acceptance

- **Image:** Compare a rocky bluff and protected shallows in one pass. Only the exposed side breaks white. The channel remains legible at altitude and Lucid water picks up nearby color without tracing every edge in neon.
- **Engineering:** Inspect shared tile borders and profiles on two seeds. Mask debug must show no foam on inland plateau or deep channel, no gap at the coastline, no drifting wet band after rebase and zero visual displacement of the collision plane. Pause and replay the same phase.
- **Proof:** [S02](../graphics/PROOF.md#s02) · [S05](../graphics/PROOF.md#s05) · [S06](../graphics/PROOF.md#s06) · [S08](../graphics/PROOF.md#s08) · [S09](../graphics/PROOF.md#s09) · [S10](../graphics/PROOF.md#s10). Attach the linked before/after views, exact fixture and resource delta. Label missing coverage.

## Fallback or stop condition

Use a static, broken wetness and foam mask with filtered normals. Remove moving surf before flattening the optical depth. Disable the effect where coarse heights cannot support a shoreline.

## Dependencies

[FLT-040](FLT-040-channel-water.md), [FLT-044](FLT-044-terrain-authority.md), [FLT-045](FLT-045-strata.md)

## Vocabulary in context

- **No:** [RT Caustics](../graphics/game-dev-vocabulary.md?plain=1#L100).
- **Bake:** [Water Caustics](../graphics/game-dev-vocabulary.md?plain=1#L212), [Flow Maps](../graphics/game-dev-vocabulary.md?plain=1#L217).
- **Test:** [Refraction](../graphics/game-dev-vocabulary.md?plain=1#L214).
- **Core:** [Foam](../graphics/game-dev-vocabulary.md?plain=1#L215), [Shoreline Waves](../graphics/game-dev-vocabulary.md?plain=1#L216).

Use the [decision table](../graphics/DECISIONS.md) for the rationale. “No” and “Later” are boundaries, not tasks.

## Human actions

None during development. Use cloud fixtures and original, cleared assets. Physical results belong on the [final device sheet](../HARDWARE.md).
