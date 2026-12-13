import type { ServerResponse } from 'node:http'
import { Cache, ProviderFailure, retryDelay } from '../src/providers/cache.ts'
import { worldAt } from '../src/providers/airports.ts'
import { Conditions, Quake, Site, type Payload } from '../src/providers/contracts.ts'

const ua = 'AstraFlightLab/0.1 (https://github.com/devin-thomas/astra-persistent-flight-sim)'
const weather = new Cache<Conditions>(),
  atlas = new Cache<Site[]>(),
  quakes = new Cache<Quake[]>(),
  tiles = new Cache<Buffer>()
export const counters = () => ({
  weather: weather.counts,
  atlas: atlas.counts,
  quakes: quakes.counts,
  tiles: tiles.counts,
})
export async function request(url: string, source: typeof fetch = fetch) {
  const response = await source(url, {
    redirect: 'error',
    signal: AbortSignal.timeout(7000),
    headers: { 'User-Agent': ua, Accept: 'application/json,image/png' },
  })
  if (!response.ok)
    throw new ProviderFailure(response.status, retryDelay(response.headers.get('retry-after')))
  if (Number(response.headers.get('content-length')) > 4 * 1024 * 1024) throw new ProviderFailure(502)
  return response
}
export function normalizeWeather(body: unknown, station: string) {
  if (!Array.isArray(body)) throw new ProviderFailure(502)
  const item = body.find((d) => d?.icaoId === station)
  if (!item || !Number.isFinite(item.obsTime) || !Number.isFinite(item.wdir)) throw new ProviderFailure(204)
  return Conditions.parse({
    station,
    speed: item.wspd,
    direction: item.wdir,
    observed: item.obsTime * 1000,
    clouds: ({ OVC: 1, BKN: 0.72, SCT: 0.5, FEW: 0.2 } as Record<string, number>)[item.cover] ?? 0,
  })
}
export function normalizeAtlas(body: unknown) {
  const rows = (body as { query?: { geosearch?: unknown[] } })?.query?.geosearch
  if (!Array.isArray(rows)) throw new ProviderFailure(502)
  const result: Site[] = []
  for (const item of rows.slice(0, 30)) {
    const r = item as Record<string, unknown>
    const parsed = Site.safeParse({ id: r?.pageid, title: r?.title, lat: r?.lat, lon: r?.lon })
    if (parsed.success && parsed.data.id) result.push(parsed.data)
  }
  if (!result.length) throw new ProviderFailure(204)
  return result
}
export function normalizeQuakes(body: unknown) {
  const records = (body as { features?: unknown[] })?.features
  if (!Array.isArray(records)) throw new ProviderFailure(502)
  const result: Quake[] = []
  for (const item of records.slice(0, 512)) {
    const r = item as {
      id: unknown
      geometry?: { coordinates: unknown[] }
      properties?: { mag: unknown; time: unknown }
    }
    const [lon, lat, km] = Array.isArray(r?.geometry?.coordinates) ? r.geometry.coordinates : []
    const q = Quake.safeParse({ id: r?.id, mag: r?.properties?.mag, time: r?.properties?.time, lon, lat, km })
    if (q.success) result.push(q.data)
  }
  if (!result.length) throw new ProviderFailure(204)
  return result
}
export async function serveData(query: URLSearchParams, res: ServerResponse) {
  const station = query.get('station') ?? 'KSAT'
  const kind = query.get('source')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  try {
    if (kind === 'terrain') {
      const path = query.get('tile') ?? ''
      const [z, x, y] = path.split('/').map(Number)
      if (!/^(10|11|12)\/\d{1,4}\/\d{1,4}$/.test(path) || x >= 2 ** z || y >= 2 ** z)
        throw new ProviderFailure(400)
      const tile = await tiles.get(path, 86400000, async () => {
        const r = await request('https://s3.amazonaws.com/elevation-tiles-prod/terrarium/' + path + '.png')
        if (!r.headers.get('content-type')?.includes('image/png')) throw new ProviderFailure(502)
        const bytes = Buffer.from(await r.arrayBuffer())
        if (
          bytes.length > 1024 * 1024 ||
          bytes.readUInt32BE(0) !== 0x89504e47 ||
          bytes.readUInt32BE(16) !== 256 ||
          bytes.readUInt32BE(20) !== 256
        )
          throw new ProviderFailure(502)
        return bytes
      })
      tiles.prune(36)
      res.setHeader('Content-Type', 'image/png')
      res.setHeader('X-Tile-Freshness', tile.stale ? 'stale' : 'fresh')
      res.setHeader('Cache-Control', 'public, max-age=86400')
      res.end(tile.data)
      return
    }
    let world
    try {
      world = worldAt(station)
    } catch {
      throw new ProviderFailure(400)
    }
    const { lat, lon } = world.center
    const pack =
      kind === 'weather'
        ? await weather.get(station, 600000, async () => {
            const r = await request(
              'https://aviationweather.gov/api/data/metar?ids=' + station + '&format=json',
            )
            return normalizeWeather(await r.json(), station)
          })
        : kind === 'atlas'
          ? await atlas.get(station, 86400000, async () => {
              const r = await request(
                'https://en.wikipedia.org/w/api.php?action=query&list=geosearch&gscoord=' +
                  lat +
                  '%7C' +
                  lon +
                  '&gsradius=10000&gslimit=15&format=json',
              )
              return normalizeAtlas(await r.json())
            })
          : kind === 'quakes'
            ? await quakes.get('M4.5', 300000, async () => {
                const r = await request(
                  'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_day.geojson',
                )
                return normalizeQuakes(await r.json())
              })
            : null
    if (!pack) throw new ProviderFailure(400)
    res.setHeader('Cache-Control', pack.stale ? 'no-store' : 'public, max-age=120, s-maxage=180')
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify(pack))
  } catch (e) {
    const problem = e instanceof ProviderFailure ? e : new ProviderFailure(503)
    res.statusCode = problem.status === 400 ? 400 : problem.status === 429 ? 429 : 503
    res.setHeader('Cache-Control', 'no-store')
    if (problem.wait) res.setHeader('Retry-After', Math.ceil(problem.wait / 1000))
    res.end('Public data unavailable')
  }
}
