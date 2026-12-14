# FLT-055 | Keep guidance visible without painting a neon hoop over the sky

**All worlds · Proposed.** [Queue](../graphics/README.md#queue) · [Cost and review rules](../graphics/PROOF.md) · [Technique decisions](../graphics/DECISIONS.md)

## What you can see

The luminous double torus dominates the approach, points toward the heading and uses the same silhouette as Dreamspace geometry. A navigation hint should not masquerade as an object in the landscape.

## Work

Separate scene, optional world hints and crisp instrument overlays. Replace full-bright tubes with thin gate segments, bearing ticks, range and an offscreen pointer. Preserve the 78 m navigation and race test and the separate exploration radius. Offer clean Director output and an explicit guidance setting. Keep accessible text, touch targets and distinct ghost and peer treatments.

**Start in:** [src/view/scene.ts](../../src/view/scene.ts) · [src/view/ghost.ts](../../src/view/ghost.ts) · [src/app/hud.ts](../../src/app/hud.ts) · [src/app/map.ts](../../src/app/map.ts) · [src/app/style.css](../../src/app/style.css) · [src/app/mobile.css](../../src/app/mobile.css) · [src/engine/activity.ts](../../src/engine/activity.ts) · [scripts/contrast.mjs](../../scripts/contrast.mjs)

## Acceptance

- **Image:** On a bright horizon and in purple fog, identify the current target, its direction and distance without covering the runway. The flight itself remains readable in greyscale. Free flight and clean captures contain no unintended markers.
- **Engineering:** Re-run guest keyboard and touch progression, all six gate transitions, landing and exploration. Match authoritative results with hints toggled. Sample actual label contrast (4.5:1 normal, 3:1 large), focus and safe areas at all inspection sizes. Verify agent captures respect existing visibility and grants.
- **Proof:** [S01](../graphics/PROOF.md#s01) · [S02](../graphics/PROOF.md#s02) · [S04](../graphics/PROOF.md#s04) · [S11](../graphics/PROOF.md#s11) · [S12](../graphics/PROOF.md#s12) · [S13](../graphics/PROOF.md#s13) · [S15](../graphics/PROOF.md#s15). Attach the linked before/after views, exact fixture and resource delta. Label missing coverage.

## Fallback or stop condition

Use outlined screen-space brackets with opaque-backed distance text if a world marker fails. Restore guidance on request; never make a photographic mode mandatory, reduce the target radius or remove instrumentation.

## Dependencies

[FLT-007](FLT-007-flight-ui.md), [FLT-043](FLT-043-first-image-review.md), [FLT-048](FLT-048-northpoint.md), [FLT-054](FLT-054-cockpit.md)

## Vocabulary in context

- **Core:** [Value Hierarchy](../graphics/game-dev-vocabulary.md?plain=1#L379).

Use the [decision table](../graphics/DECISIONS.md) for the rationale. “No” and “Later” are boundaries, not tasks.

## Human actions

None during development. Use cloud fixtures and original, cleared assets. Physical results belong on the [final device sheet](../HARDWARE.md).
