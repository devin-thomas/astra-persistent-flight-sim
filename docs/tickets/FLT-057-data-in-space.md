# FLT-057 | Separate data instruments from the landscape

**All worlds · Proposed.** [Queue](../graphics/README.md#queue) · [Cost and review rules](../graphics/PROOF.md) · [Technique decisions](../graphics/DECISIONS.md)

## What you can see

Labels can draw through terrain, while Atlas markers, quakes and visual force lines all compete with the same horizon. A physical-looking column could be mistaken for an actual structure or a warning.

## Work

Define a consistent overlay vocabulary. Use depth-tested stems and thin calibrated ticks for Atlas; keep linked text on the accessible layer with edge and occlusion handling. Show Data Storm as an explicit scaled measurement with depth and magnitude legend, not a real hazard. Preserve Flight Anatomy vectors and distinguish illustrative streamlines from measured forces. Declutter labels by distance, focus and stable priority.

**Start in:** [src/experiments/sculpt.ts](../../src/experiments/sculpt.ts) · [src/experiments/fields.ts](../../src/experiments/fields.ts) · [src/experiments/registry.ts](../../src/experiments/registry.ts) · [src/experiments/postcard.ts](../../src/experiments/postcard.ts) · [src/app/map.ts](../../src/app/map.ts) · [src/app/hud.ts](../../src/app/hud.ts)

## Acceptance

- **Image:** Approach and pass a landmark. Near labels stay readable, hidden targets have unambiguous indicators and real rooftops remain visible. Combined Anatomy and Director clearly separate the aircraft, arrows and annotations without artificial glow.
- **Engineering:** Compare labels to recorded site IDs, quake magnitude/height and depth/radius mapping, and solver values at fixed ticks. Exercise three launch paths, Atlas postcard seed, synthetic fallback, keyboard access, reduced motion and portrait layout. Confirm the linked source still requires deliberate action.
- **Proof:** [S07](../graphics/PROOF.md#s07) · [S09](../graphics/PROOF.md#s09) · [S12](../graphics/PROOF.md#s12) · [S13](../graphics/PROOF.md#s13) · [S15](../graphics/PROOF.md#s15). Attach the linked before/after views, exact fixture and resource delta. Label missing coverage.

## Fallback or stop condition

Collapse to selected indicator, legend and focusable list; retain all readings and source links. Do not change the data scale, remove a result, mislabel synthetic data or leak inaccessible annotations into clean footage.

## Dependencies

[FLT-014](FLT-014-internet-atlas.md), [FLT-016](FLT-016-data-storm.md), [FLT-017](FLT-017-flight-anatomy.md), [FLT-049](FLT-049-places.md), [FLT-055](FLT-055-guidance.md), [FLT-056](FLT-056-lucid-reach.md)

## Human actions

None during development. Use cloud fixtures and original, cleared assets. Physical results belong on the [final device sheet](../HARDWARE.md).
