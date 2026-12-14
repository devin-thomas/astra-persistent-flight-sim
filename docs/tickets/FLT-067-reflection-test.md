# FLT-067 | Choose where reflections earn a second pass

**Optional study · Proposed.** [Queue](../graphics/README.md#queue) · [Cost and review rules](../graphics/PROOF.md) · [Technique decisions](../graphics/DECISIONS.md)

## What you can see

Reflected cliffs could strengthen low flight. Full-resolution planar views double scene work, and screen rays cannot find a cliff outside the frame.

## Work

Compare the already filtered sky and local capture to one culled, clipped, reduced-resolution planar view near shore and a separate roughness-limited SSR variant. Weight by thickness confidence, angle and validity; fall back to the same environment at misses. Exclude HUD, recursive water, ghost indicators and the pilot camera interior.

**Start in:** [src/view/scenery.ts](../../src/view/scenery.ts) · [src/view/render.ts](../../src/view/render.ts) · [src/view/scene.ts](../../src/view/scene.ts) · [src/view/model.ts](../../src/view/model.ts)

## Acceptance

- **Image:** Bank past the cliff until it exits the frame. Reflections meet the coast at the right height and fade without black wedges. Wet tarmac reflects nearby forms, not a duplicated rectangle of sky over the runway.
- **Engineering:** Record a reference mirror fixture, reflection-only views, edge hit/miss mask, additional passes and peak bytes. Compare sea and ramp at grazing angles, high altitude, rebase and low sun. Reject inverted clipping or a discontinuity at the confidence cutoff.
- **Proof:** [S02](../graphics/PROOF.md#s02) · [S03](../graphics/PROOF.md#s03) · [S05](../graphics/PROOF.md#s05) · [S06](../graphics/PROOF.md#s06) · [S08](../graphics/PROOF.md#s08) · [S10](../graphics/PROOF.md#s10) · [S11](../graphics/PROOF.md#s11). Attach the linked before/after views, exact fixture and resource delta. Label missing coverage.

## Fallback or stop condition

Pick at most one incremental path per surface. If neither clearly wins, retain sky and bounded probes. Skip costly captures at altitude. A failed screen ray must never replace an offscreen object with black.

## Dependencies

[FLT-040](FLT-040-channel-water.md), [FLT-047](FLT-047-wet-edge.md), [FLT-051](FLT-051-living-weather.md), [FLT-063](FLT-063-all-worlds-review.md)

## Vocabulary in context

- **Lab:** [Screen-Space Reflections (SSR)](../graphics/game-dev-vocabulary.md?plain=1#L76), [Planar Reflections](../graphics/game-dev-vocabulary.md?plain=1#L81).
- **Later:** [Hi-Z SSR](../graphics/game-dev-vocabulary.md?plain=1#L77), [Stochastic SSR](../graphics/game-dev-vocabulary.md?plain=1#L84).
- **Bake:** [Ray-Traced Reflections](../graphics/game-dev-vocabulary.md?plain=1#L82), [RT Reflections](../graphics/game-dev-vocabulary.md?plain=1#L97).
- **Idea:** [Hybrid Reflections (SSR + RT Fallback)](../graphics/game-dev-vocabulary.md?plain=1#L83).

Use the [decision table](../graphics/DECISIONS.md) for the rationale. “No” and “Later” are boundaries, not tasks.

## Human actions

None during development. Use cloud fixtures and original, cleared assets. Physical results belong on the [final device sheet](../HARDWARE.md).
