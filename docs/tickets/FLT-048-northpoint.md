# FLT-048 | Make approach speed legible from the pavement

**All worlds · Proposed.** [Queue](../graphics/README.md#queue) · [Cost and review rules](../graphics/PROOF.md) · [Technique decisions](../graphics/DECISIONS.md)

## What you can see

Pavement is a box. Raised stripes, glowing cubes and repeated hangars provide almost no surface scale. The same airport kit appears regardless of location.

## Work

Author asphalt aggregate, shoulder seams, weathered threshold paint, directionally worn touchdown rubber, drainage and a small apron that joins the hangars. Fit housings and lenses to the existing field, tune rim brightness with sky luminance and taper distant light size. Derive geometry from runwayFrame, not world axes. Keep runway identity and dimensions intact. This is illustrative game art.

**Start in:** [src/view/scenery.ts](../../src/view/scenery.ts) · [src/engine/world.ts](../../src/engine/world.ts) · [src/providers/airports.ts](../../src/providers/airports.ts) · [src/engine/activity.ts](../../src/engine/activity.ts) · [src/view/scene.ts](../../src/view/scene.ts)

## Acceptance

- **Image:** The threshold resolves first as shape, then marking, then material. The last seconds of flare reveal edge motion without a flickering barcode. Dry and damp surfaces have visibly different roughness. Cobalt architecture fits the coast.
- **Engineering:** Test the 14 existing strips and generated width and length extremes at longitudinal and crosswind headings. Verify the visible boundaries agree with landing evaluation, paint does not z-fight, lights stay outside the strip, and the stock hop still scores identically.
- **Proof:** [S03](../graphics/PROOF.md#s03) · [S04](../graphics/PROOF.md#s04) · [S07](../graphics/PROOF.md#s07) · [S08](../graphics/PROOF.md#s08) · [S10](../graphics/PROOF.md#s10) · [S11](../graphics/PROOF.md#s11) · [S12](../graphics/PROOF.md#s12). Attach the linked before/after views, exact fixture and resource delta. Label missing coverage.

## Fallback or stop condition

Use a prefiltered pavement atlas, merged fixtures and analytic emissive points. Drop wet-screen reflection or micro-normal layers first. Never replace the strip with an unrelated photo or adjust scoring to fit new paint.

## Dependencies

[FLT-037](FLT-037-wheel-datum.md), [FLT-039](FLT-039-grounded-shadow.md), [FLT-045](FLT-045-strata.md), [FLT-046](FLT-046-living-ground.md)

## Vocabulary in context

- **Test:** [Point / Spot / Rect / Area Lights](../graphics/game-dev-vocabulary.md?plain=1#L27).
- **Later:** [IES Light Profiles](../graphics/game-dev-vocabulary.md?plain=1#L29), [Clustered Forward / Deferred Lighting](../graphics/game-dev-vocabulary.md?plain=1#L38), [Tiled Lighting](../graphics/game-dev-vocabulary.md?plain=1#L39), [Parallax Occlusion Mapping (POM)](../graphics/game-dev-vocabulary.md?plain=1#L117), [Cloth Simulation](../graphics/game-dev-vocabulary.md?plain=1#L305), [Debris](../graphics/game-dev-vocabulary.md?plain=1#L329).
- **Core:** [Practical Lights](../graphics/game-dev-vocabulary.md?plain=1#L32), [Roughness Maps](../graphics/game-dev-vocabulary.md?plain=1#L115), [Layered Materials](../graphics/game-dev-vocabulary.md?plain=1#L122), [Decals](../graphics/game-dev-vocabulary.md?plain=1#L143), [Set Dressing](../graphics/game-dev-vocabulary.md?plain=1#L375), [Leading Lines](../graphics/game-dev-vocabulary.md?plain=1#L378).
- **Idea:** [MegaLights-style Stochastic Lighting](../graphics/game-dev-vocabulary.md?plain=1#L42).
- **Bake:** [Trim Sheets](../graphics/game-dev-vocabulary.md?plain=1#L139).
- **No:** [Deferred Decals](../graphics/game-dev-vocabulary.md?plain=1#L144).

Use the [decision table](../graphics/DECISIONS.md) for the rationale. “No” and “Later” are boundaries, not tasks.

## Human actions

None during development. Use cloud fixtures and original, cleared assets. Physical results belong on the [final device sheet](../HARDWARE.md).
