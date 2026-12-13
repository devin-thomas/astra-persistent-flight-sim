# FLT-008 — Public data adapters and modes

## Goal
Public data adapters and modes.

## Scope
Provider contract, source policies/attribution, live/recorded/synthetic, compliant caching/coalescing/backoff; fixture and optional live probes.

## Acceptance Criteria
- No key required.
- live failures and 429 degrade only affected provider.
- recorded mode repeatable.
- provenance visible.
- no quota on gameplay.
- Record reproducible test/evidence in the project evidence index; no owner hardware before final validation.

## Dependencies
FLT-001, FLT-005

## Human actions
None.
