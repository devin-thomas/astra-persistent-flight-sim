# FLT-058 | Keep the horizon stable across views and captures

**All worlds · Proposed.** [Queue](../graphics/README.md#queue) · [Cost and review rules](../graphics/PROOF.md) · [Technique decisions](../graphics/DECISIONS.md)

## What you can see

The chase camera derives its pose directly from path and a fixed fraction of bank. Director uses tick-based interpolation. A frame-dependent spring would improve a single recording while breaking seeking, clips and fast controls.

## Work

Keep the current pilot view responsive. Test a tick-defined horizon stabilizer and look-ahead for chase only, with a zero-lag option. Use vertical field of view as canonical data and document sensor assumptions for optional focal-length controls. Preserve shortest-angle tracking and stored v1 tracks. Reset all view history on cut, seek, reset, rebase and profile change. Separate canvas captures from HUD footage.

**Start in:** [src/view/scene.ts](../../src/view/scene.ts) · [src/experiments/director.ts](../../src/experiments/director.ts) · [src/app/agent.ts](../../src/app/agent.ts) · [src/app/runtime.ts](../../src/app/runtime.ts) · [src/engine/archive.ts](../../src/engine/archive.ts) · [evidence/render-tour.mjs](../../evidence/render-tour.mjs)

## Acceptance

- **Image:** In a hard bank see the intended turn without a delayed horizon. On approach the threshold stays in frame. Cut between canopy, trailing wing and high orbit without roll whip, blocked sight line, smear, a brightness pop or a fake lens flare.
- **Engineering:** Compare fixed poses at 24/60/120 Hz draws, after a direct seek and during pause. Re-run all four film tracks and a recorded canvas clip; log decoded frames and display cadence separately. Confirm solo and authorized remote capture, cancellation, aspect changes and reduced motion.
- **Proof:** [S01](../graphics/PROOF.md#s01) · [S02](../graphics/PROOF.md#s02) · [S04](../graphics/PROOF.md#s04) · [S07](../graphics/PROOF.md#s07) · [S08](../graphics/PROOF.md#s08) · [S09](../graphics/PROOF.md#s09) · [S11](../graphics/PROOF.md#s11) · [S12](../graphics/PROOF.md#s12) · [S15](../graphics/PROOF.md#s15). Attach the linked before/after views, exact fixture and resource delta. Label missing coverage.

## Fallback or stop condition

Keep direct poses and existing track interpolation when smoothing cannot reproduce a seek. Offer PNG and camera JSON when recording is unsupported. No forced shake, head bob, deep blur or added pilot latency.

## Dependencies

[FLT-018](FLT-018-director.md), [FLT-043](FLT-043-first-image-review.md), [FLT-053](FLT-053-response.md), [FLT-054](FLT-054-cockpit.md), [FLT-055](FLT-055-guidance.md)

## Vocabulary in context

- **Idea:** [Physical Camera (Aperture, Shutter, ISO)](../graphics/game-dev-vocabulary.md?plain=1#L266).
- **Core:** [Cine Camera](../graphics/game-dev-vocabulary.md?plain=1#L267), [Focal Length / Sensor Size](../graphics/game-dev-vocabulary.md?plain=1#L268), [Camera Look-Ahead](../graphics/game-dev-vocabulary.md?plain=1#L338), [Responsive Controls](../graphics/game-dev-vocabulary.md?plain=1#L344), [Easing Curves](../graphics/game-dev-vocabulary.md?plain=1#L345), [Composition](../graphics/game-dev-vocabulary.md?plain=1#L377).
- **No:** [Camera Shake](../graphics/game-dev-vocabulary.md?plain=1#L269), [Screen Shake](../graphics/game-dev-vocabulary.md?plain=1#L336).
- **Test:** [Camera Lag / Smoothing](../graphics/game-dev-vocabulary.md?plain=1#L337).

Use the [decision table](../graphics/DECISIONS.md) for the rationale. “No” and “Later” are boundaries, not tasks.

## Human actions

None during development. Use cloud fixtures and original, cleared assets. Physical results belong on the [final device sheet](../HARDWARE.md).
