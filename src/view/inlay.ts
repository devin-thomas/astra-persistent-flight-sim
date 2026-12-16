import { runwayFrame, type WorldDefinition } from '../engine/world.ts'
import type { Patch } from './cells.ts'

// Do not fight for the same depth sample. With a 0.18 m near plane a
// 24-bit depth buffer has ~0.27 m steps at 900 m. The 0.102 m recess under
// the pavement can no longer separate it from grass. Cut the terrain mesh
// once, at tile construction, not with a per-fragment discard or a depth
// bias that could pull the runway through the gear.
export const underlap = 0.24
type Axis = 0 | 1
type Point = [number, number]
type Footprint = { x: number; z: number; width: number; length: number }

// Local +Z runs towards the approach. Share the same dimensions with
// the visible slabs. The shoulders meet the strip, separate from its paint.
export function slabs(config: WorldDefinition) {
  const { width, length } = config.runway
  const span = Math.min(327, length * 0.36)
  const edge = width * 0.5
  const apronStart = Math.min(54, length * 0.12)
  const strip = { x: 0, z: 0, width: width + 2 * 3.625, length }
  const service = { x: -edge - 26, z: span * 0.5 - apronStart, width: 51.87, length: span }
  const terminal = { x: edge + 34, z: -18, width: 41, length: span * 1.84 }
  return { strip, service, terminal, apronStart }
}

/** Subtract an inset runway rectangle from each triangle in runway space.
 * The tiny overlap supports the bevel, including when viewed from the
 * shoulder. Keep all four borders in metres regardless of terrain LOD.
 * No changes to the height sampler, airports, collision or flight tape. */
export function inlay(
  config: WorldDefinition,
  { x, z, edge }: Pick<Patch, 'x' | 'z' | 'edge'>,
  positions: number[],
  index: number[],
  // Share new vertices between the land and sea attribute arrays.
  append: (a: number, b: number, t: number, lip: boolean) => number,
) {
  if (!index.length) return index
  const { strip, service, terminal } = slabs(config)
  const centre = runwayFrame(config, x + edge * 0.5, z + edge * 0.5)
  const reach = edge * Math.SQRT1_2
  const holes = config.kind === 'earth' ? [strip, service, terminal] : [strip, service]
  const nearby = holes.filter(
    (panel) =>
      Math.abs(centre.across - panel.x) <= reach + panel.width * 0.5 &&
      Math.abs(centre.along + panel.z) <= reach + panel.length * 0.5,
  )
  if (!nearby.length) return index
  const local: Point[] = []
  const point = (id: number) => {
    if (!local[id]) {
      const p = runwayFrame(config, x + positions[id * 3], z + positions[id * 3 + 2])
      local[id] = [p.across, p.along]
    }
    return local[id]
  }
  function cutPanel(index: number[], panel: Footprint) {
    const across = panel.width * 0.5 - underlap,
      along = panel.length * 0.5 - underlap
    const west = panel.x - across,
      east = panel.x + across,
      south = -panel.z - along,
      north = -panel.z + along
    const rim = (p: Point) => Math.max(Math.abs(p[0] - panel.x) - across, Math.abs(p[1] + panel.z) - along)
    const planes: [Axis, number][] = [
      [0, west],
      [0, east],
      [1, south],
      [1, north],
    ]
    // Adjacent triangles intersect the same boundary with reversed winding.
    // Reuse the exact vertex, including its interpolated shade and normal.
    const cuts = planes.map(() => new Map<number, number>())
    const result: number[] = []
    const split = (ids: number[], step: number) => {
      if (step === planes.length) {
        // After all four cuts a convex fragment is either inside or outside.
        // Test all vertices, as a corner may belong to several fragments.
        if (ids.some((i) => rim(point(i)) > 1e-7))
          for (let i = 1; i < ids.length - 1; i++) result.push(ids[0], ids[i], ids[i + 1])
        return
      }
      const [axis, limit] = planes[step]
      const left: number[] = [],
        right: number[] = []
      let a = ids.at(-1)!
      for (const b of ids) {
        const p = point(a),
          q = point(b)
        const u = p[axis] - limit,
          v = q[axis] - limit
        if (u * v < 0) {
          const t = u / (u - v)
          const cut: Point = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]
          cut[axis] = limit
          const key = Math.max(a, b) * 1048576 + Math.min(a, b)
          let id = cuts[step].get(key)
          if (id === undefined) {
            id = append(a, b, t, Math.abs(rim(cut)) < 1e-7)
            local[id] = cut
            cuts[step].set(key, id)
          }
          left.push(id)
          right.push(id)
        }
        if (v <= 0) left.push(b)
        if (v >= 0) right.push(b)
        a = b
      }
      if (left.length >= 3) split(left, step + 1)
      if (right.length >= 3) split(right, step + 1)
    }
    for (let i = 0; i < index.length; i += 3) {
      const a = index[i],
        b = index[i + 1],
        c = index[i + 2]
      const p = point(a),
        q = point(b),
        r = point(c)
      // Most triangles in a tile never meet the field. Keep their indices
      // and original ordering, including the contiguous visibility spans.
      if (
        Math.min(p[0], q[0], r[0]) >= east ||
        Math.max(p[0], q[0], r[0]) <= west ||
        Math.min(p[1], q[1], r[1]) >= north ||
        Math.max(p[1], q[1], r[1]) <= south
      )
        result.push(a, b, c)
      else if (rim(p) > 0 || rim(q) > 0 || rim(r) > 0) split([a, b, c], 0)
    }
    return result
  }
  return nearby.reduce(cutPanel, index)
}
