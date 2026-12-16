# Astra Flight Lab · verification

[Wet Northpoint: launch the ride, compare the runway and check both renderers](realism/northpoint/README.md)

**30 cloud tickets passed. The device checklist is ready.** No physical results have been recorded, and this branch has not been promoted to production.

[Watch four flights in 16 seconds](images/tour.mp4) · [Try the flight](../README.md#first-flight) · [All 31 tickets](#ticket-index) · [Owner check sheet](../docs/HARDWARE.md)

[![Cobalt Sound, Kestrel P-6 above an island channel](images/deck.png)](images/tour.mp4)

## What was checked

The simulator completed a runway hop without a UI click: **51.62 m** above the runway, **3.014 m/s** vertical speed at touchdown and **zero** speed after braking. Replaying the three recorded inputs produced the same state. A second test let a remote pilot change the scene and request a still. Revoking the grant stopped both control and capture. [Local pilot trace](checks/pilot.json) · [Remote pilot and interruption](checks/shared.json) · [Remote frame](images/remote.png)

- **Tested source:** [dd5e4bf1](https://github.com/devin-thomas/astra-persistent-flight-sim/commit/dd5e4bf14add70c7b506a72c2653c7b7bf4a7b62), tree `08c1646b89a6ce62e2e4586131ba3ed3d8c20ba3`. A clean Linux x64 checkout ran 18 commands plus video decoding. All 30 unit tests passed. Each of the 15 linked receipts names that revision and was written during this run. [Run and digests](checks/verification.json) · [Independent GitHub Actions run](https://github.com/devin-thomas/astra-persistent-flight-sim/actions/runs/49176479316).
- **Guest access:** an isolated desktop and an emulated touch browser both finished Navigation without requesting external data. The game needs no signup to fly. Deployment protection is separate: anonymous requests to the staging branch and immutable URL received Vercel sign-in redirects, not game HTML. [Guest checks](checks/guest.json) · [Phone menu](images/mobile.png) · [Touch in flight](images/touch.png).
- **Hosted acceptance:** an independent same-project Preview build checked the deployed source over HTTPS. The HTML revision matched before any write. JavaScript, OpenAPI and the schema endpoint loaded. Two disposable users and a guest exercised 31 transaction requests against an isolated PostgreSQL database. Access, conflict, role grant, trim and revocation behaved as expected. The cleanup removed both accounts with zero related orphans. [Sanitized receipt](checks/hosted-preview.json) · [Test protocol](../docs/PREVIEW.md). This is an HTTP test, not a signed-in physical-browser result.
- **Boundaries:** the hardware pass covers real GPU performance, controls, audio, thermal behavior and pairing across devices. The game is for play, not real-world navigation. No production release, public capacity claim or unlimited service promise follows from these tests.

## Four flights, two capture methods

| Time | Aircraft | Location |
| --- | --- | --- |
| 00:00 | Kestrel P-6 | Cobalt Sound |
| 00:04 | Zephyr 18 | Earth |
| 00:08 | Vector J-2 | Cobalt Sound |
| 00:12 | Halo lift ring | Lucid Reach with Dreamspace |

The [MP4](images/tour.mp4) contains **960 distinct decoded frames** at 1280 × 720, 60 fps, silent. [Director’s camera tracks](render-tour.mjs) run inside the actual WebGL2 scene. Each frame advances two simulation ticks offline. The film was rendered from clean [219ee3be](https://github.com/devin-thomas/astra-persistent-flight-sim/commit/219ee3be5b13bff8a3229d01db0a75fb8a9834db) before the menu-contrast fix. Only hangar CSS and the verification commands and scripts changed between these two revisions. [Shot data and file digest](checks/tour.json). This is **not** a real-time frame-rate measurement.

The separate [raw WebM](images/capture.webm) is the browser’s own MediaRecorder output on the tested source. ffprobe decoded **4** distinct VP8 frames at 522 × 330. This short clip tests the recorder, not smoothness. [Capture and camera test](checks/creative.json).

## Ten ways to fly

Each entry was launched through Showcases, enabled in flight and adjusted in Lab. See the [three-path matrix](checks/showcases.json) and [mechanisms](../docs/EXPERIMENTS.md).

| View | Interaction tested |
| --- | --- |
| [Living Earth](images/living.png) | Recorded KSAT wind changes drift and cloud cover. |
| [Internet Atlas](images/atlas.png) | Approach a projected place marker and open its article reference. |
| [Dreamspace](images/dream.png) | Change the seed and activate gesture-gated audio. |
| [Split Cockpit](images/split.png) | Grant and revoke trim in a separate window. |
| [Data Storm](images/storm.png) | Inspect depth and magnitude across 16 recorded quakes. |
| [Flight Anatomy](images/anatomy.png) | Watch the solver’s lift, thrust and drag vectors. |
| [Director](images/director.png) | Orbit the aircraft, replay a track and capture a scene. |
| [GPU Playground](images/pattern6.png) | Run [eight shader fields](checks/gpu.json), raise the workload and cancel. |
| [Shared Skies](images/shared.png) | Fly two aircraft under server authority and recover a connection. |
| [Agent Pilot](images/pilot.png) | Take off, land, brake and replay through the typed command interface. |

The [San Antonio postcard](images/postcard.png) turns an Atlas entry into a seeded course with Dreamspace and Director. The combined flight uses the same controls as the guest simulator. Anatomy and Director also ran together.

## Public feeds

The optional live probe used the compiled handler in a loopback HTTP server with real upstream requests. **The providers were intermittent.** The same adapter code returned all four inputs on one run; a subsequent cold run returned only USGS before the next attempt recovered weather and article results. These are the app’s statuses, not a diagnosis of an upstream outage.

| UTC · Dec 13, 2026 | Weather | Quakes | Atlas | Terrain |
| --- | ---: | ---: | ---: | ---: |
| [22:56:32 · 219ee3b](checks/provider-cold-start.json) | 503 | 200 | 200 | 503 |
| [22:58:21 · 219ee3b](checks/provider-second.json) | 503 | 503 | 200 | 200 |
| [23:01:30 · 219ee3b](checks/provider-recovered.json) | 200 | 200 | 200 | 200 |
| [23:06:50 · dd5e4bf](checks/provider-rc-cold.json) | 503 | 200 | 503 | 503 |
| [23:08:28 · dd5e4bf](checks/public-data.json) | 200 | 200 | 200 | 503 |

The [provider terms and attribution](../docs/SOURCES.md) explain what each input means. Live availability is not a launch gate. A separate [browser fixture](checks/showcases.json) returned HTTP 429 and the aircraft advanced 600 ticks on fallback data.

## Software graphics cost

Chrome for Testing 160.0.8195.19 rendered the game through SwiftShader on a cloud CPU. [GPU readbacks](checks/graphics.json) cover WebGPU with WGSL and WebGL2, plus device loss and the unsupported-graphics diagnostic.

| Profile | Framebuffer | Median ms | p95 ms |
| --- | ---: | ---: | ---: |
| economy | 532 × 336 | 46.8 | 52.4 |
| balanced | 760 × 480 | 101.4 | 117.5 |
| enhanced | 760 × 480 | 169.5 | 182.4 |
| extreme | 873 × 552 | 310.2 | 410.2 |

[Method and source](checks/profiles.json) · [Balanced reference](images/profile.png). For each WebGL2 profile: two warm-ups then eight samples. Each timed call advances twelve ticks and includes JavaScript, rendering, HUD and synchronized pixel readback. The simulation state matched across all four workloads. These numbers are **not display FPS** or estimates for a physical GPU.

## Readability

[axe](checks/accessibility.json) found no automated violations on nine screens, but could not resolve three gradient or image contrast cases. A [pixel check](../scripts/contrast.mjs) sampled actual letter positions over the scene. The original phone wordmark measured [2.67:1](checks/contrast-before.json). Darkening the sky behind the header and footer raised it to **6.99:1**. Across 143 sampled text targets in nine views, none fell below 4.5:1 for normal text or 3:1 for large text. [Per-target results](checks/access-review.json). These are fixed-scene checks, not an accessibility certification.

## Reproduce

1. Run `node evidence/verify.mjs` from the checkout containing this folder. It verifies the [manifest](manifest.json), original receipt digests, source identifiers and recorded outcomes without network access. This checks consistency; it does not rerun external services.
2. For the original tests, check out [dd5e4bf1](https://github.com/devin-thomas/astra-persistent-flight-sim/commit/dd5e4bf14add70c7b506a72c2653c7b7bf4a7b62) in a separate directory. Use [the pinned toolchain](../README.md#run-and-verify) and run `npm ci && npm run verify`. The workflow records its results under `.test-output/`. The independent CI upload has limited retention; the selected receipts here stay with the branch.
3. For menu images run `node scripts/look.mjs`. To regenerate the offline movie, run `node evidence/render-tour.mjs` from this review branch after a build with the browser, ffmpeg and ffprobe installed. Add `--samples` for the first, middle and last frame of each shot.
4. The optional `node scripts/probe.mjs` contacts four public providers. The separate [preview test](../docs/PREVIEW.md) creates disposable identities and is restricted to an authorized isolated Preview. Neither is required to play.

## Ticket index

| Ticket | Test or artifact | Result |
| --- | --- | --- |
| [FLT-001](../docs/tickets/FLT-001-foundation.md) | npm ci && npm run verify | Node 24.24.0, npm 11.21.3, strict TypeScript, Vite release build, Playwright 1.66.0, Chrome for Testing 160.0.8195.19. [CI proof](checks/github-ci.json). |
| [FLT-002](../docs/tickets/FLT-002-simulation.md) | npm test (sim.test.ts) | 120 Hz SI point mass, coordinated bank, soft stall and ground collision. Scripted takeoff, approach to full stop, energy recovery, crash/recover, pause/reset, and exact 20-second trace equality at 24/60/120/165 Hz. |
| [FLT-003](../docs/tickets/FLT-003-renderer.md) | npm run browser | [WebGPU](images/webgpu.png) and WebGL2 rendered 2,900 and 2,899 distinct colors in sampled game frames. WGSL returned 133. Explicit GPU device loss recovered on WebGL2, context loss recovered, disabled APIs showed diagnostics. [Readbacks](checks/graphics.json). |
| [FLT-004](../docs/tickets/FLT-004-aircraft.md) | aircraft.test.ts | Four independent analytical cruise runs, validation and model lifecycle. Editing UI tested in guest suite. |
| [FLT-005](../docs/tickets/FLT-005-world-contract.md) | world-input.test.ts | Repeatable spawn, curated route, failure fallback and aborted old resources. |
| [FLT-006](../docs/tickets/FLT-006-input.md) | world-input.test.ts | Keyboard, touch, mouse, gamepad and independent throttle mapping, dead zones and hotplug. Real hardware not exercised. |
| [FLT-007](../docs/tickets/FLT-007-flight-ui.md) | npm run guest | Two fresh guest contexts completed Navigation with no outside requests or page errors. Keyboard, camera, pause, Lab editing, injected touch steering and map. [Desktop](images/guest.png) · [touch](images/touch.png) · [results](checks/guest.json). |
| [FLT-008](../docs/tickets/FLT-008-providers.md) | data.test.ts, node scripts/probe.mjs | Keyless requests, provenance, coalescing, stale recovery and isolated 429. Different live responses across runs: [all readings](#public-feeds). |
| [FLT-009](../docs/tickets/FLT-009-earth.md) | world-input.test.ts, data.test.ts | Distant starts, date line crossing, 14 runway approaches, KSAT elevation and coarse fallback. [Provenance](../docs/SOURCES.md). |
| [FLT-010](../docs/tickets/FLT-010-procedural.md) | world-input.test.ts | Editable seed and scene settings, stable descriptors, cancellation and cleanup. [Procedural flight](images/dream.png). |
| [FLT-011](../docs/tickets/FLT-011-adaptive.md) | quality.test.ts, npm run profile | Four distinct workloads, 240-frame escalation, 35-frame retreat, cooldown, manual override and stress cancellation. [Measured CPU profiles](#software-graphics-cost). |
| [FLT-012](../docs/tickets/FLT-012-experiments.md) | experiments.test.ts, npm run survey | Ten registered pieces, three launch paths, parameter changes and compatible combinations. [Browser matrix](checks/showcases.json). |
| [FLT-013](../docs/tickets/FLT-013-living-earth.md) | npm run studio | Recorded KSAT weather drives simulated drift, cloud and lighting. Provider failures separately exercised. |
| [FLT-014](../docs/tickets/FLT-014-internet-atlas.md) | npm run studio | Projected geographic article, approach, reach event and safe Wikipedia page-ID URL. |
| [FLT-015](../docs/tickets/FLT-015-dreamspace.md) | npm run studio | Seeded 714 environment, Web Audio starts only after Play action. No speaker audibility claim. |
| [FLT-016](../docs/tickets/FLT-016-data-storm.md) | npm run studio | Normalized USGS data maps to physical field. Synthetic variant tested. |
| [FLT-017](../docs/tickets/FLT-017-flight-anatomy.md) | npm run studio | Instrument and force overlays use the flight solver’s own measurements. |
| [FLT-018](../docs/tickets/FLT-018-director.md) | npm run studio, ffprobe | Camera JSON, timed playback, PNG pixel variance, actual canvas [MediaRecorder sample](images/capture.webm). The [tour](images/tour.mp4) used offline steps, not the recorder. |
| [FLT-019](../docs/tickets/FLT-019-gpu-playground.md) | npm run gpu | Eight visual modes in an independent WebGL2 texture pipeline, 56² to 280², explicit stress opt-in, Shift + Escape recovery. Milliseconds shown are CPU submission, not GPU throughput. |
| [FLT-020](../docs/tickets/FLT-020-local-state.md) | npm run archive and archive.test.ts | Guest jet save, reload, replay, cross-context inline configuration, failed checksum import preserving prior data, v1 migration and exact 7,200-step trajectory including terrain and wind changes. |
| [FLT-021](../docs/tickets/FLT-021-identity.md) | npm run identity, npm run schema, npm run preview:qa | In-memory SQLite, PostgreSQL bootstrap and empty-only rollback rehearsal. The [protected Preview](checks/hosted-preview.json) enrolled, authenticated and removed two disposable users against an isolated PostgreSQL database. |
| [FLT-022](../docs/tickets/FLT-022-sharing.md) | npm run identity, npm run smoke | Six [local sharing projections](checks/identity.json), guest replay, cross-user denial and revoke. Hosted checks included private save, stale revision, revoked link and deletion. |
| [FLT-023](../docs/tickets/FLT-023-multiplayer.md) | npm run shared, rooms.test.ts | [Two aircraft](images/shared.png) with server authority, competing commands, handoff, interruption, reconnection and solo restoration. [Browser and agent results](checks/shared.json). |
| [FLT-024](../docs/tickets/FLT-024-companion.md) | npm run split, npm run shared | A [second window](images/split.png) starts read-only, then receives and loses trim authority. Two isolated signed-in browsers exercised the server path. Hosted grant and revoke verified over HTTPS. |
| [FLT-025](../docs/tickets/FLT-025-agent-local.md) | npm run pilot | No clicks. A [typed pilot](checks/pilot.json) climbed to 51.62 m, scored 3.014 m/s at touchdown, stopped and replayed exactly. Invalid fields, duplicate commands and cancellation checked. |
| [FLT-026](../docs/tickets/FLT-026-agent-remote.md) | npm run shared | An independent signed-in agent changed world, aircraft, camera and experiment, flew, read a replay and obtained a [host-rendered still](images/remote.png). Duplicate commands and post-revocation capture were denied. |
| [FLT-027](../docs/tickets/FLT-027-stack-creative.md) | postcard.test.ts, npm run survey | [Atlas postcard](images/postcard.png): a real place becomes a course, camera track and briefing. No metered AI, crawler or visitor key. [Service decision](../docs/SOURCES.md). |
| [FLT-028](../docs/tickets/FLT-028-operations.md) | privacy.test.ts, npm run security | Aggregate-only signals and retention, authentication, import validation, timeouts and provider backoff. [Client boundary](checks/security.json) · [npm audit](checks/audit.json). |
| [FLT-029](../docs/tickets/FLT-029-integration.md) | npm run inspect, npm run contrast, npm run survey | Seven [layout checks](checks/accessibility.json), nine axe states, [gradient contrast test](checks/access-review.json), ten experiments and two compatible pairings. Physical review remains separate. |
| [FLT-030](../docs/tickets/FLT-030-deployment.md) | npm ci && npm run verify, protected Preview | [Clean receipts](checks/verification.json) · [compiled entry](checks/compiled-route.json) · [hosted transaction](checks/hosted-preview.json) · [CI artifact metadata](checks/github-ci.json). No release to production. |
| [FLT-031](../docs/tickets/FLT-031-physical-validation.md) | [Physical check sheet](../docs/HARDWARE.md) | Guide delivered. **Owner testing pending:** GPU, Mac, phone, peripherals, thermal behavior and cross-device feel. |
