# FLT-040 | Make Cobalt Sound reflect the flight

**First pass · Proposed.** [Queue](../graphics/README.md#queue) · [Cost and review rules](../graphics/PROOF.md) · [Technique decisions](../graphics/DECISIONS.md)

## What you can see

The channel is an unlit vertex gradient under a field of bright rectangles. Reflection count even depends on the tree budget. This occupies most of the chase frame.

## Work

Use the existing bathymetry to vary absorption and shallow scattering. Blend reflected sky with depth color through a view-dependent Fresnel term. Combine two wind-oriented, band-limited normal scales, a rough sun lobe and distance filtering. Evaluate wave phase in stable world coordinates and simulation ticks. Retire the sliding rectangle field. Keep the visible surface close to the collision plane and expose a separate water budget.

**Start in:** [src/view/scenery.ts](../../src/view/scenery.ts) · [src/view/air.ts](../../src/view/air.ts) · [src/view/scene.ts](../../src/view/scene.ts) · [src/engine/world.ts](../../src/engine/world.ts) · [src/engine/sim.ts](../../src/engine/sim.ts)

## Acceptance

- **Image:** Look down and then toward the horizon. The channel darkens with depth; glancing views pick up the sky. A broken silver track moves with the observer and sun, not with the aeroplane. Purple water in Lucid Reach keeps the same optical cues.
- **Engineering:** At fixed view record normal, depth, Fresnel and reflection debug plates. Verify stronger sky response at grazing angles, decreasing bottom influence with positive depth, no dry-land overlay, finite values at zero depth and no phase reset at a cell seam. Vary trees independently.
- **Proof:** [S02](../graphics/PROOF.md#s02) · [S05](../graphics/PROOF.md#s05) · [S06](../graphics/PROOF.md#s06) · [S08](../graphics/PROOF.md#s08) · [S09](../graphics/PROOF.md#s09). Attach the linked before/after views, exact fixture and resource delta. Label missing coverage.

## Fallback or stop condition

On WebGL2 or Economy use an analytic sky, one filtered normal and a bounded depth ramp. If a depth texture or reflection pass fails, retain the sky response and shore mask. Never require a second scene render.

## Dependencies

[FLT-036](FLT-036-one-sun.md), [FLT-038](FLT-038-stable-origin.md)

## Vocabulary in context

- **Core:** [Fresnel](../graphics/game-dev-vocabulary.md?plain=1#L86), [Depth-Based Water Color](../graphics/game-dev-vocabulary.md?plain=1#L218), [Water Reflections](../graphics/game-dev-vocabulary.md?plain=1#L219), [Ripples](../graphics/game-dev-vocabulary.md?plain=1#L221).
- **Later:** [FFT Ocean](../graphics/game-dev-vocabulary.md?plain=1#L210).
- **Test:** [Gerstner Waves](../graphics/game-dev-vocabulary.md?plain=1#L211).
- **No:** [Underwater Fog](../graphics/game-dev-vocabulary.md?plain=1#L213).

Use the [decision table](../graphics/DECISIONS.md) for the rationale. “No” and “Later” are boundaries, not tasks.

## Human actions

None during development. Use cloud fixtures and original, cleared assets. Physical results belong on the [final device sheet](../HARDWARE.md).
