# FLT-043 | Decide on the first complete Cobalt pass

**Gate A · Proposed.** [Queue](../graphics/README.md#queue) · [Cost and review rules](../graphics/PROOF.md) · [Technique decisions](../graphics/DECISIONS.md)

## What you can see

An attractive isolated shader is easy to approve. It means little if the plane, sky and ocean appear photographed at different times.

## Work

Assemble one uninterrupted Kestrel circuit: rest, rotation, bank, glint and return, plus a Lucid control shot. Produce locked before, candidate and one-effect-off renders at identical ticks. Review the same version on WebGL2 Economy and both supported Balanced backends. Keep evidence separate from the historical branch receipts.

**Start in:** [evidence/README.md](../../evidence/README.md) · [evidence/render-tour.mjs](../../evidence/render-tour.mjs) · [scripts/profile.mjs](../../scripts/profile.mjs) · [scripts/contrast.mjs](../../scripts/contrast.mjs) · [test/visual-reference.json](../../test/visual-reference.json)

## Acceptance

- **Image:** Apply Gate A in the proof sheet. Identify the light direction, runway contact, glass and metal, water depth, stable coast and ridge separation from images alone. No neon guidance visible in clean free flight. A prettier title screen cannot offset a broken approach.
- **Engineering:** Attach measurements for all shared invariants, cost delta with uncertainty, artifacts and explicit skips. A/B reviewers record cues, crop coordinates, failures and effect-off decisions before seeing settings. Keep simulation and all existing guest tests green.
- **Proof:** [S01](../graphics/PROOF.md#s01) · [S02](../graphics/PROOF.md#s02) · [S03](../graphics/PROOF.md#s03) · [S04](../graphics/PROOF.md#s04) · [S05](../graphics/PROOF.md#s05) · [S06](../graphics/PROOF.md#s06) · [S09](../graphics/PROOF.md#s09) · [S17](../graphics/PROOF.md#s17). Attach the linked before/after views, exact fixture and resource delta. Label missing coverage.

## Fallback or stop condition

Block promotion of the look if any essential cue fails. Reopen the responsible ticket and rerun the same shot. Do not spend the missing contrast or geometry budget on bloom, LUTs or a heavier reconstruction pass.

## Dependencies

[FLT-039](FLT-039-grounded-shadow.md), [FLT-040](FLT-040-channel-water.md), [FLT-041](FLT-041-kestrel-closeup.md), [FLT-042](FLT-042-air-between-ridges.md)

## Human actions

None during development. Use cloud fixtures and original, cleared assets. Physical results belong on the [final device sheet](../HARDWARE.md).
