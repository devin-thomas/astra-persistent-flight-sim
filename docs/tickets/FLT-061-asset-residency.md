# FLT-061 | Stream detail without rebuilding the whole view

**All worlds · Proposed.** [Queue](../graphics/README.md#queue) · [Cost and review rules](../graphics/PROOF.md) · [Technique decisions](../graphics/DECISIONS.md)

## What you can see

Each small box and swatch currently owns a new material. The release walk handles material.map but not a future graph of shared roughness, normal, environment, shadow or history targets. View replacement briefly holds both generations.

## Work

Use keyed ownership for materials, maps, batched opaque groups, instance buffers and pass targets. Group static architecture per cell, leave moving pivots separate and provide nested LODs by screen error. Load small local mips and coarse assets first. Stage shader compilation by measured use. Reconcile byte accounting, cancellation tokens and generation teardown with the ledger.

**Start in:** [src/view/render.ts](../../src/view/render.ts) · [src/view/model.ts](../../src/view/model.ts) · [src/view/scenery.ts](../../src/view/scenery.ts) · [src/view/scene.ts](../../src/view/scene.ts) · [src/app/runtime.ts](../../src/app/runtime.ts) · [src/engine/quality.ts](../../src/engine/quality.ts) · [scripts/licenses.mjs](../../scripts/licenses.mjs)

## Acceptance

- **Image:** A rapid switch from Zephyr over Earth to Halo in Lucid Reach never shows a black wing, the wrong accent, old terrain or a sudden unrelated texture. A late optional mip resolves without a distracting checkerboard.
- **Engineering:** Count actual visible calls versus submitted meshes and quantify cold, warm and peak costs. Test failed decode, resize during upload, repeated rebuild, camera cut, device loss and stale completion. Require no new live handles after ten cycles. Validate local asset licences, no unapproved origins and no secrets.
- **Proof:** [S01](../graphics/PROOF.md#s01) · [S03](../graphics/PROOF.md#s03) · [S05](../graphics/PROOF.md#s05) · [S07](../graphics/PROOF.md#s07) · [S09](../graphics/PROOF.md#s09) · [S16](../graphics/PROOF.md#s16) · [S18](../graphics/PROOF.md#s18) · [S19](../graphics/PROOF.md#s19). Attach the linked before/after views, exact fixture and resource delta. Label missing coverage.

## Fallback or stop condition

Keep an authored coarse asset resident; deny or evict optional high mips first. If a batch defeats frustum culling, split it. Never dispose a shared resource while the current view still references it.

## Dependencies

[FLT-033](FLT-033-frame-cost-ledger.md), [FLT-034](FLT-034-scale-and-reference.md), [FLT-044](FLT-044-terrain-authority.md), [FLT-046](FLT-046-living-ground.md), [FLT-048](FLT-048-northpoint.md), [FLT-052](FLT-052-fleet.md), [FLT-056](FLT-056-lucid-reach.md)

## Vocabulary in context

- **Core:** [Texture Atlases](../graphics/game-dev-vocabulary.md?plain=1#L138), [Level of Detail (LOD)](../graphics/game-dev-vocabulary.md?plain=1#L157), [Frustum Culling](../graphics/game-dev-vocabulary.md?plain=1#L175), [Distance Culling](../graphics/game-dev-vocabulary.md?plain=1#L178), [Texture Streaming](../graphics/game-dev-vocabulary.md?plain=1#L183), [Draw Call Batching](../graphics/game-dev-vocabulary.md?plain=1#L389), [Shader Caching](../graphics/game-dev-vocabulary.md?plain=1#L391), [Memory Streaming](../graphics/game-dev-vocabulary.md?plain=1#L395).
- **Idea:** [Hierarchical Instanced Meshes](../graphics/game-dev-vocabulary.md?plain=1#L164), [PSO Precaching](../graphics/game-dev-vocabulary.md?plain=1#L392).
- **No:** [Bindless Rendering](../graphics/game-dev-vocabulary.md?plain=1#L396).

Use the [decision table](../graphics/DECISIONS.md) for the rationale. “No” and “Later” are boundaries, not tasks.

## Human actions

None during development. Use cloud fixtures and original, cleared assets. Physical results belong on the [final device sheet](../HARDWARE.md).
