# The same flight, rendered twice

**The graphics changed. The flight path did not.** The Kestrel's wheels no longer disappear as the aircraft lifts off. In a bank, the sheen moves over the wing and the sun leaves a broken reflection on the water. At the island edge, the shallow band widens and narrows with the land. Lucid Reach has its own fractured mineral surfaces and metal hoops with lit inner walls. It is not a recoloured Cobalt Sound.

[44 ticket outcomes](STATUS.md) · [Code and test locations](REGISTER.md) · [Before and after](reference/README.md) · [Review notes](EYE.md) · [Measured cost](FENCES.md) · [Ten experiments](SELECTION.md) · [Run it again](REPRODUCE.md)

| Original flight | Accepted graphics reference |
|---|---|
| ![Kestrel on approach before the redesign](reference/before.png) | ![The same input and view at tick 120 with wheels, canopy separation, shoreline and cloud shade](reference/summit.png) |

These are full, unaltered WebGL2 Balanced screenshots at 760 × 480. The larger [Cobalt](cobalt.jpg) and [Lucid](lucid.jpg) pairs belong to the earlier art checkpoint. They are not the source of the performance measurements.

## What passed and what did not

- **Functional checks passed in isolation.** The clean run passed all 18 project commands, including 50 unit tests, and decoded the browser capture independently. All 15 required receipts were fresh and clean. The new reference reproduced the approved PNG byte-for-byte. The original reference and strict error limit stayed intact.
- **The relative cloud budget failed in all four cells.** The median increase ranged from 37.9% to 48.5%. The p95 increase ranged from 37.7% to 72.8%. The limits were 25% for Economy and 35% for Balanced. [Raw intervals, submissions, separate API timers, missed intervals and attribution](FENCES.md) are retained, including failed variants. This tests Chromium software rendering, not a desktop GPU or a phone.
- **The camera review is partial.** The new appearance won the independent still and short motion reviews. The final paired film has 4 of 32 required tour cells: all four WebGL2 Balanced flights. The list of 26 additional motion cells remains open for the final candidate. Earlier blind rotation, touchdown, gear, bank and glint sequences are evidence about those checkpoints, not substitutes for the final matrix.
- **No optional effect was turned on.** All 10 have decisions. The partial optics archive is a capability screen, not a complete qualification. Neither acceptance gate is closed. The physical controls and sustained performance checks remain on [the original hardware sheet](../../docs/HARDWARE.md).

## Four matched cuts

The separate `four-flights.mp4` review file compares the original on the left with Summit on the right. Both columns use the entire shot above and the same 640 × 216 native crop below. Only labels, resizing and a divider are added. Playback is 16 seconds, 1280 × 720 at 60 frames per second. The browser advanced two simulation ticks per output, rather than rendering in real time.

| Film time | Subject | What to watch |
|---|---|---|
| 0–4 s | Kestrel P-6, Cobalt Sound | Wing panel glint and the water trail respond to a moving view. |
| 4–8 s | Zephyr 18, Earth near KSAT | Inspect the thin airfoil and the separation of fields and horizon. |
| 8–12 s | Vector J-2, Cobalt Sound | Look through the turbine openings and compare the receding ridges. |
| 12–16 s | Halo lift ring, Lucid Reach | Follow the housing rims, recessed ducts and mineral shelves through the orbit. |

[Film manifest](four-flights.json) · [All four input pairs](films-webgl2-balanced.json) · [The complete list of measured and unmeasured cells](checkpoint.json) · [Raw checkpoint hashes](checkpoint.json.gz)

All 960 output frames are distinct. The checker compares state and setup before composition, verifies both inputs at every tick and re-decodes the eight lossless RGB masters. The video is a viewing copy. Neither a compressed frame nor a crop is the grading source. A clean run can rebuild the reel from the pinned source and scripts. The repository stores the stream fingerprints rather than gigabytes of scratch video.

The final still capture has 55 matched views out of 359 planned comparisons. The control has two independent WebGL2 Balanced contexts and the candidate has one. A second complete fresh candidate context is still required. The interrupted inspection context is explicitly excluded. No missing WebGPU, Economy or other slot is silently reassigned to another path.

## Source lock

| Role | Identity |
|---|---|
| Original flight | [b336c3c](https://github.com/devin-thomas/astra-persistent-flight-sim/commit/b336c3c29a5201a614a36c88eec559d709f44657) |
| Plan and vocabulary | [dd6bf0e](https://github.com/devin-thomas/astra-persistent-flight-sim/commit/dd6bf0ecf2244dabacf59945575906588ae7d74c) |
| Graphics candidate, called Summit in these records | [a39309a](https://github.com/devin-thomas/astra-persistent-flight-sim/commit/a39309aac4afd53d272a8417fb7776e4a5ee6d48), source tree `4d63a4a639e5b9e178c6fcc82b007c3fa841b3fa` |
| Clean verification with the reviewed reference | [8ee231a](https://github.com/devin-thomas/astra-persistent-flight-sim/commit/8ee231a5b51003c3eb11d49b6ad590bd47d036cd), tree `2f439d5a33d6a91f6104136eec1d528d8084b59b`. This is the same tree as the local receipt's `40d5636`. Application, public assets, entry and lockfile match Summit. |
| Separate public phone interface | [30d0194](https://github.com/devin-thomas/astra-persistent-flight-sim/commit/30d019449ea470623117a2f4ded04fa9061483a9). Not the subject of this film, timing run or clean suite. |
| Capture environment | Chromium 160.0.8195.19, SwiftShader, Linux x64, Node 24.24.0. Fixture version 1; project verification seed 1773. Scenario inputs and per-frame state hashes are recorded separately. |
| Package lock SHA-256 | `7b4d74dcf973d4307a8ce66fb02a24eaf99753593bcc57c828152457357a6168` |

[First clean checkout under competing renders](verification/first.json) · [Isolated repeat](verification/isolated.json) · [Screenshot approval](reference/approval.json)

The first suite recorded browser, archive, identity and studio timeouts, an expired synthetic room lease, a missing decodable clip and a real mismatch against the old artwork. The corresponding guest, archive, capture, simulated-room and identity checks passed in isolation without increasing their timeouts. The visual mismatch required its own blinded review. The new golden is independent of the old one. The test cannot update either while it runs. The suite predates the final diagnostic-only additions; the saved checkpoint checker validates those receipts separately.

All fixtures here are local and synthetic. Synthetic rooms test the permission model, not hosted storage or real peers. No third-party provider, API key, user device, deployment credential or new paid resource is required.

```bash
node docs/graphics/verify-plan.mjs
node scripts/realism/check-proof.mjs checkpoint
```

These commands verify the saved subset. The unqualified full checker still requires the complete matrix. [Reproduce or continue](REPRODUCE.md) when the hardware or review work resumes.
