# FLT-044 | Separate Earth elevation from render resolution

**All worlds · Proposed.** [Queue](../graphics/README.md#queue) · [Cost and review rules](../graphics/PROOF.md) · [Technique decisions](../graphics/DECISIONS.md)

## What you can see

The live request level below 2500 m currently depends on quality.range. The same Stream.sample feeds both the visible mesh and Flight. A rendering choice can therefore change which height data arrives. Recorded profile equality alone does not test this.

## Work

Define a quality-independent terrain request and commit policy for simulation. Preserve the existing tile epoch and replay snapshots, coarse fallback and runway flattening. Build camera-relative nested terrain rings over the same committed samples with fixed shared edges, bounded screen error and a horizon skirt only at the outer limit. Stage tile promotion and reject stale jobs by generation. Any new source needs separate rights review.

**Start in:** [src/app/runtime.ts](../../src/app/runtime.ts) · [src/providers/terrain.ts](../../src/providers/terrain.ts) · [src/engine/world.ts](../../src/engine/world.ts) · [src/view/scenery.ts](../../src/view/scenery.ts) · [src/engine/archive.ts](../../src/engine/archive.ts) · [test/data.test.ts](../../test/data.test.ts) · [test/archive.test.ts](../../test/archive.test.ts)

## Acceptance

- **Image:** The near runway joins the shoulder. A glider sees continuous relief instead of cracks, floating props or a square stream edge. Occlusion and ground level agree as the pilot approaches; the horizon does not wobble through a level crossing.
- **Engineering:** Replay a deterministic mock tile schedule with z10/11/12 disagreement, missing neighbors, delayed responses, a 429, date line, polar fallback, world swap, altitude crossing and ten profile changes. Compare authoritative snapshots and exact trajectories at fixed ticks. Test skirts from above and below, bounds and the 12-tile cap. Distinguish asynchronous live runs from replay.
- **Proof:** [S04](../graphics/PROOF.md#s04) · [S05](../graphics/PROOF.md#s05) · [S07](../graphics/PROOF.md#s07) · [S18](../graphics/PROOF.md#s18). Attach the linked before/after views, exact fixture and resource delta. Label missing coverage.

## Fallback or stop condition

Keep coarse geometry over the last committed surface when detail is late. If a fix requires changing recorded physics or v2 saves, isolate that change behind its own compatibility decision; never let a decorative height field become collision.

## Dependencies

[FLT-009](FLT-009-earth.md), [FLT-010](FLT-010-procedural.md), [FLT-020](FLT-020-local-state.md), [FLT-038](FLT-038-stable-origin.md), [FLT-043](FLT-043-first-image-review.md)

## Vocabulary in context

- **Core:** [Height Maps](../graphics/game-dev-vocabulary.md?plain=1#L116), [Streaming](../graphics/game-dev-vocabulary.md?plain=1#L179), [World Partition / Streaming](../graphics/game-dev-vocabulary.md?plain=1#L367), [Open World Streaming](../graphics/game-dev-vocabulary.md?plain=1#L368).
- **Idea:** [Tessellation](../graphics/game-dev-vocabulary.md?plain=1#L119), [Virtual Geometry (Nanite-style)](../graphics/game-dev-vocabulary.md?plain=1#L159).

Use the [decision table](../graphics/DECISIONS.md) for the rationale. “No” and “Later” are boundaries, not tasks.

## Human actions

None during development. Use cloud fixtures and original, cleared assets. Physical results belong on the [final device sheet](../HARDWARE.md).
