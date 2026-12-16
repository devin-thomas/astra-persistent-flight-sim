# Northpoint in the rain

**Hangar → Showcases → Living Earth → Watch wet takeoff and landing.** Watch the nose wheel lift first. The two main tyres still throw water until the Kestrel P-6 leaves the runway. On landing, the wet strip catches the underside of the wings. The ride takes 59 simulation seconds. Steer to take over.

![The Kestrel, Vector, Zephyr and Halo on their wet takeoff rolls.](fleet.jpg)

The [six-second phone comparison receipt](review.json) uses two three-second cuts. The upper frame is the previous release and the lower one is this build. The [recorder](../../../scripts/realism/wet-film.mjs) fixes the orbit lens, controls and weather for each cut. The [editor](../../../scripts/realism/wet-compare.mjs) checks 720 original PNG frames and all 360 pairs of simulation states before stacking the frames. Both builds lift off at tick 1,330 and touch down at tick 5,016. The output is 1,080 × 1,920 at 60 frames per second, captured offline. The original view on each side is 960 × 540.

The wind comes from the recorded KSAT sample at 20% strength. The rain is a local effect, not an observation from the station. Wind changes the flight path. Reflections, droplets and spray do not. The flight tape saves controls and wind, not the water effects.

## Keep grass under the runway

