# FLT-075 | Publish a reviewable proof pack, not a GPU claim

**Cloud handoff · Proposed.** [Queue](../graphics/README.md#queue) · [Cost and review rules](../graphics/PROOF.md) · [Technique decisions](../graphics/DECISIONS.md)

## What you can see

The prior 31-ticket evidence describes a different build. Updating its old screenshots or digest list in place would erase the control needed to judge the new work.

## Work

Assemble a separate, versioned graphics evidence index with source tree, lockfile, seed, browser, actual backend, mode, state hash, frame pairs, motion samples, budgets, permissions and skips. Link all selected tickets, failed alternatives and fixes to receipts. Include the literal comparison commands. Append a physical-device section to the existing FLT-031 procedure, not a second owner task.

**Start in:** [docs/HARDWARE.md](../../docs/HARDWARE.md) · [docs/EXPERIMENTS.md](../../docs/EXPERIMENTS.md) · [evidence/README.md](../../evidence/README.md) · [evidence/verify.mjs](../../evidence/verify.mjs) · [scripts/verify.mjs](../../scripts/verify.mjs) · [scripts/contrast.mjs](../../scripts/contrast.mjs) · [scripts/shared.mjs](../../scripts/shared.mjs)

## Acceptance

- **Image:** Show the full before/after tour, representative stills and failure crops at matched size, including Economy WebGL2 and Dreamspace. Explain improvements in the terms a viewer sees. No pre-rendered replacement, favorable recrop or hardware headline.
- **Engineering:** On a clean checkout run the complete project checks and dedicated graphics suite; verify manifest hashes, no unexpected requests or personal data, all required backend cells, reproducible command outputs, legacy save/track import and separate cloud versus physical verdicts. Keep old evidence verifiable on its pinned source.
- **Proof:** [S01](../graphics/PROOF.md#s01) · [S02](../graphics/PROOF.md#s02) · [S03](../graphics/PROOF.md#s03) · [S04](../graphics/PROOF.md#s04) · [S05](../graphics/PROOF.md#s05) · [S06](../graphics/PROOF.md#s06) · [S07](../graphics/PROOF.md#s07) · [S08](../graphics/PROOF.md#s08) · [S09](../graphics/PROOF.md#s09) · [S10](../graphics/PROOF.md#s10) · [S11](../graphics/PROOF.md#s11) · [S12](../graphics/PROOF.md#s12) · [S13](../graphics/PROOF.md#s13) · [S14](../graphics/PROOF.md#s14) · [S15](../graphics/PROOF.md#s15) · [S16](../graphics/PROOF.md#s16) · [S17](../graphics/PROOF.md#s17) · [S18](../graphics/PROOF.md#s18) · [S19](../graphics/PROOF.md#s19). Attach the linked before/after views, exact fixture and resource delta. Label missing coverage.

## Fallback or stop condition

If any mandatory result is missing, record blocked with the exact artifact and next check. A pending physical pass is explicitly pending, never a simulated pass. No deployment, merge, audience expansion or new expense follows from this ticket.

## Dependencies

[FLT-029](FLT-029-integration.md), [FLT-030](FLT-030-deployment.md), [FLT-074](FLT-074-feature-selection.md)

## Human actions

None during development. Use cloud fixtures and original, cleared assets. Physical results belong on the [final device sheet](../HARDWARE.md).
