# FLT-038 | Stop the landscape reshuffling in mid-flight

**First pass · Proposed.** [Queue](../graphics/README.md#queue) · [Cost and review rules](../graphics/PROOF.md) · [Technique decisions](../graphics/DECISIONS.md)

## What you can see

Moving from x=479 m to x=481 m replaces the entire sampled forest. The same random stream drives terrain jitter, surface color and scatter, so changing resolution can move detail too.

## Work

Generate independent, versioned substreams from world seed, absolute integer cell, feature kind and candidate ordinal. Use canonical cell ownership and shared border samples. Rebase transforms, not identities. Lower density thins a stable ranked set. Keep UV, water phase, noise, cloud masks and object transforms stable in world coordinates; preserve the simulation world and its existing RNG.

**Start in:** [src/view/scenery.ts](../../src/view/scenery.ts) · [src/view/scene.ts](../../src/view/scene.ts) · [src/engine/world.ts](../../src/engine/world.ts) · [src/engine/random.ts](../../src/engine/random.ts) · [src/app/runtime.ts](../../src/app/runtime.ts) · [test/world-input.test.ts](../../test/world-input.test.ts)

## Acceptance

- **Image:** Fly forward and backward across the same two-metre boundary. The small island keeps its outline, individual trees remain fixed and the sea does not reset its highlights. Repeat with a quick profile change and negative coordinates.
- **Engineering:** Compare the common interior at fixed density, clipping neither set at a streaming fringe. Match 100% of persistent IDs and positions to 0.01 m; test ±480 m, diagonals, far departures, 960 m multiples and an origin pair with equal x+z. Verify lower detail is a subset and no duplicate seams appear.
- **Proof:** [S02](../graphics/PROOF.md#s02) · [S05](../graphics/PROOF.md#s05) · [S07](../graphics/PROOF.md#s07) · [S09](../graphics/PROOF.md#s09) · [S18](../graphics/PROOF.md#s18). Attach the linked before/after views, exact fixture and resource delta. Label missing coverage.

## Fallback or stop condition

If uploads miss budget, retain the previous complete ring or remove far detail. Never reseed nearby cells to mask a hitch. Do not smooth or replace the authoritative terrain.

## Dependencies

[FLT-032](FLT-032-graphics-shot-lock.md), [FLT-033](FLT-033-frame-cost-ledger.md)

## Vocabulary in context

- **Core:** [Procedural Scattering](../graphics/game-dev-vocabulary.md?plain=1#L235), [Procedural Content Generation (PCG)](../graphics/game-dev-vocabulary.md?plain=1#L369).

Use the [decision table](../graphics/DECISIONS.md) for the rationale. “No” and “Later” are boundaries, not tasks.

## Human actions

None during development. Use cloud fixtures and original, cleared assets. Physical results belong on the [final device sheet](../HARDWARE.md).
