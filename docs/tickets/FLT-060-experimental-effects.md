# FLT-060 | Let experiments demonstrate techniques without obscuring flight

**All worlds · Proposed.** [Queue](../graphics/README.md#queue) · [Cost and review rules](../graphics/PROOF.md) · [Technique decisions](../graphics/DECISIONS.md)

## What you can see

The refraction field can occupy the centre of the forward view. Its independent WebGL2 display and CPU fallback are not evidence that the 3D renderer refracts the ocean or supports compute on every path.

## Work

Make the field a distinct movable or bounded analysis surface, with full-art mode only by choice. Define world-space particle ownership, emissive limits, soft intersections where depth is valid, per-effect bounds and distance fades. Track the independent context, feedback history and CPU fallback separately. Keep all eight field mechanisms and their parameter controls.

**Start in:** [src/experiments/loom.ts](../../src/experiments/loom.ts) · [src/experiments/sculpt.ts](../../src/experiments/sculpt.ts) · [src/experiments/registry.ts](../../src/experiments/registry.ts) · [src/app/runtime.ts](../../src/app/runtime.ts) · [src/app/studio.ts](../../src/app/studio.ts) · [scripts/gpu.mjs](../../scripts/gpu.mjs)

## Acceptance

- **Image:** Tour every pattern while banked. The analytical display remains intentional, not a scene artifact. The default runway and instruments stay visible, dream particles soften against rock and weather never streaks across the panel.
- **Engineering:** Exercise all eight modes through normal flight, Showcase and Lab. Test context loss in the independent display, CPU fallback, reduced motion, settings changes and Shift + Escape during stress. Count both contexts’ target bytes and distinguish submission from GPU time.
- **Proof:** [S09](../graphics/PROOF.md#s09) · [S10](../graphics/PROOF.md#s10) · [S11](../graphics/PROOF.md#s11) · [S12](../graphics/PROOF.md#s12) · [S13](../graphics/PROOF.md#s13) · [S14](../graphics/PROOF.md#s14) · [S16](../graphics/PROOF.md#s16). Attach the linked before/after views, exact fixture and resource delta. Label missing coverage.

## Fallback or stop condition

Retain the labeled reduced field, fewer opaque particles and a clear central sight line. If depth-aware fading is unavailable, thin by distance or disable decorative layers, not the controls.

## Dependencies

[FLT-019](FLT-019-gpu-playground.md), [FLT-033](FLT-033-frame-cost-ledger.md), [FLT-051](FLT-051-living-weather.md), [FLT-056](FLT-056-lucid-reach.md), [FLT-057](FLT-057-data-in-space.md)

## Vocabulary in context

- **Core:** [Particle Systems](../graphics/game-dev-vocabulary.md?plain=1#L317), [Overdraw Reduction](../graphics/game-dev-vocabulary.md?plain=1#L394).
- **Idea:** [Niagara-style VFX](../graphics/game-dev-vocabulary.md?plain=1#L319), [Fluid Simulation](../graphics/game-dev-vocabulary.md?plain=1#L322).
- **Test:** [Soft Particles](../graphics/game-dev-vocabulary.md?plain=1#L321), [Screen-Space Effects](../graphics/game-dev-vocabulary.md?plain=1#L331).

Use the [decision table](../graphics/DECISIONS.md) for the rationale. “No” and “Later” are boundaries, not tasks.

## Human actions

None during development. Use cloud fixtures and original, cleared assets. Physical results belong on the [final device sheet](../HARDWARE.md).
