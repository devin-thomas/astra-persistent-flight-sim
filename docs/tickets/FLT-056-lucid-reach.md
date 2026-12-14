# FLT-056 | Give Dreamspace physical weight

**All worlds · Proposed.** [Queue](../graphics/README.md#queue) · [Cost and review rules](../graphics/PROOF.md) · [Technique decisions](../graphics/DECISIONS.md)

## What you can see

The turquoise channel becomes purple, and unlit loops repeat without thickness cues. Lucid Reach is a world; Dreamspace is a composable experiment. Neither term is a performance level.

## Work

Shape mineral shelves, fractured translucent-looking edges and sheltered violet water. Give the rings a ribbed outer shell, recessed luminous inner surface and depth-tested fittings, with one motivated reflection or local light cue nearby. Thin the Lorenz field by projected footprint. Keep original gate radius, phase, seed, music response and independent on/off behavior, including in other worlds.

**Start in:** [src/engine/world.ts](../../src/engine/world.ts) · [src/experiments/fields.ts](../../src/experiments/fields.ts) · [src/experiments/sculpt.ts](../../src/experiments/sculpt.ts) · [src/view/scenery.ts](../../src/view/scenery.ts) · [src/view/air.ts](../../src/view/air.ts) · [src/experiments/registry.ts](../../src/experiments/registry.ts)

## Acceptance

- **Image:** From a distance the ring casts a readable silhouette against cloud. On passage the inner core reveals thickness, occludes properly and fades into haze in the distance. Paint and tyres still read as real materials under a violet sky. Guidance remains a separate symbol.
- **Engineering:** Render a 2 × 2 control: Cobalt and Lucid, each with Dreamspace on and off; repeat seed 714 and an alternate seed at equal settings. Check positions, zero-structure fallback behavior, max configured count, reduced motion, gesture-only sound, compositing order and cleanup.
- **Proof:** [S02](../graphics/PROOF.md#s02) · [S06](../graphics/PROOF.md#s06) · [S09](../graphics/PROOF.md#s09) · [S10](../graphics/PROOF.md#s10) · [S12](../graphics/PROOF.md#s12) · [S13](../graphics/PROOF.md#s13) · [S19](../graphics/PROOF.md#s19). Attach the linked before/after views, exact fixture and resource delta. Label missing coverage.

## Fallback or stop condition

Use a segmented shell with baked edge response and an emissive strip, fewer decorative particles and the same occlusion. Reject a recolor-only version or any mode in which a fantasy setting silently selects lower fidelity.

## Dependencies

[FLT-043](FLT-043-first-image-review.md), [FLT-045](FLT-045-strata.md), [FLT-046](FLT-046-living-ground.md), [FLT-047](FLT-047-wet-edge.md), [FLT-050](FLT-050-sky-weather.md), [FLT-052](FLT-052-fleet.md), [FLT-055](FLT-055-guidance.md)

## Vocabulary in context

- **Core:** [Emissive Lighting](../graphics/game-dev-vocabulary.md?plain=1#L31), [Procedural Audio](../graphics/game-dev-vocabulary.md?plain=1#L358), [Adaptive Music](../graphics/game-dev-vocabulary.md?plain=1#L359).

Use the [decision table](../graphics/DECISIONS.md) for the rationale. “No” and “Later” are boundaries, not tasks.

## Human actions

None during development. Use cloud fixtures and original, cleared assets. Physical results belong on the [final device sheet](../HARDWARE.md).
