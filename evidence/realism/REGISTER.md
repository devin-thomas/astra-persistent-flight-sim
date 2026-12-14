# Graphics build: where to look

[Queue, criteria and dependencies](../../docs/graphics/README.md) • [What changed under the camera](EYE.md) • [Reproduce the shots](../../docs/graphics/PROOF.md) • [Physical checks](../../docs/HARDWARE.md)

An implementation is not a pass. The renderer can draw every new surface and still overshoot the budget. This page maps a ticket to the thing to inspect. The paired results, rejected trials and selection ledger sit alongside it. S-numbers refer to the shot lock. Files in the last column under `scripts/realism/` are offline test entry points, not URLs or features available in an untrusted guest session.

## Camera lock, scale and the first flight

| Ticket | What to inspect | Code and test |
|---|---|---|
| 032 | The two runs start in the same world with the same inputs. A pose, aircraft or tick mismatch stops the comparison. | `shots.mjs`, `capture.mjs`, `motion.mjs`, `plates.mjs`, `film.mjs` |
| 033 | Cold open, submitted work, wall time after the fence, actual API timer spans where supported, missed intervals and live resources. The API clocks run separately from the fence test. | `ledger.mjs`, `bench.mjs`, `order.mjs`, `timers.mjs`, `throughput.mjs`, `memory.mjs` |
| 034 | S17 puts a measured pole, floor, grey ramp and reflective samples under one light. Compare the projected height and shadow direction with the analytic rig. | `rig.mjs`, `test/realism.test.ts` |
| 035 | The output transform must preserve a visible paint stripe through the moving highlight without lifting the whole runway. Compare the linear ramp to the encoded result. | `src/view/render.ts`, `rig.mjs`, `meter.mjs` |
| 036 | The cloud mask, glint, body reflection, shadow and atmospheric light share a sun. The rough probe omits a second solar disk. | `src/view/air.ts`, `sky.ts`, `umbra.mjs` |
| 037 | Watch a loaded strut from the side. The body descends as the tyre settles onto the road. Its attachment remains visible through the old wheel cutoff. The rigid body in the flight model has not moved. | `src/view/undercarriage.ts`, `src/view/scene.ts`, `test/presentation.test.ts` |
| 038 | Cross x = 480 m and return. Relief, trees and shore stay at their world addresses when the local origin moves. | `src/view/cells.ts`, `land.ts`, `test/realism.test.ts` |
| 039 | The broad shadow follows the sun. A small contact footprint darkens the road only where the tyres approach it. Compare a parked aircraft, rotation and touchdown. | `src/view/air.ts`, `pavement.ts`, `umbra.mjs`, `motion.mjs` |
| 040 | The channel reflects the sky at a glancing angle. The bright lobe travels as the viewer banks. The bottom remains visible in the shallows; a different normal frequency controls small ripples. | `src/view/surfaces.ts`, `meter.mjs` |
| 041 | Kestrel has volume across the wing, a skin seam, a coloured stripe, fasteners and glazing separated from its frame. Watch the reflection travel across the curved foil. | `src/view/airframe.ts`, `wing.ts`, `paint.ts`, `atelier.mjs` |
| 042 | The near ridge holds contrast while successive ridges lose it. The integral has a finite limit for a horizontal ray, and height affects the visible range. | `src/view/sky.ts`, `test/realism.test.ts` |
| 043 | The first blind review called out the flat canopy, weak contact, clipped glider tip and thin shore seam. Check the revised landing, sweep, gear, rotation and glint samples separately from the stills. | [Review log](EYE.md), `blind.mjs` |

## Coast, airfields and weather

