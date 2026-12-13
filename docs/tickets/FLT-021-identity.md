# FLT-021 — Existing-stack identity and durable storage

## Goal
Existing-stack identity and durable storage.

## Scope
Better Auth and Neon where confirmed, schema migrations, ownership and conflict resolution; keep guest independent.

## Acceptance Criteria
- Two isolated identities cannot read/write each other.
- sync conflict preserves state.
- no-key guest continues.
- migration rollback tested.
- Record reproducible test/evidence in the project evidence index; no owner hardware before final validation.

## Dependencies
FLT-020

## Human actions
None.
