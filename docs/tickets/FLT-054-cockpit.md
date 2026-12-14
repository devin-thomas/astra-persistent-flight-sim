# FLT-054 | Put the pilot in a real space

**All worlds · Proposed.** [Queue](../graphics/README.md#queue) · [Cost and review rules](../graphics/PROOF.md) · [Technique decisions](../graphics/DECISIONS.md)

## What you can see

Cockpit mode hides the body and attaches two struts and two blocks to a camera. Nothing ties the panel to a specific aircraft or shows its instruments in space.

## Work

Build per-aircraft sill, gasket, coaming, glareshield, forward nose or ring edge and a small readable instrument cluster. Drive gauges from the same telemetry as HUD and Split Cockpit, with units and contrast. Reference a metre-scale eye position and review near clipping, glass reflections and sight lines in portrait and landscape. Keep the current HUD and assist controls available.

**Start in:** [src/view/scene.ts](../../src/view/scene.ts) · [src/view/model.ts](../../src/view/model.ts) · [src/app/hud.ts](../../src/app/hud.ts) · [src/app/companion.ts](../../src/app/companion.ts) · [src/app/mobile.css](../../src/app/mobile.css) · [src/engine/sim.ts](../../src/engine/sim.ts)

## Acceptance

- **Image:** Runway centre and horizon are visible from the seat. The pilot can distinguish a long glider nose from Halo’s ring without the title. A reflected cloud is subordinate to the forward view and the panel is not a dead black rectangle.
- **Engineering:** At three pitches and two aspects compare tape speed, altitude, heading and bank to authoritative values with identical rounding and units. Test near clip, resize, camera switch, reduced motion, low light, touch reach and companion revocation.
- **Proof:** [S03](../graphics/PROOF.md#s03) · [S04](../graphics/PROOF.md#s04) · [S07](../graphics/PROOF.md#s07) · [S09](../graphics/PROOF.md#s09) · [S10](../graphics/PROOF.md#s10) · [S11](../graphics/PROOF.md#s11) · [S12](../graphics/PROOF.md#s12). Attach the linked before/after views, exact fixture and resource delta. Label missing coverage.

## Fallback or stop condition

Use a shaped matte coaming, stable foreground geometry and sharp 2D instrumentation. Remove reflective glass layers if they obscure the threshold. Never invent gauges with simulated values unrelated to flight state.

## Dependencies

[FLT-035](FLT-035-light-output.md), [FLT-037](FLT-037-wheel-datum.md), [FLT-048](FLT-048-northpoint.md), [FLT-052](FLT-052-fleet.md)

## Vocabulary in context

- **Later:** [Sheen](../graphics/game-dev-vocabulary.md?plain=1#L128).
- **No:** [Full-Body IK](../graphics/game-dev-vocabulary.md?plain=1#L293), [Hair / Groom](../graphics/game-dev-vocabulary.md?plain=1#L306), [Strand Hair](../graphics/game-dev-vocabulary.md?plain=1#L307), [Facial Animation](../graphics/game-dev-vocabulary.md?plain=1#L308), [Eye Shading](../graphics/game-dev-vocabulary.md?plain=1#L310), [Skin Shading](../graphics/game-dev-vocabulary.md?plain=1#L311).

Use the [decision table](../graphics/DECISIONS.md) for the rationale. “No” and “Later” are boundaries, not tasks.

## Human actions

None during development. Use cloud fixtures and original, cleared assets. Physical results belong on the [final device sheet](../HARDWARE.md).
