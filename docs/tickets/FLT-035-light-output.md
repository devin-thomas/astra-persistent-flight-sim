# FLT-035 | Keep detail in white wings and shaded cabins

**First pass · Proposed.** [Queue](../graphics/README.md#queue) · [Cost and review rules](../graphics/PROOF.md) · [Technique decisions](../graphics/DECISIONS.md)

## What you can see

The current shared renderer has no explicit tone curve. Changing exposure by tinting each mesh leaves the bright sky, panel shadows and display labels fighting one another.

## Work

Define linear light through shading and compositing. Tag base color and emissive art as color, normals and masks as data. Compare a neutral mapping, AgX and ACES-filmic under one fixed reference exposure and white balance; choose one transform to SDR output. Check direct-to-screen, offscreen, PNG, video and HUD paths for an omitted or second conversion. Count float-target bytes and probe the actual resolve format.

**Start in:** [src/view/render.ts](../../src/view/render.ts) · [src/view/air.ts](../../src/view/air.ts) · [src/view/model.ts](../../src/view/model.ts) · [src/app/runtime.ts](../../src/app/runtime.ts) · [scripts/contrast.mjs](../../scripts/contrast.mjs)

## Acceptance

- **Image:** White paint keeps seams in direct sun, rubber retains tread in shade and pink rings retain hue at the horizon. Review a grey ramp and compare original livery chips before any look adjustment. HUD whites stay outside scene grading.
- **Engineering:** For the neutral fixture, an sRGB round trip without grading stays within two 8-bit code values per channel. Record the chosen curve, exposure and clipped-pixel masks per material; reject new clipped borders outside designated sun or emitter cores. Repeat contrast checks over the brightest and darkest plates.
- **Proof:** [S01](../graphics/PROOF.md#s01) · [S02](../graphics/PROOF.md#s02) · [S03](../graphics/PROOF.md#s03) · [S09](../graphics/PROOF.md#s09) · [S11](../graphics/PROOF.md#s11) · [S17](../graphics/PROOF.md#s17). Attach the linked before/after views, exact fixture and resource delta. Label missing coverage.

## Fallback or stop condition

Use a fixed exposure and a single direct output conversion on constrained devices. If float render or resolve fails, select the range-limited path explicitly and rerun the ramp; never silently double-encode.

## Dependencies

[FLT-033](FLT-033-frame-cost-ledger.md), [FLT-034](FLT-034-scale-and-reference.md)

## Vocabulary in context

- **Core:** [Physically Based Light Units (Lux, Lumens, Candela)](../graphics/game-dev-vocabulary.md?plain=1#L44), [Albedo / Base Color](../graphics/game-dev-vocabulary.md?plain=1#L112), [HDR Rendering](../graphics/game-dev-vocabulary.md?plain=1#L244), [Tone Mapping](../graphics/game-dev-vocabulary.md?plain=1#L245), [Color Grading](../graphics/game-dev-vocabulary.md?plain=1#L249), [White Balance](../graphics/game-dev-vocabulary.md?plain=1#L270).
- **Test:** [ACES](../graphics/game-dev-vocabulary.md?plain=1#L246), [Filmic Tone Curve](../graphics/game-dev-vocabulary.md?plain=1#L247), [AgX](../graphics/game-dev-vocabulary.md?plain=1#L248).
- **Bake:** [LUTs](../graphics/game-dev-vocabulary.md?plain=1#L250).
- **Idea:** [EV100 Exposure](../graphics/game-dev-vocabulary.md?plain=1#L252).

Use the [decision table](../graphics/DECISIONS.md) for the rationale. “No” and “Later” are boundaries, not tasks.

## Human actions

None during development. Use cloud fixtures and original, cleared assets. Physical results belong on the [final device sheet](../HARDWARE.md).
