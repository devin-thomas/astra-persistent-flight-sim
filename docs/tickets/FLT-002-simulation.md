# FLT-002 — Deterministic simcade core

## Goal
Deterministic simcade core.

## Scope
Fixed-step flight forces, units, state machine, collision/ground contact, telemetry and command abstraction.

## Acceptance Criteria
- Scripted takeoff, landing, stall/recovery, pause/reset.
- identical input traces within declared tolerance regardless of render cadence.
- Record reproducible test/evidence in the project evidence index; no owner hardware before final validation.

## Dependencies
FLT-001

## Human actions
None.
