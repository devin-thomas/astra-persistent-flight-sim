# FLT-071 | Keep optional optics behind the Director’s lens

**Optional study · Proposed.** [Queue](../graphics/README.md#queue) · [Cost and review rules](../graphics/PROOF.md) · [Technique decisions](../graphics/DECISIONS.md)

## What you can see

An artificial rack focus can make a full-scale runway look like a tabletop. Selective photographic cues belong to an authored shot, not every flight.

## Work

Test a fixed exposure reference against slow bounded eye adaptation and separately one restrained highlight bloom, one finite shutter treatment and one close-subject depth-of-field shot. Document sensor assumptions and focus distance. Never default these to pilot cameras. Store nondefault parameters in a versioned presentation recipe with exact seek reset and reduced-motion overrides. As separate optional controls, isolate a thin-film accent on one Lucid panel or localized heat distortion behind an active jet; reject either if it alters the flight HUD or reads as a global filter.

**Start in:** [src/experiments/director.ts](../../src/experiments/director.ts) · [src/view/scene.ts](../../src/view/scene.ts) · [src/view/render.ts](../../src/view/render.ts) · [src/app/runtime.ts](../../src/app/runtime.ts) · [src/engine/archive.ts](../../src/engine/archive.ts)

## Acceptance

- **Image:** Only bright physical emitters spread into adjacent pixels. A field-length shot remains in focus. A fast fan suggests motion while a parked tyre stays crisp. No automatic flash, focus jump, miniature skyline or smeared labels when switching seats.
- **Engineering:** Compare each lens switch alone on identical frames and run exposure step, pause, reset and hard cuts. Verify no effect enters HUD, cockpit or remote output without the same explicit recipe. Read older tracks unmodified. Bound glare radius and clipped area against neutral plates.
- **Proof:** [S01](../graphics/PROOF.md#s01) · [S02](../graphics/PROOF.md#s02) · [S04](../graphics/PROOF.md#s04) · [S08](../graphics/PROOF.md#s08) · [S09](../graphics/PROOF.md#s09) · [S10](../graphics/PROOF.md#s10) · [S11](../graphics/PROOF.md#s11) · [S12](../graphics/PROOF.md#s12). Attach the linked before/after views, exact fixture and resource delta. Label missing coverage.

## Fallback or stop condition

Keep fixed exposure, sharp frames and a cheap procedural prop disc. If an effect has no named visual cue or fails a motion-sensitive check, leave it out. No blanket flare, chromatic split, grain or shake.

## Dependencies

[FLT-035](FLT-035-light-output.md), [FLT-053](FLT-053-response.md), [FLT-058](FLT-058-camera-continuity.md), [FLT-063](FLT-063-all-worlds-review.md)

## Vocabulary in context

- **Lab:** [Thin-Film Iridescence](../graphics/game-dev-vocabulary.md?plain=1#L129), [Heat Shimmer](../graphics/game-dev-vocabulary.md?plain=1#L206), [Auto-Exposure / Eye Adaptation](../graphics/game-dev-vocabulary.md?plain=1#L251), [Bloom](../graphics/game-dev-vocabulary.md?plain=1#L254), [Depth of Field (DoF)](../graphics/game-dev-vocabulary.md?plain=1#L257), [Motion Blur](../graphics/game-dev-vocabulary.md?plain=1#L259).
- **Later:** [Local Exposure](../graphics/game-dev-vocabulary.md?plain=1#L253), [Lens Distortion](../graphics/game-dev-vocabulary.md?plain=1#L264).
- **No:** [Lens Flare](../graphics/game-dev-vocabulary.md?plain=1#L255), [Anamorphic Flare](../graphics/game-dev-vocabulary.md?plain=1#L256), [Chromatic Aberration](../graphics/game-dev-vocabulary.md?plain=1#L261), [Vignette](../graphics/game-dev-vocabulary.md?plain=1#L262), [Film Grain](../graphics/game-dev-vocabulary.md?plain=1#L263).
- **Idea:** [Bokeh](../graphics/game-dev-vocabulary.md?plain=1#L258).

Use the [decision table](../graphics/DECISIONS.md) for the rationale. “No” and “Later” are boundaries, not tasks.

## Human actions

None during development. Use cloud fixtures and original, cleared assets. Physical results belong on the [final device sheet](../HARDWARE.md).
