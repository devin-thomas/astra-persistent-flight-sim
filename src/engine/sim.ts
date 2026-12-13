import { z } from 'zod'
import { clamp, rad, smooth, turn } from './random.ts'

/** Local tangent frame: X east, Y up, Z south. SI throughout. Heading zero faces north;
 * positive bank turns right. Heading & pitch in radians. The wheels touch at y=terrain. */
export const HZ = 120,
  STEP = 1 / HZ,
  G = 9.80665
export type Point = { x: number; y: number; z: number }
export type Spawn = Point & { heading: number; start: 'air' | 'runway' }
export type Weather = { east: number; north: number; thermal: number; turbulence: number }
export const calm: Weather = { east: 0, north: 0, thermal: 0, turbulence: 0 }
export type Atmosphere = { ground: (x: number, z: number) => number; wind: Weather }
export const flat: Atmosphere = { ground: () => 0, wind: calm }
export type Physics = {
  mass: number
  area: number
  thrust: number
  cruise: number
  drag: number
  liftSlope: number
  maxLift: number
  rollRate: number
  pitchRate: number
  stallAngle: number
}
export const trainer: Physics = {
  mass: 1010,
  area: 16.4,
  thrust: 3300,
  cruise: 57,
  drag: 0.034,
  liftSlope: 4.65,
  maxLift: 1.61,
  rollRate: 1.75,
  pitchRate: 0.68,
  stallAngle: 17,
}
const axis = z.number().min(-1).max(1)
const ratio = z.number().min(0).max(1)
export const Controls = z.strictObject({
  pitch: axis,
  roll: axis,
  yaw: axis,
  throttle: ratio,
  trim: axis,
  brake: ratio,
  assist: z.boolean(),
})
export type Controls = z.infer<typeof Controls>
export function neutral(throttle = 0): Controls {
  return { pitch: 0, roll: 0, yaw: 0, throttle, trim: 0, brake: 0, assist: true }
}
export type Forces = { lift: number; drag: number; thrust: number; weight: number; aoa: number; load: number }
export type State = Point & {
  tick: number
  heading: number
  bank: number
  pitch: number
  path: number
  speed: number
  velocity: Point
  agl: number
  phase: 'ground' | 'air' | 'crashed'
  stalled: boolean
  touchdown: { tick: number; sink: number; bank: number } | null
  paused: boolean
  controls: Controls
  forces: Forces
}
export function cruiseThrottle(a: Physics, altitude = 0) {
  const pressure = dynamic(a.cruise, altitude) * a.area,
    cl = (a.mass * G) / pressure
  return clamp((pressure * (a.drag + 0.048 * cl * cl)) / a.thrust, 0, 1)
}
const dynamic = (speed: number, y: number) => 0.6125 * Math.exp(-clamp(y, -500, 22000) / 8800) * speed * speed
export function spawn(a: Physics, p: Spawn, env: Atmosphere = flat): State {
  const ground = env.ground(p.x, p.z)
  const air = p.start === 'air',
    y = air ? Math.max(p.y, ground + 35) : ground
  const speed = air ? a.cruise : 0
  const cl = (a.mass * G) / (dynamic(a.cruise, y) * a.area)
  return {
    x: p.x,
    y,
    z: p.z,
    heading: p.heading,
    bank: 0,
    pitch: air ? (cl - 0.25) / a.liftSlope : 0,
    path: 0,
    speed,
    velocity: { x: Math.sin(p.heading) * speed, y: 0, z: -Math.cos(p.heading) * speed },
    phase: air ? 'air' : 'ground',
    agl: y - ground,
    tick: 0,
    stalled: false,
    paused: false,
    touchdown: null,
    controls: neutral(air ? cruiseThrottle(a, y) : 0),
    forces: { lift: air ? a.mass * G : 0, weight: a.mass * G, drag: 0, thrust: 0, aoa: 0, load: air ? 1 : 0 },
  }
}
export const Command = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('controls'), value: Controls.partial() }),
  z.strictObject({ type: z.literal('pause'), value: z.boolean() }),
  z.strictObject({ type: z.literal('recover') }),
  z.strictObject({ type: z.literal('reset') }),
])
export type Command = z.infer<typeof Command>
export function command(s: State, input: Command, a: Physics, p: Spawn, env: Atmosphere) {
  switch (input.type) {
    case 'controls':
      Object.assign(s.controls, input.value)
      break
    case 'pause':
      s.paused = input.value
      break
    case 'recover':
      Object.assign(
        s,
        spawn(
          a,
          { x: s.x, z: s.z, y: Math.max(s.y, env.ground(s.x, s.z)) + 125, heading: s.heading, start: 'air' },
          env,
        ),
        { tick: s.tick },
      )
      break
    case 'reset':
      Object.assign(s, spawn(a, p, env))
      break
  }
}

/** One deterministic step. Point-mass lift acts normal to flight path; bank tilts it.
 * A soft post-stall curve and coordinated turns favor recoverability over training fidelity. */
