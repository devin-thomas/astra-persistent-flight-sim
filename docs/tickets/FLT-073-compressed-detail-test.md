# FLT-073 | Budget the last metre of texture detail

**Optional study · Proposed.** [Queue](../graphics/README.md#queue) · [Cost and review rules](../graphics/PROOF.md) · [Technique decisions](../graphics/DECISIONS.md)

## What you can see

A sharp panel close-up cannot justify a slow first flight. Aggressive compression can also destroy roughness and produce speckling at a distance.

## Work

Compare authored procedural and small conventional local mip chains with a locally hosted KTX2 test using the pinned loader, explicit transcode capability checks, attributable toolchain, and a coarse always-available base. Pack repeated trim and masks with gutters. Test a bounded higher-resolution page only where a crop is genuinely lacking. Avoid runtime third-party assets.

**Start in:** [src/view/render.ts](../../src/view/render.ts) · [src/view/scenery.ts](../../src/view/scenery.ts) · [src/view/model.ts](../../src/view/model.ts) · [scripts/licenses.mjs](../../scripts/licenses.mjs) · [vite.config.ts](../../vite.config.ts) · [docs/LICENSES.md](../../docs/LICENSES.md)

## Acceptance

- **Image:** Under sweeping highlights the canopy surround retains one seam, cabin markings remain legible and distant runway paint does not break into blocks. A missing optional file never replaces the entire aircraft with a grey shape.
- **Engineering:** Measure transfer, worker startup, decode and upload latency, CPU and GPU copies, mips and overlap on both renderers. Test forced unsupported format, cancelled decode, failed worker, offline guest and repeated camera changes. Separate source compression ratio from native residency.
- **Proof:** [S01](../graphics/PROOF.md#s01) · [S03](../graphics/PROOF.md#s03) · [S04](../graphics/PROOF.md#s04) · [S07](../graphics/PROOF.md#s07) · [S11](../graphics/PROOF.md#s11) · [S16](../graphics/PROOF.md#s16) · [S19](../graphics/PROOF.md#s19). Attach the linked before/after views, exact fixture and resource delta. Label missing coverage.

## Fallback or stop condition

Keep generated local material and atlas if compression saves no peak bytes or hurts the reference. No paid textures, unlicensed decoders, default virtual-texture system or extra guest request before takeoff.

## Dependencies

[FLT-034](FLT-034-scale-and-reference.md), [FLT-041](FLT-041-kestrel-closeup.md), [FLT-045](FLT-045-strata.md), [FLT-048](FLT-048-northpoint.md), [FLT-061](FLT-061-asset-residency.md), [FLT-063](FLT-063-all-worlds-review.md)

## Vocabulary in context

- **Later:** [Virtual Texturing](../graphics/game-dev-vocabulary.md?plain=1#L180).

Use the [decision table](../graphics/DECISIONS.md) for the rationale. “No” and “Later” are boundaries, not tasks.

## Human actions

None during development. Use cloud fixtures and original, cleared assets. Physical results belong on the [final device sheet](../HARDWARE.md).