Top: [previous phone build](https://github.com/devin-thomas/astra-persistent-flight-sim/tree/30d019449ea470623117a2f4ded04fa9061483a9). Bottom: [Northpoint candidate](https://github.com/devin-thomas/astra-persistent-flight-sim/tree/b806368f788cdfcefd84652273d31bae8c72ee51). Same 700 m view, WebGPU Balanced. Each strip contains the bottom 208 rows of the original frame, with no filtering or color adjustments.

![The old runway breaks into scattered rectangles; the new runway keeps its edges, dashed centerline, apron and shoulders.](runway.png)

At long range, two surfaces a few centimeters apart can land on the same depth value. Grass was winning the depth test. The [terrain builder](../../../src/view/inlay.ts) now cuts the paved footprint out of the ground mesh. It leaves 24 cm of horizontal support at the edge. The airport geometry and cutout share dimensions. Nothing moves closer to the camera. Collision height stays the same.

| Position | Before · WebGL2 | After | Before · WebGPU | After |
| --- | ---: | ---: | ---: | ---: |
| 479 m west | 11,017 | 0 | 14,964 | 0 |
| 481 m west | 21,366 | 0 | 33,453 | 0 |

Each cell counts grass-colored pixels in the same 1,280 × 30 strip of runway (rows 631 through 660, 38,400 samples). The detector counts a pixel when both red and green exceed blue by at least six. It checks these four known failures, not every possible lighting condition. [Inputs and frame hashes](runway.json) · [Detector and crop recipe](../../../scripts/realism/runway-check.mjs) · [Geometry tests](../../../test/inlay.test.ts)

## Switch one effect at a time

Start a runway flight. Open **Flight menu → Experiments → Living Earth → Add to flight → Open controls → Preview simulated showers**. Toggle the runway reflection, canopy beads and wheel spray separately. Use a low orbit view. **Economy** starts the ride with beads only. **Reduce motion** holds the camera at one angle, keeps the beads still and disables spray. A quality change resets the three effects.

These pairs use one build, not two releases. Each shows an unscaled crop of the same WebGL2 frame, before and after changing one setting.

### Follow the contact patch

![At tick 1170, both main wheels still have contact shadows. The lower view adds their spray.](contact.png)

The [contact shadows](../../../src/view/pavement.ts) follow the animated axles as the struts compress. The [spray](../../../src/view/spray.ts) responds to wheel clearance, runway edges, wetness, groundspeed and relative airflow. Low-angle sunlight scatters through the mist. Each loaded wheel contributes 23 soft quads. Two loaded wheels cost one draw, 92 triangles and no extra pass. This is an analytic particle wake, not a fluid simulation.

| Aircraft | Tick | Loaded wheels | WebGL2 pixels | WebGPU pixels |
| --- | ---: | ---: | ---: | ---: |
| Kestrel P-6 | 1,170 | 2 | 69,466 | 69,465 |
| Vector J-2 | 1,050 | 2 | 43,986 | 43,988 |
| Zephyr 18 | 1,790 | 2 | 44,849 | 44,844 |
| Halo lift ring | 440 | 2 | 79,734 | 79,735 |

The count measures how many pixels changed when spray alone switched on. At each pixel, the sum of absolute RGB channel differences must reach nine. All captures are 1,280 × 720. The two renderers agree on flight state. Their pixels need not be identical. The Kestrel checks found **zero** changed pixels from the spray switch while parked, airborne or in the cockpit.

### Separate paint from asphalt

![The lower view reflects wheels and bodywork in the wet pavement.](reflection.png)

A mip-filtered mask adjusts [pavement roughness](../../../src/view/pavement.ts) and weakens the reflection on runway markings. The [planar mirror](../../../src/view/rain-study.ts) draws the aircraft, not the world, into a cropped target at most half scale and 640 pixels on its longer side. It costs one pass. On the rolling Kestrel, all three effects together took the scene from 141 draws and three passes to 183 draws and four passes on both renderers. Draw counts are not frame times.

### Keep water on the outside

![The lower canopy carries a film of water. The roof, fuselage and background do not change.](glass.png)

Pinned droplets and two staggered runoff layers give the wind a direction. Each moving layer fades at the seam before its coordinates reset. The cockpit and HUD stay clear. The parked tests check the changed area on the glass separately from the mirror below it. Turning both off restores the wet frame and its draw counts exactly.

### Stop the treeline sparkling through fog

![White flecks in the upper ridge disappear in the lower view without erasing the distant crowns.](tree.png)

The top image forces alpha-to-coverage on the distant trees. The bottom keeps the mip-filtered alpha test but drops that coverage step. Two fixed crown sections and a cap stop each tree from turning with the camera.

Across five views 0.001 radians apart, the [haze test](../../../scripts/realism/haze.mjs) counted **189 → 0** isolated bright samples in WebGL2 and **1 → 0** in WebGPU. It checks whether a pixel's red channel exceeds all four direct neighbors by at least 24, inside a fixed 942 × 176 strip. This measures spatial outliers at neighboring angles, not full-scene temporal stability or temporal anti-aliasing.

## Fly it and break it

Choose **Watch wet takeoff and landing**, the second button in Living Earth. The green **Fly showcase** starts the original route.

<p><img src="menu.png" alt="Showcases menu with both Living Earth routes" width="280"> <img src="phone.png" alt="Portrait view with the Kestrel clear of the power, brake and steering controls" width="280"></p>

[CI: all 18 checks, including 62 tests](https://github.com/devin-thomas/astra-persistent-flight-sim/actions/runs/49910362457) · [Wet-flight measurements and crop hashes](rain.json)

- [Six touch runs](../../../scripts/realism/wet-phone.mjs) took the normal hangar route at 320 × 568, 402 × 722 and 874 × 292 with 54-pixel side insets. Each used WebGL2 and WebGPU. All six opened the controls, switched the effects off, resumed flight and took over with the brake. The smallest measured action target was 44 CSS pixels across its shorter dimension. The smallest phone used Economy and reduced motion.
- Both 960 × 540 desktop runs followed the ride from the same menu, using only read-only telemetry during flight. The pilot lifted off, touched down at tick 5,016 with a vertical speed of 0.307 m/s and paused on the ground at tick 7,080. The game displays 0.31 m/s.
- With all three effects active at tick 1,170, the [loss test](../../../scripts/realism/wet-loss.mjs) forced a WebGL2 context loss and, separately, destroyed the WebGPU device. Both recovered to a single WebGL2 canvas with the same state and tape. Each then flew ten more ticks.
- The [moving test](../../../scripts/realism/wet-takeoff.mjs) covers all four aircraft on both renderers, repeated frames and a Kestrel tape replay. The [parked test](../../../scripts/realism/showers.mjs) isolates the reflection and glass. The [auditor](../../../scripts/realism/wet-audit.mjs) decodes the PNGs and verifies hashes, pixel counts and restoration.

## Reproduce it

Use the Node version in [the project pin](../../../.node-version), the Chrome for Testing headless shell used in CI and clean checkouts. Set `CHROME_BIN` to the binary. The comparison film also needs FFmpeg and FFprobe with libx264, drawtext and DejaVu Sans. Run one render suite at a time.

```sh
# This checkout contains the review scripts. The old checkout supplies the phone game.
git worktree add --detach ../phone-base 30d019449ea470623117a2f4ded04fa9061483a9
(cd ../phone-base && npm ci && npm run build)
npm ci && npm run build
node scripts/realism/northpoint.mjs --control=../phone-base --film
```

Omit `--film` for stills and interaction tests only. Omit both arguments for the candidate-only suite. Add `--receipts-only` to recheck existing outputs without flying again. Inspect `.test-output/realism/proof` and `.test-output/realism/wet-film/webgl2`. The [runner](../../../scripts/realism/northpoint.mjs) refuses dirty checkouts and a wrong control revision.

The checked-in guest proof has two runs. With several captures sharing the software renderer, the first desktop menu screenshot timed out. The test now waits for the showcase button, fonts and two paint boundaries before capturing it. The six completed phone routes and both rerun desktop routes used the same clean game revision and the original interaction timeouts. The audit verified all 94 parked and moving PNGs, plus the 26 UI screenshots. To check split logs, save the six touch results as `touch.json` and the `--full-only` results as `desktop.json` under `.test-output/realism/wet-guest`, then use `--receipts-only --split-guests`. A fresh run needs neither switch.

The full artwork matrix uses a different baseline: `b336c3c`, the original pre-art build. Keep that control separate from the phone comparison. The [serial matrix runner](../../../scripts/realism/matrix.mjs) and [plate verifier](../../../scripts/realism/plates.mjs) compare flight state, input recipe, camera, tick, framebuffer, API and profile. A different image hash alone does not show that an image is better.

These are software-rendered Chromium checks. They do not measure hardware frame rates. Real touch hardware, thermal behavior and display legibility still need the [device checklist](../../../docs/HARDWARE.md). The mirror does not implement shoreline screen-space reflections.
