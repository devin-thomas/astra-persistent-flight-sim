# Frame costs on the cloud software renderer

**0 of 4 Summit cells meet the proposed cloud ceiling.** This is a budget result, not a benchmark of a discrete GPU, a phone or a browser running on either one. No absolute hardware frame rate is inferred.

Two separate campaigns compare against the original game. The second candidate restores the distant skyline after a cheaper method left a white cutout. Each cell uses three interleaved pairs with a fresh session per visit, alternating the first side. All runs use one 760 × 480 CSS viewport at DPR 1, the same input tape, the same adapter, 60 warm draws and 240 measured draws. Each draw advances two flight ticks. Values in milliseconds. Width and height below are actual render dimensions, not CSS.

The proposed limits are +25% for Economy and +35% for Balanced at **both** median and p95. The stricter +25% column holds both to the same cap. Ratios are the median of paired ratios, not the ratio of two medians. The range shows the least and largest p95 ratios across the three pairs. Three visits cannot establish statistical significance. A separate interface preflight overlapped part of the second campaign’s WebGPU Economy window. Its samples remain in the record. No capture or video encode was running with either campaign.

## Summit against the original

[recheck summary](fences/recheck-cost.json) · [Raw frames and timer samples](fences/recheck-raw.json.gz) · Browser 160.0.8195.19 · 720 measured intervals per side per cell.

| Route | Raster | Median Δ | p95 Δ | p95 spread | Proposed | +25% |
|---|---|---|---|---|---|---|
| webgl2-economy | 532 × 336 | 46.4% | 54.4% | 8.0% to 58.0% | Miss | Miss |
| webgl2-balanced | 760 × 480 | 37.9% | 37.7% | -6.9% to 66.8% | Miss | Miss |
| webgpu-economy | 532 × 336 | 48.5% | 72.8% | 39.7% to 122.4% | Miss | Miss |
| webgpu-balanced | 760 × 480 | 38.9% | 52.6% | 26.7% to 70.8% | Miss | Miss |

**Median visit at each percentile.** The browser interval starts when the frame begins and ends when the command fence completes. CPU is the submission-side interval. A separate requestAnimationFrame gap above 25 ms is counted against the 60 Hz threshold. It is not a measured display scanout. Worst shows the single highest wall interval across all three visits.

| Route | Build | CPU p50 / p95 | Fenced p50 / p95 / p99 | Worst | rAF p95 | Gaps >25 ms |
|---|---|---|---|---|---|---|
| webgl2-economy | Original | 4.3 / 8.2 | 67.9 / 118.1 / 153.4 | 339.5 | 133.3 | 720 / 720 |
| webgl2-economy | Summit | 4.0 / 7.3 | 100.4 / 156.2 / 262.6 | 372.5 | 166.7 | 720 / 720 |
| webgl2-balanced | Original | 5.0 / 10.8 | 165.9 / 295.0 / 417.6 | 670.5 | 316.6 | 720 / 720 |
| webgl2-balanced | Summit | 4.4 / 8.6 | 228.3 / 313.9 / 424.7 | 755.8 | 333.3 | 720 / 720 |
| webgpu-economy | Original | 3.6 / 6.6 | 68.5 / 87.5 / 116.5 | 186.3 | 100.0 | 720 / 720 |
| webgpu-economy | Summit | 4.3 / 8.5 | 99.9 / 173.8 / 271.2 | 433.3 | 166.7 | 720 / 720 |
| webgpu-balanced | Original | 5.2 / 7.8 | 156.5 / 242.9 / 370.1 | 577.8 | 250.1 | 720 / 720 |
| webgpu-balanced | Summit | 4.8 / 7.6 | 218.7 / 329.8 / 489.2 | 805.0 | 333.4 | 720 / 720 |

**Work submitted at the median frame.** A GL draw is not a WebGPU command-buffer submission. Upload bytes here cover the instrumented update calls, not VRAM, cache traffic or every allocation.

| Route | Build | Draws | Triangles | Passes | Update calls | Update bytes | WebGPU submissions |
|---|---|---|---|---|---|---|---|
| webgl2-economy | Original | 270 | 38587 | 2 | 141 | 18976 | n/a |
| webgl2-economy | Summit | 148 | 53031 | 3 | 171 | 49920 | n/a |
| webgl2-balanced | Original | 273 | 96573 | 2 | 145 | 19616 | n/a |
| webgl2-balanced | Summit | 148 | 115550 | 3 | 171 | 54720 | n/a |
| webgpu-economy | Original | 270 | 38587 | 2 | 141 | 17024 | 2 |
| webgpu-economy | Summit | 148 | 53031 | 3 | 171 | 48256 | 3 |
| webgpu-balanced | Original | 273 | 96573 | 2 | 145 | 17664 | 2 |
| webgpu-balanced | Summit | 148 | 115550 | 3 | 171 | 53056 | 3 |

