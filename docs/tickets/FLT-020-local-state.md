# FLT-020 — Versioned local persistence

## Goal
Versioned local persistence.

## Scope
Schemas, local guest saves, portable import/export, migration, delete, replay input records and camera state.

## Acceptance Criteria
- Fresh guest saves/resumes.
- replay repeatability.
- corrupt import leaves state intact.
- no secrets in exports.
- Record reproducible test/evidence in the project evidence index; no owner hardware before final validation.

## Dependencies
FLT-004, FLT-007, FLT-008, FLT-010, FLT-012, FLT-018

## Human actions
None.
