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
export function lightRig(world: World, economy = false) {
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
    const scattering = keyColor
      .mul(pow(facing, 7))
      .mul(storm.oneMinus())
      .mul(magic ? 0.52 : 0.31)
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
  const cloudBase = uniform(1170)
  const drift = wind.add(vec2(185, 531))
  const cloudField = (p: T.Node<'vec2'>) => {
    const a = texture(field, p.div(9216)).b
    const b = texture(field, p.div(2304).add(vec2(0.27, 0.35))).a
    return a.add(b.sub(0.5).mul(0.17)).add(storm.mul(0.235))
  }
  const cloudRay = (alt: number) => {
    const dh = cloudBase.add(alt).sub(cameraPosition.y)
    const sign = dh.sign()
    const angle = ray.y.mul(sign)
    const reach = dh.abs().div(angle.max(0.01)).min(60000)
    const xz = cameraPosition.xz.add(origin).add(ray.xz.mul(reach)).sub(drift)
    const f = cloudField(xz)
    const opacity = smoothstep(0.499, 0.671, f)
      .mul(smoothstep(0.03, 0.295, angle))
      .mul(reach.div(26500).negate().exp())
    const edge = smoothstep(0.47, 0.62, f)
    const shade = cloudField(xz.add(sun.xz.mul(140)))
    const lit = shade.sub(f).mul(-3.7).add(ray.y.mul(-0.25)).add(0.78).clamp(0.04, 1)
    const silver = axis.max(0).pow(14).mul(0.69).add(0.31).mul(edge.oneMinus())
    const under = mix(vec3(0.23, 0.304, 0.386), vec3(0.105, 0.12, 0.152), storm)
    const light = mix(keyColor.mul(1.77), vec3(0.58, 0.625, 0.67), storm)
    const cloud = mix(under, light, lit.mul(0.78).add(silver).mul(0.92)).mul(
      magic ? vec3(1, 0.68, 1) : vec3(1),
    )
    return { cloud, opacity }
  }
  const high = cloudRay(440),
    low = cloudRay(0)
  const skyBody = skyColour.add(sunColour)
  const masses = economy ? skyBody : mix(skyBody, high.cloud, high.opacity.mul(0.53))
  const skyOutput = mix(masses, low.cloud, low.opacity.mul(setting).mul(0.76))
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
  const haze = fog(
    varying(mix(airDirection(ray), skyColour, smoothstep(2200, end, distance))),
    varying(visibility.oneMinus()),
  )
  const cloudShade = (p: T.Node<'vec3'>) => {
    const path = cloudBase.sub(p.y).max(0).div(sun.y.max(0.09))
    const here = p.xz.add(origin).add(sun.xz.mul(path)).sub(drift)
    return smoothstep(0.48, 0.61, cloudField(here)).mul(0.33).mul(setting).oneMinus()
  }
  return {
    state,
    sun,
    blue,
    horizon,
    probe,
    haze,
    skyOutput,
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
