# FLT-051 | Make recorded weather visible without inventing observations

**All worlds · Proposed.** [Queue](../graphics/README.md#queue) · [Cost and review rules](../graphics/PROOF.md) · [Technique decisions](../graphics/DECISIONS.md)

## What you can see

Cloud darkness currently sets rain opacity. The recorded weather object has wind and cloud cover, not a precipitation observation. A matte runway in apparent rain weakens both realism and trust.

## Work

Separate observed wind and cover from a labeled illustrative precipitation preset. Derive wind-driven streaks, cloud tone and consistent attenuation from recorded or synthetic settings; use a bounded synthetic wetness curve on rubber, paint, tarmac and shallow depressions. Keep drops out of the cabin and HUD. Do not modify flightWind or the input timeline. Avoid lightning by default.

**Start in:** [src/experiments/registry.ts](../../src/experiments/registry.ts) · [src/experiments/sculpt.ts](../../src/experiments/sculpt.ts) · [src/providers/contracts.ts](../../src/providers/contracts.ts) · [src/providers/recorded.ts](../../src/providers/recorded.ts) · [src/view/air.ts](../../src/view/air.ts) · [src/app/data.ts](../../src/app/data.ts)

## Acceptance

- **Image:** Compare the same threshold dry, overcast and illustratively wet. Reflections break on rough paint; small droplets move with relative wind. A cloudy report alone does not display measured rain. Speed and horizon remain readable in the worst view.
- **Engineering:** Test recorded KSAT and a synthetic crosswind at identical ticks; force stale, 429, no network, refresh, replay and disabled Living Earth. Validate labels, cleanup, reduced motion and exact state against the same weather history. No extra station requests.
- **Proof:** [S04](../graphics/PROOF.md#s04) · [S06](../graphics/PROOF.md#s06) · [S07](../graphics/PROOF.md#s07) · [S10](../graphics/PROOF.md#s10) · [S11](../graphics/PROOF.md#s11) · [S12](../graphics/PROOF.md#s12). Attach the linked before/after views, exact fixture and resource delta. Label missing coverage.

## Fallback or stop condition

Use a roughness shift and static damp mask plus ordinary haze. Disable streaks for reduced motion or high fill. If a source omits precipitation, default to dry rather than inventing data.

## Dependencies

[FLT-040](FLT-040-channel-water.md), [FLT-048](FLT-048-northpoint.md), [FLT-050](FLT-050-sky-weather.md)

## Vocabulary in context

- **Core:** [Wetness / Rain Puddles](../graphics/game-dev-vocabulary.md?plain=1#L150), [Weather System](../graphics/game-dev-vocabulary.md?plain=1#L202), [Rain / Snow Particles](../graphics/game-dev-vocabulary.md?plain=1#L203), [Wet Surfaces](../graphics/game-dev-vocabulary.md?plain=1#L220).
- **Bake:** [Flipbook Textures](../graphics/game-dev-vocabulary.md?plain=1#L320).

Use the [decision table](../graphics/DECISIONS.md) for the rationale. “No” and “Later” are boundaries, not tasks.

## Human actions

None during development. Use cloud fixtures and original, cleared assets. Physical results belong on the [final device sheet](../HARDWARE.md).
