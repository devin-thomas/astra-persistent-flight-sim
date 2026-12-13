import { z } from 'zod'
import { random, rad } from '../engine/random.ts'
import { Geo } from '../engine/world.ts'
import { type Weather } from '../engine/sim.ts'
export const Mode = z.enum(['synthetic', 'recorded', 'live'])
export type Mode = z.infer<typeof Mode>
export const Conditions = z.strictObject({
  station: z.string().regex(/^[A-Z0-9]{4}$/),
  speed: z.number().min(0).max(240),
  direction: z.number().min(0).max(360),
  clouds: z.number().min(0).max(1),
  observed: z.int().nonnegative(),
})
export type Conditions = z.infer<typeof Conditions>
export const Site = Geo.extend({
  title: z
    .string()
    .min(1)
    .max(110)
    .regex(/^[^<>\x00-\x1f\u202a-\u202e]+$/u),
  id: z.int().positive().nullable(),
})
export type Site = z.infer<typeof Site>
export const Quake = Geo.extend({
  id: z.string().regex(/^[A-Za-z0-9_-]{1,38}$/),
  mag: z.number().min(-5).max(12),
  km: z.number().min(-50).max(1500),
  time: z.int().nonnegative(),
})
export type Quake = z.infer<typeof Quake>
export const Payload = z.strictObject({
  weather: Conditions,
  atlas: z.array(Site).max(50),
  quakes: z.array(Quake).max(512),
})
export type Payload = z.infer<typeof Payload>
export type Source = keyof Payload
export const History = z.strictObject({
  source: z.enum(['weather', 'atlas', 'quakes']),
  mode: Mode,
  requested: Mode,
  attribution: z.string().max(140),
  observed: z.int().nonnegative().nullable(),
  retrieved: z.int().nonnegative().nullable(),
  freshness: z.enum(['fresh', 'stale', 'fixture', 'generated']),
  error: z.string().max(128).nullable(),
  version: z.literal(1),
})
export type History = z.infer<typeof History>
export const Observation = z.strictObject({
  payload: Payload,
  history: z.strictObject({ weather: History, atlas: History, quakes: History }),
})
export type Observation = z.infer<typeof Observation>
export const credits = {
  weather: 'NOAA Aviation Weather Center · METAR · US public data',
  atlas: 'Wikipedia contributors · Geosearch · CC BY-SA 4.0',
  quakes: 'USGS · M4.5+ past day · US public data',
}
export const synthetic = (seed: number): Payload => {
  const r = random(seed)
  return {
    weather: {
      station: 'DEMO',
      observed: 0,
      speed: 14 + r() * 16,
      direction: 143 + r() * 60,
      clouds: 0.29 + r() * 0.51,
    },
    atlas: [
      { title: 'West Light', id: null, lat: 29.523, lon: -98.467 },
      { title: 'Breakwater', id: null, lat: 29.531, lon: -98.458 },
    ],
    quakes: Array.from({ length: 15 }, (_, i) => ({
      id: 'sample_' + i,
      mag: 3 + r() * 4,
      km: 5 + r() * 210,
      time: 0,
      lat: r() * 120 - 60,
      lon: r() * 350 - 175,
    })),
  }
}
export function flightWind(weather: Conditions, amount: number): Weather {
  const speed = weather.speed * 0.514444 * amount
  return {
    east: -Math.sin(weather.direction * rad) * speed,
    north: -Math.cos(weather.direction * rad) * speed,
    thermal: 0.55 * weather.clouds * amount,
    turbulence: weather.clouds * amount * 2.25,
  }
}
export function exhibitLink(site: Site) {
  return site.id && Number.isSafeInteger(site.id) && site.id > 0
    ? 'https://en.wikipedia.org/?curid=' + site.id
    : null
}
