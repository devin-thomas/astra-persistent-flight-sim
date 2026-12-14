# FLT-068 | Decide if flying through a cloud warrants ray marching

**Optional study · Proposed.** [Queue](../graphics/README.md#queue) · [Cost and review rules](../graphics/PROOF.md) · [Technique decisions](../graphics/DECISIONS.md)

## What you can see

Cloud interiors expose flat layers; the same volume is wasteful as a distant speck. The costly case is a long, glancing view through dense cover.

## Work

Compare layered sky against a bounded, coarse near-bank volume integrated front-to-back. Reuse the weather field and shadow projection. Clip to scene depth, adapt steps, cap path length and terminate at low transmittance. Test jitter, limited history and sun shafts separately. Include a deterministic no-history control.

**Start in:** [src/view/air.ts](../../src/view/air.ts) · [src/view/scene.ts](../../src/view/scene.ts) · [src/experiments/sculpt.ts](../../src/experiments/sculpt.ts) · [src/engine/quality.ts](../../src/engine/quality.ts)

## Acceptance

- **Image:** A wing enters mist before the horizon disappears and emerges without a hard cut. A shaft follows a real gap, not a radial overlay. Dark edges, grain crawling over the prop, bands and trailing cloud silhouettes fail.
- **Engineering:** Report worst-case pixels, steps, early-out rate, target memory and p95 delta under a low sun. Compare density integral against a high-step reference; run stationary, fast bank, cut, loss, frozen replay and reduced-motion views.
- **Proof:** [S02](../graphics/PROOF.md#s02) · [S06](../graphics/PROOF.md#s06) · [S08](../graphics/PROOF.md#s08) · [S09](../graphics/PROOF.md#s09) · [S10](../graphics/PROOF.md#s10) · [S16](../graphics/PROOF.md#s16) · [S18](../graphics/PROOF.md#s18). Attach the linked before/after views, exact fixture and resource delta. Label missing coverage.

## Fallback or stop condition

Keep layered coverage and matched cloud shadows on both backends. Remove shafts, then temporal accumulation, then the near volume. Never require a 3D texture allocation to enter Living Earth.

## Dependencies

[FLT-042](FLT-042-air-between-ridges.md), [FLT-050](FLT-050-sky-weather.md), [FLT-051](FLT-051-living-weather.md), [FLT-063](FLT-063-all-worlds-review.md)

## Vocabulary in context

- **Lab:** [Denoising](../graphics/game-dev-vocabulary.md?plain=1#L102), [Blue Noise Sampling](../graphics/game-dev-vocabulary.md?plain=1#L106), [Volumetric Fog](../graphics/game-dev-vocabulary.md?plain=1#L193), [God Rays / Light Shafts](../graphics/game-dev-vocabulary.md?plain=1#L195), [Volumetric Clouds](../graphics/game-dev-vocabulary.md?plain=1#L197).
- **Later:** [Froxel Fog](../graphics/game-dev-vocabulary.md?plain=1#L194).

Use the [decision table](../graphics/DECISIONS.md) for the rationale. “No” and “Later” are boundaries, not tasks.

## Human actions

None during development. Use cloud fixtures and original, cleared assets. Physical results belong on the [final device sheet](../HARDWARE.md).
