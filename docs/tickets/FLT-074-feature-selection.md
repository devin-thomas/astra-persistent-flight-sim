# FLT-074 | Choose the cheapest combination that actually reads better

**Selection · Proposed.** [Queue](../graphics/README.md#queue) · [Cost and review rules](../graphics/PROOF.md) · [Technique decisions](../graphics/DECISIONS.md)

## What you can see

Individually successful effects compete for the same depth, fill and memory budget. A benchmark winner on one camera can make every other view worse.

## Work

Use the candidate table in PROOF. Record every FLT-064 through FLT-073 decision as not run, rejected, retained for study or accepted for an explicit capability set. No candidate is mandatory. Require completed isolated receipts for selected ones and an all-on versus all-off replay; capture any new conflicts. Define a rollback switch per pass. Keep style and performance selectors orthogonal.

**Start in:** [src/engine/quality.ts](../../src/engine/quality.ts) · [src/app/quality.ts](../../src/app/quality.ts) · [src/app/runtime.ts](../../src/app/runtime.ts) · [scripts/profile.mjs](../../scripts/profile.mjs) · [scripts/cloud.mjs](../../scripts/cloud.mjs)

## Acceptance

- **Image:** Review blind pairs with the same focal length and exposure. Every selected effect needs a named visible improvement in motion. No world, device profile or control view loses the underlying art direction; high-cost mode must do more than sharpen.
- **Engineering:** Run the combined worst-case allocations and profile hysteresis with real missing-feature tests. Verify silent, offscreen-only and no-history paths. Reject unsupported default selection, frame-budget violations, unresolved mandatory failures or treating a missing timer as free work.
- **Proof:** [S02](../graphics/PROOF.md#s02) · [S03](../graphics/PROOF.md#s03) · [S04](../graphics/PROOF.md#s04) · [S05](../graphics/PROOF.md#s05) · [S06](../graphics/PROOF.md#s06) · [S07](../graphics/PROOF.md#s07) · [S08](../graphics/PROOF.md#s08) · [S09](../graphics/PROOF.md#s09) · [S10](../graphics/PROOF.md#s10) · [S11](../graphics/PROOF.md#s11) · [S12](../graphics/PROOF.md#s12) · [S14](../graphics/PROOF.md#s14) · [S16](../graphics/PROOF.md#s16) · [S19](../graphics/PROOF.md#s19). Attach the linked before/after views, exact fixture and resource delta. Label missing coverage.

## Fallback or stop condition

Ship the Core-only recommendation if no combination clears the gates. Keep unmeasured hardware options off by default pending evidence. Never make a successful Core review wait for every optional experiment.

## Dependencies

[FLT-063](FLT-063-all-worlds-review.md)

## Human actions

None during development. Use cloud fixtures and original, cleared assets. Physical results belong on the [final device sheet](../HARDWARE.md).
