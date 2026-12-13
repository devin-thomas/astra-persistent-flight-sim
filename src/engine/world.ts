import { z } from 'zod'
import { DEFAULT_SEED, clamp, lerp, rad, random, smooth, turn } from './random.ts'
import { calm, type Atmosphere, type Point, type Spawn } from './sim.ts'

export const Geo = z.strictObject({ lat: z.number().min(-90).max(90), lon: z.number().min(-180).max(180) })
export type Geo = z.infer<typeof Geo>
export const WorldDefinition = z.strictObject({
  v: z.literal(1),
  kind: z.enum(['sound', 'earth', 'dream']),
  seed: z.int().min(0).max(4294967295),
  relief: z.number().min(0.3).max(2.4),
  structures: z.int().min(0).max(240),
  center: Geo,
  elevation: z.number().min(-400).max(9000),
  runway: z.strictObject({
    name: z.string().trim().min(1).max(36),
    bearing: z.number().min(0).max(360),
    length: z.number().min(550).max(5700),
    width: z.number().min(15).max(110),
  }),
})
export type WorldDefinition = z.infer<typeof WorldDefinition>
export const sound: WorldDefinition = {
  v: 1,
  kind: 'sound',
  seed: DEFAULT_SEED,
  relief: 1,
  structures: 34,
  center: { lat: 48.37, lon: -123.27 },
  elevation: 19,
  runway: { name: 'Northpoint', bearing: 0, length: 1670, width: 52 },
}
export const dream: WorldDefinition = {
  ...sound,
  kind: 'dream',
  seed: 714,
  structures: 62,
  relief: 1.34,
  runway: { ...sound.runway, name: 'Lumen' },
}
export const titles = { sound: 'Cobalt Sound', dream: 'Lucid Reach', earth: 'Earth' }
export type Landmark = Point & { name: string; kind: 'beacon' | 'gate' | 'village' | 'spire' | 'airport' }
export type World = Atmosphere & {
  config: WorldDefinition
  origin: Point
  spawn: (start: Spawn['start']) => Spawn
  raw: (x: number, z: number) => number
  geo: (x: number, z: number) => Geo
  project: (p: Geo) => { x: number; z: number }
  landmarks: Landmark[]
  course: Point[]
  release: () => void
  signal: AbortSignal
}
const R = 6371008.8
/** Equidistant great-circle chart centered on the selected region. */
export function geodetic(origin: Geo, x: number, z: number): Geo {
  const lat = origin.lat * rad,
    lon = origin.lon * rad,
    d = Math.hypot(x, z) / R,
    b = Math.atan2(x, -z)
  const y = Math.asin(clamp(Math.sin(lat) * Math.cos(d) + Math.cos(lat) * Math.sin(d) * Math.cos(b), -1, 1))
  const a =
    lon + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(lat), Math.cos(d) - Math.sin(lat) * Math.sin(y))
  return { lat: y / rad, lon: turn(a) / rad }
}
export function tangent(origin: Geo, dest: Geo) {
  const a = origin.lat * rad,
    b = dest.lat * rad,
    dl = (dest.lon - origin.lon) * rad
  const dist =
    2 *
    R *
    Math.asin(
      Math.sqrt(clamp(Math.sin((b - a) / 2) ** 2 + Math.cos(a) * Math.cos(b) * Math.sin(dl / 2) ** 2, 0, 1)),
    )
  const heading = Math.atan2(
    Math.sin(dl) * Math.cos(b),
    Math.cos(a) * Math.sin(b) - Math.sin(a) * Math.cos(b) * Math.cos(dl),
  )
  return { x: Math.sin(heading) * dist, z: -Math.cos(heading) * dist }
}
function hash(x: number, z: number, seed: number) {
  let h = Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(seed, 13910123)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}
