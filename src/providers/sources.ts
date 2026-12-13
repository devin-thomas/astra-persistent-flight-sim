import { z } from 'zod'
import { recorded, recordedAt } from './recorded.ts'
import {
  synthetic,
  credits,
  Observation,
  Payload,
  type Mode,
  type Source,
  type History,
} from './contracts.ts'
import { ProviderFailure, retryDelay } from './cache.ts'
const names: Source[] = ['weather', 'atlas', 'quakes']
const retrieved = Date.parse('2026-12-13T22:03:00Z')

export function fixture(mode: 'recorded' | 'synthetic', seed: number): Observation {
  const payload = mode === 'synthetic' ? synthetic(seed) : recorded
  const history = Object.fromEntries(
    names.map((source) => [
      source,
      {
        version: 1,
        source,
        mode,
        requested: mode,
        attribution: mode === 'recorded' ? credits[source] : 'Local seed ' + seed,
        observed:
          mode === 'synthetic' || source === 'atlas'
            ? null
            : source === 'weather'
              ? recorded.weather.observed
              : recordedAt,
        retrieved:
          mode === 'synthetic' ? null : source === 'atlas' ? Date.parse('2026-12-13T22:07:00Z') : retrieved,
        freshness: mode === 'synthetic' ? 'generated' : 'fixture',
        error: null,
      },
    ]),
  )
  return Observation.parse({ payload, history })
}
export async function observe(
  mode: Mode,
  seed: number,
  station = 'KSAT',
  signal?: AbortSignal,
  fn: typeof fetch = fetch,
): Promise<Observation> {
  if (mode !== 'live') return fixture(mode, seed)
  const res = fixture('recorded', seed)
  await Promise.all(
    names.map(async (source) => {
      const history: History = res.history[source]
      history.requested = 'live'
      try {
        const response = await fn(
          '/api/flight?op=data&source=' + source + '&station=' + encodeURIComponent(station),
          {
            signal: signal
              ? AbortSignal.any([signal, AbortSignal.timeout(11000)])
              : AbortSignal.timeout(11000),
          },
        )
        if (!response.ok)
          throw new ProviderFailure(response.status, retryDelay(response.headers.get('Retry-After')))
        const pack = z
          .object({
            data: Payload.shape[source],
            at: z.int().nonnegative(),
            stale: z.boolean(),
            error: z.string().nullable(),
          })
          .parse(await response.json())
        Object.assign(res.payload, { [source]: pack.data })
        const observed =
          source === 'weather'
            ? res.payload.weather.observed
            : source === 'quakes'
              ? Math.max(0, ...res.payload.quakes.map((q) => q.time))
              : null
        Object.assign(history, {
          mode: 'live',
          observed,
          retrieved: pack.at,
          freshness:
            pack.stale || (source === 'weather' && observed && Date.now() - observed > 5400000)
              ? 'stale'
              : 'fresh',
          error: pack.error,
        })
      } catch (e) {
        history.error = e instanceof ProviderFailure ? 'HTTP ' + e.status : 'Offline or invalid data'
      }
    }),
  )
  return Observation.parse(res)
}
