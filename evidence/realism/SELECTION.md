# FLT-074: what does not ship

**Zero extra passes selected.** The cheaper renderer already missed the agreed cloud budget. A successful shader compilation cannot buy more frame time. Every experiment below runs in an isolated test graph. None is a setting in the game, so the combined selection is identical to the ordinary path by construction. No combined performance gain is claimed. There is no database, asset migration or user capability to roll back.

[Transport, volume, trees, contact and trim](STUDIES.md) · [Optical pilot](optics-pilot.json) · [Optical measurements](optics-pilot.json.gz) · [Core timing](FENCES.md)

## Ten decisions

| Ticket | Comparison and measured constraint | Decision and live fallback |
|---|---|---|
| 064 | CPU, bay and wing proxy. The 20,736-byte harmonic field misses the thin wall until visibility rejects the wrong probes. Clear-wing mean linear error falls from .04689 to .00172. Browser cost and actual hangar appearance unknown. | **Study only.** Keep the sky and ground probe. |
| 065 | WebGL2, low sun. A single fitted map needs 150 calls and three passes here. Two cascades need 199 calls and four passes; three need 248 and five. Estimated shadow depth alone rises from 1,638,400 bytes to 2,097,152 or 3,145,728. | **Reject.** Keep the fitted map and loaded-wheel occlusion. The larger footprint hurts the cue that matters near the ground. |
| 066 | WebGL2, apron. The half-width 16-sample GTAO mask differs from the full-width 64-sample crop by up to 8.35 mean byte levels at the measured p95 across frames. The separate bounce result becomes almost uniform at the cut. The measured MRT and depth floor alone is 1,306,368 bytes. | **Study only.** Keep authored indirect shading. Do not darken direct light. |
| 067 | WebGL2. A 144 × 81 planar view adds a nominal 139,968 bytes and three passes. The two-sided clip tests pass, but the apron image does not change. The coastal view changes by 2.82 mean byte levels at the frame p95. The reflected-only screen-space view has an almost uniform frame over water. | **Reject.** Keep sky reflection and the same miss behaviour. A valid clip plane alone does not demonstrate a convincing reflection. |
| 068 | CPU, 106,080 rays across 13 poses. Jitter at the cloud entrance increases p95 transmission error from .0867 to .1033. Moving history fails to justify its lifetime. No real-time GPU result. | **Reject.** Keep the moving cloud layers. |
| 069 | Earlier WebGL2 screen, five poses each. TRAA and TAAU render without MSAA. Scene attachments alone account for at least 1,306,368 and 580,608 bytes, excluding history. No complete leading-edge or discontinuity comparison. | **Study only.** Keep spatial edges. The game never samples a history created by this test. |
| 070 | WebGL2 CPU and WebGPU indirect paths, 9 views. Both recover 15,403 visible instances. The latter uses 256,056 diagnostic bytes versus 73,304. No demonstrated end-to-end speed advantage. | **Reject.** Retain CPU cell selection. |
| 071 | Earlier WebGL2 screen. Motion blur and bloom return a picture, but the first focus frame has a single sampled colour. The single-colour result fails before a taste judgement. Scene floors: 559,872 bytes for colour and depth, 1,306,368 with two data attachments. No tested adaptive-exposure movie. | **Reject the bundle.** Keep fixed exposure and the normal view in the pilot, remote and HUD paths. |
| 072 | Offline audio. The first positive sample follows the event by one 48 kHz sample in the test graph; there is no live audio or haptic latency result. | **Study only.** Retain silent visual compression. |
| 073 | Both renderers. BC1 needs 11,288 transfer bytes against 709 for PNG. The mip payload is smaller, but fine marks suffer. Missing, cancelled and unsupported cases keep the local fallback. | **Reject.** Keep the procedural surface without a new request. |

## How much was tested

The optical archive contains **21 of 90** planned backend, size and mode combinations, 215 readbacks and 168 short timing samples, plus the separate earlier smoke results. The 21 rows are WebGL2 at 288 × 162. This is a capability screen, not a replacement for the matched cost protocol. The other 69 combinations are not inferred: the summary lists each pending ID. The smaller 192 × 108 set, WebGPU, motion-compensated reference sweep, high-altitude/rebase holdouts and full recovery matrix are not accepted. The earliest smoke pass used two measured draws and only a few poses. It is stored separately. The later probes correct diagnostic errors in the initial bounce output, reflection inputs, raw mask transform and grazing ray. Neither pass touched the game.

A near-uniform technical rejection means at least one readback had fewer than 32 different sampled RGB values. A meaningful scalar mask can be sparse. This rule blocks automatic promotion; it does not prove the algorithm is universally broken. The 64-sample occlusion image is a denser screen estimate, not radiometric truth.

**Shadow split detail.** Both forward and reverse walks reproduce the same pixel hashes at repeated stations. With a 12° sun, the 640² map covers 5.27 cm per texel. The two 512² partitions cover 25.92 and 99.02 cm. The projected ground-centre quantization offsets are about 9.8 cm for the fitted map and 55.3 and 17.2 cm for the two partitions. These are grid-centre calculations at a fixed receiver, not measured visible penumbra shifts. The three-part alternative gives 35.4, 75.7 and 17.2 cm in this fixture. Split coordinates, normal offsets, failed variants and raw durations are retained.

**Costs.** The short intervals include contention with other image jobs. The fitted, two-part and three-part shadow runs respectively have eight-sample fence p95s of 1,381, 2,872 and 1,824 ms. These are not a forecast of a hardware duration or accepted incremental cost. Each completed optical row has its own raw timings. Zero recorded attachment bytes for a direct scene means no *additional named study target was counted*, not zero memory use. History, temporary blur storage and driver overhead remain unknown. No pass cleared the isolated +10% and combined +20% promotion tests.

```bash
node scripts/realism/studies.mjs --read=evidence/realism/studies.json.gz
node scripts/realism/optics.mjs --pilot --read=evidence/realism/optics-pilot.json.gz
```