export function step(s: State, a: Physics, env: Atmosphere) {
  if (s.paused || s.phase === 'crashed') return
  const c = s.controls,
    grounded = s.phase === 'ground',
    w = env.wind,
    weight = a.mass * G
  const t = s.tick * STEP,
    turbulence = w.turbulence * (Math.sin(t * 1.75 + s.x * 0.002) + 0.42 * Math.sin(t * 3.53 + s.z * 0.003))
  const q = dynamic(s.speed, s.y) * a.area
  const trim = clamp(
    (weight / Math.max(q * Math.max(0.32, Math.cos(s.bank)), 1) - 0.25) / a.liftSlope,
    -0.08,
    0.16,
  )
  const authority = clamp(s.speed / (a.cruise * 0.63), 0.18, 1)
  const slow = smooth(0.47, 0.68, s.speed / a.cruise)
  const desired = grounded
    ? Math.max(0, c.pitch) * 0.2
    : trim + c.pitch * 0.44 + c.trim * 0.13 - 0.32 * (1 - slow)
  const pitchRate =
    c.assist || grounded
      ? clamp((desired - s.pitch) * 2.35, -a.pitchRate, a.pitchRate)
      : c.pitch * a.pitchRate + c.trim * 0.16 - (1 - slow) * 0.36
  const rollRate = c.assist
    ? clamp((c.roll * 1.26 - s.bank) * 2.25, -a.rollRate, a.rollRate)
    : c.roll * a.rollRate
  s.bank = grounded ? 0 : clamp(s.bank + (rollRate * authority + turbulence * 0.026) * STEP, -1.48, 1.48)
  s.pitch = clamp(
    s.pitch + (pitchRate * authority + turbulence * 0.009) * STEP,
    grounded ? 0 : -1.28,
    grounded ? 0.23 : 1.28,
  )
  const aoa = s.pitch - s.path,
    incidence = Math.abs(aoa) / rad
  const breakaway = smooth(a.stallAngle - 1, a.stallAngle + 12, incidence)
  const cl = clamp(0.25 + a.liftSlope * aoa, -1.15, a.maxLift) * (1 - 0.79 * breakaway)
  const lift = q * cl,
    drag = q * (a.drag + 0.048 * cl * cl + 0.34 * breakaway + c.brake * 0.085)
  const thrust = c.throttle * a.thrust
  const vertical = lift * Math.cos(s.bank) + thrust * Math.sin(aoa)
  const rolling = grounded ? Math.max(0, weight - vertical) * (0.019 + c.brake * 0.54) : 0
  s.speed = clamp(
    s.speed + STEP * ((thrust * Math.cos(aoa) - drag - rolling) / a.mass - G * Math.sin(s.path)),
    0,
    390,
  )
  const yawRate = (grounded ? clamp(s.speed / 12, 0, 1) * 0.64 : 0.24) * c.yaw
  const side = (lift * Math.sin(s.bank)) / a.mass
  s.heading = turn(s.heading + STEP * (yawRate + side / Math.max(10, s.speed * Math.cos(s.path))))
  if (grounded && vertical > 1.01 * weight && s.speed > 12) s.phase = 'air'
  const air = s.phase === 'air'
  s.path = air
    ? clamp(s.path + STEP * ((vertical / a.mass - G * Math.cos(s.path)) / Math.max(12, s.speed)), -1.39, 1.39)
    : 0
  const advance = s.speed * Math.cos(s.path)
  const vx = Math.sin(s.heading) * advance + (air ? w.east : 0)
  const vy = air ? Math.sin(s.path) * s.speed + w.thermal + turbulence : 0
  const vz = -Math.cos(s.heading) * advance - (air ? w.north : 0)
  s.x += vx * STEP
  s.y += vy * STEP
  s.z += vz * STEP
  const ground = env.ground(s.x, s.z)
  s.agl = s.y - ground
  s.velocity = { x: vx, y: vy, z: vz }
  s.forces = { lift, drag, thrust, weight, aoa, load: vertical / weight }
  s.stalled =
    air && (incidence > a.stallAngle || s.speed < Math.sqrt(weight / (0.6125 * a.area * a.maxLift)) * 0.95)
  s.tick++
  if (!air || s.agl <= 0) {
    const sink = Math.max(0, -vy, -s.agl / STEP)
    if (air) s.touchdown = { tick: s.tick, sink, bank: s.bank }
    if (sink > 6.5 || Math.abs(s.bank) > 0.51 || (air && Math.abs(s.pitch) > 0.41)) {
      s.phase = 'crashed'
      s.speed = 0
      s.velocity = { x: 0, y: 0, z: 0 }
    } else {
      s.phase = 'ground'
      s.velocity.y = 0
    }
    s.y = ground
    s.agl = 0
    s.path = 0
    s.stalled = false
  }
}

/** Wall cadence only determines how many steps to run. Never pass wall dt into the forces. */
export class FixedClock {
  remainder = 0
  pump(seconds: number, advance: () => void) {
    if (!Number.isFinite(seconds) || seconds < 0) throw new Error('Invalid frame time')
    this.remainder += seconds * HZ
    const count = Math.floor(this.remainder + 1e-8)
    this.remainder -= count
    for (let i = 0; i < count; i++) advance()
    return count
  }
}
export const HANGAR: Spawn = { x: 0, y: 0, z: 0, heading: 0, start: 'runway' }
