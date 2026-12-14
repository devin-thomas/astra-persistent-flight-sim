# FLT-070 | Prove whether GPU-driven scenery beats good cell culling

**Optional study · Proposed.** [Queue](../graphics/README.md#queue) · [Cost and review rules](../graphics/PROOF.md) · [Technique decisions](../graphics/DECISIONS.md)

## What you can see

Most of the world is visible from a plane. Building a depth hierarchy or compute dispatch for every tree can cost more than the saved draw work.

## Work

First optimize CPU frustum and distance testing per stable cell, indexed instancing, merged opaque props and simple particle bounds. On capable WebGPU test a separate compute compaction and indirect submission route for one measured hotspot. Only test occlusion hierarchy if an occluded shot shows substantial hidden work. Keep deterministic identities and coarse fallback independent of GPU order.

**Start in:** [src/view/scenery.ts](../../src/view/scenery.ts) · [src/experiments/sculpt.ts](../../src/experiments/sculpt.ts) · [src/experiments/loom.ts](../../src/experiments/loom.ts) · [src/view/render.ts](../../src/view/render.ts) · [src/engine/quality.ts](../../src/engine/quality.ts)

## Acceptance

- **Image:** On a fast ridge crossing, dense stands appear before their edges become visible. A banking camera does not punch holes in the canopy. The Lorenz form remains intact when load is cancelled.
- **Engineering:** Compare against a conservative brute-force visible set and reject any visible false negatives. Capture open water and crowded valley controls, input/output counts, transfers, upload and queue cost, no-readback timing, cancellation and loss. Verify WebGL2 without compute.
- **Proof:** [S05](../graphics/PROOF.md#s05) · [S07](../graphics/PROOF.md#s07) · [S09](../graphics/PROOF.md#s09) · [S14](../graphics/PROOF.md#s14) · [S16](../graphics/PROOF.md#s16) · [S18](../graphics/PROOF.md#s18). Attach the linked before/after views, exact fixture and resource delta. Label missing coverage.

## Fallback or stop condition

Reject the GPU variant unless it improves the real bottleneck and fits peak memory. Keep CPU cell lists and instanced draws. Do not infer hardware mesh shading, asynchronous queue overlap or virtual geometry from a working compute shader.

## Dependencies

[FLT-038](FLT-038-stable-origin.md), [FLT-046](FLT-046-living-ground.md), [FLT-060](FLT-060-experimental-effects.md), [FLT-061](FLT-061-asset-residency.md), [FLT-063](FLT-063-all-worlds-review.md)

## Vocabulary in context

- **No:** [Hardware Ray Tracing](../graphics/game-dev-vocabulary.md?plain=1#L92), [Ray Queries / Inline Ray Tracing](../graphics/game-dev-vocabulary.md?plain=1#L93), [Async Compute](../graphics/game-dev-vocabulary.md?plain=1#L390).
- **Later:** [BVH (Bounding Volume Hierarchy)](../graphics/game-dev-vocabulary.md?plain=1#L94).
- **Idea:** [TLAS / BLAS](../graphics/game-dev-vocabulary.md?plain=1#L95).
- **Lab:** [Meshlets / Cluster Culling](../graphics/game-dev-vocabulary.md?plain=1#L160), [GPU-Driven Rendering](../graphics/game-dev-vocabulary.md?plain=1#L161), [Indirect Draw](../graphics/game-dev-vocabulary.md?plain=1#L162), [Hi-Z Occlusion](../graphics/game-dev-vocabulary.md?plain=1#L177), [GPU Particles](../graphics/game-dev-vocabulary.md?plain=1#L318).
- **Test:** [Occlusion Culling](../graphics/game-dev-vocabulary.md?plain=1#L176).

Use the [decision table](../graphics/DECISIONS.md) for the rationale. “No” and “Later” are boundaries, not tasks.

## Human actions

None during development. Use cloud fixtures and original, cleared assets. Physical results belong on the [final device sheet](../HARDWARE.md).