| Ticket | What to inspect | Code and test |
|---|---|---|
| 044 | A terrain reply is not an arbitrary new physical surface on the next paint. Tests separate tile order and requested zoom from the fixed-tick record and frozen playback. | `src/providers/terrain.ts`, `test/elevation.test.ts` |
| 045 | Moss and bare rock follow slope, height and drainage. The grass adjacent to the strip has narrow cuts that fade with distance. Lucid uses a different response. | `src/view/surfaces.ts`, `grain.ts`, `meter.mjs` |
| 046 | Root positions survive camera jumps. A lower tree budget retains a prefix of the ranked population. Shore and runway exclusions use the same geometry as the terrain. | `src/view/groves.ts`, `cells.ts`, `test/places.test.ts` |
| 047 | A shoal widens on a gentle slope and narrows along exposed rock. Compare the waterline as the adjacent islands pass behind the wing. | `src/view/land.ts`, `surfaces.ts`, `motion.mjs` |
| 048 | White bars, rubber, a paved shoulder and wear distinguish the touchdown area. Check runway width and bearing before comparing surface texture. | `src/view/pavement.ts`, `scenery.ts`, `test/places.test.ts` |
| 049 | Earth’s seeded city blocks, setbacks and fitted foundations give the field a local scale. These are procedural structures, not a scan of the real city. | `src/view/district.ts`, `buildings.ts`, `atelier.mjs` |
| 050 | Sunlit cloud tops read separately from their darker undersides. Layers and the projected mask follow the same seeded field and wind. | `src/view/billows.ts`, `weather.ts`, `sky.ts`, `test/weather.test.ts` |
| 051 | Compare an overcast observation, active weather and a stationary replay. Cloud cover does not imply rain, and a visual layer cannot rewrite recorded winds. | `src/view/weather.ts`, `src/view/scene.ts`, `test/weather.test.ts` |

## Aircraft, instruments and other worlds

| Ticket | What to inspect | Code and test |
|---|---|---|
| 052 | Swap bodies without moving the camera. Check the Kestrel foil, Vector intake, long Zephyr tip and Halo's machined lip and shaded recess. | `src/view/airframe.ts`, `propulsion.ts`, `assembly.ts`, `atelier.mjs` |
| 053 | The same seek should give the same deflections and propeller phase at 24, 60 or 120 presentation samples per second. Check the parked state separately from the blurred high-speed rotor. | `src/view/undercarriage.ts`, `airframe.ts`, `test/presentation.test.ts` |
| 054 | The cockpit frame belongs to the airframe. Compare the artificial horizon and numeric readings to flight state, then look for occlusion of the field and camera clipping. | `src/view/cockpit.ts`, `src/engine/readout.ts`, `test/presentation.test.ts` |
| 055 | A visible gate has depth; offscreen guidance points toward the objective without changing its scored radius. Check behind the camera, near the edge and during roll. | `src/view/guide.ts`, `src/app/hud.ts`, `player.mjs` |
| 056 | Lucid Reach hangs ribbed loops above cut mineral shelves. Grazing light brings out polished seams and recesses instead of tinting all of Cobalt pink. | `src/view/outcrop.ts`, `surfaces.ts`, `src/experiments/loom.ts`, [Lucid comparison](lucid.jpg) |
| 057 | Survey labels, atmospheric readings and overlays follow real sample positions and priorities. Compare labels at the edge with the measured values, not the brightness of a trace. | `src/experiments/survey.ts`, `src/app/data.ts`, `test/experiments-visual.test.ts` |
| 058 | Move between chase, pilot and orbit, seek back to an earlier pose and change aspect. Retain the field, not an arbitrary camera offset from an earlier frame. | `src/view/scene.ts`, `guide.ts`, `src/app/studio.ts`, `deck.mjs` |
| 059 | A remote craft and a dashed replay carry different identifiers. A replaced epoch drops previous interpolation state. Compare cockpit, world and room views without inventing live peers. | `src/view/traffic.ts`, `ghost.ts`, `src/app/companion.ts`, `traffic.mjs`, `scripts/shared.mjs` |
| 060 | Run the ten experiments alone, through the action surfaces and in the original combinations. Check readable guidance and the distinction between artistic phenomena and navigation information. | `src/experiments/`, `test/experiments-visual.test.ts`, existing experiment browser checks |
| 061 | Count geometry, textures and targets during transitions as well as after warm-up. Include outgoing resources, loss, explicit recovery, manual profile change and fallback. | `src/view/render.ts`, `scene.ts`, `residency.mjs`, `recovery.mjs` |
| 062 | Separate what the browser requested from what it actually rendered. Compare paired stripe crops to a supersampled reference. Check resolution caps, step thresholds and manual cancellation. | `src/app/quality.ts`, `shimmer.mjs`, `recovery.mjs` |
| 063 | The full gallery compares three worlds and four aircraft, both graphics APIs, flight activities and a phone-shaped viewport. Every slot retains its own outcome. | `matrix.mjs`, `plates.mjs`, `film.mjs`, `player.mjs`, `test/visual-reference.json` |

