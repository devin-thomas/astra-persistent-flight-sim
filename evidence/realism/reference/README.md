# The appearance change was intentional

The original test failed in the first clean checkout. At tick 120, the new picture differs from the [original 20 × 12 RGB sample](../../../test/visual-reference.json) by **43.1306/255** on average. The tolerance is still strictly less than 12. The same test on the original flight reproduces the original sample exactly.

| Before | Accepted appearance |
|---|---|
| ![Bright teal water and flat straight wings](before.png) | ![Attached wheels, shaped wing, cloud shadow and sun reflection](summit.png) |

These are the unedited 760 × 480 screenshots from `npm run profile`, WebGL2 Balanced in Chromium. The controls, aircraft span, heading, flight state and panel placement match. A separate agent reviewed the pair in randomized order **before** the new sample was written. It accepted A (Summit), not B (before): the wheels remain attached, the canopy separates from the wing, the bright track sits in the water and the HUD is legible. The distant runway has lower contrast, but its threshold and centreline still sit under the reticle. There is no sun disc in the new frame; a still by itself does not prove a measured light vector. This is a visual review, not owner hardware acceptance.

[Approval record, sources and hashes](approval.json) · [New 20 × 12 sample](../../../test/visual-reference-summit.json)

```bash
node scripts/realism/reference.mjs
npm run profile
```

The regression now reads the new file. The same sampler, dimensions, input, comparison and threshold apply. A future `npm run profile -- --record` only writes a proposal in `.test-output/`. It cannot overwrite either file or skip the active check. A human or independent reviewer must compare new images before another intentional update. The historical checkout still runs against its own unmodified reference.
