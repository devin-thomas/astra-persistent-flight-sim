# FLT-046 | Replace scattered cones with a continuous canopy

**All worlds · Proposed.** [Queue](../graphics/README.md#queue) · [Cost and review rules](../graphics/PROOF.md) · [Technique decisions](../graphics/DECISIONS.md)

## What you can see

Each tree is a five-sided cone. Isolated points make the mountains look miniature. Simply increasing the count multiplies the same cue.

## Work

Scatter by stable cells and growth clusters with windward gaps, saturated-soil and treeline limits, runway and building setbacks. Model near trunks and branch masses, group intermediate crowns and blend far stands into a filtered canopy field. Anchor wind phase to world space, pin roots, separate grass from canopy budget and preserve reduced motion. Derive height bands from the reference sheet.

**Start in:** [src/view/scenery.ts](../../src/view/scenery.ts) · [src/engine/world.ts](../../src/engine/world.ts) · [src/engine/quality.ts](../../src/engine/quality.ts) · [src/experiments/registry.ts](../../src/experiments/registry.ts) · [src/view/render.ts](../../src/view/render.ts)

## Acceptance

- **Image:** On low final see a treeline of varying heights, grass rooted along the verge and open areas near the threshold. Bank across a stand without billboards spinning toward the camera, popping brighter or turning into a picket fence.
- **Engineering:** Check every sampled root against the committed surface and exclusions. Plot stable IDs by level, visible area, alpha overdraw and transitions across forward/reverse flight. Verify reduced-motion stops decorative wind, glancing mips keep coverage and no tree sits on the runway or water.
- **Proof:** [S02](../graphics/PROOF.md#s02) · [S04](../graphics/PROOF.md#s04) · [S05](../graphics/PROOF.md#s05) · [S07](../graphics/PROOF.md#s07) · [S08](../graphics/PROOF.md#s08) · [S10](../graphics/PROOF.md#s10) · [S18](../graphics/PROOF.md#s18). Attach the linked before/after views, exact fixture and resource delta. Label missing coverage.

## Fallback or stop condition

Use grouped opaque crown clusters and authored shadowed ground coverage when alpha coverage or instancing pressure is high. Reduce near grass and individual far crowns before deleting the stand silhouette.

## Dependencies

[FLT-038](FLT-038-stable-origin.md), [FLT-044](FLT-044-terrain-authority.md), [FLT-045](FLT-045-strata.md)

## Vocabulary in context

- **Idea:** [Subsurface Scattering (SSS)](../graphics/game-dev-vocabulary.md?plain=1#L130), [Pivot Painter](../graphics/game-dev-vocabulary.md?plain=1#L227).
- **No:** [Screen-Space Subsurface Scattering](../graphics/game-dev-vocabulary.md?plain=1#L131).
- **Core:** [Translucency](../graphics/game-dev-vocabulary.md?plain=1#L132), [Two-Sided Foliage Shading](../graphics/game-dev-vocabulary.md?plain=1#L133), [Instancing](../graphics/game-dev-vocabulary.md?plain=1#L163), [Impostors](../graphics/game-dev-vocabulary.md?plain=1#L165), [Foliage Wind Animation](../graphics/game-dev-vocabulary.md?plain=1#L225), [Vertex Wind](../graphics/game-dev-vocabulary.md?plain=1#L226), [Grass Instancing](../graphics/game-dev-vocabulary.md?plain=1#L228), [Tree Impostors](../graphics/game-dev-vocabulary.md?plain=1#L230), [Foliage Translucency](../graphics/game-dev-vocabulary.md?plain=1#L231), [Leaf Backlighting](../graphics/game-dev-vocabulary.md?plain=1#L232), [Ground Cover](../graphics/game-dev-vocabulary.md?plain=1#L237).
- **Later:** [Octahedral Impostors](../graphics/game-dev-vocabulary.md?plain=1#L166), [Grass Interaction](../graphics/game-dev-vocabulary.md?plain=1#L229).
- **Test:** [Dithered LOD Transition](../graphics/game-dev-vocabulary.md?plain=1#L234).

Use the [decision table](../graphics/DECISIONS.md) for the rationale. “No” and “Later” are boundaries, not tasks.

## Human actions

None during development. Use cloud fixtures and original, cleared assets. Physical results belong on the [final device sheet](../HARDWARE.md).
