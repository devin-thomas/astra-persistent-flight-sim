# FLT-032 | Lock the cameras before moving the sun

**First pass · Proposed.** [Queue](../graphics/README.md#queue) · [Cost and review rules](../graphics/PROOF.md) · [Technique decisions](../graphics/DECISIONS.md)

## What you can see

The tour is reproducible, but its four cuts never show tyre contact or cross a coast twice. A 20 × 12 grid of averaged colors can pass while every tree jumps.

## Work

Create a versioned shot manifest and loopback runner. Reuse the local manual clock, exact tour poses, fixture observations and hop commands. Capture pre-change and candidate source IDs, HUD-on screenshots, clean canvas, state hash, per-shot inputs, actual backend, pixel dimensions and uncropped PNGs. Reset the experiment registry and temporal state between takes. Save target crops with their full frames. Keep the original profile reference frozen.

**Start in:** [evidence/render-tour.mjs](../../evidence/render-tour.mjs) · [scripts/runner.mjs](../../scripts/runner.mjs) · [scripts/profile.mjs](../../scripts/profile.mjs) · [src/app/agent.ts](../../src/app/agent.ts) · [src/engine/commands.ts](../../src/engine/commands.ts) · [src/engine/archive.ts](../../src/engine/archive.ts)

## Acceptance

- **Image:** At identical ticks, the wingtip, tower base and runway corners register in paired frames unless geometry or camera intentionally changed. Inspect full speed, paused and frame-step, including the two frames either side of a cut.
- **Engineering:** Two fresh contexts per backend produce identical simulation hashes for matching input fixtures. Log the real adapter and selected mode, block outside requests and label fallbacks. A deliberate camera or seed mismatch must invalidate the pair. Reproduce all four 0/120/239 frame samples.
- **Proof:** [S01](../graphics/PROOF.md#s01) · [S02](../graphics/PROOF.md#s02) · [S03](../graphics/PROOF.md#s03) · [S04](../graphics/PROOF.md#s04) · [S05](../graphics/PROOF.md#s05) · [S07](../graphics/PROOF.md#s07) · [S08](../graphics/PROOF.md#s08) · [S09](../graphics/PROOF.md#s09). Attach the linked before/after views, exact fixture and resource delta. Label missing coverage.

## Fallback or stop condition

If the backend, fixture, size or tick drifts, report an invalid comparison, not a win. A missing backend stays untested. Reuse the old smoke tests; do not refresh goldens to silence a failure.

## Dependencies

[FLT-003](FLT-003-renderer.md), [FLT-018](FLT-018-director.md), [FLT-025](FLT-025-agent-local.md), [FLT-030](FLT-030-deployment.md)

## Human actions

None during development. Use cloud fixtures and original, cleared assets. Physical results belong on the [final device sheet](../HARDWARE.md).
