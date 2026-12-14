# FLT-059 | Keep distant aircraft, peers and ghosts on one map

**All worlds · Proposed.** [Queue](../graphics/README.md#queue) · [Cost and review rules](../graphics/PROOF.md) · [Technique decisions](../graphics/DECISIONS.md)

## What you can see

A floating octahedron marks a peer. The ghost uses a translucent cone and a line. New lighting and local origin changes must not turn these into an extra physical aircraft or expose another pilot’s data.

## Work

Light peers from their shared world position and common sky. Choose craft detail by projected size. Distinguish a real peer from the replay ribbon using contour, dash, label and accessible list. Keep companion instruments on the same clock and use established grants. Detach resources on epoch replacement, reconnect, view rebuild and revocation.

**Start in:** [src/view/formation.ts](../../src/view/formation.ts) · [src/view/ghost.ts](../../src/view/ghost.ts) · [src/engine/session.ts](../../src/engine/session.ts) · [src/app/network.ts](../../src/app/network.ts) · [src/app/connection.ts](../../src/app/connection.ts) · [src/app/companion.ts](../../src/app/companion.ts) · [scripts/shared.mjs](../../scripts/shared.mjs) · [scripts/split.mjs](../../scripts/split.mjs)

## Acceptance

- **Image:** Observe two aircraft at different elevations as one crosses the cell boundary. Their wings sit in the same light; a distant peer fades behind a ridge while selected status stays readable. Ghosts never cast a solid shadow.
- **Engineering:** Run two isolated sessions with mismatched quality and delayed snapshots plus the split-window suite. Compare transforms to interpolated authoritative states, confirm no duplicate meshes after reconnect, and verify revoked remote capture or trim stays denied. No shared room identifiers in evidence.
- **Proof:** [S04](../graphics/PROOF.md#s04) · [S05](../graphics/PROOF.md#s05) · [S11](../graphics/PROOF.md#s11) · [S12](../graphics/PROOF.md#s12) · [S15](../graphics/PROOF.md#s15) · [S18](../graphics/PROOF.md#s18). Attach the linked before/after views, exact fixture and resource delta. Label missing coverage.

## Fallback or stop condition

Use an opaque low-detail airframe with a separate identifier or an explicit nonphysical position cue at long range. Keep the existing reconnect-to-solo flow. Never let a marker override a grant or visual interpolation change physics.

## Dependencies

[FLT-022](FLT-022-sharing.md), [FLT-023](FLT-023-multiplayer.md), [FLT-024](FLT-024-companion.md), [FLT-026](FLT-026-agent-remote.md), [FLT-038](FLT-038-stable-origin.md), [FLT-052](FLT-052-fleet.md), [FLT-053](FLT-053-response.md), [FLT-055](FLT-055-guidance.md)

## Human actions

None during development. Use cloud fixtures and original, cleared assets. Physical results belong on the [final device sheet](../HARDWARE.md).
