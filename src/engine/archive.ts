import { z } from 'zod'
import { Flight, Setup } from './game.ts'
import { ActivityResult } from './activity.ts'
import { Controls, HZ, type State, type Weather } from './sim.ts'
import { Bindings } from './input.ts'
import { Profile, Quality } from './quality.ts'
import { CameraSequence, Pose } from '../experiments/director.ts'
import { Composition } from '../experiments/registry.ts'
const Pattern = z.int().min(0).max(7)
import { Mode, Observation } from '../providers/contracts.ts'
import { Stream, TerrainSnapshot, type Tile } from '../providers/terrain.ts'
export const formatVersion = 2
export const MAX_CHARS = 16 * 1024 * 1024
const n = (v: number) => z.number().min(-v).max(v)
const tick = z.int().nonnegative()
const point = z.strictObject({ x: n(1e9), y: n(1e7), z: n(1e9) })
export const StateSchema = point.extend({
  tick,
  heading: n(7),
  bank: n(2),
  pitch: n(2),
  path: n(2),
  speed: z.number().min(0).max(400),
  velocity: point,
  agl: n(1e7),
  phase: z.enum(['ground', 'air', 'crashed']),
  stalled: z.boolean(),
  touchdown: z.strictObject({ tick, sink: n(1e8), bank: n(2) }).nullable(),
  paused: z.boolean(),
  controls: Controls,
  forces: z.strictObject({
    lift: n(1e10),
    drag: n(1e10),
    thrust: n(1e10),
    weight: z.number().min(0.1).max(1e10),
    aoa: n(8),
    load: n(1e6),
  }),
})
const wind = z.strictObject({ east: n(500), north: n(500), thermal: n(100), turbulence: n(100) })
export const Settings = z.strictObject({
  v: z.literal(1),
  bindings: Bindings,
  touch: z.boolean(),
  reduced: z.boolean(),
  quality: Quality,
})
export const FlightConfig = z.strictObject({
  v: z.literal(1),
  setup: Setup,
  composition: Composition,
  mode: Mode,
  pattern: Pattern,
})
const movement = z.strictObject({ tick, controls: Controls, wind })
const TerrainChange = z.strictObject({ tick, tiles: TerrainSnapshot })
export const Replay = z
  .strictObject({
    v: z.literal(1),
    engine: z.literal('astra-si-1'),
    hz: z.literal(HZ),
    seed: z.int().nonnegative(),
    initial: StateSchema,
    duration: tick,
    inputs: z.array(movement),
    terrain: z.array(TerrainChange),
    path: z.array(point.extend({ tick })),
  })
  .refine(
    (r) =>
      r.duration >= r.initial.tick &&
      [r.inputs, r.terrain, r.path].every((rows) =>
        rows.every(
          (e, i) => e.tick >= r.initial.tick && e.tick <= r.duration && (!i || e.tick > rows[i - 1].tick),
        ),
      ),
    'Replay event sequence is out of order or outside the timeline',
  )
export type Replay = z.infer<typeof Replay>
export const FlightSession = z
  .strictObject({
    v: z.literal(2),
    id: z.uuid(),
    ownership: z.literal('local'),
    revision: z.int().positive(),
    savedAt: tick,
    name: z.string().trim().min(1).max(72),
    config: FlightConfig,
    settings: Settings,
    state: StateSchema,
    replay: Replay,
    observations: Observation,
    camera: CameraSequence,
    lens: z.enum(['chase', 'cockpit', 'orbit', 'director']),
    pose: Pose,
    trackStart: tick,
    progress: z.array(ActivityResult),
    run: z.strictObject({
      index: z.int().min(0).max(6),
      start: tick,
      visited: z.array(z.int().min(0).max(4)).max(5),
      result: ActivityResult.nullable(),
    }),
  })
  .refine(
    (s) =>
      s.config.setup.world.seed === s.replay.seed &&
      s.state.tick === s.replay.duration &&
      s.run.start <= s.state.tick &&
      s.trackStart <= s.state.tick &&
      (s.run.index < 6 || !!s.run.result) &&
      (s.config.setup.activity !== 'navigation' || s.run.index === 0 || !!s.run.result),
    'Invalid flight references',
  )
