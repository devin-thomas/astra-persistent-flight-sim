# FLT-050 | Give clouds bodies and shadows that travel together

**All worlds · Proposed.** [Queue](../graphics/README.md#queue) · [Cost and review rules](../graphics/PROOF.md) · [Technique decisions](../graphics/DECISIONS.md)

## What you can see

Three painted cloud maps rotate with a group tied to the camera. The clouds can stay pasted to the view as the aircraft moves and the terrain receives no matching shade.

## Work

Create a seeded world-space coverage field with coherent base height, vertical structure, wind advection and weather. Sample it for cloud geometry or layered shells and for terrain, water and airframe light attenuation projected along the common sun. Use lit tops, shaded bases and soft intersections. Keep reflected sky, shadow delay and horizon density consistent.

**Start in:** [src/view/air.ts](../../src/view/air.ts) · [src/view/scene.ts](../../src/view/scene.ts) · [src/view/scenery.ts](../../src/view/scenery.ts) · [src/experiments/registry.ts](../../src/experiments/registry.ts) · [src/providers/contracts.ts](../../src/providers/contracts.ts)

## Acceptance

- **Image:** Cross a single bank below, through and above it. A cool shadow reaches the wing and ground under the same bank; the underside darkens with thickness. Rotating the camera does not rotate the cloud formation. Sufficient open sky remains for the approach.
- **Engineering:** Track a known cloud centroid and its ground projection across two origins and a wind reversal. Verify phase repeats at fixed ticks, cover changes monotonically with the fixture and opacity stays bounded. Profile fill rate near a bank; test no-sun and reduced-motion variants.
- **Proof:** [S02](../graphics/PROOF.md#s02) · [S06](../graphics/PROOF.md#s06) · [S07](../graphics/PROOF.md#s07) · [S08](../graphics/PROOF.md#s08) · [S09](../graphics/PROOF.md#s09) · [S10](../graphics/PROOF.md#s10) · [S18](../graphics/PROOF.md#s18). Attach the linked before/after views, exact fixture and resource delta. Label missing coverage.

## Fallback or stop condition

Use depth-layered textured shells and a coarse projected coverage mask on low tiers. Preserve wind and shade placement; remove extra layers before resorting to camera-fixed cards. No volumetric dependency.

## Dependencies

[FLT-036](FLT-036-one-sun.md), [FLT-039](FLT-039-grounded-shadow.md), [FLT-042](FLT-042-air-between-ridges.md), [FLT-044](FLT-044-terrain-authority.md)

## Vocabulary in context

- **Idea:** [Light Functions / Gobos / Cookies](../graphics/game-dev-vocabulary.md?plain=1#L30), [Crepuscular Rays](../graphics/game-dev-vocabulary.md?plain=1#L196).
- **Core:** [Cloud Shadows](../graphics/game-dev-vocabulary.md?plain=1#L61), [Billboards](../graphics/game-dev-vocabulary.md?plain=1#L167), [Cloud Shadows](../graphics/game-dev-vocabulary.md?plain=1#L198), [Wind System](../graphics/game-dev-vocabulary.md?plain=1#L204).

Use the [decision table](../graphics/DECISIONS.md) for the rationale. “No” and “Later” are boundaries, not tasks.

## Human actions

None during development. Use cloud fixtures and original, cleared assets. Physical results belong on the [final device sheet](../HARDWARE.md).
