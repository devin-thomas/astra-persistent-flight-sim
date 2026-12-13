# Decisions

## ADR-001 — Product identity
**Status:** Accepted

**Decision:** Three.js simcade; multiple worlds; free-flight sandbox; experimental web-native features emphasized.

**Rationale:** Flight is the medium for demonstrating the creative and connected web.

**Consequences:** Avoid reducing the project to a traditional flight simulator clone.

## ADR-002 — Cloud development and owner hardware boundary
**Status:** Accepted

**Decision:** All development and automated acceptance in cloud; owner hardware only for final physical validation. Scale to actual device capabilities.

**Rationale:** Unattended agent development must not depend on the owner's machines.

**Consequences:** Cloud CI must test functional behavior; physical GPU throughput and input/device behavior cannot be certified by software emulation.

## ADR-003 — Provider preference
**Status:** Superseded by ADR-005

**Decision:** Prefer free keyless APIs and investigate optional authenticated alternatives.

**Rationale:** Avoid setup barriers and unnecessary human dependencies.

**Consequences:** Exact credential provisioning and provider scope remain open. No spend approved.

## ADR-004 — World, web experiments and sharing
**Status:** Accepted

**Decision:** Universal interchangeable world architecture; data-driven worlds, spatial internet and distributed interfaces are first-class; single-player, asynchronous sharing and multiplayer are progressively layered.

**Rationale:** Preserve the browser as an experimental medium without tying flight mechanics to a world or network dependency.

**Consequences:** Worlds and integrations need explicit contracts; offline/local fallback and deterministic fixtures remain proposed engineering approaches.

## ADR-005 — Existing stack reuse, not paid overlapping providers
**Status:** Accepted

**Decision:** Use free keyless public sources for public world data. Consider already available authenticated services and credentials for development and distinct new capabilities rather than paid alternatives to free sources. No new spend or player-supplied credentials approved.

**Rationale:** The user wants to exploit the existing stack and accounts, not introduce redundant data procurement.

**Consequences:** Select services by capability; verify availability, quotas and permissions before integration; keep secrets out of browser code and fixtures. No credential values inspected.

## ADR-006 — Extensible aircraft and experimental experience architecture
**Status:** Accepted

**Decision:** Support aircraft archetypes, data-defined configurable aircraft and unconventional flying machines. Provide experiments in normal flight, curated showcases and a laboratory.

**Rationale:** Both aircraft and worlds are creative variables rather than fixed assets.

**Consequences:** Establish contracts before broad content production. Full implementation scope is governed by ADR-009; content quantities and showcase designs remain to be specified.

## ADR-007 — Adaptive and unrestricted hardware modes
**Status:** Accepted

**Decision:** Include automatic scaling, manual controls, additional computational capabilities on capable hardware and opt-in uncapped experimentation.

**Rationale:** Use high-end hardware as a creative resource without excluding lower-end devices.

**Consequences:** Distinguish feature correctness from device benchmarks; recovery and workload safety policy must be specified. No owner hardware in CI.

## ADR-008 — Connected, agent-native architecture with guest flight
**Status:** Accepted

**Decision:** Reuse existing infrastructure for development, connected state and sharing, and agent-native simulation access. Basic flight works without sign-in or authenticated external API access.

**Rationale:** The game should be both user-playable and programmatically controllable.

**Consequences:** Optional integrations cannot block guest flight. Existing credentials and quotas remain unverified; access scopes and remote control policy remain open.

## ADR-009 — Full project scope, dependency-driven tickets
**Status:** Accepted

**Decision:** Do not gate or scope work to a first playable release or MVP. Specify the entire agreed project and decompose the complete ticket set before ordering by dependencies. Intermediate milestones do not redefine completion.

**Rationale:** A ticket order only makes sense relative to the complete work graph.

**Consequences:** Do not silently defer accepted capabilities to later releases. Candidate ideas not accepted into scope remain distinct from required features.

## ADR-010 — Standard and simulation input support
**Status:** Accepted

**Decision:** Keyboard/mouse, gamepad, touchscreen, flight sticks, throttles and configurable bindings. Retain previously accepted distributed interfaces and agent-native access as separate requirements.

**Rationale:** Accommodate both ordinary browser players and simulation peripherals.

**Consequences:** Hardware adapters must be mockable in cloud tests; physical peripheral compatibility is final owner validation. Device-orientation flight control is not mandatory.

## ADR-011 — Selectable external-data modes
**Status:** Accepted

**Decision:** Live, recorded and synthetic world data modes, with explicit provenance and reproducible testing.

**Rationale:** Connected experiences should coexist with replayable experiments and cloud validation.

**Consequences:** Record or reference input snapshots where allowed, label synthetic and stale data, and preserve attribution and provider constraints.

## ADR-012 — Complete agent-native surface
**Status:** Accepted

**Decision:** Local and remote interfaces, typed commands, discoverable documentation and explicit permissions.

**Rationale:** Agent access is both a creative capability and an automated testing mechanism.

**Consequences:** Remote authority must be scoped to authorized sessions; agent and player actions use consistent simulation semantics. Transport and shared-session authority remain open.

## ADR-013 — Versioned portable creative state
**Status:** Accepted

**Decision:** Persist and export settings, progress, sessions, replays, custom aircraft/worlds/experiments and camera sequences.

**Rationale:** Creative experiences must be reproducible, shareable and reusable.

**Consequences:** Versioned schemas, import validation, explicit local/shared ownership, snapshot references and migration tests.

## ADR-014 — Configurable session authority
**Status:** Accepted

**Decision:** Support individual ownership, host authority and delegated roles with explicit revocable grants.

**Rationale:** Shared flight, copiloting, experiments and agents require distinct permissions.

**Consequences:** Validate commands on the authoritative side; revocation and disconnect tests; no default anonymous remote control.

## ADR-015 — Actual demand, not speculative scarcity
**Status:** Accepted

**Decision:** Free and immediately accessible. No speculative application demand limits; respect actual upstream rate limits. Before considering any visitor demand restriction, collect real usage logs establishing non-owner use. No automated restriction follows from logs. Retain technical recovery and permission/security boundaries; no new expenditure authorized.

**Rationale:** The first person who finds the game must be able to use it; imagined demand is not evidence.

**Consequences:** Guest play and guest experiments must work without quotas or mandatory identity. Provider backoff and cached/synthetic fallback only affect the impacted feature; do not block flight. Capture minimal aggregate operational evidence with owner/test traffic excluded and unknown traffic labeled. No tracking-based access gate.

## ADR-016 — Complete cloud evidence and final physical testing
**Status:** Accepted

**Decision:** Automated functional, visual, reproducibility, technical, deployment and experiment coverage evidence in cloud; physical performance/peripheral tests at the end.

**Rationale:** Complete work without dependency on owner hardware; avoid claiming emulated tests prove physical performance.

**Consequences:** Explicit actual renderer backend and software labels; test recovery and fallback; final owner guide. No artificial first-release stopping point.
