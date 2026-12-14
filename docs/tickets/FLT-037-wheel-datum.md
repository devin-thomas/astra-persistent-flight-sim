# FLT-037 | Put all four aircraft on the runway

**First pass · Proposed.** [Queue](../graphics/README.md#queue) · [Cost and review rules](../graphics/PROOF.md) · [Technique decisions](../graphics/DECISIONS.md)

## What you can see

At rest the tyre bottom sits at 19.04 m against a runway top of 19.36 m. All gear vanishes on the same altitude threshold. The error affects peers as well as the local aircraft.

## Work

Define an explicit visual contact plane, pavement thickness and axle offsets per airframe. Align the finished surface to the immutable ground datum, excluding coplanar terrain and paint conflicts. Check prop arc clearance. Keep fixed gear on the trainer. For retractable designs use a continuous, reversible presentation curve driven by existing flight state, with a documented extended fallback. Never alter collision, lift, braking or saves.

**Start in:** [src/view/model.ts](../../src/view/model.ts) · [src/view/scene.ts](../../src/view/scene.ts) · [src/view/scenery.ts](../../src/view/scenery.ts) · [src/view/formation.ts](../../src/view/formation.ts) · [src/engine/sim.ts](../../src/engine/sim.ts) · [src/engine/commands.ts](../../src/engine/commands.ts)

## Acceptance

- **Image:** Use a low orbit at rest, rotation, flare and rollout. Tyre sidewalls meet the pavement instead of disappearing into it. The prop clears the runway. No instant gear disappearance at 25 m; the same contact holds for a spectator.
- **Engineering:** On level spawn the lowest loaded tyre is within 0.02 m of the visible surface on all four craft. Step ticks 1854/1855 and 3596/3597 with the stock hop, verify no one-tick swap and compare exact baseline touchdown tick, sink and result. Sweep the generated runway widths and headings.
- **Proof:** [S03](../graphics/PROOF.md#s03) · [S04](../graphics/PROOF.md#s04) · [S08](../graphics/PROOF.md#s08) · [S11](../graphics/PROOF.md#s11) · [S15](../graphics/PROOF.md#s15). Attach the linked before/after views, exact fixture and resource delta. Label missing coverage.

## Fallback or stop condition

Use fully exposed, correctly placed wheels if rig state cannot be reconstructed. A hidden wheel, raised collision floor, gameplay gear requirement or different remote pose fails.

## Dependencies

[FLT-032](FLT-032-graphics-shot-lock.md), [FLT-034](FLT-034-scale-and-reference.md)

## Vocabulary in context

- **Idea:** [IK (Inverse Kinematics)](../graphics/game-dev-vocabulary.md?plain=1#L292), [Foot IK / Foot Placement](../graphics/game-dev-vocabulary.md?plain=1#L294).
- **No:** [Coyote Time](../graphics/game-dev-vocabulary.md?plain=1#L339).

Use the [decision table](../graphics/DECISIONS.md) for the rationale. “No” and “Later” are boundaries, not tasks.

## Human actions

None during development. Use cloud fixtures and original, cleared assets. Physical results belong on the [final device sheet](../HARDWARE.md).