export function noise(x: number, z: number, seed: number) {
  const i = Math.floor(x),
    j = Math.floor(z),
    u = smooth(0, 1, x - i),
    v = smooth(0, 1, z - j)
  return lerp(
    lerp(hash(i, j, seed), hash(i + 1, j, seed), u),
    lerp(hash(i, j + 1, seed), hash(i + 1, j + 1, seed), u),
    v,
  )
}
function mountains(x: number, z: number, s: number) {
  return (
    noise(x / 2200, z / 2200, s) * 0.51 +
    noise(x / 920, z / 920, s + 31) * 0.29 +
    noise(x / 350, z / 350, s + 4) * 0.14 +
    noise(x / 130, z / 130, s + 8) * 0.06
  )
}
export function runwayFrame(config: WorldDefinition, x: number, z: number) {
  const h = rad * config.runway.bearing
  return { across: x * Math.cos(h) + z * Math.sin(h), along: x * Math.sin(h) - z * Math.cos(h) }
}
export function coursePoint(config: WorldDefinition, across: number, along: number, y: number) {
  const h = rad * config.runway.bearing
  return { x: across * Math.cos(h) + along * Math.sin(h), z: across * Math.sin(h) - along * Math.cos(h), y }
}
export type Terrain = (x: number, z: number) => number | undefined
export function makeWorld(config: WorldDefinition, terrain?: Terrain): World {
  config = WorldDefinition.parse(config)
  const { elevation, runway, kind, seed } = config
  const kill = new AbortController()
  const raw = (x: number, z: number) => {
    const { across, along } = runwayFrame(config, x, z)
    const edge = Math.max(Math.abs(across) - runway.width * 0.7, Math.abs(along) - runway.length * 0.5)
    if (edge < 55) return elevation
    const hills = mountains(x, z, seed)
    let land = 0
    if (kind === 'earth') {
      const sample = terrain?.(x, z)
      land = sample !== undefined && Number.isFinite(sample) ? sample : elevation + (hills - 0.5) * 214
    } else if (kind === 'dream') {
      land = (hills - 0.46) * 1760 * config.relief + 145 * Math.sin(x / 693 + seed) * Math.cos(z / 817)
    } else {
      const channel = Math.abs(x + Math.sin(z / 857) * 395)
      const ridge = smooth(280, 1850, channel)
      const cliff = Math.pow(smooth(0.25, 0.88, hills), 1.75)
      land = -145 + ridge * (96 + cliff * 1220) + (hills - 0.45) * 274
      if (channel > 5800) land += (hills - 0.3) * 670
    }
    const approach = 1 - smooth(120, 795, Math.abs(across))
    if (Math.abs(along) < runway.length * 0.5 + 4100)
      land = lerp(land, Math.min(land, elevation + 6), approach)
    if (kind !== 'earth') {
      const island = 1 - Math.hypot(across / (370 + 150 * hills), along / (runway.length * 0.5 + 300))
      land = Math.max(land, Math.min(1, island * 2) * elevation * 0.92 + (hills - 0.5) * 36)
    }
    return lerp(elevation, land, smooth(55, kind === 'earth' ? 430 : 235, edge))
  }
  const ground = (x: number, z: number) => Math.max(0, raw(x, z))
  const spawn = (start: Spawn['start']): Spawn => ({
    ...coursePoint(
      config,
      0,
      -runway.length * 0.5 + (start === 'air' ? -1660 : 70),
      elevation + (start === 'air' ? 275 : 0),
    ),
    start,
    heading: runway.bearing * rad,
  })
  const landmarks: Landmark[] = []
  const add = (name: string, kind: Landmark['kind'], a: number, b: number) => {
    const p = coursePoint(config, a, b, 0)
    p.y = ground(p.x, p.z)
    landmarks.push({ ...p, name, kind })
  }
  add(runway.name, 'airport', 0, 0)
  add('West Light', 'beacon', -510, -1170)
  add('Breakwater', 'village', 302, 160)
  add('Twin Needles', 'spire', 1550, 880)
  add('Windward', 'beacon', -1270, 2080)
  const rng = random(seed)
  if (kind === 'dream')
    for (let i = 0; i < config.structures; i++)
      add('Arc ' + (i + 1), 'gate', (rng() > 0.5 ? 1 : -1) * (220 + rng() * 2650), rng() * 6800 - 2900)
  const course = [
    [0, -2240, 275],
    [0, -1520, 258],
    [-125, -740, 207],
    [-275, 140, 190],
    [-440, 1010, 235],
    [-785, 1780, 325],
  ].map(([u, v, y]) => {
    const p = coursePoint(config, u, v, y + elevation)
    p.y = Math.max(p.y, ground(p.x, p.z) + 110)
    return p
  })
  return {
    config,
    spawn,
    raw,
    ground,
    wind: { ...calm },
    course,
    landmarks,
    origin: { x: 0, y: 0, z: 0 },
    geo: (x, z) => geodetic(config.center, x, z),
    project: (p) => tangent(config.center, p),
    signal: kill.signal,
    release() {
      kill.abort()
    },
  }
}
export function loadWorld(input: unknown, terrain?: Terrain) {
  try {
    return { world: makeWorld(WorldDefinition.parse(input), terrain), fallback: false }
  } catch {
    return { world: makeWorld(sound), fallback: true }
  }
}
export function rebase(origin: Point, point: Point, stride = 960) {
  const x = Math.round(point.x / stride) * stride,
    z = Math.round(point.z / stride) * stride
  if (origin.x === x && origin.z === z) return false
  origin.x = x
  origin.z = z
  return true
}