## Isolated candidates, selection and the receipt

The study fixtures live outside the application graph. “Study only” means a cue or capability was worth keeping as an experiment, not that a renderer can enable it. [Selection](SELECTION.md) names the controls, earliest failed condition and rollback for each experiment. No optional result overrides the core budget.

| Ticket | What to inspect | Code and test |
|---|---|---|
| 064 | Does the apron roof reduce incoming light without inventing a dark edge outside it? Compare the same receiver samples with skylight, a bounded probe field and the enclosed reference. | `apron.mjs`, `studies.mjs`, [probe records](STUDIES.md) |
| 065 | Do the aircraft and runway shadows stay registered while a cascade hands them off? Compare the fitted map to two or three light-space partitions at low sun, crossing in both directions. | `lenses-entry.mjs`, `lenses.mjs`, `optics.mjs` |
| 066 | Separate the diffuse occlusion mask from direct light. Check half-resolution GTAO and a separate screen-space bounce at a moving edge and on a cut. | `lenses-entry.mjs`, `optics.mjs` |
| 067 | Look for the wrong side of the shoreline or a sudden black patch at a missed reflection. Check the clipping plane, then inspect the reflected-only view and hit mask. | `lenses-entry.mjs`, `optics.mjs` |
| 068 | Compare the shaded cloud underbelly through and beyond a finite bank. Measure integration error and light-query count, not just opacity. | `nearbank.mjs`, `studies.mjs`, [volume records](STUDIES.md) |
| 069 | Follow the same wing stations over consecutive flight ticks. Distinguish a quieter edge from a trail at the cut and record any lost detail at the lower input scale. | `lenses-entry.mjs`, `sweep.mjs`, `optics.mjs` |
| 070 | A missing tree is still missing if an indirect draw is fast. Check the actual visible set against the CPU oracle before comparing cost. | `forest-entry.mjs`, `forest.mjs`, [draw records](STUDIES.md) |
| 071 | One lens change at a time. Inspect cold focus, clipped area, pause behaviour and recipe resets. The disallowed pilot, remote and HUD cases are negative controls. | `lenses.mjs`, `optics.mjs` |
| 072 | At the actual landing tick, line up the first sound sample with the tyre loading. Keep synthetic audio and the silent control separate. | `contact-entry.mjs`, `contact.mjs`, [sample records](STUDIES.md) |
| 073 | A smaller transfer is no win if the trim is softer or a cancelled upload survives the next plane. Compare exact bytes, capability misses and disposal. | `trim-data.mjs`, `trim-entry.mjs`, `trim.mjs`, [format records](STUDIES.md) |
| 074 | Account for all ten options. A study has no automatic promotion path. Keep the ordinary renderer intact on both backends and report the combined cost only for selected passes. | [Selection and rollback](SELECTION.md), `check-proof.mjs` |
| 075 | Match code, camera, browser, scene, tick and inputs. Recompute checks from the saved records. Keep original evidence, live service checks, physical hardware and unfinished work distinct. | [Receipt](README.md), [reproduction](REPRODUCE.md), [owner checks](../../docs/HARDWARE.md) |
