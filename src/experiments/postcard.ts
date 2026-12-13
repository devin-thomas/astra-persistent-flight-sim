import { z } from 'zod'
import { Site, Mode, exhibitLink, credits } from '../providers/contracts.ts'
import { random } from '../engine/random.ts'
import { dream } from '../engine/world.ts'
import { fleet } from '../engine/aircraft.ts'
import { FlightConfig } from '../engine/archive.ts'
import { CameraSequence } from './director.ts'

export const Postcard = z.strictObject({
  v: z.literal(1),
  generator: z.literal('atlas-postcard-1'),
  source: Site,
  mode: Mode,
  credit: z.string().max(150),
  article: z.string().nullable(),
  brief: z.string().max(550),
  config: FlightConfig,
  sequence: CameraSequence,
})
export type Postcard = z.infer<typeof Postcard>
/** A public place becomes a fictional course, not an AI claim about that place.
 * Geographic data deterministically selects the geometry and direction of the shot. */
export function createCard(input: unknown, mode: z.infer<typeof Mode>) {
  const source = Site.parse(input)
  let seed = 2166136261
  for (const b of new TextEncoder().encode(JSON.stringify(source))) seed = Math.imul(seed ^ b, 16777619) >>> 0
  const r = random(seed),
    bearing = Math.round((source.lon + 360) % 360) % 360
  const relief = Number((0.65 + Math.abs(source.lat) / 100).toFixed(2))
  const structures = 24 + Math.floor(r() * 118),
    sign = source.lat >= 0 ? 1 : -1
  const glider = r() > 0.5,
    aircraft = glider ? fleet.glider : fleet.halo
  const world = {
    ...dream,
    seed,
    relief,
    structures,
    runway: { ...dream.runway, bearing, name: 'Echo ' + String(seed % 10000).padStart(4, '0') },
  }
  const scale = glider ? 1.6 : 1
  return Postcard.parse({
    v: 1,
    generator: 'atlas-postcard-1',
    source,
    mode,
    credit: source.id ? credits.atlas : 'Synthetic marker · generated locally',
    article: exhibitLink(source),
    brief:
      'A fictional response to ' +
      source.title +
      '. Follow course ' +
      String(bearing).padStart(3, '0') +
      '° through six gates. The first shot follows the ' +
      aircraft.name +
      ' from behind. At six seconds it crosses the ' +
      (sign > 0 ? 'right' : 'left') +
      ' wing, then pulls back to show the field. Switch to chase to race the clock.',
    config: {
      v: 1,
      setup: { aircraft, world, start: 'air', activity: 'race' },
      mode: 'synthetic',
      pattern: seed % 8,
      composition: [
        { v: 1, id: 'dream', value: Number((0.5 + r() * 1.6).toFixed(2)) },
        { v: 1, id: 'director', value: 1 },
      ],
    },
    sequence: {
      v: 1,
      frames: [
        { t: 0, azimuth: 0, elevation: 0.2, distance: 22 * scale, fov: 52 },
        { t: 6, azimuth: 1.53 * sign, elevation: 0.08, distance: 19 * scale, fov: 45 },
        { t: 12, azimuth: 2.8 * sign, elevation: 0.4, distance: 48 * scale, fov: 56 },
        { t: 21, azimuth: 0, elevation: 0.7, distance: 120 * scale, fov: 59 },
        { t: 28, azimuth: 0, elevation: 0.24, distance: 26 * scale, fov: 54 },
      ],
    },
  })
}