export type FlightSession = z.infer<typeof FlightSession>
export const manifestKinds = z.enum(['configuration', 'route', 'replay', 'world', 'ghost', 'discoveries'])
const modes = z.enum(['private', 'published'])
export const ShareManifest = z.strictObject({
  v: z.literal(1),
  objectId: z.uuid(),
  revision: z.int().positive(),
  kind: manifestKinds,
  visibility: modes,
})
export type ShareKind = z.infer<typeof manifestKinds>
export const hex = async (text: string) =>
  Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('')
export async function envelope(s: FlightSession) {
  const data = FlightSession.parse(s),
    body = JSON.stringify(data)
  if (body.length > MAX_CHARS) throw new Error('This capture exceeds the safe JSON buffer. Start a new take.')
  return JSON.stringify({ type: 'astra-flight', version: 2, digest: await hex(body), data })
}
export async function unpack(text: string): Promise<FlightSession> {
  if (text.length > MAX_CHARS + 256) throw new Error('Flight package exceeds the import buffer')
  const pkg = z
    .strictObject({
      type: z.literal('astra-flight'),
      version: z.union([z.literal(1), z.literal(2)]),
      digest: z.string().regex(/^[0-9a-f]{64}$/),
      data: z.unknown(),
    })
    .parse(JSON.parse(text))
  const body = JSON.stringify(pkg.data)
  if (!body || pkg.digest !== (await hex(body))) throw new Error('Capture checksum mismatch')
  if (pkg.version === 1) {
    const data = pkg.data as Record<string, unknown>
    if (data?.v !== 1 || 'revision' in data) throw new Error('Unrecognized archive v1')
    return FlightSession.parse({ ...data, revision: 1, v: 2 })
  }
  return FlightSession.parse(pkg.data)
}
export function inline(config: z.infer<typeof FlightConfig>) {
  const body = JSON.stringify(FlightConfig.parse(config))
  const bytes = new TextEncoder().encode(body)
  return (
    '#flight=' +
    btoa(String.fromCharCode(...bytes))
      .replaceAll('+', '-')
      .replaceAll('/', '_')
      .replace(/=+$/, '')
  )
}
export function readInline(hash: string) {
  if (!hash.startsWith('#flight=') || hash.length > 16000) throw new Error('Invalid configuration link')
  const data = atob(hash.slice(8).replaceAll('-', '+').replaceAll('_', '/'))
  return FlightConfig.parse(
    JSON.parse(
      new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(data, (c) => c.charCodeAt(0))),
    ),
  )
}
export class Tape {
  data: Replay
  prev = ''
  constructor(flight: Flight, stream: Stream) {
    this.data = {
      v: 1,
      hz: HZ,
      engine: 'astra-si-1',
      initial: structuredClone(flight.state),
      seed: flight.setup.world.seed,
      duration: flight.state.tick,
      inputs: [],
      path: [],
      terrain: [],
    }
    this.recordTerrain(flight.state.tick, stream)
  }
  recordTerrain(tick: number, stream: Stream) {
    const samples = [...stream.tiles.values()]
    const list = this.data.terrain
    if (list.at(-1)?.tick === tick) list.pop()
    list.push({ tick, tiles: samples })
  }
  record(s: State, controls: Controls, wind: Weather) {
    const signature = JSON.stringify([controls, wind])
    if (this.prev !== signature) {
      this.data.inputs.push({ tick: s.tick, controls: { ...controls }, wind: { ...wind } })
      this.prev = signature
    }
    if ((s.tick - this.data.initial.tick) % 24 === 0)
      this.data.path.push({ tick: s.tick, x: s.x, y: s.y, z: s.z })
    this.data.duration = s.tick + 1
  }
}
export class Playback {
  data: Replay
  i = 0
  j = 0
  constructor(data: Replay) {
    this.data = data
  }
  step(f: Flight, stream: Stream) {
    if (f.state.tick >= this.data.duration || f.state.phase === 'crashed') return false
    const a = this.data.inputs,
      b = this.data.terrain
    while (this.i + 1 < a.length && a[this.i + 1].tick <= f.state.tick) this.i++
    while (this.j < b.length && b[this.j].tick <= f.state.tick) {
      stream.choose('recorded', f.world.config.center, b[this.j].tiles)
      this.j++
      stream.onChange()
    }
    const cmd = a[this.i]
    if (!cmd) return false
    f.advance(cmd.controls, cmd.wind)
    return true
  }
}
