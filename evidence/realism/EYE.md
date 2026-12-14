# What changed under the camera

**Same camera track, same controls, same tick.** The two JPEGs in this folder are the first art checkpoint, not the timing run and not final acceptance. Match keys and PNG source hashes are in [paired-stills.json](paired-stills.json). The pilot flies the same simulation in both columns.

## How the blind review worked

A second reviewer scored the anonymous frames without settings or label mappings. Each new group had a separate shuffled key. A score of 0 means the picture contradicted the cue, 1 means it was ambiguous or held only in some views, and 2 means it held in the reviewed poses. These judgments reflect one independent cloud reviewer, not a user study. The reviewer checked decoded frame samples, not playback on a physical monitor.

| Review group | Key opened after the verdict | What the reviewer saw | What changed next |
| --- | --- | --- | --- |
| S02, first light comparison | A: previous flight, B: first light rig, C: light control | B read as one light across the wing, channel and terrain. The blue canopy hid the pilot. The red stripe nearly clipped at glancing angles. Shallow water was a thin outline. | Separate the canopy and frame, lower the hot paint response, tie the shelf to the bed gradient. |
| S03–S06, first motion | Same key | B rotated around visible tyres, and through the old 1854/1855 gear pop. The front tyre still hung above the landing stripe. No convincing load shift. | Add centimetre-scale contact occlusion, move the body against the axles on recorded touchdown, soften the prop disc. |
| W1 WebGL2 Balanced, W2 WebGPU Balanced, W3 WebGL2 Economy | A: previous flight, B: first rig, C: revised rig | C won all three still groups. Paint, wing light, glint, shelf, tyre contact and narrow-screen glider padding held. W1 landing, rotation, retraction, bank and moving glint samples favoured C. Strut compression scored 1, not 2. Dark grass repeated from the air. | Keep the actual compression trace, replace the oversized grass pattern, rebuild the mineral world. |
| ICE, Lucid and Cobalt | A: previous flight, B: revised rig, C: new environment | C separated mineral ledges, machined rims and recessed ducts. Ribs, visible rim thickness and shadow made rings sit at distinct distances. The new grass texture removed the repeated dark dots. Thin bright mineral streaks sometimes look painted on. | Keep separate geology, ring materials and water response. Avoid claims of a geological simulation. |
| AIR, work reduction | A: fitted geometry and filtered rig, B: previous flight, C: ICE | A and C tied in these stills. Both scored 2 for stripe and canopy detail, ring construction, tire shade, runway paint and turf. | The smaller mesh budget stayed in the test. A tie here does not pass frame cost or motion. |

**Frame selection.** Flight sweeps: frames 0, 12, 24, 36, 48 and 59. Rotation: 0, 15, 29, 45 and 59, plus 12 consecutive prop crops 22–33. Gear and landing: 0, 24, 29, 30, 36 and 59. Each short cut renders 60 distinct output times at two simulation ticks per frame. The scored contact occurs between frames 29 and 30. Darkening just before it is visual occlusion, not an early physics event.

**Native crop coordinates.** At 1280 × 720 use x/y/w/h = 372/193/556/306 for wing-root finish, 201/458/820/252 for the parked tyres, 25/70/528/313 for the island edge, 200/230/680/314 for the shelf. The AIR check also used 290/358/554/225 at rotation and 290/150/540/291 on Halo. Inspect the original frames before the resized columns. JPEGs and video in review packs are presentation copies.

## What the pictures do not prove

- The shadow is direct light plus a short contact term. The visible patch is not a new wheel solver. No extra energy reaches the flight model.
- A 60 fps file proves the sampling cadence, not live delivery. Frame intervals, GPU times and display scanout are different quantities.
- No sky dome, shallow-water tint or weather illustration is live imagery. No new external source is needed to fly.
- Small differences at the brightest reflections, left wingtip and distant threshold still deserve a check on the intended display. This is a rendering review, not approval to publish.
