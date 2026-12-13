import { z } from 'zod'
import {
  FlightSession,
  FlightConfig,
  manifestKinds,
  ShareManifest,
  Replay,
  type ShareKind,
} from './archive.ts'
import { WorldDefinition } from './world.ts'
import { Observation } from '../providers/contracts.ts'
import { CameraSequence } from '../experiments/director.ts'
import { ActivityResult } from './activity.ts'

/** A public projection, never a redacted private file. In particular no user,
 * email, private object id, file title, bindings, settings or session grants. */
const route = { config: FlightConfig, path: Replay.shape.path }
const Projection = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('configuration'), config: FlightConfig }),
  z.strictObject({ kind: z.literal('world'), world: WorldDefinition }),
  z.strictObject({ kind: z.literal('route'), ...route }),
  z.strictObject({ kind: z.literal('ghost'), ...route }),
  z.strictObject({
    kind: z.literal('discoveries'),
    world: WorldDefinition,
    visited: z.array(z.int().min(0).max(4)),
    results: z.array(ActivityResult),
  }),
  z.strictObject({
    kind: z.literal('replay'),
    config: FlightConfig,
    replay: Replay,
    observations: Observation,
    camera: CameraSequence,
    trackStart: z.int().nonnegative(),
  }),
])
export const Publication = z
  .strictObject({ manifest: ShareManifest, content: Projection })
  .refine(
    (p) => p.manifest.kind === p.content.kind && p.manifest.visibility === 'published',
    'Share metadata mismatch',
  )
export type Publication = z.infer<typeof Publication>
export function project(s: FlightSession, kind: ShareKind, id: string, revision: number) {
  const { config, replay, observations, camera, trackStart } = s,
    world = config.setup.world
  const content =
    kind === 'configuration'
      ? { kind, config }
      : kind === 'world'
        ? { kind, world }
        : kind === 'route' || kind === 'ghost'
          ? { kind, config, path: replay.path }
          : kind === 'discoveries'
            ? {
                kind,
                world,
                visited: s.run.visited,
                results: s.progress.filter((p) => p.activity === 'explore'),
              }
            : { kind, config, replay, observations, camera, trackStart }
  return Publication.parse({
    manifest: { v: 1, objectId: id, revision, kind, visibility: 'published' },
    content,
  })
}
const key = { id: z.uuid() },
  rev = { ...key, revision: z.int().positive() },
  confirmed = { confirm: z.literal(true) }
export const LibraryOp = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('list') }),
  z.strictObject({ action: z.literal('read'), ...key }),
  z.strictObject({ action: z.literal('create'), data: FlightSession }),
  z.strictObject({ action: z.literal('update'), ...rev, data: FlightSession }),
  z.strictObject({ action: z.literal('delete'), ...rev, ...confirmed }),
  z.strictObject({ action: z.literal('publish'), ...rev, ...confirmed, kind: manifestKinds }),
  z.strictObject({ action: z.literal('revoke'), ...key, ...confirmed }),
])
export type LibraryOp = z.infer<typeof LibraryOp>
export const FileList = z.strictObject({
  objects: z.array(z.strictObject({ id: z.uuid(), title: z.string(), updated: z.int(), revision: z.int() })),
  shares: z.array(
    z.strictObject({ id: z.uuid(), object_id: z.uuid(), kind: manifestKinds, revision: z.int() }),
  ),
})
