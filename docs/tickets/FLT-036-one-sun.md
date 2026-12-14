# FLT-036 | Make the sky, airframe and sea agree on one sun

**First pass · Proposed.** [Queue](../graphics/README.md#queue) · [Cost and review rules](../graphics/PROOF.md) · [Technique decisions](../graphics/DECISIONS.md)

## What you can see

The bright disc sits low to the right. The light hits the aircraft from high on the left. Their nominal directions differ by 85.65°. A convincing shadow map would make the contradiction more obvious.

## Work

Own one normalized world-space direction toward the sun plus direct intensity, sky radiance, haze and weather attenuation. Place the apparent disc from the camera, orient the key relative to its target, expose the same vector to water and shadow passes. Drive a filtered environment from the sky without integrating the direct sun twice. Cache only at meaningful sky changes; release replaced maps. Keep authored daylight and twilight states, not a wall clock.

**Start in:** [src/view/air.ts](../../src/view/air.ts) · [src/view/scene.ts](../../src/view/scene.ts) · [src/view/render.ts](../../src/view/render.ts) · [src/app/runtime.ts](../../src/app/runtime.ts) · [src/experiments/registry.ts](../../src/experiments/registry.ts)

## Acceptance

- **Image:** Orbit a chrome sphere and roll the Kestrel. The sun, canopy glint, upper cloud rim and shadow agree across the bank. Climbing or rebasing does not drag the disc toward the horizon. In Lucid Reach, a cool sky can still light a warm edge.
- **Engineering:** At two heights, headings and rebases measure the angle between the rendered disc centre ray and target-to-light vector; require under 0.5° before occlusion. Verify mirror direction analytically and no extra hot spot with the environment enabled. Compare clear and recorded overcast.
- **Proof:** [S01](../graphics/PROOF.md#s01) · [S02](../graphics/PROOF.md#s02) · [S06](../graphics/PROOF.md#s06) · [S09](../graphics/PROOF.md#s09) · [S10](../graphics/PROOF.md#s10) · [S17](../graphics/PROOF.md#s17). Attach the linked before/after views, exact fixture and resource delta. Label missing coverage.

## Fallback or stop condition

Use a small prefiltered procedural sky or directional hemisphere approximation with the same orientation and chromaticity. If a dynamic capture stalls, freeze its last valid state and replace it off the hot path.

## Dependencies

[FLT-035](FLT-035-light-output.md)

## Vocabulary in context

- **Idea:** [Global Illumination (GI)](../graphics/game-dev-vocabulary.md?plain=1#L5), [Radiance Cache](../graphics/game-dev-vocabulary.md?plain=1#L12).
- **Core:** [Sky Light](../graphics/game-dev-vocabulary.md?plain=1#L19), [Image-Based Lighting (IBL)](../graphics/game-dev-vocabulary.md?plain=1#L23), [Physical Sun & Sky](../graphics/game-dev-vocabulary.md?plain=1#L25), [Directional Light](../graphics/game-dev-vocabulary.md?plain=1#L26), [Motivated Lighting](../graphics/game-dev-vocabulary.md?plain=1#L33), [Kelvin Color Temperature](../graphics/game-dev-vocabulary.md?plain=1#L45), [Reflection Probes](../graphics/game-dev-vocabulary.md?plain=1#L78), [Specular Highlights](../graphics/game-dev-vocabulary.md?plain=1#L87), [Physical Sky Atmosphere](../graphics/game-dev-vocabulary.md?plain=1#L187), [Sky Dome](../graphics/game-dev-vocabulary.md?plain=1#L199).
- **Bake:** [HDRI Environment Lighting](../graphics/game-dev-vocabulary.md?plain=1#L24), [Importance Sampling](../graphics/game-dev-vocabulary.md?plain=1#L105).
- **Test:** [Time-of-Day Lighting](../graphics/game-dev-vocabulary.md?plain=1#L46).
- **Later:** [Star Field / Night Sky](../graphics/game-dev-vocabulary.md?plain=1#L200), [Moonlight](../graphics/game-dev-vocabulary.md?plain=1#L201).

Use the [decision table](../graphics/DECISIONS.md) for the rationale. “No” and “Later” are boundaries, not tasks.

## Human actions

None during development. Use cloud fixtures and original, cleared assets. Physical results belong on the [final device sheet](../HARDWARE.md).
