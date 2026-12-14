# FLT-069 | Can a reconstruction pass keep the prop and wires sharp?

**Optional study · Proposed.** [Queue](../graphics/README.md#queue) · [Cost and review rules](../graphics/PROOF.md) · [Technique decisions](../graphics/DECISIONS.md)

## What you can see

Temporal accumulation can steady fine edges but leave yesterday’s wing behind today’s plane. World rebases and nonconsecutive replay samples are especially hostile to naive velocity.

## Work

Compare Core spatial AA to a native-scale TRAA experiment and a separate lower-input TAAU experiment. Supply correct depth, velocity and camera jitter for camera and movers. Use explicit history rejection for transparent particles, rotors, disocclusion, cuts, resize, reseed, device recovery and camera jumps. Keep HUD after reconstruction. Follow the pinned sample constraints; do not stack these on MSAA.

**Start in:** [src/view/render.ts](../../src/view/render.ts) · [src/view/scene.ts](../../src/view/scene.ts) · [src/view/formation.ts](../../src/view/formation.ts) · [src/experiments/director.ts](../../src/experiments/director.ts) · [src/app/runtime.ts](../../src/app/runtime.ts)

## Acceptance

- **Image:** The tip stripe and wet runway crawl less without a double prop, smeared white text, stale jet contour or red flare on a cold cut. Returning to a paused view does not alter the livery.
- **Engineering:** Use consecutive frames, not the tour sample jumps. Compare the motion-compensated shimmer metric and per-crop ghost residuals to native references at matched output. Demonstrate first-frame reset on every listed discontinuity and a valid history budget. Log velocity attachment support.
- **Proof:** [S02](../graphics/PROOF.md#s02) · [S04](../graphics/PROOF.md#s04) · [S05](../graphics/PROOF.md#s05) · [S06](../graphics/PROOF.md#s06) · [S08](../graphics/PROOF.md#s08) · [S09](../graphics/PROOF.md#s09) · [S11](../graphics/PROOF.md#s11) · [S12](../graphics/PROOF.md#s12) · [S16](../graphics/PROOF.md#s16). Attach the linked before/after views, exact fixture and resource delta. Label missing coverage.

## Fallback or stop condition

Reject temporal processing if it improves static frames alone. Resolve spatially on first frame, invalid or absent velocity and unsupported attachments. No vendor branding, generated simulation frames or delayed controls.

## Dependencies

[FLT-053](FLT-053-response.md), [FLT-055](FLT-055-guidance.md), [FLT-058](FLT-058-camera-continuity.md), [FLT-062](FLT-062-stable-edges.md), [FLT-063](FLT-063-all-worlds-review.md)

## Vocabulary in context

- **Idea:** [SVGF / Temporal Denoiser](../graphics/game-dev-vocabulary.md?plain=1#L103), [TSR (Temporal Super Resolution)](../graphics/game-dev-vocabulary.md?plain=1#L275), [FSR](../graphics/game-dev-vocabulary.md?plain=1#L277).
- **No:** [NRD-style Denoising](../graphics/game-dev-vocabulary.md?plain=1#L104), [DLSS](../graphics/game-dev-vocabulary.md?plain=1#L276), [XeSS](../graphics/game-dev-vocabulary.md?plain=1#L278), [Frame Generation](../graphics/game-dev-vocabulary.md?plain=1#L286).
- **Lab:** [TAA (Temporal Anti-Aliasing)](../graphics/game-dev-vocabulary.md?plain=1#L274), [Temporal Reprojection](../graphics/game-dev-vocabulary.md?plain=1#L282), [Jitter](../graphics/game-dev-vocabulary.md?plain=1#L283), [Motion Vectors](../graphics/game-dev-vocabulary.md?plain=1#L284).

Use the [decision table](../graphics/DECISIONS.md) for the rationale. “No” and “Later” are boundaries, not tasks.

## Human actions

None during development. Use cloud fixtures and original, cleared assets. Physical results belong on the [final device sheet](../HARDWARE.md).
