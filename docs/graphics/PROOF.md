# Proof starts with the same flight

[Queue](README.md#queue) · [Known defects and measured frames](README.md#look-at-the-failures) · [Technology boundaries](TECHNOLOGY.md) · [Old proof, not a new pass](../../evidence/README.md)

**Status:** shot specification and proposed acceptance thresholds. Only the [baseline gallery](baseline.jpg), its [readings](baseline.json), the original [tour](../../evidence/images/tour.mp4) and existing build receipts are controls. No candidate has passed these gates yet.

## Lock the comparison

- Start isolated, no external requests. Set `traffic=test` and force WebGL2 or request the normal backend. Inspect the initialized backend and log any fallback. Use the [agent command envelope](../../src/engine/commands.ts) with the manual clock. Choose a profile through settings as in [profile.mjs](../../scripts/profile.mjs); profile is not a new agent command. Keep the clock manual while capturing paired shots. Exercise Auto separately.
- Default: 1280 × 720 CSS pixels, DPR 1, Balanced, recorded fixtures, fresh storage and registry, no HUD for the image pair. Capture the corresponding browser screenshot for HUD and layout, since the [canvas capture](../../src/app/runtime.ts) alone omits DOM overlays. Freeze menu motion with reduced motion and run a separate normal-motion pass. Save the exact input stream, world, aircraft, activity, seed, observation snapshot, material revision, camera, lighting state, viewport, resolved buffer, sample count, browser, backend, adapter class, SHA, dirty flag and image digest. No secrets or live identifiers.
- Advance by **two 120 Hz ticks per 60 fps output frame**. A four-second cut samples ticks 2, 242 and 480 at zero-based frames 0, 120 and 239. Full motion tests must render every intervening frame; seek samples do not validate temporal effects. Save PNG masters, frame-indexed clips and a time strip near every discontinuity. Keep requested recorder rate, decoded frames, wall-clock timing and manual renders separate.
- Pose tuple: azimuth and elevation in radians, distance in metres, vertical FOV in degrees. Northpoint = Cobalt Sound, seed 1773; Lucid Reach = seed 714. Use `worldAt('KSAT')` for Earth. Replay the same recorded/synthetic inputs, not a fresh live feed. Compare exact same-engine simulation states at equal ticks, not GPU pixel hashes across drivers.
- For new fixtures, supply an additive data-only test scene or harness and save its transforms. A feature not in the old renderer gets a clearly labeled control or “not present,” never a substitute picture. To isolate a defect change one variable per comparison; record every intentional difference.

## Shot matrix

### S01

**Hangar.** [Desktop](../../evidence/images/deck.png), [phone](../../evidence/images/mobile.png), [WebGPU](../../evidence/images/webgpu.png). Freeze the menu, default prop, wide and narrow. Repeat glider. Capture title contrast, wingtip margins, canopy highlight and negative space before pressing Fly. Compare full view, not a crop that hides the menu.

### S02

**Cobalt sweep.** Use shot 1 of the [tour script](../../evidence/render-tour.mjs), roll −0.31, pitch 0.017. Record first, middle and last plus continuous motion. Inspect wing root, painted stripe, canopy reflection, cliff layers, sun and the approaching runway. Include a mid-flight neutral-light variant.

### S03

**Parked contact.** [Gallery row one](baseline.jpg). Runway spawn, landing, tick 0. Orbit (1.57, −0.06, 8, 27); repeat the opposite side, low sun and level side-on. Frame each tyre and prop arc. Repeat with all craft and a remote peer. Measure against the rendered pavement, not an assumed height.

### S04

**Hop.** Use the exact [hop](../../src/engine/commands.ts) controls. Subdivide advances without changing control ticks. Test at 1329/1330 liftoff, 1701/1702 origin, 1854/1855 gear, 2220 command, 3596/3597 return, 4627/4628 origin, 4650/4651 touchdown, 4680 braking and 7080 rest. Use orbit (1.12, 0.076, 10, 37) at gear transitions and repeat in chase. The matched control touches down at tick 4651 with 3.0142704894446593 m/s sink. Keep scoring and endpoint. Capture continuous intervals either side.

### S05

**Two metres.** Cobalt, prop, free, heading 0, y=700, z=0. Compare independent departures at x=479 and 481 with orbit (−1.58, 0.63, 28, 45). Repeat x=−481/−479, then a continuous crossing east and west. Compare stable absolute points, not pixel coordinates; compensate the two metres of parallax. Record the small left island, tree sets, water phase and any screen-space histories. Force a profile change in a second take.

### S06

**Glint and shoreline.** Start above the same channel at x=0, z=1600, y=300, heading 0. Orbit azimuth −1.2 to 1.2 in four seconds at elevation 0.25, distance 26, FOV 45. Add a low oblique view and a near-vertical view. Log actual heights after spawn. Set the test light so the reflected direction crosses water in the frame, then mirror the azimuth in a second take. Compare correspondence, absorption, foam coverage and specular stability.

### S07

**Earth.** Tour shot 2, recorded KSAT, Zephyr 18, roll 0.25. Inspect wing flex, land parcels, horizon contrast, runway direction and the exact labels. Contrast a recorded stop with a coarse non-KSAT location and a deliberately missing tile. No photographic reconstruction claim.

### S08

**Vector.** Tour shot 3, roll 0.38 over the channel, plus the parked (0.75, 0.18, 11, 51) view from the gallery. Compare unpowered, accelerating and banked nacelles under the same exposure. Check fast shoreline passes, hard edges, dark recesses and clipping.

### S09

**Lucid control.** Tour shot 4 with Halo, roll −0.26, Dreamspace strength 1.65. Repeat with the effect removed, in Cobalt with and without Dreamspace, and with a second seed. Record a slow approach through one ring with the same world settings, the neutral material test and parked Halo. Check thickness, reflection, depth ordering, glow footprint, articulated fan motion and reduced-motion behavior.

### S10

**Weather crossing.** Recorded KSAT, same runway, with Living Earth off, on at 1 and synthetic crosswind. Add separately labeled illustrative rain and a seeded cloud bank. Freeze the same sky snapshot for paired image tests; use the same wind record within each flight comparison. Record below/inside/above the bank, shadow centroid and closure after leaving. Include missing and stale data.

### S11

**Seat.** Start in the parked cockpit and repeat the hop, one slow bank and a pitch reversal. Compare all craft at the same eye point convention with and without the UI. Record near clip, sight lines, canopy edge, gauges, glare, horizon and Split Cockpit values.

### S12

**Player view.** 390 × 844, 844 × 390, 760 × 480 and 1280 × 720 CSS pixels, with a DPR 2 touch repeat. Run Navigation, six gates, exploration and landing with keyboard or emulated touch and reduced motion. Check hold-and-steer, contrast, focus, text size, occlusion, map, offscreen targets, glare and hints toggled. Add the existing [layout checks](../../scripts/inspect.mjs).

### S13

**Information and art.** Follow the [showcase suite](../../scripts/survey.mjs) on all ten pieces, via all three launch paths. Inspect Atlas near/far/occluded, Data Storm at two depths, Anatomy and Director with a bank reversal, and the Atlas postcard with Dreamspace. Preserve units, source labels, navigable links and independent controls. Verify clean footage and an annotated UI capture separately.

### S14

**Playground.** Run [eight fields](../../scripts/gpu.mjs), normal and stress. Profile the independent WebGL2 context separately from the flight backend. Stop mid-feedback, lose its context, cancel, recover the scene, repeat with the software field. No claim that its shader is a physical water model.

### S15

**Two viewpoints.** Use [Shared Skies](../../scripts/shared.mjs) and [Split Cockpit](../../scripts/split.mjs). Choose mismatched profiles. Compare a bank, origin transition, peer and ghost depth, telemetry agreement, reconnect and revoke. Exercise the authorized pilot screenshot and denied retry. Record only sanitized fixtures.

### S16

**Resource torture.** Rebuild all worlds and profiles ten times from an identical starting view, change device generation mid-upload, rotate, cancel stress mode, simulate unsupported graphics, then safe reload. Sample at warm steady state and peak overlap. Alternate dense cover and open water. No app-level quota or personal device.

### S17

**Light rig.** Neutral stepped ramp, matte grey card, rough and mirror spheres, striped white wing and 1 m pole on level ground. Two sun elevations (12° and 55°), opposing azimuths, clear and overcast. Compare input and output ramp, shadow direction, reflected light, shaded material separation and distance wedges. Repeat at two altitudes. These are proposed rig settings, not existing UI controls.

### S18

**Boundary flight.** Fixture tiles that deliberately disagree at zoom 10/11/12. Cross the 2500 m request threshold, date line, negative cell edges, polar fallback and a tile edge in both directions. Delay or drop one request, change profiles and switch worlds during a load. Test terrain continuity, provenance, replay freeze, data arrival ticks and cancelled generations.

### S19

**Asset turntable.** Freeze a helix around a marked surface, a painted wing, an acrylic edge, foliage coverage and a wet road. Compare material channels and silhouette in isolation and under the common lighting rig. Force small mips, late texture, missing decoder and hot reload. Use an authored base representation, never a blank placeholder.

## What a passing frame costs

The [existing CPU profiles](../../evidence/checks/profiles.json) include JS, HUD, rendering and a one-pixel fence. The **eight samples** after two warm-ups per workload are useful controls for method, not real-device FPS or a sufficient effect benchmark. The [budget controller](../../src/engine/quality.ts) starts lower on coarse or narrow inputs in [Runtime](../../src/app/runtime.ts), counts sustained headroom below 18 ms and pressure above 26 ms with decays, then cools down. Those are thresholds, not outcomes.

| Profile | Current scale / terrain resolution / radius (m) | Current trees / clouds / particles / grid | Proposed starting envelope for **new** imagery | Same picture, different cost |
| --- | --- | --- | --- | --- |
| Economy | 0.70 / 76 / 6100 | 420 / 12 / 1800 / 56 | +24 MiB peak, +1 full-size color equivalent, 512² near shadow or proxy | Baked sky and cloud coverage, one filtered wave layer, grouped crowns, gear contacts and sharp UI |
| Balanced | 1 / 124 / 8150 | 2200 / 31 / 8100 / 96 | +64 MiB, +2 color equivalents, 1024² | One local shadow, prefiltered sky, surface masks, layered cloud and full cockpit |
| Enhanced | 1 / 206 / 12300 | 6300 / 48 / 32768 / 160 | +128 MiB, +3 equivalents, 2048² or split within equivalent area | Longer stable detail, matched seams, more local shading and cloud structure |
| Extreme | 1.15 / 308 / 15900 | 15200 / 82 / 98304 / 256 | +224 MiB, +5 equivalents, at most twice Enhanced shadow area | Added detail distance and only independently qualified optional effects |

These are **engineering proposals**, not allocations promised by drivers or hard limits on visitors. Color equivalent means the bytes in a single-sample RGBA16F target at the measured render size; sum additional simultaneously live scene-color intermediates, counting samples and resolves. Both columns of limits must pass. Other resident data, depth, probes, old/new overlapping worlds, staging and textures still count against the total. Estimate each allocation as dimensions × layers × bytes per texel × samples, summing actual mip levels, resolves and separately padded buffers. Track compressed block footprints explicitly. Label unknown driver overhead. At 1280 × 720 one RGBA16F surface is 7.03125 MiB; at 3840 × 2160 it is 63.28125 MiB. Do not budget from CSS dimensions. DPR is capped at 2 before scale and user multiplier. If a target will not fit, reduce its spatial extent or remove it before allocation. Never equate the current scene estimate with free VRAM.

Manual overrides remain independent. Uncapped is explicit opt-in, not an art preset, an automatic target or a release benchmark. Respect validated allocation/recovery bounds, Shift + Escape, safe Economy multiplier 0.82 and explicit unsupported states. Preserve the existing 35/240 counters, cooldown and unit tests unless a separately measured change supersedes them.

### Paired test

1. Separate cold start, compile hiccup, steady state, crossing and teardown. Fix browser build, dimensions, software/hardware category, actual backend, feature set, seed, view, controls and exact scene ticks. Run 3 or more interleaved control/candidate pairs in alternating order; warm 60 rendered frames then collect at least 240 identical frame indices per run. Report sample count, median, p95, p99, worst frame, per-run spread, missing samples, submissions, passes, draws, triangles, bytes and next-present gaps. Keep screenshots and readback out of steady-state timings.
2. Use CPU timings for CPU work, optional valid GPU intervals for GPU work and separately labeled fenced batches for software throughput. Never divide an unfenced queue submission into FPS. Mark disjoint or unavailable timers unknown. Don't add overlapping CPU/GPU durations. Test first interactive image, input takeover, missed deadlines and memory peak as well as smoothness.
3. Proposed cloud guardrails against the same-backend control: **Core** median and p95 fenced-batch cost within +25% on Economy and +35% on Balanced; no lost simulation ticks or unbounded retained resources. **Study** incremental p95 below +10% relative to approved Core at its intended setting; combined approved options below +20% on that setting. No new first-play network dependency. If differences are within run-to-run noise, rerun longer or record inconclusive. A cost above budget needs a cheaper version or an explicit, recorded reallocation with the same total, not a hidden resolution drop.
4. Proposed hardware targets for an intended 60 Hz route: at most 16.67 ms/frame, use 13.3 ms as a GPU planning ceiling with headroom. Optional 120 Hz route: 8.33 ms/frame, 6.7 ms GPU ceiling. Measure p95 present interval separately; inspect sync jitter and count intervals over 1.5× target. An individual optional pass gets at most 5% of the GPU ceiling initially, all together at most 20%. No actual hardware data means no hardware verdict; retain optional effects as opt-in studies. Follow [the final device sheet](../HARDWARE.md) for 30 s warm-up, two minutes per route, controls and thermal notes. Only final owner testing, never a development prerequisite.

### Visual and technical exit

- **Compare motion, not just key art.** Record ungraded controls, working look, effect ablation and a brief failure crop. For a stable stripe, project the same physical edge through consecutive frames, align the crop and mask occlusions. Report p95 absolute luminance change away from genuine changing highlights versus a higher-resolution reference. A temporal option needs a repeatable improvement beyond run scatter, no persistent silhouette after a cut and no second contour visible in the next two frames. Also inspect glints, foliage, particles, storm and rapid changes in direction. Neither mean error nor distinct color count can prove realism.
- **Gate A:** S01–S06, S09 control and S17. WebGL2 Economy and Balanced, plus actual WebGPU Balanced where exercised. Review weight/contact, light agreement, material response, water behavior, atmospheric layering and continuity in motion. For each cue score 0 (contradiction), 1 (plausible only in one view), 2 (holds across all designated angles and movement). Require 2 on all applicable cues, no missing mandatory before/after, exact hop result and no increase in unresolved defects. Use independent review with settings hidden; record reviewer role, not personal data. If no reviewer is available, mark visual review pending. This is not the end of the build.
- **Gate B:** all S01–S19; add the four original film cuts across both actual backends and all four fixed profiles, and the same aircraft swap over all three worlds on both Balanced paths. Check Economy phone emulation, automatic retreat and manual cancellation. Exercise the ten showcases × three entry paths and original pairings. Do not average away a failure in one world. Repeat common cues and require identifiable place, plausible construction, readable flight information and responsive motion for every applicable view. A fallback is its own result; a missing required backend is not green.
- **Selection:** each of the ten candidates gets a row: `ticket | cue and shot | control / isolated / combined | backends and tiers | memory and timing deltas | residual failures | rollback | verdict`. Allowed verdicts: not run, reject, study only, select for a named capability set. Optional proposals cannot rescue a failed Core. If all fail, select none.
- **Close:** verify existing suites and new receipts on a clean checkout. Do not overwrite the [historical reference](../../test/visual-reference.json) automatically; record intentional changes only after paired approval. Preserve old source IDs, before and after SHA, fixture versions and hashes. Report physical validation, cloud functionality, visual acceptance and estimated performance separately. The rehearsal cannot authorize production.
