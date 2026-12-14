# Make the flight look real

**Implementation:** [Matched flights, test results and remaining work](../../evidence/realism/README.md) · [Ticket outcomes](../../evidence/realism/STATUS.md)

**A proposal for the renderer, not a new build.** Keep the accessible handling, original aircraft, vivid worlds and experimental controls. Make the objects carry weight, catch the same light and stay put when the pilot looks away.

[Eight new baseline frames](baseline.jpg) · [19 proof setups](PROOF.md) · [345 technique decisions](DECISIONS.md) · [Browser limits and references](TECHNOLOGY.md) · [Original list](game-dev-vocabulary.md) · [44 tickets](#queue)

## Start here

1. Lock the existing flights with [FLT-032](../tickets/FLT-032-graphics-shot-lock.md). Run [measurement](measure-baseline.mjs) and [camera](capture-baseline.mjs) checks before changing the renderer. Cost accounting, reference materials and the two-metre origin test can then run in parallel.
2. Put the Kestrel on the runway, move the visible sun and the light together, and let the wing cast its shadow. Bank over a channel that reflects the same sky as the canopy. Fix the distant ridges before adding more particles.
3. Watch the approach with all guidance and grading extras off. [Gate A](../tickets/FLT-043-first-image-review.md) asks whether that one flight works. [Gate B](../tickets/FLT-063-all-worlds-review.md) requires the same standard on the other aircraft, worlds, mobile view, seat cameras and experimental combinations.
4. Only then compare optional effects against the result. Keep a technique if a named shot gets better and the flight still meets its limits. A cheaper substitute is a win when the picture holds up.

## Look at the failures

These are **before** frames, not mock-ups. WebGL2, Balanced, software Chromium, 1280 × 720 canvas, Northpoint, seed 1773. The sheet reduces each capture to half width and height without cropping. [Inputs and digests](baseline.json) · [Original four-flight film](../../evidence/images/tour.mp4)

![Current flight frames: partly submerged tyres, empty cockpit, one-tick wheel disappearance, changed coastline after two metres, illuminated idle exhaust and parked Halo](baseline.jpg)

| Pair | What to look at | What must change |
| --- | --- | --- |
| 1 | The wheels look like black half-moons. Two bars and a dark ledge are the entire cockpit. | Match tyre and asphalt height. Give each aircraft an eye point, forward structure and working instrument cues. |
| 2 | At tick 1854 the gear is down. At 1855 it is gone. | The trainer keeps its gear. A retractable design must have visible, reversible travel. |
| 3 | Compare the little island to the left of the aircraft and the trees above the cove. These are two fixed starting positions only two metres apart. | A coordinate change must never redraw the coastline or reseed the forest. |
| 4 | The stationary Vector has two bright cyan rods at idle. Halo’s outer ring merges into the ramp. | Give a cold nacelle physical depth. Show how the lift ring is supported and how it contacts the ground. |

### Findings you can reproduce

- **Two suns.** In [air.ts](../../src/view/air.ts#L73-L118), the nominal disc direction is (6280, 2760, −13200), the direction toward the light is (−4, 8, −1). At the group origin their separation is **85.648°**; the elevations are 10.692° and 62.734°. This is the angle between authored vectors, not a measured pixel angle. The group also follows only one tenth of camera height. Make the sky, direct light, reflection and shadow sample one direction.
- **Wheels buried 32 cm.** The flat Northpoint strip is at 19 m. [Body offset](../../src/view/scene.ts), [wheel dimensions](../../src/view/model.ts) and [runway thickness](../../src/view/scenery.ts) put all four tyre bottoms at 19.04 m and the pavement top at 19.36 m before markings. The fixed 25 m gear cutoff flips twice on the stock hop. Correct the render datum, not the solver.
- **No persistent trees in the sampled area.** [Rebasing](../../src/engine/world.ts) snaps to 960 m cells. [Landscape generation](../../src/view/scenery.ts) seeds the stream with the sum of the two origin coordinates; jitter, color and placement consume that stream. At x=479 and 481, z=0, count unique absolute tree centres in the same square x,z ∈ [−2500,2500] m rounded to centimetres. The counts below are not all trees in the world. Generate ranked candidates per absolute cell.
- **Missing optical cues.** [Cobalt’s surface](../../src/view/scenery.ts) uses unlit vertex color and moving rectangles whose count comes from tree density. The [trainer](../../src/view/model.ts) uses mostly flat-shaded standard materials, plus fixed canopy decoration. The [view](../../src/view/scene.ts) supplies a translucent disc instead of an airframe shadow. Fresnel, roughness, grounding and a common sky do more here than an extra post effect.
- **A profile can change the environment.** [Fog](../../src/view/air.ts) divides density by profile range. [Live Earth requests](../../src/app/runtime.ts) below or at 2500 m select z11 or z12 by that range. [Stream.sample](../../src/providers/terrain.ts) also feeds the solver. This is a potential configuration coupling, not an observed replay failure. Test conflicting fixture tiles before changing live behavior.
- **Count actual work.** On these original models the Kestrel has 129 mesh objects and 129 distinct materials for 4,722 triangles. The default field and landmarks have 141 and 141 for 2,804. These are scene-graph counts, not measured GPU draws. Share surfaces before raising density. The [current release walk](../../src/view/render.ts) is not a future asset-lifetime manager for all normal maps, probes and history targets.

| Tree coordinate sets | Before x=479 | After x=481 | Same position |
| --- | ---: | ---: | ---: |
| Economy | 137 | 132 | 0 |
| Balanced | 700 | 704 | 0 |
| Enhanced | 2,101 | 2,075 | 0 |
| Extreme | 5,045 | 4,909 | 0 |

## What each world should feel like

| World or mode | Concrete art direction | Keep this even at the lowest workload |
| --- | --- | --- |
| **Cobalt Sound** | A working strip in a cool archipelago. Runoff cuts across rock. A forest breaks at the exposed point, and the sheltered inlet has a darker bed. Use [Sucia Island](https://science.nasa.gov/earth/earth-observatory/sucia-in-summer-153693/) for cove shapes and [sunglint](https://science.nasa.gov/earth/earth-observatory/the-science-of-sunglint-84333/) for the moving silver streak. | Readable wet margin, sky reflection, near shadow, coast silhouette, distant haze and a serviceable port. Not luminous turquoise from every angle. |
| **Earth** | [USGS San Antonio imagery](https://eros.usgs.gov/earthshots/san-antonio-texas-usa) shows how built-up areas break across open ground. Read the shape of the lots, not the false-color palette. Lead the eye to the actual selected runway. | Real headings and data labels, a credible built edge and local land cover. Do not represent generated blocks as a surveyed neighborhood. No mandatory map service. |
| **Lucid Reach** | Fractured dark mineral slopes, lavender mist, polished pale shelves and cool water. Borrow the separation of bright core and softer air from [atmospheric halos](https://www.weather.gov/arx/why_halos_sundogs_pillars). The rings are original engineered sculptures, not a weather report. | Thickness, shadow, depth, roughness, occlusion and reflections. An impossible world can still look photographed. |
| **Dreamspace and instruments** | Dreamspace is an effect that can run outside Lucid Reach; Halo is an aircraft. Keep its moving sculptures distinct from navigation targets. Atlas, Anatomy and Data Storm annotate real space with clear units; GPU Playground remains explicitly computational art. | Same material response and legible cues, accessible controls, reduced motion, source labels, permission and sound boundaries. Keep every [showcase](../EXPERIMENTS.md) available. |
| **All four aircraft** | Compare sunlit paint, panel joints, canopy frames and shadowed interiors under one neutral rig. Use [NASA’s electric-aircraft project](https://www.nasa.gov/nasa-missions/x-57-aircraft/) as a material and assembly reference, not a model to copy. | Recognisable silhouette, moving highlight, exposed structure, usable cockpit and physically credible contact. Keep original shapes and markings. |

No picture in those links becomes a runtime asset. Use original models, masks, audio and generated sky captures. Follow [data rights](../SOURCES.md), [the specification](../SPEC.md) and [the existing decisions](../ADR.md). No new spend, private keys, external traffic on guest launch or device access. No change to the 120 Hz simulation, scoring, authority, portable sessions or confirmed feature set. No deployment or acceptance of this backlog follows from this review.

## Queue

These are repo tickets, not a second public issue tracker. Numbers in the right column are direct FLT dependencies. 001 to 030 refer to the [original evidence](../../evidence/README.md#ticket-index). FLT-031 is final physical validation, never a prerequisite. 032 to 063 plus 074 and 075 form the proposed core (34); 064 to 073 are ten independent candidates. “Core” describes this proposal, not a retroactive change to the first build contract.

### A. One believable flight

| Ticket | Decision or outcome | Direct prerequisites |
| --- | --- | --- |
| [FLT-032](../tickets/FLT-032-graphics-shot-lock.md) | Lock the cameras before moving the sun | 003, 018, 025, 030 |
| [FLT-033](../tickets/FLT-033-frame-cost-ledger.md) | Measure the cost of one better frame | 011, 032 |
| [FLT-034](../tickets/FLT-034-scale-and-reference.md) | Set the scale before adding detail | 004, 005, 032 |
| [FLT-035](../tickets/FLT-035-light-output.md) | Keep detail in white wings and shaded cabins | 033, 034 |
| [FLT-036](../tickets/FLT-036-one-sun.md) | Make the sky, airframe and sea agree on one sun | 035 |
| [FLT-037](../tickets/FLT-037-wheel-datum.md) | Put all four aircraft on the runway | 032, 034 |
| [FLT-038](../tickets/FLT-038-stable-origin.md) | Stop the landscape reshuffling in mid-flight | 032, 033 |
| [FLT-039](../tickets/FLT-039-grounded-shadow.md) | Cast a wing-shaped shadow across the threshold | 036, 037, 038 |
| [FLT-040](../tickets/FLT-040-channel-water.md) | Make Cobalt Sound reflect the flight | 036, 038 |
| [FLT-041](../tickets/FLT-041-kestrel-closeup.md) | Build a Kestrel worth holding in close-up | 034, 035, 036, 037 |
| [FLT-042](../tickets/FLT-042-air-between-ridges.md) | Give the horizon depth at every profile | 035, 036, 038 |
| [FLT-043](../tickets/FLT-043-first-image-review.md) | Decide on the first complete Cobalt pass | 039, 040, 041, 042 |

### B. All worlds and views

| Ticket | Decision or outcome | Direct prerequisites |
| --- | --- | --- |
| [FLT-044](../tickets/FLT-044-terrain-authority.md) | Separate Earth elevation from render resolution | 009, 010, 020, 038, 043 |
| [FLT-045](../tickets/FLT-045-strata.md) | Give slopes, gullies and flat ground different surfaces | 034, 042, 044 |
| [FLT-046](../tickets/FLT-046-living-ground.md) | Replace scattered cones with a continuous canopy | 038, 044, 045 |
| [FLT-047](../tickets/FLT-047-wet-edge.md) | Break the yellow outline around each island | 040, 044, 045 |
| [FLT-048](../tickets/FLT-048-northpoint.md) | Make approach speed legible from the pavement | 037, 039, 045, 046 |
| [FLT-049](../tickets/FLT-049-places.md) | Give Earth and Cobalt different reasons to exist | 038, 045, 046, 048 |
| [FLT-050](../tickets/FLT-050-sky-weather.md) | Give clouds bodies and shadows that travel together | 036, 039, 042, 044 |
| [FLT-051](../tickets/FLT-051-living-weather.md) | Make recorded weather visible without inventing observations | 040, 048, 050 |
| [FLT-052](../tickets/FLT-052-fleet.md) | Finish the sailplane, twin and lift ring to one standard | 037, 041, 043 |
| [FLT-053](../tickets/FLT-053-response.md) | Connect control surfaces, propellers and touchdown to flight state | 037, 052 |
| [FLT-054](../tickets/FLT-054-cockpit.md) | Put the pilot in a real space | 035, 037, 048, 052 |
| [FLT-055](../tickets/FLT-055-guidance.md) | Keep guidance visible without painting a neon hoop over the sky | 007, 043, 048, 054 |
| [FLT-056](../tickets/FLT-056-lucid-reach.md) | Give Dreamspace physical weight | 043, 045, 046, 047, 050, 052, 055 |
| [FLT-057](../tickets/FLT-057-data-in-space.md) | Separate data instruments from the landscape | 014, 016, 017, 049, 055, 056 |
| [FLT-058](../tickets/FLT-058-camera-continuity.md) | Keep the horizon stable across views and captures | 018, 043, 053, 054, 055 |
| [FLT-059](../tickets/FLT-059-shared-depth.md) | Keep distant aircraft, peers and ghosts on one map | 022, 023, 024, 026, 038, 052, 053, 055 |
| [FLT-060](../tickets/FLT-060-experimental-effects.md) | Let experiments demonstrate techniques without obscuring flight | 019, 033, 051, 056, 057 |
| [FLT-061](../tickets/FLT-061-asset-residency.md) | Stream detail without rebuilding the whole view | 033, 034, 044, 046, 048, 052, 056 |
| [FLT-062](../tickets/FLT-062-stable-edges.md) | Preserve runway edges as resolution changes | 033, 035, 055, 058, 061 |
| [FLT-063](../tickets/FLT-063-all-worlds-review.md) | Prove every world at the same quality bar | 047, 049, 051, 053, 054, 055, 056, 057, 058, 059, 060, 061, 062 |

### C. Optional studies

| Ticket | Decision or outcome | Direct prerequisites |
| --- | --- | --- |
| [FLT-064](../tickets/FLT-064-local-bounce-test.md) | Does the hangar need more than sky lighting? | 036, 041, 048, 054, 063 |
| [FLT-065](../tickets/FLT-065-cascade-test.md) | Find the last useful shadow metre | 039, 048, 050, 063 |
| [FLT-066](../tickets/FLT-066-screen-bounce-test.md) | Compare local occlusion with screen-space bounce | 035, 039, 054, 063 |
| [FLT-067](../tickets/FLT-067-reflection-test.md) | Choose where reflections earn a second pass | 040, 047, 051, 063 |
| [FLT-068](../tickets/FLT-068-volume-test.md) | Decide if flying through a cloud warrants ray marching | 042, 050, 051, 063 |
| [FLT-069](../tickets/FLT-069-temporal-test.md) | Can a reconstruction pass keep the prop and wires sharp? | 053, 055, 058, 062, 063 |
| [FLT-070](../tickets/FLT-070-visibility-test.md) | Prove whether GPU-driven scenery beats good cell culling | 038, 046, 060, 061, 063 |
| [FLT-071](../tickets/FLT-071-director-optics-test.md) | Keep optional optics behind the Director’s lens | 035, 053, 058, 063 |
| [FLT-072](../tickets/FLT-072-synchronized-cues-test.md) | Test whether sound and motion clarify contact | 006, 015, 053, 054, 058, 063 |
| [FLT-073](../tickets/FLT-073-compressed-detail-test.md) | Budget the last metre of texture detail | 034, 041, 045, 048, 061, 063 |

### D. Selection and proof

| Ticket | Decision or outcome | Direct prerequisites |
| --- | --- | --- |
| [FLT-074](../tickets/FLT-074-feature-selection.md) | Choose the cheapest combination that actually reads better | 063 |
| [FLT-075](../tickets/FLT-075-realism-evidence.md) | Publish a reviewable proof pack, not a GPU claim | 029, 030, 074 |

## Reproduce the review

Use the [pinned Node and browser setup](../../README.md#run-and-verify). The original [review revision](https://github.com/devin-thomas/astra-persistent-flight-sim/commit/b336c3c29a5201a614a36c88eec559d709f44657) and this documentation stack have the same application source. The historical evidence stays intact.

```sh
node docs/graphics/verify-plan.mjs
node evidence/verify.mjs
npm ci
node docs/graphics/measure-baseline.mjs
npm run build
node docs/graphics/capture-baseline.mjs
```

The first two commands check structure and saved receipts offline. The measurement script reads the original geometry, so run it on **this review revision** rather than treating its child indices as a permanent API. The capture script uses loopback, rejects off-origin requests, and writes eight PNGs plus a JSON receipt under `.test-output/`. Optional ImageMagick contact sheet, from that folder with Bash:

```sh
montage realism-{park,seat,before,after,east479,east481,jet,halo}.png -tile 2x4 -geometry '640x360+2+2' -background '#141e2c' -quality 91 -strip proof-sheet.jpg
```

The JPEG is for inspection, not image-difference testing. Use the full PNGs and matching renderer for pixel work. Different software stacks can produce different bytes. No 3D renderer, app code, dependencies or existing acceptance receipts change here.
