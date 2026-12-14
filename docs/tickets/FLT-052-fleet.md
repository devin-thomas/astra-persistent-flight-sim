# FLT-052 | Finish the sailplane, twin and lift ring to one standard

**All worlds · Proposed.** [Queue](../graphics/README.md#queue) · [Cost and review rules](../graphics/PROOF.md) · [Technique decisions](../graphics/DECISIONS.md)

## What you can see

The three other silhouettes are distinct, but they inherit a common toy surface. Vector has solid cyan exhaust at zero throttle. Halo looks assembled from unrelated toruses.

## Work

Tailor Zephyr’s long tapered wing, canopy seam and fine composite finish. Give Vector intake depth, nacelle joins and a recessed unlit exhaust at rest. On Halo tie six motor pods into a load-bearing ring with spaced ducts, fasteners, service breaks and isolated emissive elements. Preserve each original silhouette, accent and editable craft identity. Author close, chase and distant versions.

**Start in:** [src/view/model.ts](../../src/view/model.ts) · [src/engine/aircraft.ts](../../src/engine/aircraft.ts) · [src/view/formation.ts](../../src/view/formation.ts) · [src/view/scene.ts](../../src/view/scene.ts) · [test/aircraft.test.ts](../../test/aircraft.test.ts)

## Acceptance

- **Image:** Identify each aircraft as a black silhouette and again by surface response. In a close bank, highlights roll across the sailplane; a cold stationary twin does not glow. The lift ring feels fabricated even against neutral Earth light.
- **Engineering:** Render all four under the same neutral, Cobalt and Lucid rigs, with custom accents, peer states and a close underside orbit. Verify transforms, pivot continuity, gear contact, absence of intersecting surfaces and repeatable load/dispose counts. No aircraft data migration.
- **Proof:** [S01](../graphics/PROOF.md#s01) · [S03](../graphics/PROOF.md#s03) · [S07](../graphics/PROOF.md#s07) · [S08](../graphics/PROOF.md#s08) · [S09](../graphics/PROOF.md#s09) · [S15](../graphics/PROOF.md#s15) · [S19](../graphics/PROOF.md#s19). Attach the linked before/after views, exact fixture and resource delta. Label missing coverage.

## Fallback or stop condition

Keep the outline, nacelle recess, distinct canopy and mechanical supports. Merge joints and bake small details first; use opaque reflective glazing if transparency fails. No lower art standard for Halo.

## Dependencies

[FLT-037](FLT-037-wheel-datum.md), [FLT-041](FLT-041-kestrel-closeup.md), [FLT-043](FLT-043-first-image-review.md)

## Vocabulary in context

- **Test:** [Anisotropy](../graphics/game-dev-vocabulary.md?plain=1#L127).
- **Bake:** [Grime / Dirt Masks](../graphics/game-dev-vocabulary.md?plain=1#L148), [Mesh Simplification](../graphics/game-dev-vocabulary.md?plain=1#L168).
- **Core:** [Smoothing Groups](../graphics/game-dev-vocabulary.md?plain=1#L171), [Silhouette Detail](../graphics/game-dev-vocabulary.md?plain=1#L172), [Silhouette Readability](../graphics/game-dev-vocabulary.md?plain=1#L381).
- **Idea:** [Retargeting](../graphics/game-dev-vocabulary.md?plain=1#L313).
- **No:** [Smoke / Fire Simulation](../graphics/game-dev-vocabulary.md?plain=1#L323).

Use the [decision table](../graphics/DECISIONS.md) for the rationale. “No” and “Later” are boundaries, not tasks.

## Human actions

None during development. Use cloud fixtures and original, cleared assets. Physical results belong on the [final device sheet](../HARDWARE.md).
