# FLT-045 | Give slopes, gullies and flat ground different surfaces

**All worlds · Proposed.** [Queue](../graphics/README.md#queue) · [Cost and review rules](../graphics/PROOF.md) · [Technique decisions](../graphics/DECISIONS.md)

## What you can see

The same altitude ramp paints beach, grass, rock and snow. In Earth mode a relative height offset stands in for land cover. An inland strip and steep coast need different histories.

## Work

Build deterministic coverage from height above water, slope, curvature, drainage proxy, exposure and authored biome. Combine broad albedo fields with material-scale detail normals and roughness; use triplanar sampling on cliffs and anti-tiling variation beyond one patch. Place snow, scree and moss only where the scene design supports them. Never infer actual climate from airport elevation alone.

**Start in:** [src/view/scenery.ts](../../src/view/scenery.ts) · [src/engine/world.ts](../../src/engine/world.ts) · [src/providers/grid.ts](../../src/providers/grid.ts) · [src/providers/airports.ts](../../src/providers/airports.ts)

## Acceptance

- **Image:** From the Zephyr see grouped fields and drainage, not an evenly tinted blanket. On Cobalt, rock breaks through banks, sediment gathers in coves and ridges retain structure beyond the tree line. Lucid stone has a recognisable fracture scale under violet light.
- **Engineering:** Visualize weights and assert bounded, normalized sums and no UV swimming through cell changes. Sweep high and low relief at identical flight coordinates. Show glancing and down-looking mip crops and a far-field repetition check. Geometry and collision remain unchanged.
- **Proof:** [S02](../graphics/PROOF.md#s02) · [S05](../graphics/PROOF.md#s05) · [S07](../graphics/PROOF.md#s07) · [S08](../graphics/PROOF.md#s08) · [S09](../graphics/PROOF.md#s09) · [S18](../graphics/PROOF.md#s18) · [S19](../graphics/PROOF.md#s19). Attach the linked before/after views, exact fixture and resource delta. Label missing coverage.

## Fallback or stop condition

Precompute two dominant layer indices and a blend on lower tiers. Preserve macro features and slope read before detail normals; drop stochastic taps if they shimmer. Reject uniform snow bands and machine-stamped terrain.

## Dependencies

[FLT-034](FLT-034-scale-and-reference.md), [FLT-042](FLT-042-air-between-ridges.md), [FLT-044](FLT-044-terrain-authority.md)

## Vocabulary in context

- **Test:** [Micro-Shadowing](../graphics/game-dev-vocabulary.md?plain=1#L71), [Displacement](../graphics/game-dev-vocabulary.md?plain=1#L118), [Height-Based Blending](../graphics/game-dev-vocabulary.md?plain=1#L125), [Texture Bombing / Anti-Tiling](../graphics/game-dev-vocabulary.md?plain=1#L141), [Snow Accumulation](../graphics/game-dev-vocabulary.md?plain=1#L151).
- **Core:** [Detail Normal Maps](../graphics/game-dev-vocabulary.md?plain=1#L114), [Triplanar Mapping](../graphics/game-dev-vocabulary.md?plain=1#L121), [Material Blending](../graphics/game-dev-vocabulary.md?plain=1#L123), [Vertex Color Blending](../graphics/game-dev-vocabulary.md?plain=1#L124), [Detail Textures](../graphics/game-dev-vocabulary.md?plain=1#L137), [Procedural Materials](../graphics/game-dev-vocabulary.md?plain=1#L153), [Biome Rules](../graphics/game-dev-vocabulary.md?plain=1#L236), [Rocks & Debris Scattering](../graphics/game-dev-vocabulary.md?plain=1#L238), [Terrain Blending](../graphics/game-dev-vocabulary.md?plain=1#L239), [Landscape Layers](../graphics/game-dev-vocabulary.md?plain=1#L240).
- **Bake:** [Micro-Displacement](../graphics/game-dev-vocabulary.md?plain=1#L120), [Tileable Textures](../graphics/game-dev-vocabulary.md?plain=1#L140), [Landscape Sculpting](../graphics/game-dev-vocabulary.md?plain=1#L372).
- **Later:** [Stochastic Texturing](../graphics/game-dev-vocabulary.md?plain=1#L142).
- **Idea:** [Runtime Virtual Texturing](../graphics/game-dev-vocabulary.md?plain=1#L181).

Use the [decision table](../graphics/DECISIONS.md) for the rationale. “No” and “Later” are boundaries, not tasks.

## Human actions

None during development. Use cloud fixtures and original, cleared assets. Physical results belong on the [final device sheet](../HARDWARE.md).
