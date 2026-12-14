# FLT-062 | Preserve runway edges as resolution changes

**All worlds · Proposed.** [Queue](../graphics/README.md#queue) · [Cost and review rules](../graphics/PROOF.md) · [Technique decisions](../graphics/DECISIONS.md)

## What you can see

Antialiasing is requested, not verified per target. Density, resolution and atmosphere can change together. Small decals and bright water glints can shimmer even with multi-sampled geometry.

## Work

Inspect actual render-target sample counts and resolves. Filter normal and gloss variance, mips and pavement stripes before comparing MSAA with a single-sample spatial resolve. Apply the chosen resolve in its documented color domain. Keep HUD at display resolution. Bound automatic resolution changes with the existing hysteresis and respect manual workload overrides; keep the optional temporal study separate.

**Start in:** [src/view/render.ts](../../src/view/render.ts) · [src/app/runtime.ts](../../src/app/runtime.ts) · [src/app/quality.ts](../../src/app/quality.ts) · [src/engine/quality.ts](../../src/engine/quality.ts) · [src/app/hud.ts](../../src/app/hud.ts) · [test/quality.test.ts](../../test/quality.test.ts) · [scripts/profile.mjs](../../scripts/profile.mjs)

## Acceptance

- **Image:** Pitch along a centre stripe at shallow angle and roll the silver edge of Vector. The line stays continuous, white glints do not scintillate and an overlay stays equally sharp when the scene steps down. No pumping or blur of small labels.
- **Engineering:** Run the shimmer and step tests in PROOF. Verify actual size with DPR cap, portrait rotation, custom scale and safe mode; trigger the 35-slow/240-fast counter behavior and cooldown. Compare fixed traces across profiles and both backends, including missing MSAA support.
- **Proof:** [S01](../graphics/PROOF.md#s01) · [S03](../graphics/PROOF.md#s03) · [S04](../graphics/PROOF.md#s04) · [S06](../graphics/PROOF.md#s06) · [S08](../graphics/PROOF.md#s08) · [S11](../graphics/PROOF.md#s11) · [S12](../graphics/PROOF.md#s12) · [S16](../graphics/PROOF.md#s16) · [S19](../graphics/PROOF.md#s19). Attach the linked before/after views, exact fixture and resource delta. Label missing coverage.

## Fallback or stop condition

Use one low-cost spatial filter only where it improves measured edges; otherwise keep the native resolved image. Never enable temporal history implicitly, force oversampling or sharpen a thin line into a double contour.

## Dependencies

[FLT-033](FLT-033-frame-cost-ledger.md), [FLT-035](FLT-035-light-output.md), [FLT-055](FLT-055-guidance.md), [FLT-058](FLT-058-camera-continuity.md), [FLT-061](FLT-061-asset-residency.md)

## Vocabulary in context

- **Core:** [Specular Anti-Aliasing](../graphics/game-dev-vocabulary.md?plain=1#L88), [Mipmapping](../graphics/game-dev-vocabulary.md?plain=1#L182), [MSAA](../graphics/game-dev-vocabulary.md?plain=1#L279), [Dynamic Resolution](../graphics/game-dev-vocabulary.md?plain=1#L285).
- **Test:** [Alpha-to-Coverage](../graphics/game-dev-vocabulary.md?plain=1#L233), [Sharpening](../graphics/game-dev-vocabulary.md?plain=1#L265), [FXAA](../graphics/game-dev-vocabulary.md?plain=1#L280), [SMAA](../graphics/game-dev-vocabulary.md?plain=1#L281).
- **No:** [Variable Rate Shading](../graphics/game-dev-vocabulary.md?plain=1#L393).

Use the [decision table](../graphics/DECISIONS.md) for the rationale. “No” and “Later” are boundaries, not tasks.

## Human actions

None during development. Use cloud fixtures and original, cleared assets. Physical results belong on the [final device sheet](../HARDWARE.md).
