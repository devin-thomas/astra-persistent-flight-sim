# Five ways to spend more frame time

**None earns a default slot.** An isolated test can settle a technical question without justifying another pass in flight. Run these on a disposable local origin. They are separate from the normal application, its input loop and the production bundle.

[Summary](studies.json) · [Recorded synthetic measurements](studies.json.gz) · [Cost of Core](FENCES.md)

## FLT-064: prevent light leaking through a wall

A sky probe sees the outdoors even from inside the hangar. The problem becomes obvious beneath the wing. Adding probes without checking visibility makes that surface *less* accurate than the sky alone. Reject samples from the wrong side of the wall and it gets much closer to the reference.

One CPU fixture uses a small bay, wall, box and wing surrogate. Each row has 48 × 16 sample positions and a one-bounce reference with 2,048 rays per position. The columns show mean absolute linear RGB error. Lower is better.

| Surface | Sky | Authored occlusion | SH grid | Grid with visibility |
|---|---:|---:|---:|---:|
| Clear bay | .13553 | .04863 | .00376 | .00428 |
| Clear wing underside | .01332 | .04507 | .04689 | .00172 |
| Covered bay | .24698 | .04219 | .00338 | .00399 |
| Covered wing underside | .01721 | .02124 | .02892 | .00075 |

The 20,736-byte grid round-tripped exactly under each lighting condition. Changing the occluder changed the cache key. The largest adjacent mean RGB jump over 80 samples along the thin wall was .00186 or less. A separate 256-direction local reflection check reduced error from .03000 to .01484 with box projection. It evaluates a quantized direction when requested; it is not a GPU cubemap.

**Keep the visibility rule for study, not the grid for flight.** The bay proxy is not the rendered hangar. No aircraft crop, texture-format check or browser timing proves this improvement in the game. The sky-and-ground probe remains the live fallback. The separate source is [apron.mjs](../../scripts/realism/apron.mjs).

## FLT-068: a cloud bank with depth

At 24 steps the ray integration removes most of the banding error in a two-slice approximation, but a tiny random offset hurts the entry view: the p95 transmittance error rises from .0867 to .1033. History also fails to improve the translating view. The comparison uses the production cloud field, a low sun and a 384-step integration reference. The two-slice control is a mathematical approximation, **not** a screen capture of the live layered sky.

- Thirteen poses total 106,080 rays. The integrator exits early on 17,072 and uses at most 24 density samples per ray. A 32-bit scalar plane at test size occupies 32,640 bytes. These are not full-screen memory figures.
- A synthetic 11-metre stop masks 279 sample positions in each of eleven views. Repeating a static position under jump, cut, freeze, loss and reduced-motion inputs produces identical deterministic transmittance hashes.
- The [entry strip](studies/bank-entry.png) shows, from left to right, reference, two slices, deterministic bounded volume, jitter, limited history and light through projected gaps. White in the first five panels means clearer air. The last is illumination, not transmittance.

**Reject a real-time volume.** The [CPU study](../../scripts/realism/nearbank.mjs) establishes integration error, not a GPU budget, moving-prop artifact check or real recovery. Retain the moving layered sky and the same cloud coordinates for shadow and reflection.

## FLT-070: which trees survive a bank?

In nine views, the CPU cell route and the WebGPU compute-and-indirect route reproduced all 15,403 expected visible instances from a fixed population of 9,110 identities in 271 cells. One control contains none. No false negatives or false positives appeared. The uploaded per-draw list on WebGL2 was 7,184 bytes at the median. WebGPU used 128 bytes per draw after 145,760 bytes of initial sphere data.

This is a real browser submission but a tiny diagnostic render: one pixel per visible identity, not a photograph of those trees. The independent oracle tests every sphere. The first GL probe waited until after presentation to inspect the default framebuffer and saw an empty mask. The corrected probe reads during the same submission. It uses 27 separate, fenced timing draws per API with no readback. The cancelled generation never submitted; the explicitly destroyed device reported its own retirement.

**Keep the CPU cell route.** The [indirect route](../../scripts/realism/forest-entry.mjs) reduced recurring uploads, but used 256,056 diagnostic bytes versus 73,304, including the verification targets. There is no uncontended end-to-end scenery win, no demonstrated need for hierarchical occlusion, and no reason to require compute from WebGL2. The concurrent timing samples in the archive are not promotion evidence.

## FLT-072: one sound per touchdown

The original landing tape touches down at tick **4651**. The offline graph schedules its gain envelope at sample 12,000 of a 48 kHz clip. Gain starts at zero. The first sample above the test floor is 12,001. The visual stroke starts at tick 4652 and reaches 0.138 metres at tick 4658. The physics, camera and control response do not change.

Muted output stays zero. The cabin has a lower peak than the outside mix (.0272 versus .0929). The hidden case falls to silence. The [fixture](../../scripts/realism/contact-entry.mjs) tests synthetic denial, mute, hide, seek, pause, takeover and disconnect events, including repeated activation and duplicate impacts. Each allowed reactivation emits exactly once; a disconnected bus never emits.

**Retain silent contact and visible strut travel.** Offline audio proves sample placement, not perceived weight, comfort, actual autoplay permission or haptics. No user audio was recorded or played. No guest receives this trial.

## FLT-073: shipping bytes versus texture bytes

The original test tile uses four panels, gutters, a seam, a white mark and rivets. A local worker transfers one of three versions. A separate 1,024-byte coarse fallback stays available. Numbers are bytes for the same 128 × 128 source on both APIs.

| Format | Transfer | Nominal mip payload | With base | Mean RGB error at three angles, 0–255 |
|---|---:|---:|---:|---|
| Conventional PNG | 709 | 87,380 generated | 88,404 | .884 / .164 / .868 |
| KTX2 uncompressed | 87,776 | 87,380 | 88,404 | 0 / 0 / 0, reference |
| KTX2 BC1 | 11,288 | 10,936 | 11,960 | 2.964 / .368 / 2.973 |

The [tile generator](../../scripts/realism/trim-data.mjs) uses the pinned Three exporter and a local endpoint encoder. The [browser loader](../../scripts/realism/trim-entry.mjs) tests native BC1 support, not a Basis transcode. Eight mip levels are included in the KTX2 payloads. The transport worker, CPU buffers and driver-backed texture are different resources. The overlap field is a conservative coexistence estimate with a full prior uncompressed chain, not a driver measurement.

On both paths an unsupported format, failed worker, cancelled generation and missing local file preserve the coarse fallback. Restoring the uncompressed texture reproduces the three original image digests. Upload time includes a draw and synchronous readback.

**Keep the procedural finish.** Native BC1 saves nominal device bytes, but even this compressed container is much larger on the wire than the small PNG, and the block encoding damages the marks. A higher-resolution page needs an actual failed cockpit or runway crop first. No new download or transcoder enters flight.
