# FLT-034 | Set the scale before adding detail

**First pass · Proposed.** [Queue](../graphics/README.md#queue) · [Cost and review rules](../graphics/PROOF.md) · [Technique decisions](../graphics/DECISIONS.md)

## What you can see

Repeated boxes and identical highlights leave no reliable scale. All three worlds need materials that withstand the same close pass.

## Work

Build an original, metre-based look-development scene: unit pole, rough and mirror spheres, neutral card, painted wing section, tyre, canopy, pavement, damp rock, foliage and a lit ring segment. Pair reference observations with camera height, sun position, distance and the cue being matched. Record provenance, authored dimensions, color/data channels, intended mip use, licence and local fallback for every asset. Use the reference board, not downloaded production imagery.

**Start in:** [docs/SOURCES.md](../../docs/SOURCES.md) · [docs/LICENSES.md](../../docs/LICENSES.md) · [src/engine/aircraft.ts](../../src/engine/aircraft.ts) · [src/engine/world.ts](../../src/engine/world.ts) · [src/providers/airports.ts](../../src/providers/airports.ts) · [src/view/model.ts](../../src/view/model.ts) · [src/view/scenery.ts](../../src/view/scenery.ts)

## Acceptance

- **Image:** At wheel height, chase distance and 300 m altitude, rubber, acrylic, painted metal and bare metal remain distinguishable without naming them. A 1 m prop projects at the expected size next to the 52 m Northpoint strip. A Lucid mineral sample still reads under neutral light.
- **Engineering:** Check fixture projection against focal length and measured distances within one pixel for an unobscured central ruler. Diff the asset manifest against imports; synthetic/offline paths need no external calls. Validate custom accents and all four airframes.
- **Proof:** [S01](../graphics/PROOF.md#s01) · [S03](../graphics/PROOF.md#s03) · [S06](../graphics/PROOF.md#s06) · [S07](../graphics/PROOF.md#s07) · [S09](../graphics/PROOF.md#s09) · [S11](../graphics/PROOF.md#s11) · [S17](../graphics/PROOF.md#s17) · [S19](../graphics/PROOF.md#s19). Attach the linked before/after views, exact fixture and resource delta. Label missing coverage.

## Fallback or stop condition

Replace an uncleared texture with an authored pattern or procedural mask. Keep a scaled primitive for review if needed, but do not promote it as finished artwork.

## Dependencies

[FLT-004](FLT-004-aircraft.md), [FLT-005](FLT-005-world-contract.md), [FLT-032](FLT-032-graphics-shot-lock.md)

## Vocabulary in context

- **Bake:** [Three-Point Lighting](../graphics/game-dev-vocabulary.md?plain=1#L34), [Bounce Card / Fill Light](../graphics/game-dev-vocabulary.md?plain=1#L36), [Path Tracing](../graphics/game-dev-vocabulary.md?plain=1#L101).
- **Core:** [Color Scripting](../graphics/game-dev-vocabulary.md?plain=1#L380), [Scale Reference](../graphics/game-dev-vocabulary.md?plain=1#L382).

Use the [decision table](../graphics/DECISIONS.md) for the rationale. “No” and “Later” are boundaries, not tasks.

## Human actions

None during development. Use cloud fixtures and original, cleared assets. Physical results belong on the [final device sheet](../HARDWARE.md).
