import { random, clamp } from '../engine/random.ts'
import { noise, runwayFrame, type World } from '../engine/world.ts'
import type { Density } from './scenery.ts'

// A feature's identity is independent of camera, profile, enumeration order and
// random consumption by any other feature. Signed cells, absolute metres.
export const CELL = 480
export const scatterVersion = 1
function avalanche(n: number) {
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d)
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b)
  return (n ^ (n >>> 16)) >>> 0
}
export function siteSeed(seed: number, i: number, j: number, kind: number, ordinal: number) {
  let h = avalanche(seed ^ 0x63115e8d ^ scatterVersion)
  for (const n of [i, j, kind, ordinal]) h = avalanche(h ^ Math.imul(n, 0x9e3779b1))
  return h
}
export type Site = {
  id: string
  x: number
  y: number
  z: number
  r: number
  h: number
  shade: number
  angle: number
}
export function forestCell(w: World, i: number, j: number, quality: Density) {
  const sites: Site[] = []
  const cfg = w.config
  const count = Math.min(176, Math.ceil(quality.trees / 95))
  const coverage = cfg.kind === 'earth' ? 0.42 : 0.71
  for (let n = 0; n < count; n++) {
    const rng = random(siteSeed(cfg.seed, i, j, 1, n))
    const x = (i + rng()) * CELL,
      z = (j + rng()) * CELL
    const { across, along } = runwayFrame(cfg, x, z)
    if (Math.abs(across) < 125 && Math.abs(along) < cfg.runway.length * 0.5 + 260) continue
    const grove = noise(x / 365, z / 365, cfg.seed + 143)
    if (rng() > coverage + (grove - 0.55) * 1.6) continue
    const y = w.raw(x, z)
    if (y < 3 || y - cfg.elevation > 398 + grove * 122) continue
    const rise = Math.hypot(w.raw(x + 9, z) - y, w.raw(x, z + 9) - y)
    if (rise > 7.6) continue
    const t = 0.5 + rng() * 0.5
    const h = (cfg.kind === 'earth' ? 15 : 26) * t * clamp(0.8 + grove * 0.43, 0.63, 1.1)
    const r = h * (cfg.kind === 'earth' ? 0.34 : 0.142) * (1 + rng() * 0.45)
    sites.push({
      id: [scatterVersion, cfg.seed, i, j, 1, n].join(':'),
      x,
      y,
      z,
      r,
      h,
      shade: rng(),
      angle: Math.PI * 2 * rng(),
    })
  }
  return sites
}
export function treeSites(w: World, quality: Density, x: number, z: number, radius = 3840) {
  const out: Site[] = []
  for (let j = Math.floor((z - radius) / CELL); j < Math.ceil((z + radius) / CELL); j++)
    for (let i = Math.floor((x - radius) / CELL); i < Math.ceil((x + radius) / CELL); i++) {
      for (const s of forestCell(w, i, j, quality))
        if (Math.abs(s.x - x) < radius && Math.abs(s.z - z) < radius) out.push(s)
    }
  return out
}
export type Patch = { x: number; z: number; edge: number; steps: number; outer: boolean; key: string }
export function patches(x: number, z: number, d: Density) {
  const list: Patch[] = []
  const centreX = 1920 * Math.round(x / 1920),
    centreZ = 1920 * Math.round(z / 1920)
  const inner = d.resolution > 240 ? 64 : d.resolution > 160 ? 56 : d.resolution > 90 ? 36 : 24
  const rings = d.resolution > 160 ? 3 : 2
  for (let level = 0; level < rings; level++) {
    const edge = 1920 * 2 ** level
    const steps = level === 0 ? inner : level === 1 ? inner / 2 : inner / 4
    for (let j = -2; j < 2; j++)
      for (let i = -2; i < 2; i++) {
        if (level > 0 && (i === -1 || i === 0) && (j === -1 || j === 0)) continue
        const x = centreX + i * edge,
          z = centreZ + j * edge,
          outer = level < rings - 1
        const border = (i === -2 ? 1 : i === 1 ? 2 : 0) + (j === -2 ? 4 : j === 1 ? 8 : 0)
        list.push({ x, z, edge, steps, outer, key: [x, z, edge, steps, outer ? border : 0].join(':') })
      }
  }
  return { list, centreX, centreZ, limit: 1920 * 2 ** rings }
}
