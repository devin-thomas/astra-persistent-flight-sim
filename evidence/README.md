# Flight evidence

This is an engineering ledger, not a release announcement. Each row names a reproducible command or a concrete gap. Browser checks run on a cloud CPU with isolated SwiftShader. This is not a measurement of a graphics card or phone. Production and physical checks remain separate.

| Ticket | Check | Proof or limitation |
| --- | --- | --- |
| 001 | npm ci && npm run verify | Node 24.24.0, npm 11.21.3, seed 1773. Fresh lockfile install, strict TypeScript, Vite release build, Node fixture, Playwright 1.66.0 and Chrome for Testing 160.0.8195.19. Cloud shell uses the matching headless shell in regular multiprocess mode because the full browser requires an unavailable local process socket. Test artifacts go to .test-output. |
| 002 | npm test (sim.test.ts) | 120 Hz SI point mass, coordinated bank, soft stall and ground collision. Scripted takeoff, approach to full stop, energy recovery, crash/recover, pause/reset, and exact 20-second trace equality at 24/60/120/165 Hz. |
| 003 | npm run browser | Chrome headless shell 160.0.8195.19, multiprocess SwiftShader Vulkan. Both Three backends drew a nonuniform target (30 distinct RGB values, center RGBA 80/58/249/255) and visible compositor image. WebGPU readback 133 from actual WGSL. WEBGL_lose_context creates a new working context. Disabled GPU APIs show diagnostic. Full-game regressions below supersede this initial geometry probe. |
| 004 | aircraft.test.ts | Four independent analytical cruise runs, validation and model lifecycle. Editing UI tested in guest suite. |
| 005 | world-input.test.ts | Repeatable spawn, curated route, failure fallback and aborted old resources. |
| 006 | world-input.test.ts | Keyboard, touch, mouse, gamepad and independent throttle mapping, dead zones and hotplug. Real hardware not exercised. |
| 007 | npm run browser && npm run guest | Fresh isolated desktop and touch Chrome contexts each completed Navigation with zero requests outside the app origin and no page errors. Keyboard cycling, pause, Lab configuration, actual injected touch steering, heading change, map. Activities test scores scripted gate and exploration paths and a runway touchdown. |
| 008–010 | data.test.ts, world-input.test.ts, probe.mjs | Mode selection, public provenance, coalescing, 429, stale recovery, real normalized fixtures, date line, 14 runway approaches, recorded KSAT terrain and coarse fallback, editable seed, generation cleanup. Optional live results separate. |
| 011 | quality.test.ts | Four real density profiles; 240-frame escalation, 35-frame retreat, cooldown, manual override, explicit stress opt-in and safe cancel. Physical throughput pending. |
| 012 | experiments.test.ts | Start, update, cancel, serialize and compose all ten registry entries. Browser exercises Anatomy plus Director. |
| 013 | npm run studio | Recorded KSAT weather drives simulated drift, cloud and lighting. Provider failures separately exercised. |
| 014 | npm run studio | Projected geographic article, approach, reach event and safe Wikipedia page-ID URL. |
| 015 | npm run studio | Seeded 714 environment, Web Audio starts only after Play action. No speaker audibility claim. |
| 016 | npm run studio | Normalized USGS data maps to physical field. Synthetic variant tested. |
| 017 | npm run studio | Instrument and force overlays use the flight solver’s own measurements. |
| 018 | npm run studio | Camera JSON replay, still PNG pixel variance, real MediaRecorder WebM decoded via ffprobe. Software timing is not a 60 fps guarantee. |
| 019 | npm run gpu | Eight visual modes in an independent WebGL2 texture pipeline, 56² to 280², explicit stress opt-in, Shift + Escape recovery. Milliseconds shown are CPU submission, not GPU throughput. |
| 020 | npm run archive and archive.test.ts | Guest jet save, reload, replay, cross-context inline configuration, failed checksum import preserving prior data, v1 migration and exact 7,200-step trajectory including terrain and wind changes. |
| 021 | npm run identity, npm run schema, storage.test.ts | Two authenticated contexts and a guest. PostgreSQL bootstrap, empty-only rollback and authorization are exercised in isolation. No hosted database claim. |
| 022 | npm run identity | Six projections, guest replay, upload conflict, unauthorized reads and writes denied, revoke and cascading cleanup. |
| 023 | npm run shared, rooms.test.ts | Two browser views, two aircraft, authority, fresh/reordered revisions, competing commands, handoff, interrupted connection and restoration of solo state. |
| 024 | npm run split, npm run shared | Anonymous second window plus two authenticated companion contexts. Granted trim propagated; revocation denied further input. |
| 025 | npm run pilot | Zero-click takeoff, climb to 51.62 m, landing at 3.014 m/s, full stop, identical replay, PNG, subscriptions, invalid schema and cancellation. |
| 026 | npm run shared | Independently signed-in agent changed world, aircraft, camera and experiment, flew, read replay and requested a host-rendered still. Duplicate and revoked actions denied. |
| 027 | postcard.test.ts, npm run survey | A validated source generates an attributed course, camera track and local briefing without AI service use. |
| 028 | privacy.test.ts, npm run security, npm run survey | Aggregate-only classifications and retention, authentication, import validation, browser HTTP 429 fixture with continued flight, dependency review and client boundary scan. |
| 029 | npm run inspect, npm run survey, npm run profile | Ten pieces in three entry points, composition, seven layouts, nine automated accessibility screens, seeded visual reference and four actual workload profiles. Automated checks do not certify accessibility or physical-device feel. |
| 030 | npm ci && npm run verify | Clean candidate receipts, CI status and protected-preview smoke are tracked separately. No promotion to production. |
| 031 | [Physical guide](../docs/HARDWARE.md) | Supplied. Actual devices and peripherals remain pending owner validation. |
