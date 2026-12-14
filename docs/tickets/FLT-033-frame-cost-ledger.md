# FLT-033 | Measure the cost of one better frame

**First pass · Proposed.** [Queue](../graphics/README.md#queue) · [Cost and review rules](../graphics/PROOF.md) · [Technique decisions](../graphics/DECISIONS.md)

## What you can see

The profile test measures twelve simulation steps plus JavaScript, a draw and synchronous readback. The scene estimate omits screen targets, mip chains and double residency during a rebuild.

## Work

Add a test-only ledger per pass: physical dimensions, format, samples, layers, mips, owners, peak overlap, draw calls, triangles, uploads, submit time, fence time, presents and valid GPU times separately. Instrument new View construction before old release. Track context generations and cleanup across failed allocation, profile changes, recorders and rebuilds. Keep adapter details out of public analytics.

**Start in:** [src/view/render.ts](../../src/view/render.ts) · [src/app/runtime.ts](../../src/app/runtime.ts) · [src/engine/quality.ts](../../src/engine/quality.ts) · [src/app/quality.ts](../../src/app/quality.ts) · [scripts/profile.mjs](../../scripts/profile.mjs) · [scripts/cloud.mjs](../../scripts/cloud.mjs)

## Acceptance

- **Image:** Toggle profiles on an identical orbit. No black flash, missing livery, doubled canopy, stretched frame, stale history or swapped sky. Preserve the last playable picture until replacement is ready.
- **Engineering:** Run the paired budget protocol. A synthetic 1280 × 720 RGBA16F single-sample target costs 7.03125 MiB before overhead. Force loss during a world switch and ten load/unload loops; owned resource counts return to warm steady state. Report disjoint or missing timers as unavailable.
- **Proof:** [S02](../graphics/PROOF.md#s02) · [S04](../graphics/PROOF.md#s04) · [S09](../graphics/PROOF.md#s09) · [S14](../graphics/PROOF.md#s14) · [S16](../graphics/PROOF.md#s16) · [S19](../graphics/PROOF.md#s19). Attach the linked before/after views, exact fixture and resource delta. Label missing coverage.

## Fallback or stop condition

On allocation pressure release optional passes first, then restore safe WebGL2; if both fail, keep the diagnostic. Never infer a GPU budget from CPU time or gate a guest on adapter identity.

## Dependencies

[FLT-011](FLT-011-adaptive.md), [FLT-032](FLT-032-graphics-shot-lock.md)

## Vocabulary in context

- **Core:** [Frame Budget](../graphics/game-dev-vocabulary.md?plain=1#L387), [GPU Profiling](../graphics/game-dev-vocabulary.md?plain=1#L388), [Render Graph](../graphics/game-dev-vocabulary.md?plain=1#L397).

Use the [decision table](../graphics/DECISIONS.md) for the rationale. “No” and “Later” are boundaries, not tasks.

## Human actions

None during development. Use cloud fixtures and original, cleared assets. Physical results belong on the [final device sheet](../HARDWARE.md).
