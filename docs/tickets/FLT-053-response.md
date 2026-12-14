# FLT-053 | Connect control surfaces, propellers and touchdown to flight state

**All worlds · Proposed.** [Queue](../graphics/README.md#queue) · [Cost and review rules](../graphics/PROOF.md) · [Technique decisions](../graphics/DECISIONS.md)

## What you can see

Multiplying total elapsed time by the latest throttle can snap rotor phase. The airframe banks without moving its hinged surfaces; the wheel acts as a binary switch.

## Work

Define presentation-only hinges and travel limits from existing controls. Animate ailerons, rudder, elevator, spoiler if visibly justified, strut compression and subtle load flex. Drive props and fans with a continuously integrated tick phase or an explicitly reproducible phase function; blend to a shutter-weighted disc at speed. Define how replay seek, dropped draws and peer joins reconstruct pose without changing authoritative state.

**Start in:** [src/view/model.ts](../../src/view/model.ts) · [src/view/scene.ts](../../src/view/scene.ts) · [src/view/formation.ts](../../src/view/formation.ts) · [src/engine/sim.ts](../../src/engine/sim.ts) · [src/engine/session.ts](../../src/engine/session.ts) · [src/engine/archive.ts](../../src/engine/archive.ts)

## Acceptance

- **Image:** Slow footage shows opposite aileron motion, clean hinges, smooth throttle response and compression at touchdown. At speed the rotor is not a strobing solid blade. No cartoon recoil; the craft responds before the spectator camera settles.
- **Engineering:** Use a stepped throttle, rapid reversals, pause, reset, seek, takeover and interpolation on two clients. Compare transforms at equal ticks across 24/60/120 Hz presentation and after a skip. Keep all existing state hashes, landing results and direct pilot authority.
- **Proof:** [S02](../graphics/PROOF.md#s02) · [S03](../graphics/PROOF.md#s03) · [S04](../graphics/PROOF.md#s04) · [S07](../graphics/PROOF.md#s07) · [S08](../graphics/PROOF.md#s08) · [S09](../graphics/PROOF.md#s09) · [S15](../graphics/PROOF.md#s15). Attach the linked before/after views, exact fixture and resource delta. Label missing coverage.

## Fallback or stop condition

Use simple rigid pivots, fixed extended gear where appropriate and a speed-weighted non-flashing disc. Remove secondary movement before introducing delayed inputs, new physics, unstable phase or visual disagreement about the controls.

## Dependencies

[FLT-037](FLT-037-wheel-datum.md), [FLT-052](FLT-052-fleet.md)

## Vocabulary in context

- **Test:** [Per-Object Motion Blur](../graphics/game-dev-vocabulary.md?plain=1#L260), [Additive Animation](../graphics/game-dev-vocabulary.md?plain=1#L302), [Blend Shapes / Morph Targets](../graphics/game-dev-vocabulary.md?plain=1#L309).
- **Later:** [Skeletal Animation](../graphics/game-dev-vocabulary.md?plain=1#L290).
- **Idea:** [Control Rig](../graphics/game-dev-vocabulary.md?plain=1#L291), [Blend Spaces](../graphics/game-dev-vocabulary.md?plain=1#L297), [Physical Animation](../graphics/game-dev-vocabulary.md?plain=1#L304), [Soft Body](../graphics/game-dev-vocabulary.md?plain=1#L328), [Juice](../graphics/game-dev-vocabulary.md?plain=1#L342), [Anticipation](../graphics/game-dev-vocabulary.md?plain=1#L347).
- **No:** [Motion Matching](../graphics/game-dev-vocabulary.md?plain=1#L295), [Root Motion](../graphics/game-dev-vocabulary.md?plain=1#L299), [Motion Warping](../graphics/game-dev-vocabulary.md?plain=1#L300), [Ragdoll](../graphics/game-dev-vocabulary.md?plain=1#L303), [Destruction](../graphics/game-dev-vocabulary.md?plain=1#L324), [Fracture](../graphics/game-dev-vocabulary.md?plain=1#L325), [Rigid Body Physics](../graphics/game-dev-vocabulary.md?plain=1#L326), [Hit Stop](../graphics/game-dev-vocabulary.md?plain=1#L335), [Input Buffering](../graphics/game-dev-vocabulary.md?plain=1#L340), [Animation Canceling](../graphics/game-dev-vocabulary.md?plain=1#L341), [Squash & Stretch](../graphics/game-dev-vocabulary.md?plain=1#L346).
- **Core:** [Animation Blending](../graphics/game-dev-vocabulary.md?plain=1#L296), [State Machines](../graphics/game-dev-vocabulary.md?plain=1#L298), [Procedural Animation](../graphics/game-dev-vocabulary.md?plain=1#L301), [Secondary Motion](../graphics/game-dev-vocabulary.md?plain=1#L312), [Vehicle Physics](../graphics/game-dev-vocabulary.md?plain=1#L327), [Follow-Through](../graphics/game-dev-vocabulary.md?plain=1#L348).

Use the [decision table](../graphics/DECISIONS.md) for the rationale. “No” and “Later” are boundaries, not tasks.

## Human actions

None during development. Use cloud fixtures and original, cleared assets. Physical results belong on the [final device sheet](../HARDWARE.md).
