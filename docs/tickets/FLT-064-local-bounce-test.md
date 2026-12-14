# FLT-064 | Does the hangar need more than sky lighting?

**Optional study · Proposed.** [Queue](../graphics/README.md#queue) · [Cost and review rules](../graphics/PROOF.md) · [Technique decisions](../graphics/DECISIONS.md)

## What you can see

Open-air flight is mostly sky and sun. Indirect light has its strongest case under an overhang, inside the cockpit and on the painted underside near pavement.

## Work

Compare the common environment against a small authored occlusion and irradiance bake, then a bounded spherical-harmonic probe grid over one apron only. Test one local reflection capture with parallax bounds. Record bake inputs and invalidate changed geometry. Compare to an offline high-sample diffuse reference. Do not start a world-scale GI solver.

**Start in:** [src/view/air.ts](../../src/view/air.ts) · [src/view/render.ts](../../src/view/render.ts) · [src/view/model.ts](../../src/view/model.ts) · [src/view/scenery.ts](../../src/view/scenery.ts)

## Acceptance

- **Image:** A pale wing bounces a little light into a nearby shadow. The dark recess stays dark, metal reflects its surroundings and the transition out of the bay does not flash or paint the sky orange.
- **Engineering:** Keep only if the named underside and recess crops improve against the reference in both clear and overcast conditions. Show a thin-wall leak test, probe-boundary fly-through, reload cost and texture residency. Record any backend-specific storage or 3D texture failure.
- **Proof:** [S01](../graphics/PROOF.md#s01) · [S03](../graphics/PROOF.md#s03) · [S04](../graphics/PROOF.md#s04) · [S11](../graphics/PROOF.md#s11) · [S17](../graphics/PROOF.md#s17) · [S19](../graphics/PROOF.md#s19). Attach the linked before/after views, exact fixture and resource delta. Label missing coverage.

## Fallback or stop condition

Prefer the smaller authored bake when the grid adds no visible improvement. Reject leaks, stale sun bakes or any load before guest launch. Baseline is sky IBL and local authored occlusion.

## Dependencies

[FLT-036](FLT-036-one-sun.md), [FLT-041](FLT-041-kestrel-closeup.md), [FLT-048](FLT-048-northpoint.md), [FLT-054](FLT-054-cockpit.md), [FLT-063](FLT-063-all-worlds-review.md)

## Vocabulary in context

- **Later:** [Real-time GI](../graphics/game-dev-vocabulary.md?plain=1#L6), [DDGI (Dynamic Diffuse Global Illumination)](../graphics/game-dev-vocabulary.md?plain=1#L11), [Surfel GI](../graphics/game-dev-vocabulary.md?plain=1#L13), [Voxel GI (VXGI)](../graphics/game-dev-vocabulary.md?plain=1#L14), [LTC Area Lights](../graphics/game-dev-vocabulary.md?plain=1#L28), [Distance Field AO](../graphics/game-dev-vocabulary.md?plain=1#L68).
- **Bake:** [Baked GI](../graphics/game-dev-vocabulary.md?plain=1#L7), [Lightmaps](../graphics/game-dev-vocabulary.md?plain=1#L8), [Multi-Bounce Indirect Light](../graphics/game-dev-vocabulary.md?plain=1#L17), [Bent Normals](../graphics/game-dev-vocabulary.md?plain=1#L21), [Ray-Traced AO (RTAO)](../graphics/game-dev-vocabulary.md?plain=1#L67), [Reflection Captures](../graphics/game-dev-vocabulary.md?plain=1#L79), [RT Global Illumination (RTGI)](../graphics/game-dev-vocabulary.md?plain=1#L96).
- **Lab:** [Light Probes](../graphics/game-dev-vocabulary.md?plain=1#L9), [Irradiance Volumes](../graphics/game-dev-vocabulary.md?plain=1#L10), [Spherical Harmonics (SH) Lighting](../graphics/game-dev-vocabulary.md?plain=1#L22), [Box-Projected / Parallax-Corrected Cubemaps](../graphics/game-dev-vocabulary.md?plain=1#L80).
- **Idea:** [Lumen-style Hybrid GI](../graphics/game-dev-vocabulary.md?plain=1#L16).
- **Test:** [Color Bleeding](../graphics/game-dev-vocabulary.md?plain=1#L18).
- **No:** [Light Portals](../graphics/game-dev-vocabulary.md?plain=1#L37), [Many-Light Sampling](../graphics/game-dev-vocabulary.md?plain=1#L40), [ReSTIR](../graphics/game-dev-vocabulary.md?plain=1#L41).

Use the [decision table](../graphics/DECISIONS.md) for the rationale. “No” and “Later” are boundaries, not tasks.

## Human actions

None during development. Use cloud fixtures and original, cleared assets. Physical results belong on the [final device sheet](../HARDWARE.md).
