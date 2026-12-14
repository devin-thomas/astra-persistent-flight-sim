# FLT-072 | Test whether sound and motion clarify contact

**Optional study · Proposed.** [Queue](../graphics/README.md#queue) · [Cost and review rules](../graphics/PROOF.md) · [Technique decisions](../graphics/DECISIONS.md)

## What you can see

A real wheel touching pavement is a better cue than a camera kick. This optional sensory study is not a graphics dependency or a license to change handling.

## Work

Trigger a restrained local tyre sound and visual strut response from the same contact event. Compare a softened cabin mix to exterior wind and a moving peer with bounded distance filtering. Keep Dreamspace music gesture-gated. Treat haptics as a separate opt-in hardware note with feature detection, never a requirement. Do not add character animation or new flight forces.

**Start in:** [src/experiments/fields.ts](../../src/experiments/fields.ts) · [src/engine/sim.ts](../../src/engine/sim.ts) · [src/app/runtime.ts](../../src/app/runtime.ts) · [src/engine/input.ts](../../src/engine/input.ts) · [src/engine/commands.ts](../../src/engine/commands.ts)

## Acceptance

- **Image:** With audio off, the landing still reads. With sound enabled there is a single short contact cue, not a crash effect. Reduced motion retains state and controls without bob, camera impulse or exaggerated flex.
- **Engineering:** Log event tick, gain envelope and mute transitions in a synthetic or offline graph. Test pause, seek, takeover, hidden tab, disconnect, repeated activation and denied audio. No duplicate event, simulated audibility, vibration claim or performance claim. Actual perception belongs only on the final checklist.
- **Proof:** [S03](../graphics/PROOF.md#s03) · [S04](../graphics/PROOF.md#s04) · [S09](../graphics/PROOF.md#s09) · [S10](../graphics/PROOF.md#s10) · [S11](../graphics/PROOF.md#s11) · [S15](../graphics/PROOF.md#s15). Attach the linked before/after views, exact fixture and resource delta. Label missing coverage.

## Fallback or stop condition

Use visual compression and existing silent play. Drop spatial processing and haptics before increasing latency. Do not add autoplay, permission prompts at launch or rumble as the sole source of feedback.

## Dependencies

[FLT-006](FLT-006-input.md), [FLT-015](FLT-015-dreamspace.md), [FLT-053](FLT-053-response.md), [FLT-054](FLT-054-cockpit.md), [FLT-058](FLT-058-camera-continuity.md), [FLT-063](FLT-063-all-worlds-review.md)

## Vocabulary in context

- **Lab:** [Impact Effects](../graphics/game-dev-vocabulary.md?plain=1#L330), [Spatial Audio](../graphics/game-dev-vocabulary.md?plain=1#L352), [Occlusion / Obstruction](../graphics/game-dev-vocabulary.md?plain=1#L354), [Dynamic Mixing](../graphics/game-dev-vocabulary.md?plain=1#L360), [Doppler Effect](../graphics/game-dev-vocabulary.md?plain=1#L362).
- **Later:** [Haptics / Rumble](../graphics/game-dev-vocabulary.md?plain=1#L343), [HRTF](../graphics/game-dev-vocabulary.md?plain=1#L353), [Reverb Zones](../graphics/game-dev-vocabulary.md?plain=1#L355), [Ambient Soundscapes](../graphics/game-dev-vocabulary.md?plain=1#L363).
- **No:** [Convolution Reverb](../graphics/game-dev-vocabulary.md?plain=1#L356), [Ambisonics](../graphics/game-dev-vocabulary.md?plain=1#L357).
- **Idea:** [Footstep Surface Detection](../graphics/game-dev-vocabulary.md?plain=1#L361).

Use the [decision table](../graphics/DECISIONS.md) for the rationale. “No” and “Later” are boundaries, not tasks.

## Human actions

None during development. Use cloud fixtures and original, cleared assets. Physical results belong on the [final device sheet](../HARDWARE.md).
