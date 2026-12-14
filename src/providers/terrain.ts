import { z } from 'zod'
import { clamp, lerp, rad } from '../engine/random.ts'
import { geodetic, type Geo } from '../engine/world.ts'
import type { Mode } from './contracts.ts'
import { grid } from './grid.ts'

// The tile set is a simulation input, not a graphics setting. Retain the
// original Balanced request policy across every backend/profile. Old recorded
// tapes with z12 samples still resolve at their original priority and tick.
export const flightLevel = (altitude: number) => (altitude > 2500 ? 10 : 11)

/** z=10..12 only, never an OSM map tile. */
export function tilePoint(p: Geo, z: number) {
  const n = 2 ** z
  return {
    x: (((p.lon + 180) / 360) * n) % n,
    y: clamp(
      (1 - Math.asinh(Math.tan(rad * clamp(p.lat, -85.051128, 85.051128))) / Math.PI) * 0.5 * n,
      0,
      n - 0.0001,
    ),
  }
}
export const Tile = z
  .strictObject({
    id: z.string().regex(/^(10|11|12)\/\d{1,4}\/\d{1,4}$/),
    size: z.int().min(2).max(64),
    samples: z.array(z.number().min(-12000).max(10000)).max(4096),
    stale: z.boolean(),
    at: z.int().nonnegative(),
  })
  .refine((t) => t.samples.length === t.size * t.size, 'Invalid terrain dimensions')
export type Tile = z.infer<typeof Tile>
export const TerrainSnapshot = z.array(Tile).max(12)
const fallback: Tile = {
  id: '10/231/424',
  size: 52,
  samples: grid,
  stale: false,
  at: Date.parse('2026-12-13T22:08:00Z'),
}
export function height(tile: Tile, x: number, y: number) {
  const size = tile.size,
    fx = (x - Math.floor(x)) * (size - 1),
    fy = (y - Math.floor(y)) * (size - 1)
  const i = Math.floor(fx),
    j = Math.floor(fy)
  const a = j * size + i,
    b = a + size
  return lerp(
    lerp(tile.samples[a], tile.samples[a + 1], fx - i),
    lerp(tile.samples[b], tile.samples[b + 1], fx - i),
    fy - j,
  )
}
export async function decode(response: Response, id: string): Promise<Tile> {
  const bmp = await createImageBitmap(await response.blob(), { colorSpaceConversion: 'none' })
  try {
    if (bmp.width !== 256 || bmp.height !== 256) throw new Error('Bad tile')
    const canvas = document.createElement('canvas')
    canvas.width = 256
    canvas.height = 256
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(bmp, 0, 0)
    const px = ctx.getImageData(0, 0, 256, 256).data
    const samples: number[] = []
    for (let j = 0; j < 64; j++)
      for (let i = 0; i < 64; i++) {
        const k = 4 * (Math.round((i * 255) / 63) + 256 * Math.round((j * 255) / 63))
        samples.push(px[k] * 256 + px[k + 1] + px[k + 2] / 256 - 32768)
      }
    return Tile.parse({
      id,
      size: 64,
      samples,
      stale: response.headers.get('X-Tile-Freshness') === 'stale',
      at: Date.now(),
    })
  } finally {
    bmp.close()
  }
}
export class Stream {
  mode: Mode = 'recorded'
  tiles = new Map<string, Tile>([[fallback.id, fallback]])
  pending = new Set<string>()
  retry = new Map<string, number>()
  signal = new AbortController()
  onChange: () => void = () => {}
  center: Geo = { lat: 0, lon: 0 }
  fault = false
  frozen = false
  choose(mode: Mode, center: Geo, snapshot?: Tile[]) {
    this.signal.abort()
    this.signal = new AbortController()
    this.pending.clear()
    this.tiles.clear()
    this.retry.clear()
    this.mode = mode
    this.center = center
    this.frozen = !!snapshot
    this.fault = false
    for (const t of snapshot ?? (mode === 'synthetic' ? [] : [fallback])) this.tiles.set(t.id, t)
  }
  sample = (x: number, z: number) => {
    if (this.mode === 'synthetic') return undefined
    const p = geodetic(this.center, x, z)
    for (const level of [12, 11, 10]) {
      const point = tilePoint(p, level),
        id = level + '/' + Math.floor(point.x) + '/' + Math.floor(point.y)
      const tile = this.tiles.get(id)
      if (tile) return height(tile, point.x, point.y)
    }
    return undefined
  }
  status(x: number, z: number) {
    if (this.sample(x, z) === undefined)
      return this.fault ? 'Terrain unavailable · coarse terrain' : 'Coarse terrain'
    const loaded = [...this.tiles.values()]
    return (
      (this.frozen
        ? 'Replay'
        : this.mode === 'live' && loaded.some((t) => t.at !== fallback.at)
          ? 'Live tiles'
          : 'Recorded terrain') +
      (loaded.some((t) => t.stale) ? ' · stale' : '') +
      ' · Mapzen'
    )
  }
  request(p: Geo, level: number) {
    if (this.frozen || this.mode !== 'live' || Math.abs(p.lat) > 85) return
    const center = tilePoint(p, level)
    const nearest = [0, 0]
    if (center.x % 1 < 0.18) nearest[0] = -1
    else if (center.x % 1 > 0.82) nearest[0] = 1
    if (center.y % 1 < 0.18) nearest[1] = -1
    else if (center.y % 1 > 0.82) nearest[1] = 1
    for (const [dx, dy] of [[0, 0], [nearest[0], 0], [0, nearest[1]], nearest]) {
      const x = (Math.floor(center.x) + dx + 2 ** level) % 2 ** level,
        y = Math.floor(center.y) + dy
      const key = level + '/' + x + '/' + y
      if (
        y < 0 ||
        y >= 2 ** level ||
        this.tiles.has(key) ||
        this.pending.has(key) ||
        (this.retry.get(key) ?? 0) > Date.now()
      )
        continue
      this.pending.add(key)
      void this.load(key, this.signal.signal)
    }
  }
  // Reject an old decode even when its transport ignores cancellation. Never
  // remove a pending ID owned by the next world with an identical centre.
  commit(tile: Tile, signal: AbortSignal) {
    if (signal.aborted || signal !== this.signal.signal || this.frozen || this.mode !== 'live') return false
    this.tiles.set(tile.id, tile)
    while (this.tiles.size > 12) this.tiles.delete(this.tiles.keys().next().value!)
    this.fault = false
    this.onChange()
    return true
  }
  async load(id: string, signal: AbortSignal) {
    try {
      const response = await fetch('/api/flight?op=data&source=terrain&tile=' + id, {
        signal: AbortSignal.any([signal, AbortSignal.timeout(12000)]),
      })
      if (!response.ok) throw new Error('No tile')
      const tile = await decode(response, id)
      this.commit(tile, signal)
    } catch {
      if (!signal.aborted) {
        this.fault = true
        this.retry.set(id, Date.now() + 120000)
      }
    } finally {
      if (!signal.aborted) this.pending.delete(id)
    }
  }
}
