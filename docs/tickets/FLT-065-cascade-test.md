# FLT-065 | Find the last useful shadow metre

**Optional study · Proposed.** [Queue](../graphics/README.md#queue) · [Cost and review rules](../graphics/PROOF.md) · [Technique decisions](../graphics/DECISIONS.md)

## What you can see

A single near map may lose the tower’s shadow too early. Extending one frustum wastes precision near the tyres; larger maps can cost more than the difference is worth.

## Work

Compare one fitted directional map with two and then three stabilized cascades. Quantize movement in light space, overlap and blend splits, tune normal offsets per texel and cull distant casters. Test contact-hardening filtering only as a second isolated variable after ordinary PCF.

**Start in:** [src/view/scene.ts](../../src/view/scene.ts) · [src/view/render.ts](../../src/view/render.ts) · [src/view/air.ts](../../src/view/air.ts) · [src/view/scenery.ts](../../src/view/scenery.ts)

## Acceptance

- **Image:** The shadow of a tower survives the crossing between bands and the wing edge stays stable in a slow orbit. Softening increases plausibly with separation. No bright seams, striping, drifting edges or detached wheel shadow.
- **Engineering:** Plot shadow error at the two split crossings, texel footprint, draw count, target bytes and p95 cost. Compare the exact split frames forward and backward on both backends and under a low sun. Reject a visible split in any accepted camera.
- **Proof:** [S03](../graphics/PROOF.md#s03) · [S04](../graphics/PROOF.md#s04) · [S05](../graphics/PROOF.md#s05) · [S07](../graphics/PROOF.md#s07) · [S08](../graphics/PROOF.md#s08) · [S10](../graphics/PROOF.md#s10) · [S16](../graphics/PROOF.md#s16). Attach the linked before/after views, exact fixture and resource delta. Label missing coverage.

## Fallback or stop condition

Retain the single near map or terrain-clipped proxy. Drop extra softness first and additional cascades second. Virtual shadow pages and mandatory ray tracing are not fallback strategies.

## Dependencies

[FLT-039](FLT-039-grounded-shadow.md), [FLT-048](FLT-048-northpoint.md), [FLT-050](FLT-050-sky-weather.md), [FLT-063](FLT-063-all-worlds-review.md)

## Vocabulary in context

- **Lab:** [Cascaded Shadow Maps (CSM)](../graphics/game-dev-vocabulary.md?plain=1#L51), [Cascade Blending](../graphics/game-dev-vocabulary.md?plain=1#L52), [PCSS (Percentage-Closer Soft Shadows)](../graphics/game-dev-vocabulary.md?plain=1#L55).
- **Idea:** [Virtual Shadow Maps](../graphics/game-dev-vocabulary.md?plain=1#L53).
- **Later:** [Distance Field Shadows](../graphics/game-dev-vocabulary.md?plain=1#L58).
- **Bake:** [Ray-Traced Shadows](../graphics/game-dev-vocabulary.md?plain=1#L60), [RT Shadows](../graphics/game-dev-vocabulary.md?plain=1#L98).

Use the [decision table](../graphics/DECISIONS.md) for the rationale. “No” and “Later” are boundaries, not tasks.

## Human actions

None during development. Use cloud fixtures and original, cleared assets. Physical results belong on the [final device sheet](../HARDWARE.md).
