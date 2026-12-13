import { z } from 'zod'
import { Action } from './commands.ts'
import { Setup } from './game.ts'
import { StateSchema, Replay } from './archive.ts'
import { ActivityResult } from './activity.ts'
import { Composition } from '../experiments/registry.ts'
import { Pose, CameraSequence } from '../experiments/director.ts'

export const Roles = z.enum(['spectator', 'pilot', 'copilot', 'director', 'operator', 'agent'])
export type Role = z.infer<typeof Roles>
export const roleInfo: Record<Role, string> = {
  spectator: 'Read instruments only',
  pilot: 'Fly or reset this aircraft',
  copilot: 'Trim and assist only',
  director: 'Camera, track and scene still',
  operator: 'Experiment settings only',
  agent: 'Fly, configure, replay and capture this aircraft',
}
export const isPilot = (role: Role) => role === 'pilot' || role === 'agent'
const id = z.uuid(),
  ms = z.int().nonnegative(),
  sequence = z.int().positive()
export const SessionGrant = z.strictObject({
  v: z.literal(1),
  id,
  room: id,
  member: id,
  role: Roles,
  craft: id,
  issued: ms,
  expires: ms,
  world: z.boolean(),
})
export type SessionGrant = z.infer<typeof SessionGrant>
const call = z
  .string()
  .trim()
  .min(1)
  .max(20)
  .regex(/^[A-Za-z0-9_ -]+$/)
export const Member = z.strictObject({
  id,
  alias: call,
  online: z.boolean(),
  role: Roles,
  craft: id,
  expires: ms,
  world: z.boolean(),
})
export const Camera = z.strictObject({
  mode: z.enum(['chase', 'orbit', 'cockpit', 'director']),
  pose: Pose.optional(),
  track: CameraSequence.optional(),
  start: ms,
  version: z.int().nonnegative(),
})
export const AircraftSnapshot = z.strictObject({
  id,
  owner: id,
  setup: Setup,
  state: StateSchema,
  composition: Composition,
  camera: Camera,
  epoch: id,
  run: z.strictObject({
    index: z.int().min(0).max(6),
    start: ms,
    visited: z.array(z.int().min(0).max(4)).max(5),
    result: ActivityResult.nullable(),
  }),
})
export type AircraftSnapshot = z.infer<typeof AircraftSnapshot>
export const Audit = z.strictObject({ at: ms, member: id, event: z.string().max(64), target: id.optional() })
const frame = z
  .string()
  .max(3800000)
  .regex(/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/)
export const Snapshot = z.strictObject({
  v: z.literal(1),
  room: id,
  host: id,
  revision: sequence,
  serverTime: ms,
  expires: ms,
  me: id,
  next: sequence,
  grant: SessionGrant,
  members: z.array(Member),
  aircraft: z.array(AircraftSnapshot),
  audit: z.array(Audit),
  capture: z.strictObject({ id, craft: id, expires: ms }).optional(),
  requested: id.optional(),
  image: frame.optional(),
  replay: Replay.optional(),
})
export type Snapshot = z.infer<typeof Snapshot>
const client = { client: id },
  room = { ...client, room: id },
  ordered = { ...room, seq: sequence }
const select = z.union([id, z.literal('new')])
export const RoomOp = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('create'), ...client, alias: call, setup: Setup }),
  z.strictObject({ action: z.literal('join'), ...room, alias: call }),
  z.strictObject({ action: z.literal('sync'), ...room }),
  z.strictObject({
    action: z.literal('grant'),
    ...ordered,
    member: id,
    role: Roles,
    craft: select,
    seconds: z.int().min(1).max(7200),
    world: z.boolean(),
  }),
  z.strictObject({ action: z.literal('revoke'), ...ordered, member: id }),
  z.strictObject({ action: z.literal('do'), ...ordered, grant: id, command: Action }),
  z.strictObject({ action: z.literal('frame'), ...ordered, request: id, image: frame }),
  z.strictObject({ action: z.literal('image'), ...room, request: id, grant: id }),
  z.strictObject({ action: z.literal('leave'), ...ordered }),
  z.strictObject({ action: z.literal('close'), ...ordered, confirm: z.literal(true) }),
])
export type RoomOp = z.infer<typeof RoomOp>
export const SESSION_MS = 2 * 60 * 60 * 1000
export const LEASE_MS = 15000
export const BEAT_MS = 3000
export const CAPTURE_MS = 15000

/** Ignore old packets. Interpolate only between matching aircraft incarnations. */
export function newer(previous: Snapshot | undefined, incoming: Snapshot) {
  return (
    !previous ||
    (previous.room === incoming.room &&
      (incoming.revision > previous.revision ||
        (incoming.revision === previous.revision && incoming.serverTime > previous.serverTime)))
  )
}
export function interpolate(a: AircraftSnapshot | undefined, b: AircraftSnapshot, ratio: number) {
  if (!a || a.epoch !== b.epoch || a.state.tick > b.state.tick) return structuredClone(b.state)
  const s = structuredClone(b.state),
    t = Math.max(0, Math.min(1, ratio))
  for (const k of ['x', 'y', 'z', 'pitch', 'bank', 'speed', 'agl'] as const)
    s[k] = a.state[k] + (s[k] - a.state[k]) * t
  const diff = s.heading - a.state.heading
  s.heading = a.state.heading + Math.atan2(Math.sin(diff), Math.cos(diff)) * t
  return s
}
