import { weatherTexture, weatherPeriod, bankBase, weatherPhase, coverAt, cloudCoordinate } from './weather.ts'
import * as T from 'three/webgpu'
import {
  Fn,
  varying,
  add,
  cameraPosition,
  dot,
  exp,
  float,
  fog,
  max,
  mix,
  normalize,
  positionWorld,
  pow,
  smoothstep,
  texture,
  uniform,
  vec2,
  vec3,
} from 'three/tsl'
import { skyState } from './optics.ts'
import { fieldTexture, coverTexture } from './grain.ts'
import type { World } from '../engine/world.ts'

// A single lighting rig in the game's east/up/south frame. All directional
// lookups (including the filtered indirect lobe) omit the direct sun disc.
export function lightRig(world: World, economy = false, fine = true) {
  const magic = world.config.kind === 'dream'
  const state = skyState(world.config.kind)
  const sun = uniform(state.sun),
    blue = uniform(state.sky),
    horizon = uniform(state.horizon)
  const keyColor = uniform(state.direct),
    soil = uniform(state.ground)
  const storm = uniform(0),
    wind = uniform(new T.Vector2()),
    origin = uniform(new T.Vector2()),
    clock = uniform(0)
  const density = uniform(state.extinction),
    end = uniform(13800)
  const field = fieldTexture(),
    cover = coverTexture()
  const ray = normalize(positionWorld.sub(cameraPosition))
  const airDirection = (d: T.Node<'vec3'>) => {
    const facing = dot(d, sun).max(0)
    const squared = facing.mul(facing)
    const scattering = keyColor
      .mul(squared.mul(squared).mul(squared).mul(facing))
      .mul(storm.oneMinus())
      .mul(magic ? 0.402 : 0.31)
    return mix(horizon, vec3(0.47, 0.52, 0.56), storm).add(scattering)
  }
  const atmosphere = (d: T.Node<'vec3'>) => {
    const h = d.y.max(0)
    const elevation = h.mul(4.2).add(1).reciprocal()
    const high = mix(blue, vec3(0.22, 0.29, 0.36), storm)
    const c = mix(high, airDirection(d), elevation.pow(1.42))
    const aureole = dot(sun, d).max(0).pow(90).mul(storm.oneMinus()).mul(0.47)
    return c.add(keyColor.mul(aureole))
  }
  const skyColour = atmosphere(ray)
  const axis = dot(ray, sun)
  const directDisc = smoothstep(0.999975, 0.999995, axis)
  const glare = axis.max(0).pow(760).mul(1.6)
  const sunColour = keyColor.mul(directDisc.mul(20).add(glare)).mul(storm.mul(1.25).oneMinus().max(0))
  const worldXZ = positionWorld.xz.add(origin)
  const setting = uniform(1)
  const weather = weatherTexture()
  const phase = weatherPhase(world.config.seed)
  const cloudBase = uniform(bankBase(world.config.elevation))
  const drift = wind.add(vec2(phase.x, phase.y))
  const bulk = (p: T.Node<'vec2'>) => texture(weather, p.div(weatherPeriod))
  const coverAtHeight = (v: T.Node<'float'>) => v.add(storm.mul(0.312))
  const under = mix(vec3(0.184, 0.248, 0.341), vec3(0.088, 0.11, 0.152), storm)
  const high = mix(keyColor.mul(1.47), vec3(0.543, 0.594, 0.654), storm)
  // Different shell intercepts turn into parallax at bank altitude. The
  // upper layers shrink towards denser centres rather than making a stack
  // of identical, independently moving sheets. Each costs one texture tap.
  const shell = (alt: number, cut: number) => {
    const dy = cloudBase.add(alt).sub(cameraPosition.y)
    const cos = ray.y.mul(dy.sign())
    const range = dy.abs().add(8).div(cos.max(0.011)).min(46000)
    const pos = cameraPosition.xz.add(origin).sub(drift).add(ray.xz.mul(range))
    const f = bulk(pos)
    const size = coverAtHeight(f.r).add(f.a.sub(0.5).mul(0.135))
    const fog = smoothstep(0.133, 0.403, cos).mul(smoothstep(8500, 30500, range).oneMinus())
    const soft = smoothstep(0, 105, dy.abs())
    const opacity = smoothstep(cut - 0.077, cut + 0.096, size)
      .mul(fog)
      .mul(soft)
      .mul(setting)
    const dent = bulk(pos.add(sun.xz.mul(124)))
    // Lower profiles use the pre-baked first derivative carried by the
    // same weather sample. No extra 124 m density lookup per shell.
    const crest = fine ? size.sub(coverAtHeight(dent.r)).mul(2.36) : dot(f.gb.sub(0.5), sun.xz).mul(0.42)
    const relief = dot(f.gb.sub(0.5), sun.xz).mul(0.86)
    const lift = float(alt / 790 + 0.2)
      .sub(ray.y.mul(0.27))
      .add(crest)
      .add(relief)
    const lining = axis
      .max(0)
      .pow(15)
      .mul(0.87)
      .add(0.22)
      .mul(smoothstep(cut - 0.04, cut + 0.065, size).oneMinus())
    const lit = lift.add(lining).clamp(0.04, 1.22)
    const tint = mix(under, high, lit).mul(magic ? vec3(1, 0.85, 0.97) : vec3(1))
    const fade = range.div(-20900).exp()
    const lum = mix(skyColour, tint, fade)
    return { lum, opacity: opacity.mul(alt === 0 ? 0.741 : 0.75) }
  }
  const bare = skyColour.add(sunColour)
  const layers = economy
    ? [shell(275, 0.629), shell(0, 0.554)]
    : fine
      ? [shell(535, 0.721), shell(334, 0.644), shell(157, 0.592), shell(0, 0.547)]
      : [shell(485, 0.686), shell(229, 0.607), shell(0, 0.547)]
  const compose = (list: typeof layers) => list.reduce((lit, s) => mix(lit, s.lum, s.opacity), bare)
  const skyOutput = mix(
    compose(layers),
    compose([...layers].reverse()),
    smoothstep(0, 505, cameraPosition.y.sub(cloudBase)),
  )
  const waterSky = (d: T.Node<'vec3'>) => {
    const reach = cloudBase.div(d.y.max(0.013)).min(40400)
    const pos = worldXZ.add(d.xz.mul(reach)).sub(drift)
    const sample = bulk(pos)
    const density = smoothstep(0.49, 0.665, coverAtHeight(sample.r))
    // Broad water reflection omits the solar lobe. The resolved normal
    // already receives the single, roughness-filtered sun in channel().
    const reflected = fine
      ? atmosphere(d)
      : mix(
          mix(blue, vec3(0.22, 0.29, 0.36), storm),
          mix(horizon, vec3(0.47, 0.52, 0.56), storm),
          d.y.max(0).mul(5.57).add(1).reciprocal(),
        )
    const tint = mix(under, high, sample.a.mul(0.86))
    return mix(
      reflected,
      tint,
      density
        .mul(smoothstep(0.035, 0.16, d.y))
        .mul(0.63)
        .mul(setting),
    )
  }
  // Analytic roughness-filtered hemisphere probe. The sky-only lobe is
  // deliberately dimmer than the visible source. No second solar hotspot.
  const probe = Fn((builder) => {
    const context = builder.context as { getUV: () => T.Node<'vec3'>; getTextureLevel: () => T.Node<'float'> }
    const d = context.getUV(),
      blur = context.getTextureLevel()
    const radius = blur.mul(0.69).add(0.035)
    const sky = mix(blue, horizon, d.y.max(0).mul(3.5).add(1).reciprocal())
    const skyWeight = smoothstep(radius.negate(), radius, d.y)
    const bounce = mix(soil, sky, skyWeight).mul(storm.mul(0.48).oneMinus())
    return bounce.mul(mix(float(1.08), float(0.51), blur))
  })()
  const dy = positionWorld.y.sub(cameraPosition.y).div(1760).clamp(-16, 16)
  // expm1(x) / x with the finite grazing-ray limit. Keep the denominator
  // nonzero even on GPUs which speculatively evaluate both select arms.
  const ratio = dy
    .abs()
    .lessThan(0.001)
    .select(
      float(1).sub(dy.mul(0.5)),
      dy
        .negate()
        .exp()
        .oneMinus()
        .div(dy.abs().max(0.00001).mul(dy.sign().add(1e-9))),
    )
  const distance = positionWorld.sub(cameraPosition).length()
  const optical = distance.mul(density).mul(cameraPosition.y.div(-1760).exp()).mul(ratio)
  const throughput = exp(optical.negate())
  const visibility = throughput.mul(smoothstep(end.mul(0.72), end, distance).oneMinus())
  // Interpolate the smooth air integral, not a screen-wide post effect.
  // The sun itself is a separate, unfiltered background term.
  // In the lower budgets, the far, diffuse medium does not need to
  // compute the sharp aerial aureole at every vertex of every airfoil.
  // Keep the altitude integral and broad directional phase in all modes.
  const haze = fog(
    varying(fine ? mix(airDirection(ray), skyColour, smoothstep(2200, end, distance)) : airDirection(ray)),
    varying(visibility.oneMinus()),
  )
  const focusCover = uniform(1)
  const cloudShade = (p: T.Node<'vec3'>) => {
    const path = cloudBase.add(111).sub(p.y).max(0).div(sun.y.max(0.09))
    const where = p.xz.add(origin).add(sun.xz.mul(path)).sub(drift)
    const strength = smoothstep(0.526, 0.692, coverAtHeight(bulk(where).r)).mul(setting)
    const below = smoothstep(80, 524, p.y.sub(cloudBase)).oneMinus()
    return strength.mul(below).mul(0.4).oneMinus()
  }
  const atFocus = (q: T.Vector3, t: number, east: number, north: number) => {
    const { x, z } = world.origin
    const pos = cloudCoordinate(q.x + x, q.y, q.z + z, state.sun, cloudBase.value, phase, t, east, north)
    const amount = coverAt(pos.east, pos.south, storm.value) * pos.weight * setting.value
    focusCover.value = 1 - 0.4 * amount
    return focusCover.value
  }
  return {
    state,
    fine,
    sun,
    blue,
    horizon,
    probe,
    haze,
    skyOutput,
    weather,
    waterSky,
    focusCover,
    atFocus,
    field,
    cover,
    atmosphere,
    keyColor,
    storm,
    clock,
    cloudShade,
    worldXZ,
    setting,
    origin,
    cloudBase,
    wind,
    update(t: number, amount: number, limit: number, east = 5.8, north = 2.3) {
      storm.value = amount
      clock.value = t
      density.value = state.extinction * (1 + amount * 3.35)
      end.value = limit
      // 9,216 and all smaller periods divide 147,456. Keep phase stable at
      // points twenty million metres away without sending huge floats to GPU.
      const { x, z } = world.origin
      origin.value.set(x % 147456, z % 147456)
      wind.value.set((east * t) % 9216, (-north * t) % 9216)
    },
  }
}
export type LightRig = ReturnType<typeof lightRig>
