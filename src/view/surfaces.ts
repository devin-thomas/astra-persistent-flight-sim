import * as T from 'three/webgpu'
import {
  attribute,
  varying,
  cameraPosition,
  dot,
  float,
  mix,
  normalWorldGeometry,
  normalize,
  positionWorld,
  reflect,
  smoothstep,
  texture,
  uniform,
  vec2,
  vec3,
} from 'three/tsl'
import type { LightRig } from './sky.ts'
import type { World } from '../engine/world.ts'

// Absorption and reflection are evaluated at the water plane, not in an
// animation attached to the aircraft. The common field includes signed slopes.
export function channel(rig: LightRig, w: World, economy: boolean) {
  const mat = new T.MeshBasicNodeMaterial()
  mat.name = 'channel'
  const dream = w.config.kind === 'dream'
  const p = rig.worldXZ
  const time = rig.clock.mod(2304)
  const a = texture(rig.field, p.div(144).add(vec2(time.mul(0.00434027778), time.mul(0.00694444444))))
  const b = texture(rig.field, p.div(36).add(vec2(time.mul(-0.01215277778), time.mul(0.02170138889))))
  const eye = cameraPosition.sub(positionWorld)
  const dist = eye.length()
  const v = normalize(eye)
  const waves = a.rg.sub(0.5).mul(0.21)
  const ripples = economy
    ? waves
    : waves.add(
        b.gr
          .sub(0.5)
          .mul(0.124)
          .mul(smoothstep(350, 1950, dist).oneMinus()),
      )
  const sl = ripples.mul(rig.storm.mul(1.4).add(1))
  const n = normalize(vec3(sl.x, 1, sl.y))
  const facing = dot(v, n).clamp(0, 1)
  const fresnel = facing.oneMinus().pow(5).mul(0.9796).add(0.0204)
  const dir = reflect(v.negate(), n)
  const depth = attribute('bed', 'float').negate().max(0)
  const through = depth.mul(-0.123).div(facing.mul(0.55).add(0.45)).exp()
  const deep = dream ? vec3(0.022, 0.029, 0.082) : vec3(0.006, 0.048, 0.078)
  const shallow = dream ? vec3(0.133, 0.17, 0.255) : vec3(0.014, 0.151, 0.109)
  const bottom = mix(deep, shallow, through)
    .mul(a.b.mul(0.36).add(0.81))
    .mul(varying(rig.cloudShade(positionWorld)))
  const reflected = rig.atmosphere(dir)
  const gleam = dot(dir, rig.sun).max(0)
  const blur = smoothstep(480, 3640, dist).add(rig.storm).min(1)
  const lobe = gleam.pow(mix(float(1950), float(155), blur)).mul(mix(float(12), float(1.04), blur))
  const glossy = rig.keyColor.mul(lobe).mul(rig.storm.oneMinus()).mul(fresnel.mul(3.5).add(0.37))
  const foamEdge = depth.sub(a.a.mul(0.94)).add(a.b.sub(0.5).mul(2.41))
  const foam = smoothstep(-0.34, 1.12, foamEdge)
    .oneMinus()
    .mul(smoothstep(0.43, 0.81, b.a))
    .mul(0.59)
  const shaded = mix(bottom, reflected, fresnel).add(glossy)
  const view = uniform(0)
  const lit = mix(shaded, vec3(0.67, 0.75, 0.71), foam)
  mat.colorNode = view
    .equal(1)
    .select(
      n.mul(0.5).add(0.5),
      view
        .equal(2)
        .select(vec3(through), view.equal(3).select(vec3(fresnel), view.equal(4).select(reflected, lit))),
    )
  return { mat, view }
}
export function strata(rig: LightRig, w: World, economy: boolean) {
  const ground = new T.MeshLambertNodeMaterial()
  ground.name = 'terrain'
  const dream = w.config.kind === 'dream',
    earth = w.config.kind === 'earth'
  const p = rig.worldXZ
  const coarse = texture(rig.field, p.div(2304))
  const mid = texture(rig.field, p.div(576).add(vec2(0.44, 0.89)))
  const near = texture(rig.field, p.div(72))
  const mask = attribute('land', 'vec3')
  const absoluteY = positionWorld.y
  const slope = normalWorldGeometry.y.max(0).oneMinus()
  const veil = texture(rig.cover, p.div(288))
  const grain = texture(rig.cover, p.div(144).add(absoluteY.mul(vec2(0.0031, 0.0098))))
  const grove = mask.r.mul(0.73).add(coarse.b.mul(0.41)).add(mid.a.mul(0.42)).add(veil.b.mul(0.35)).sub(0.32)
  const soil = dream
    ? vec3(0.168, 0.112, 0.208)
    : earth
      ? vec3(0.189, 0.167, 0.103)
      : vec3(0.223, 0.28, 0.108)
  const shade = dream
    ? vec3(0.046, 0.037, 0.095)
    : earth
      ? vec3(0.041, 0.067, 0.039)
      : vec3(0.032, 0.107, 0.064)
  const rock = dream ? vec3(0.118, 0.098, 0.175) : vec3(0.266, 0.245, 0.213)
  const canopy = veil.g.mul(veil.g).mul(3.2).add(0.23)
  const shrub = near.b.mul(0.8).add(veil.b.mul(0.84)).add(0.23)
  const plant = mix(soil.mul(shrub), shade.mul(canopy), smoothstep(0.26, 0.72, grove))
  const broken = slope.add(mid.b.sub(0.5).mul(0.174)).add(near.a.sub(0.5).mul(0.092))
  const exposed = smoothstep(0.072, 0.335, broken.add(mask.g.mul(0.05)).add(grain.b.sub(0.5).mul(0.26)))
  const cliff = rock
    .mul(mid.a.mul(1.2).add(0.19))
    .mul(coarse.a.mul(0.96).add(0.42))
    .mul(grain.r.pow(2).mul(2.92).add(0.16))
  const vegetated = mix(plant, cliff, exposed)
  const line = absoluteY
    .add(coarse.b.sub(0.5).mul(294))
    .add(mid.b.sub(0.5).mul(108))
    .sub(slope.mul(585))
    .add(grain.r.sub(0.5).mul(124))
  const snow = smoothstep(dream ? 449 : 652, dream ? 594 : 748, line)
  const shelves = mix(vegetated, dream ? vec3(0.7, 0.626, 0.754) : vec3(0.806, 0.842, 0.877), snow)
  const margin = absoluteY.add(near.b.sub(0.5).mul(7)).add(mid.a.sub(0.5).mul(12))
  const strand = mix(cliff.mul(0.33), mix(cliff, soil, 0.25), smoothstep(0.47, 5.4, margin))
  const field = earth ? vegetated : mix(strand, shelves, smoothstep(2, 15, margin))
  const contact = mask.b.mul(0.45).add(0.63)
  const dry = field.mul(near.a.mul(0.52).add(0.66)).mul(contact)
  const dust = economy ? dry : dry.mul(texture(rig.field, p.div(9)).b.mul(0.41).add(0.79))
  ground.colorNode = dust.mul(varying(rig.cloudShade(positionWorld))).mul(1.12)
  return ground
}
