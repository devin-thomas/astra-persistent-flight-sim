# FLT-042 | Give the horizon depth at every profile

**First pass · Proposed.** [Queue](../graphics/README.md#queue) · [Cost and review rules](../graphics/PROOF.md) · [Technique decisions](../graphics/DECISIONS.md)

## What you can see

Fog density is tied to draw range. Changing performance settings changes the weather. Distant mountains fade to a different color than the horizon.

## Work

Separate authored visibility in metres from geometry culling. Couple sky radiance, altitude-dependent density and a softened forward lobe to a common optical path. Use an analytic height integral with a stable near-horizontal limit or a small precomputed table. Fade the outer terrain into the correct horizon only outside the shared range. Give Lucid Reach its own scattering palette.

**Start in:** [src/view/air.ts](../../src/view/air.ts) · [src/view/scene.ts](../../src/view/scene.ts) · [src/view/scenery.ts](../../src/view/scenery.ts) · [src/engine/quality.ts](../../src/engine/quality.ts) · [src/experiments/registry.ts](../../src/experiments/registry.ts)

## Acceptance

- **Image:** The near shore stays sharp, successive ridges lose contrast in order, and the horizon survives a bank. Flying above haze reveals the cloud base. Changing profiles cannot clear the weather or introduce a painted wall.
- **Engineering:** Sample identical material wedges at 150, 600, 1600 and 3000 m on a fixed ray. Transmittance decreases monotonically and stays in [0,1]. Shared-range values differ by at most 0.03 across profiles for a common fixture. Test level rays, near-zero density, low sun, reversals and recorded cloud cover.
- **Proof:** [S02](../graphics/PROOF.md#s02) · [S06](../graphics/PROOF.md#s06) · [S07](../graphics/PROOF.md#s07) · [S08](../graphics/PROOF.md#s08) · [S09](../graphics/PROOF.md#s09) · [S10](../graphics/PROOF.md#s10) · [S18](../graphics/PROOF.md#s18). Attach the linked before/after views, exact fixture and resource delta. Label missing coverage.

## Fallback or stop condition

Use a matched exponential distance approximation with a height factor and sky-colored endpoint on the cheapest path. Disable shafts and volumetric work first. Never hide short range by altering the station observation.

## Dependencies

[FLT-035](FLT-035-light-output.md), [FLT-036](FLT-036-one-sun.md), [FLT-038](FLT-038-stable-origin.md)

## Vocabulary in context

- **Core:** [Rayleigh Scattering](../graphics/game-dev-vocabulary.md?plain=1#L188), [Mie Scattering](../graphics/game-dev-vocabulary.md?plain=1#L189), [Aerial Perspective](../graphics/game-dev-vocabulary.md?plain=1#L190), [Height Fog](../graphics/game-dev-vocabulary.md?plain=1#L191), [Exponential Height Fog](../graphics/game-dev-vocabulary.md?plain=1#L192), [Dust / Haze](../graphics/game-dev-vocabulary.md?plain=1#L205).

Use the [decision table](../graphics/DECISIONS.md) for the rationale. “No” and “Later” are boundaries, not tasks.

## Human actions

None during development. Use cloud fixtures and original, cleared assets. Physical results belong on the [final device sheet](../HARDWARE.md).
