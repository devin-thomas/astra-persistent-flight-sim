# FLT-039 | Cast a wing-shaped shadow across the threshold

**First pass · Proposed.** [Queue](../graphics/README.md#queue) · [Cost and review rules](../graphics/PROOF.md) · [Technique decisions](../graphics/DECISIONS.md)

## What you can see

A translucent circle follows the plane straight down and cuts out at 92 m. It cannot show the wing lifting or a tyre leaving the asphalt.

## Work

Replace the disc with a sun-projected footprint that follows terrain height and receiver normal. Add a fitted, stabilised near directional depth map and filtered comparison where supported. Prioritise aircraft self-shadow, wheels, apron props and near roofs. Separate occlusion at contact from direct shadows; define bias in light texels and world offsets. Fade by footprint, distance and atmospheric visibility.

**Start in:** [src/view/scene.ts](../../src/view/scene.ts) · [src/view/model.ts](../../src/view/model.ts) · [src/view/scenery.ts](../../src/view/scenery.ts) · [src/view/air.ts](../../src/view/air.ts) · [src/view/render.ts](../../src/view/render.ts)

## Acceptance

- **Image:** At rest see tyre contact, fuselage and wing overhang. On takeoff the projected footprint pulls away in the sun-opposite direction, softens and crosses grass without floating. No dark halo, acne or shadow painted over the ocean at full strength.
- **Engineering:** Check the flat-ground offset against height times horizontal sun vector divided by sun elevation component, with opposite sign, within one projected texel plus the bias. Sweep low sun, slopes, opposing headings, 91/92/93 m AGL, rebase and profile switches. Verify no double shadow and count caster draws.
- **Proof:** [S02](../graphics/PROOF.md#s02) · [S03](../graphics/PROOF.md#s03) · [S04](../graphics/PROOF.md#s04) · [S07](../graphics/PROOF.md#s07) · [S09](../graphics/PROOF.md#s09) · [S15](../graphics/PROOF.md#s15). Attach the linked before/after views, exact fixture and resource delta. Label missing coverage.

## Fallback or stop condition

Use a terrain-clipped, softened airframe proxy plus local tyre contact on Economy and when depth filtering fails. Reduce caster extent before losing contact. Do not substitute a fixed oval.

## Dependencies

[FLT-036](FLT-036-one-sun.md), [FLT-037](FLT-037-wheel-datum.md), [FLT-038](FLT-038-stable-origin.md)

## Vocabulary in context

- **Core:** [Skylight Occlusion](../graphics/game-dev-vocabulary.md?plain=1#L20), [Light Leaking Prevention](../graphics/game-dev-vocabulary.md?plain=1#L43), [Shadow Maps](../graphics/game-dev-vocabulary.md?plain=1#L50), [PCF Soft Shadows](../graphics/game-dev-vocabulary.md?plain=1#L54), [Contact Shadows](../graphics/game-dev-vocabulary.md?plain=1#L56), [Shadow Bias / Slope Bias](../graphics/game-dev-vocabulary.md?plain=1#L62).
- **Idea:** [Capsule Shadows](../graphics/game-dev-vocabulary.md?plain=1#L59).

Use the [decision table](../graphics/DECISIONS.md) for the rationale. “No” and “Later” are boundaries, not tasks.

## Human actions

None during development. Use cloud fixtures and original, cleared assets. Physical results belong on the [final device sheet](../HARDWARE.md).
