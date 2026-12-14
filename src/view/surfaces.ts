import * as T from 'three/webgpu'
import {
  attribute,
  varying,
  transformNormalToView,
  sin,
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
  vec2,
  vec3,
} from 'three/tsl'
import { cityEdge } from './district.ts'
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
  const v = eye.div(dist.max(0.001))
  const waves = a.rg.sub(0.5).mul(0.21)
  const ripples = economy
    ? waves
    : waves.add(
        b.gr
          .sub(0.5)
          .mul(0.124)
          .mul(smoothstep(350, 1950, dist).oneMinus()),
      )
  const sl = ripples.mul(rig.storm.mul(1.4).add(dream ? 0.73 : 1))
  const n = normalize(vec3(sl.x, 1, sl.y))
  const facing = dot(v, n).clamp(0, 1)
  const cosine = facing.oneMinus()
  const square = cosine.mul(cosine)
  const fresnel = square.mul(square).mul(cosine).mul(0.9796).add(0.0204)
  const dir = reflect(v.negate(), n)
  const depth = attribute('bed', 'float').negate().max(0)
  const gradient = attribute('bottomSlope', 'float').clamp(0.06, 1.24)
  const distanceToLand = depth.div(gradient)
  const shoal = smoothstep(0.095, 0.48, gradient).oneMinus()
  const exposure = smoothstep(0.14, 0.74, gradient)
  const absorption = mix(float(0.073), float(0.192), exposure)
  const through = depth.mul(absorption.negate()).div(facing.mul(0.55).add(0.45)).exp()
  const deep = dream ? vec3(0.03, 0.013, 0.066) : vec3(0.006, 0.048, 0.078)
  const shallow = dream
    ? vec3(0.184, 0.125, 0.306)
    : mix(vec3(0.018, 0.068, 0.081), vec3(0.041, 0.193, 0.155), shoal)
  const mask = varying(rig.cloudShade(positionWorld))
  const pale = through.mul(a.b.mul(0.59).add(0.705)).clamp(0, 1)
  const shelf = distanceToLand
    .mul(-0.0095)
    .add(depth.mul(-0.0115))
    .exp()
    .mul(a.b.mul(0.66).add(0.57))
    .clamp(0, 1)
  const waterline = mix(shallow, dream ? vec3(0.106, 0.166, 0.296) : vec3(0.037, 0.181, 0.139), shelf)
  const bottom = mix(deep, waterline, pale.max(shelf)).mul(mask)
  const reflected = rig.waterSky(dir)
  const gleam = dot(dir, rig.sun).max(0)
  const blur = smoothstep(480, 3640, dist).add(rig.storm).min(1)
  const lobe = gleam.pow(mix(float(1800), float(155), blur)).mul(mix(float(6.94), float(0.82), blur))
  const glossy = rig.keyColor.mul(lobe).mul(rig.storm.oneMinus()).mul(fresnel.mul(3.5).add(0.37)).mul(mask)
  // Wave fronts arrive at the signed-depth edge rather than translating
  // a uniform white band along the island. Headlands break sooner.
  const crest = sin(distanceToLand.mul(0.92).add(a.b.mul(4.4)).add(rig.clock.mul(1.8)))
  const band = smoothstep(0.2, 1.2, crest.add((economy ? a : b).a.sub(0.5).mul(1.8)))
  const foamZone = smoothstep(
    0.1,
    exposure.mul(7.5).add(4.1),
    distanceToLand.add(a.a.sub(0.43).mul(2.25)),
  ).oneMinus()
  const foam = band
    .mul(foamZone)
    .mul(smoothstep(0.27, 0.64, a.b))
    .mul(0.63)
  const shaded = mix(bottom, reflected, fresnel).add(glossy)
  // Diagnostics reuse these exact expressions in a separate offline
  // material. No per-pixel debug selector or capture switch in public flight.
  mat.colorNode = mix(shaded, vec3(0.67, 0.75, 0.71), foam)
  return { mat, channels: { n, depth, through, fresnel, reflected, foam, bottom, glossy } }
}
export function strata(
  rig: LightRig,
  w: World,
  economy: boolean,
  atlas?: T.Texture,
  fissures?: T.Texture,
  inspect?: (weights: T.Node<'vec3'>) => void,
) {
  const ground = new T.MeshLambertNodeMaterial()
  ground.name = 'terrain'
  const dream = w.config.kind === 'dream',
    earth = w.config.kind === 'earth'
  const p = rig.worldXZ
  const broad = texture(rig.field, p.div(2304))
  const coarse = rig.fine || dream ? broad : varying(broad)
  const middle = texture(rig.field, p.div(576).add(vec2(0.44, 0.89)))
  const mid = economy && !dream ? varying(middle) : middle
  const near = texture(rig.field, p.div(72))
  const mask = attribute('land', 'vec3')
  const absoluteY = positionWorld.y
  const slope = normalWorldGeometry.y.max(0).oneMinus()
  const veil = texture(rig.cover, p.div(288))
  // Three planar projections share a mineral field. Rotate the second
  // phase into the large-scale fracture so no cliff samples a stretched
  // top-down albedo. Economy keeps only the broad layer.
  const gY = texture(rig.cover, p.div(216).add(mid.rg.mul(0.028)))
  const gX = texture(rig.cover, vec2(p.y, absoluteY).div(144).add(mid.gr.mul(0.037)))
  const gZ = texture(rig.cover, vec2(p.x, absoluteY).div(144).add(mid.rg.mul(0.039)))
  const axes = normalWorldGeometry.abs().pow(3)
  const grain =
    economy && !dream
      ? veil
      : !rig.fine && !dream
        ? mix(gY, veil, 0.23)
        : economy
          ? gY
          : gY
              .mul(axes.y)
              .add(gX.mul(axes.x))
              .add(gZ.mul(axes.z))
              .div(axes.x.add(axes.y).add(axes.z).max(0.01))

  if (dream && fissures) {
    // Cut folded, alternating beds through the analytic surface. No change
    // to the pilot's collision surface; a vein re-emerges on the other bank.
    const plate = texture(
      fissures,
      p
        .add(vec2(absoluteY.mul(0.29), absoluteY.mul(-0.38)))
        .div(303)
        .add(grain.rg.mul(0.0037)),
    )
    const split = plate.b.oneMinus()
    const vein = absoluteY
      .add(plate.a.sub(0.5).mul(11))
      .add(p.x.mul(0.14))
      .sub(p.y.mul(0.093))
      .add(mid.b.sub(0.5).mul(39))
      .add(grain.r.sub(0.5).mul(5))
    const phase = sin(vein.mul(0.105))
    const bed = smoothstep(-0.47, 0.28, phase.add(coarse.a.sub(0.5).mul(1.1)))
    const cleavage = smoothstep(0.36, 0.68, grain.b.mul(0.69).add(near.g.mul(0.31)))
    const slopeMask = smoothstep(0.033, 0.32, slope.add(grain.g.sub(0.5).mul(0.08)))
    const crack = smoothstep(0.907, 0.997, phase)
      .mul(smoothstep(0.29, 0.74, grain.r))
      .mul(slopeMask.mul(0.67).add(0.25))
      .add(split.mul(plate.r).mul(0.74))
      .min(1)
    const granite = mix(vec3(0.048, 0.056, 0.079), vec3(0.162, 0.17, 0.218), bed).mul(
      grain.g.mul(1.76).add(0.19),
    )
    const floor = mix(
      vec3(0.033, 0.049, 0.061),
      vec3(0.118, 0.096, 0.164),
      smoothstep(0.22, 0.78, coarse.b.add(mid.g.sub(0.5).mul(1.14))),
    )
    const silica = mix(vec3(0.252, 0.363, 0.482), vec3(0.616, 0.634, 0.665), cleavage)
    const deposit = smoothstep(-0.1, 0.97, mid.r.add(near.b.mul(0.4)).sub(mask.r.mul(0.53)))
    const mineral = mix(mix(floor, granite, slopeMask.add(deposit.mul(0.28)).min(1)), silica, crack)
    const snow = smoothstep(
      446,
      549,
      absoluteY.sub(slope.mul(422)).add(grain.r.sub(0.5).mul(102)).add(coarse.b.sub(0.5).mul(259)),
    )
    const tide = smoothstep(0.32, 9, absoluteY.add(near.b.sub(0.5).mul(8))).oneMinus()
    const relief = near.rg
      .add(mid.gr.mul(0.31))
      .sub(0.655)
      .mul(slopeMask.mul(0.233).add(0.09))
      .add(plate.rg.sub(0.5).mul(0.427))
    const n = normalize(normalWorldGeometry.add(vec3(relief.x, 0, relief.y)))
    const eye = normalize(cameraPosition.sub(positionWorld))
    const grazing = dot(n, eye).clamp(0, 1).oneMinus().pow(3)
    const ambient = rig.waterSky(reflect(eye.negate(), n))
    const reflectance = tide.mul(0.67).add(crack.mul(0.43)).add(deposit.mul(0.179)).add(split.mul(0.28))
    const lobe = dot(reflect(eye.negate(), n), rig.sun).max(0).pow(44)
    const radiance = ambient
      .mul(grazing.mul(0.54).add(0.086))
      .add(rig.keyColor.mul(lobe).mul(0.62))
      .mul(reflectance)
    ground.normalNode = transformNormalToView(n)
    ground.colorNode = mix(mineral, silica, snow)
      .mul(tide.mul(-0.47).add(1))
      .mul(plate.a.mul(0.48).add(0.79))
      .mul(split.mul(-0.36).add(1))
      .mul(mask.b.mul(0.38).add(0.64))
      .mul(near.b.mul(0.54).add(0.769))
      .mul(varying(rig.cloudShade(positionWorld)))
      .div(rig.focusCover.mul(0.68).add(0.32))
      .add(radiance)
    return ground
  }
  const grove = mask.r.mul(0.73).add(coarse.b.mul(0.41)).add(mid.a.mul(0.42)).add(veil.b.mul(0.35)).sub(0.32)
  const soil = earth ? vec3(0.189, 0.167, 0.103) : vec3(0.223, 0.28, 0.108)
  const shade = earth ? vec3(0.041, 0.067, 0.039) : vec3(0.032, 0.107, 0.064)
  const rock = vec3(0.266, 0.245, 0.213)
  const canopy = veil.g.mul(veil.g).mul(2.25).add(0.34).mul(coarse.a.add(0.61)).mul(mid.b.mul(0.61).add(0.65))
  const shrub = near.b.mul(0.8).add(veil.b.mul(0.84)).add(0.23)
  const plant = mix(soil.mul(shrub), shade.mul(canopy), smoothstep(0.26, 0.72, grove))
  const broken = slope.add(mid.b.sub(0.5).mul(0.174)).add(near.a.sub(0.5).mul(0.092))
  const exposed = smoothstep(0.072, 0.335, broken.add(mask.g.mul(0.05)).add(grain.b.sub(0.5).mul(0.26)))
  const cliff = rock
    .mul(mid.a.mul(1.2).add(0.19))
    .mul(coarse.a.mul(0.96).add(0.42))
    .mul(grain.r.pow(2).mul(2.92).add(0.16))
  // The approach clearance is cut grass, not an aerial forest texture.
  // Field boundaries are measured along the working runway, not a camera
  // plane. Fade the 4.4 m alternating cuts well before their sampling limit.
  const beta = (w.config.runway.bearing * Math.PI) / 180
  const cross = p.x.mul(Math.cos(beta)).add(p.y.mul(Math.sin(beta)))
  const along = p.x.mul(Math.sin(beta)).sub(p.y.mul(Math.cos(beta)))
  const edge = cross
    .abs()
    .sub(w.config.runway.width * 0.5)
    .max(along.abs().sub(w.config.runway.length * 0.5))
  const apron = smoothstep(45, 146, edge.add(mid.a.sub(0.5).mul(24))).oneMinus()
  const nearFlight = varying(smoothstep(260, 795, positionWorld.sub(cameraPosition).length()).oneMinus())
  const strip = sin(cross.mul(0.714).add(0.572).add(near.b.sub(0.5).mul(0.131)))
    .mul(0.065)
    .mul(nearFlight)
  const fibre = !rig.fine ? near : texture(rig.field, vec2(cross.mul(0.142), along.mul(0.034)))
  const cut = mix(
    vec3(0.078, 0.096, 0.037),
    vec3(0.177, 0.172, 0.063),
    smoothstep(0.17, 0.854, near.b.mul(0.31).add(mid.a.mul(0.36)).add(coarse.b.mul(0.33))),
  )
    .mul(fibre.g.mul(0.435).add(0.78).add(strip))
    .mul(near.a.mul(0.275).add(0.86))
  const verge = mix(
    vec3(0.264, 0.227, 0.134),
    cut,
    smoothstep(-0.28, 2.75, edge.add(fibre.r.sub(0.5).mul(2.62))),
  )
  if (inspect) inspect(vec3(exposed.oneMinus().mul(apron.oneMinus()), exposed.mul(apron.oneMinus()), apron))
  const vegetated = mix(mix(plant, cliff, exposed), verge, apron)
  const line = absoluteY
    .add(coarse.b.sub(0.5).mul(294))
    .add(mid.b.sub(0.5).mul(108))
    .sub(slope.mul(585))
    .add(grain.r.sub(0.5).mul(124))
  const snow = smoothstep(652, 748, line)
  const shelves = mix(vegetated, vec3(0.806, 0.842, 0.877), snow)
  const margin = absoluteY.add(near.b.sub(0.5).mul(7)).add(mid.a.sub(0.5).mul(12))
  const drain = smoothstep(0.08, 0.65, mask.b).oneMinus()
  const damp = smoothstep(0.21, 4.67, margin.sub(drain.mul(1.74))).oneMinus()
  const strand = mix(cliff.mul(0.32), mix(cliff, soil, 0.28), damp.oneMinus())
  // Coarse urban infill shares its 192 m address grid with the street
  // setback in the cover generator and the building clusters.
  const local = p.div(cityEdge).add(0.5)
  const plotted = atlas ? texture(atlas, local) : null
  const mottled = near.a.mul(0.54).add(0.73)
  const field = plotted
    ? mix(vegetated, plotted.rgb.mul(mottled), plotted.a.mul(smoothstep(0.23, 1.6, absoluteY)))
    : mix(strand, shelves, smoothstep(2, 15, margin))
  const contact = mask.b.mul(0.45).add(0.63)
  const dry = field.mul(near.a.mul(0.52).add(0.66)).mul(contact)
  const dust = !rig.fine ? dry : dry.mul(texture(rig.field, p.div(9)).b.mul(0.41).add(0.79))
  const sun = dot(normalWorldGeometry, rig.sun).max(0)
  const waterBreak = smoothstep(0.1, 3.3, absoluteY)
  const dampLight = waterBreak.mul(damp).mul(sun.pow(4)).mul(0.12)
  const drainage = drain.mul(0.19).oneMinus()
  if (!economy) {
    const relief = near.rg.add(mid.gr.mul(0.42)).sub(0.71).mul(exposed.mul(0.26).add(0.061))
    ground.normalNode = transformNormalToView(normalize(normalWorldGeometry.add(vec3(relief.x, 0, relief.y))))
  }
  ground.colorNode = dust
    .mul(varying(rig.cloudShade(positionWorld)))
    .div(rig.focusCover.mul(0.68).add(0.32))
    .mul(1.14)
    .mul(drainage)
    .add(rig.keyColor.mul(dampLight))
  return ground
}
