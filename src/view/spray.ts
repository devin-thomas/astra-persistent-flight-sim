import * as T from 'three/webgpu'
import { attribute, cameraPosition, dot, mix, normalize, positionWorld, texture, uv, vec3 } from 'three/tsl'
import { HZ, type State } from '../engine/sim.ts'
import { clamp, random, smooth } from '../engine/random.ts'
import { runwayFrame, type WorldDefinition } from '../engine/world.ts'
import type { View } from './scene.ts'

type Wind = { east: number; north: number }
type Point = { x: number; z: number }

// Signed trailing and lateral air speeds in the aircraft's local frame.
// The ground solver includes horizontal wind in airborne velocity already.
export function slipstream(s: Pick<State, 'heading' | 'velocity'>, wind: Wind) {
  const x = wind.east - s.velocity.x
  const z = -wind.north - s.velocity.z
  const c = Math.cos(s.heading),
    b = Math.sin(s.heading)
  return { aft: z * c - x * b, side: x * c + z * b }
}

// Only a loaded wheel on the wet strip can throw a sheet of water. A
// parked machine and a lifted nose stay dry even in strong crosswinds.
export function pickup(
  config: WorldDefinition,
  contact: Point,
  clearance: number,
  s: Pick<State, 'phase' | 'speed' | 'touchdown' | 'tick'>,
  wet: number,
) {
  if (s.phase !== 'ground' || clearance >= 0.055 || wet <= 0 || s.speed <= 3) return 0
  const { across, along } = runwayFrame(config, contact.x, contact.z)
  const edge = Math.min(
    config.runway.width / 2 - Math.abs(across),
    config.runway.length / 2 - Math.abs(along),
  )
  const age = s.touchdown ? (s.tick - s.touchdown.tick) / HZ : 1
  return (
    (1 - smooth(0.006, 0.055, clearance)) *
    smooth(0, 0.6, edge) *
    smooth(3, 27, s.speed) *
    smooth(0.11, 0.86, wet) *
    smooth(0, 0.074, age)
  )
}

// A bounded analytic wake, not an accumulating particle simulation. Rebuild
// the same plume from the current wheel transforms, wind and tick after a
// pause or skipped draw. One transparent draw; no off-screen target.
export function wheelSpray(view: View) {
  const { flight, contact, environment } = view
  const { rig } = environment
  const perWheel = 23
  const n = contact.patches.length * perWheel
  const rng = random(flight.world.config.seed + 43117)
  const motes = Array.from({ length: n }, (_, i) => ({
    phase: ((i % perWheel) + rng()) / perWheel,
    lift: 0.58 + rng() * 0.65,
    spread: rng() * 2 - 1,
    wide: 0.8 + rng() * 0.4,
    lifetime: 0.29 + rng() * 0.11,
    u: rng(),
    v: rng(),
  }))
  const p = new T.BufferAttribute(new Float32Array(n * 12), 3).setUsage(T.DynamicDrawUsage)
  const weight = new T.BufferAttribute(new Float32Array(n * 4), 1).setUsage(T.DynamicDrawUsage)
  const indices: number[] = [],
    uvs: number[] = [],
    offsets: number[] = []
  for (const [i, m] of motes.entries()) {
    const j = i * 4
    indices.push(j, j + 1, j + 2, j + 2, j + 3, j)
    uvs.push(0, 0, 1, 0, 1, 1, 0, 1)
    for (let k = 0; k < 4; k++) offsets.push(m.u, m.v)
  }
  const geo = new T.BufferGeometry()
  geo.setIndex(indices)
  geo.setAttribute('position', p)
  geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
  geo.setAttribute('offsetField', new T.Float32BufferAttribute(offsets, 2))
  geo.setAttribute('mist', weight)
  const mat = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false })
  const flecks = texture(rig.field, uv().mul(0.092).add(attribute('offsetField', 'vec2')))
  const radius = uv().sub(0.5).length().mul(2)
  const soft = radius.oneMinus().max(0).pow(1.62)
  const forward = dot(normalize(positionWorld.sub(cameraPosition)), rig.sun)
    .max(0)
    .pow(6)
  const scatter = forward.mul(rig.storm.oneMinus()).mul(0.56)
  mat.colorNode = mix(rig.horizon, vec3(0.43, 0.48, 0.53), rig.storm)
    .mul(0.82)
    .add(rig.keyColor.mul(scatter))
  mat.opacityNode = soft.mul(attribute('mist', 'float')).mul(flecks.a.mul(1.4).add(0.35)).clamp(0, 0.52)
  const mesh = new T.Mesh(geo, mat)
  mesh.name = 'runway / wheel spray'
  mesh.frustumCulled = false
  mesh.visible = false
  view.scene.add(mesh)
  const right = new T.Vector3(),
    up = new T.Vector3()
  const draw = (eye: T.PerspectiveCamera, wet: number, wind: Wind) => {
    mesh.visible = false
    const s = flight.state
    if (!contact.group.visible || s.phase !== 'ground' || s.speed <= 3) return
    const distance = eye.position.distanceTo(view.plane.body.position)
    if (distance >= 100) return
    const { origin, config } = flight.world
    const air = slipstream(s, wind)
    const xwind = clamp(air.side, -18, 18)
    const travel = clamp(air.aft, 0, 82)
    const c = Math.cos(s.heading),
      b = Math.sin(s.heading)
    const speed = smooth(3, 42, s.speed)
    const fade = 1 - smooth(43, 100, distance)
    right.set(1, 0, 0).applyQuaternion(eye.quaternion)
    up.set(0, 1, 0).applyQuaternion(eye.quaternion)
    let slot = 0
    for (const [index, patch] of contact.patches.entries()) {
      const { x, z, y } = patch.mesh.position
      const gain = pickup(config, { x: x + origin.x, z: z + origin.z }, patch.clearance, s, wet) * fade
      if (!gain) continue
      for (let j = 0; j < perWheel; j++) {
        const m = motes[index * perWheel + j]
        const t = (s.tick / (HZ * m.lifetime) + m.phase) % 1
        const age = m.lifetime * t
        const drift = age * (0.21 + 0.54 * t)
        const aft = 0.07 + travel * age * (0.45 + 0.31 * t)
        const across = xwind * drift + m.spread * (0.025 + t * (0.38 + speed * 0.55))
        const centreX = x + c * across - b * aft,
          centreZ = z + b * across + c * aft
        const radius = m.wide * (0.093 + t * (0.55 + 0.63 * speed))
        const centreY = y + 0.038 + m.lift * t * (1.25 - 0.78 * t) * (0.36 + speed * 1.47)
        const alpha = gain * smooth(0, 0.11, t) * (1 - smooth(0.22, 1, t)) * 0.37
        for (let v = 0; v < 4; v++) {
          const dx = (v === 0 || v === 3 ? -1 : 1) * radius,
            dy = (v < 2 ? -1 : 1) * radius
          const k = slot * 4 + v
          p.setXYZ(
            k,
            centreX + right.x * dx + up.x * dy,
            centreY + right.y * dx + up.y * dy,
            centreZ + right.z * dx + up.z * dy,
          )
          weight.setX(k, alpha)
        }
        slot++
      }
    }
    if (slot) {
      geo.setDrawRange(0, slot * 6)
      p.needsUpdate = weight.needsUpdate = true
      mesh.visible = true
    }
  }
  return {
    draw,
    dispose() {
      mesh.removeFromParent()
      geo.dispose()
      mat.dispose()
    },
  }
}
