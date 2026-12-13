import { z } from 'zod'
import { Command } from './sim.ts'
import { Setup, original } from './game.ts'
import { AircraftDefinition, fleet } from './aircraft.ts'
import { WorldDefinition, sound, dream } from './world.ts'
import { worldAt } from '../providers/airports.ts'
import { CameraSequence, Pose } from '../experiments/director.ts'
import { Experiment, catalog } from '../experiments/registry.ts'

/** Shared local, multiplayer, companion and agent vocabulary. No code or URL fields. */
export const Action = z.discriminatedUnion('type', [
  ...Command.options,
  z.strictObject({ type: z.literal('load'), setup: Setup }),
  z.strictObject({ type: z.literal('world'), world: WorldDefinition }),
  z.strictObject({ type: z.literal('aircraft'), aircraft: AircraftDefinition }),
  z.strictObject({
    type: z.literal('experiment'),
    id: Experiment,
    value: z.number().min(0.1).max(2.5).optional(),
    enabled: z.boolean(),
  }),
  z.strictObject({
    type: z.literal('camera'),
    mode: z.enum(['chase', 'cockpit', 'orbit', 'director']),
    pose: Pose.optional(),
  }),
  z.strictObject({ type: z.literal('track'), sequence: CameraSequence }),
  z.strictObject({ type: z.literal('telemetry') }),
  z.strictObject({ type: z.literal('capture') }),
  z.strictObject({ type: z.literal('cancel') }),
  z.strictObject({ type: z.literal('replay'), operation: z.enum(['read', 'play']) }),
])
export type Action = z.infer<typeof Action>
export const LocalAction = z.discriminatedUnion('type', [
  ...Action.options,
  z.strictObject({ type: z.literal('postcard'), index: z.int().min(0).max(49), fly: z.boolean() }),
  z.strictObject({ type: z.literal('advance'), ticks: z.int().positive() }),
  z.strictObject({ type: z.literal('clock'), manual: z.boolean() }),
  z.strictObject({ type: z.literal('start') }),
])
export type LocalAction = z.infer<typeof LocalAction>
export const Envelope = z.strictObject({ v: z.literal(1), seq: z.int().positive(), command: LocalAction })
export type Envelope = z.infer<typeof Envelope>
export const hop: LocalAction[] = [
  { type: 'clock', manual: true },
  { type: 'load', setup: { ...original, start: 'runway', activity: 'landing' } },
  { type: 'start' },
  { type: 'controls', value: { throttle: 1, pitch: 0.75 } },
  { type: 'advance', ticks: 2220 },
  { type: 'controls', value: { throttle: 0.25, pitch: -0.15 } },
  { type: 'advance', ticks: 2460 },
  { type: 'controls', value: { throttle: 0, pitch: 0, brake: 1 } },
  { type: 'advance', ticks: 2400 },
]
export const describe = () => ({
  v: 1,
  api: 'Astra Flight',
  schema: '/api/flight?op=schema',
  openapi: '/openapi.json',
  commands: LocalAction.options.map((x) => x.shape.type.value),
  events: ['telemetry', 'command', 'takeover', 'error', 'complete'],
  units: { position: 'east, up, south · metres', speed: 'm/s', attitude: 'radians', time: '120 ticks/s' },
  worlds: { sound, dream, earth: worldAt('KSAT') },
  aircraft: fleet,
  experiments: catalog,
  examples: { hop },
})