**Separate API timers.** GL uses a disjoint timer query enclosing the two-tick draw. WebGPU reports pass-specific timestamps, in recorded order. These are software-adapter intervals, not physical GPU times. Do not sum the pass intervals or add them to the wall interval. Zero or missing timestamps are not evidence of a free pass.

| Route | Build | Admitted / rejected | Query or pass p50 / p95 |
|---|---|---|---|
| webgl2-economy | Original | 48 / 0 | #0: 59.3 / 133.1 |
| webgl2-economy | Summit | 48 / 0 | #0: 87.4 / 191.0 |
| webgl2-balanced | Original | 48 / 0 | #0: 148.0 / 286.3 |
| webgl2-balanced | Summit | 48 / 0 | #0: 228.8 / 314.8 |
| webgpu-economy | Original | 48 / 0 | #0: 77.5 / 147.3; #1: 2.3 / 7.9 |
| webgpu-economy | Summit | 48 / 0 | #0: 87.0 / 222.9; #1: 4.0 / 11.3; #2: 2.3 / 10.0 |
| webgpu-balanced | Original | 48 / 0 | #0: 222.8 / 348.5; #1: 5.6 / 19.5 |
| webgpu-balanced | Summit | 48 / 0 | #0: 402.8 / 840.2; #1: 10.0 / 25.1; #2: 6.3 / 21.8 |

## AIR against the original

[release summary](fences/release-cost.json) · [Raw frames and timer samples](fences/release-raw.json.gz) · Browser 160.0.8195.19 · 720 measured intervals per side per cell.

| Route | Raster | Median Δ | p95 Δ | p95 spread | Proposed | +25% |
|---|---|---|---|---|---|---|
| webgl2-economy | 532 × 336 | 48.6% | 37.6% | 30.1% to 146.0% | Miss | Miss |
| webgl2-balanced | 760 × 480 | 63.6% | 74.4% | 26.5% to 151.0% | Miss | Miss |
| webgpu-economy | 532 × 336 | 50.9% | 57.9% | 46.8% to 63.3% | Miss | Miss |
| webgpu-balanced | 760 × 480 | 53.1% | 9.5% | 9.0% to 49.7% | Miss | Miss |

**Median visit at each percentile.** The browser interval starts when the frame begins and ends when the command fence completes. CPU is the submission-side interval. A separate requestAnimationFrame gap above 25 ms is counted against the 60 Hz threshold. It is not a measured display scanout. Worst shows the single highest wall interval across all three visits.

| Route | Build | CPU p50 / p95 | Fenced p50 / p95 / p99 | Worst | rAF p95 | Gaps >25 ms |
|---|---|---|---|---|---|---|
| webgl2-economy | Original | 4.1 / 6.4 | 70.5 / 104.1 / 146.2 | 181.1 | 116.7 | 720 / 720 |
| webgl2-economy | AIR | 3.6 / 6.8 | 105.2 / 143.2 / 198.7 | 368.4 | 150.1 | 720 / 720 |
| webgl2-balanced | Original | 4.5 / 7.0 | 153.7 / 177.4 / 231.8 | 425.2 | 199.9 | 720 / 720 |
| webgl2-balanced | AIR | 4.1 / 6.5 | 245.0 / 309.4 / 421.6 | 652.6 | 316.7 | 720 / 720 |
| webgpu-economy | Original | 3.4 / 6.8 | 64.7 / 95.2 / 140.5 | 237.1 | 100.0 | 720 / 720 |
| webgpu-economy | AIR | 3.9 / 7.1 | 98.3 / 146.2 / 217.6 | 245.7 | 150.0 | 720 / 720 |
| webgpu-balanced | Original | 5.3 / 10.1 | 154.2 / 267.4 / 362.2 | 625.4 | 283.3 | 720 / 720 |
| webgpu-balanced | AIR | 4.8 / 7.8 | 232.4 / 330.0 / 469.0 | 637.0 | 333.2 | 720 / 720 |

**Work submitted at the median frame.** A GL draw is not a WebGPU command-buffer submission. Upload bytes here cover the instrumented update calls, not VRAM, cache traffic or every allocation.

| Route | Build | Draws | Triangles | Passes | Update calls | Update bytes | WebGPU submissions |
|---|---|---|---|---|---|---|---|
| webgl2-economy | Original | 270 | 38587 | 2 | 141 | 18976 | n/a |
| webgl2-economy | AIR | 148 | 53031 | 3 | 171 | 50240 | n/a |
| webgl2-balanced | Original | 273 | 96573 | 2 | 145 | 19616 | n/a |
| webgl2-balanced | AIR | 148 | 115550 | 3 | 171 | 55040 | n/a |
| webgpu-economy | Original | 270 | 38587 | 2 | 141 | 17024 | 2 |
| webgpu-economy | AIR | 148 | 53031 | 3 | 171 | 48416 | 3 |
| webgpu-balanced | Original | 273 | 96573 | 2 | 145 | 17664 | 2 |
| webgpu-balanced | AIR | 148 | 115550 | 3 | 171 | 53216 | 3 |

