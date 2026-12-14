# FLT-041 | Build a Kestrel worth holding in close-up

**First pass · Proposed.** [Queue](../graphics/README.md#queue) · [Cost and review rules](../graphics/PROOF.md) · [Technique decisions](../graphics/DECISIONS.md)

## What you can see

The trainer has a strong livery but the wing reads as a stack of flat swatches. A blue sphere and a second painted highlight stand in for glazing. A small aircraft already owns 129 mesh materials.

## Work

Reshape the loft, wing section, root fillet, tips and canopy seal with actual curvature, deliberate hard breaks and controlled normals. Give paint, acrylic, black rubber, bare struts and exhaust distinct roughness and metal response. Replace the fixed canopy glint with reflected sky over an interior shell. Fit decals to surfaces, isolate editable accent and bake small fasteners rather than modelling dots. Share materials where possible.

**Start in:** [src/view/model.ts](../../src/view/model.ts) · [src/engine/aircraft.ts](../../src/engine/aircraft.ts) · [src/view/scene.ts](../../src/view/scene.ts) · [src/view/render.ts](../../src/view/render.ts)

## Acceptance

- **Image:** Follow one continuous highlight from the cowling to a curved leading edge in the hangar orbit. The canopy reveals a dark seat and frame; black trim remains distinct. At chase distance no jagged seam, floating roundel or glittering fasteners. Preserve the red-white identity.
- **Engineering:** Capture silhouette, normal, roughness and reflection-only passes on the neutral rig and under both suns. Check both sides and underneath for inverted normals and open seams. Test three custom accents, branch resource release and draw count against the original model.
- **Proof:** [S01](../graphics/PROOF.md#s01) · [S02](../graphics/PROOF.md#s02) · [S03](../graphics/PROOF.md#s03) · [S04](../graphics/PROOF.md#s04) · [S17](../graphics/PROOF.md#s17) · [S19](../graphics/PROOF.md#s19). Attach the linked before/after views, exact fixture and resource delta. Label missing coverage.

## Fallback or stop condition

Keep the shaped silhouette, a low-cost reflected canopy over a dark insert and packed wear masks. Remove refraction and clear coat before losing the frame, material separation or outer contour.

## Dependencies

[FLT-034](FLT-034-scale-and-reference.md), [FLT-035](FLT-035-light-output.md), [FLT-036](FLT-036-one-sun.md), [FLT-037](FLT-037-wheel-datum.md)

## Vocabulary in context

- **Core:** [Rim Light](../graphics/game-dev-vocabulary.md?plain=1#L35), [Ambient Occlusion (AO)](../graphics/game-dev-vocabulary.md?plain=1#L63), [Specular Occlusion](../graphics/game-dev-vocabulary.md?plain=1#L70), [Glossy Reflections](../graphics/game-dev-vocabulary.md?plain=1#L85), [PBR (Physically Based Rendering)](../graphics/game-dev-vocabulary.md?plain=1#L110), [Metallic / Roughness Workflow](../graphics/game-dev-vocabulary.md?plain=1#L111), [Normal Maps](../graphics/game-dev-vocabulary.md?plain=1#L113), [GGX / Microfacet BRDF](../graphics/game-dev-vocabulary.md?plain=1#L136), [Mesh Decals](../graphics/game-dev-vocabulary.md?plain=1#L145), [Bevel / Chamfer Edges](../graphics/game-dev-vocabulary.md?plain=1#L169).
- **Bake:** [Baked AO](../graphics/game-dev-vocabulary.md?plain=1#L69), [Wear & Tear / Edge Wear](../graphics/game-dev-vocabulary.md?plain=1#L146), [Curvature Maps](../graphics/game-dev-vocabulary.md?plain=1#L149), [Weighted Normals](../graphics/game-dev-vocabulary.md?plain=1#L170).
- **Later:** [RT Translucency](../graphics/game-dev-vocabulary.md?plain=1#L99).
- **Test:** [Clear Coat](../graphics/game-dev-vocabulary.md?plain=1#L126), [Transmission](../graphics/game-dev-vocabulary.md?plain=1#L134), [Multi-Scatter Energy Compensation](../graphics/game-dev-vocabulary.md?plain=1#L135).

Use the [decision table](../graphics/DECISIONS.md) for the rationale. “No” and “Later” are boundaries, not tasks.

## Human actions

None during development. Use cloud fixtures and original, cleared assets. Physical results belong on the [final device sheet](../HARDWARE.md).
