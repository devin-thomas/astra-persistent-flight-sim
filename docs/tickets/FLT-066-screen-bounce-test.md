# FLT-066 | Compare local occlusion with screen-space bounce

**Optional study · Proposed.** [Queue](../graphics/README.md#queue) · [Cost and review rules](../graphics/PROOF.md) · [Technique decisions](../graphics/DECISIONS.md)

## What you can see

A panel recess needs contact, not a dark outline around the entire aircraft. A screen-space pass can mistake empty sky for a neighboring receiver.

## Work

Compare authored AO alone, a half-resolution GTAO node with depth-aware reconstruction, then a separate bounded SSGI experiment. Weight indirect light only and avoid double darkness. Mask sky, transparent effects, HUD and thin geometry. Track normal/depth validity and history reset explicitly.

**Start in:** [src/view/render.ts](../../src/view/render.ts) · [src/view/scene.ts](../../src/view/scene.ts) · [src/view/model.ts](../../src/view/model.ts) · [src/view/scenery.ts](../../src/view/scenery.ts)

## Acceptance

- **Image:** Panel joints and the gap between tyre and strut gain local separation. No dark sky fringe, horizon leak or glow left behind a temporarily visible pink loop. Indirect tint drops out gracefully at screen edges.
- **Engineering:** Capture isolated indirect and confidence buffers, a high-sample reference crop, a disocclusion sweep and a cut. Check two viewport sizes, no-depth support and both renderers. Show an improvement over the authored control, not just a darker mean.
- **Proof:** [S03](../graphics/PROOF.md#s03) · [S04](../graphics/PROOF.md#s04) · [S08](../graphics/PROOF.md#s08) · [S09](../graphics/PROOF.md#s09) · [S11](../graphics/PROOF.md#s11) · [S17](../graphics/PROOF.md#s17). Attach the linked before/after views, exact fixture and resource delta. Label missing coverage.

## Fallback or stop condition

Keep local baked AO if the difference disappears at chase distance, outline artifacts occur or the pass exceeds the screen budget. Do not describe one frame of visible-surface bounce as full-scene GI.

## Dependencies

[FLT-035](FLT-035-light-output.md), [FLT-039](FLT-039-grounded-shadow.md), [FLT-054](FLT-054-cockpit.md), [FLT-063](FLT-063-all-worlds-review.md)

## Vocabulary in context

- **Lab:** [Screen-Space GI (SSGI)](../graphics/game-dev-vocabulary.md?plain=1#L15), [GTAO](../graphics/game-dev-vocabulary.md?plain=1#L66).
- **Later:** [Screen-Space Shadows](../graphics/game-dev-vocabulary.md?plain=1#L57).
- **Test:** [SSAO](../graphics/game-dev-vocabulary.md?plain=1#L64).
- **No:** [HBAO+](../graphics/game-dev-vocabulary.md?plain=1#L65).
- **Idea:** [Horizon-Based Occlusion](../graphics/game-dev-vocabulary.md?plain=1#L72).

Use the [decision table](../graphics/DECISIONS.md) for the rationale. “No” and “Later” are boundaries, not tasks.

## Human actions

None during development. Use cloud fixtures and original, cleared assets. Physical results belong on the [final device sheet](../HARDWARE.md).