**Separate API timers.** GL uses a disjoint timer query enclosing the two-tick draw. WebGPU reports pass-specific timestamps, in recorded order. These are software-adapter intervals, not physical GPU times. Do not sum the pass intervals or add them to the wall interval. Zero or missing timestamps are not evidence of a free pass.

| Route | Build | Admitted / rejected | Query or pass p50 / p95 |
|---|---|---|---|
| webgl2-economy | Original | 48 / 0 | #0: 52.0 / 111.3 |
| webgl2-economy | AIR | 48 / 0 | #0: 86.7 / 126.5 |
| webgl2-balanced | Original | 48 / 0 | #0: 131.3 / 161.1 |
| webgl2-balanced | AIR | 48 / 0 | #0: 232.3 / 277.2 |
| webgpu-economy | Original | 48 / 0 | #0: 52.8 / 68.1; #1: 2.1 / 4.3 |
| webgpu-economy | AIR | 48 / 0 | #0: 90.6 / 161.0; #1: 4.4 / 9.2; #2: 2.3 / 3.5 |
| webgpu-balanced | Original | 48 / 0 | #0: 130.8 / 141.4; #1: 3.9 / 4.5 |
| webgpu-balanced | AIR | 48 / 0 | #0: 259.4 / 461.9; #1: 8.0 / 17.9; #2: 4.6 / 10.1 |

## Where the extra time went

[Five-stage pilot and isolation results](fences/chain-cost.json) · [Raw pilot](fences/chain-raw.json.gz) · [Rejected first readback](fences/rejected-first-ablation.json.gz)

One shorter WebGL2 flight per stage, 14 warm and 48 measured frames. The first artwork costs far more than the original. The later revisions reduce that cost without changing simulation, camera, frame dimensions or sample settings. The last stage was appended separately. Compare the direction of change, not small differences between adjacent variants.

| Profile | Original | Ice | AIR | Rejected sky | Summit |
|---|---|---|---|---|---|
| economy | 61.6 / 73.9 | 147.6 / 203.8 | 102.4 / 135.1 | 94.8 / 120.9 | 99.9 / 141.7 |
| balanced | 154.7 / 209.1 | 342.5 / 424.0 | 277.1 / 379.4 | 242.9 / 355.8 | 275.0 / 494.7 |

**Summit stationary control.** Nine measured draws per row. Freeze reuses the exact shadow map of that pose, while shadow also removes the receivers. Surfaces substitutes a basic material for land and water. Atmosphere removes aerial fog. Bulksky substitutes a flat dome. Full-repeat checks the noise floor. Different substitutions interact. A difference inside the full-repeat spread is not a measured saving.

| Profile | Change | p50 / p95 | Draws | Triangles |
|---|---|---|---|---|
| economy | full | 98.3 / 135.6 | 143 | 51190 |
| economy | freeze | 91.8 / 133.6 | 99 | 42954 |
| economy | shadow | 88.7 / 98.6 | 99 | 42954 |
| economy | full-repeat | 94.0 / 108.7 | 143 | 51190 |
| economy | rock | 105.0 / 422.5 | 143 | 51190 |
| economy | sea | 92.0 / 144.3 | 143 | 51190 |
| economy | surfaces | 79.3 / 98.5 | 143 | 51190 |
| economy | atmosphere | 92.2 / 104.9 | 143 | 51190 |
| economy | bulksky | 94.9 / 141.6 | 143 | 51190 |
| economy | full-repeat | 93.1 / 104.1 | 143 | 51190 |
| balanced | full | 228.5 / 282.0 | 148 | 119215 |
| balanced | freeze | 223.9 / 272.5 | 104 | 100531 |
| balanced | shadow | 221.8 / 302.0 | 104 | 100531 |
| balanced | full-repeat | 258.9 / 420.2 | 148 | 119215 |
| balanced | rock | 207.6 / 260.3 | 148 | 119215 |
| balanced | sea | 218.1 / 310.4 | 148 | 119215 |
| balanced | surfaces | 202.9 / 219.0 | 148 | 119215 |
| balanced | atmosphere | 280.6 / 470.1 | 148 | 119215 |
| balanced | bulksky | 231.9 / 256.4 | 148 | 119215 |
| balanced | full-repeat | 236.5 / 318.5 | 148 | 119215 |

Only the whole-flight comparison decides the guardrail. Removing the depth draw alone does not recover the overrun. Flattening the land and sea tests a cost hypothesis, not an acceptable release fallback. Keep the original as the passing historical control and this branch as an unmerged review candidate until a cheaper path passes the same checks.
