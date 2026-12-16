import test from 'node:test'
import assert from 'node:assert/strict'
import { runwayFrame, sound, dream } from '../src/engine/world.ts'
import { runways, worldAt } from '../src/providers/airports.ts'
import { inlay, slabs, underlap } from '../src/view/inlay.ts'

test('the ground gives up the asphalt footprint, not a depth tie or a hole beyond the edge', () => {
  const strips = [
    sound,
    dream,
    ...runways.map(([id]) => worldAt(id)),
    ...[0, 45, 90, 180, 222, 317, 359].flatMap((bearing) =>
      [15, 110].map((width) => ({
        ...sound,
        runway: { ...sound.runway, width, length: width === 15 ? 5700 : 550, bearing },
      })),
    ),
  ]
  for (const config of strips) {
    const { strip, service, terminal } = slabs(config)
    const panels = config.kind === 'earth' ? [strip, service, terminal] : [strip, service]
    const half = 3840
    // One pair of triangles enclosing the ENTIRE field (no interior sample)
    // and a finer field with the runway crossing both world tile borders.
    for (const n of [1, 12, 96]) {
      const pos: number[] = [],
        index: number[] = []
      for (let j = 0; j <= n; j++)
        for (let i = 0; i <= n; i++) {
          pos.push((i * 2 * half) / n, config.elevation - 0.09, (j * 2 * half) / n)
          const k = j * (n + 1) + i
          if (i < n && j < n) index.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2)
        }
      const tri = inlay(config, { x: -half, z: -half, edge: half * 2 }, pos, index, (a, b, t, lip) => {
        const id = pos.length / 3
        for (let lane = 0; lane < 3; lane++)
          pos.push(lip && lane === 1 ? config.elevation : pos[a * 3 + lane] * (1 - t) + pos[b * 3 + lane] * t)
        return id
      })
      const worldPoints = Array.from({ length: pos.length / 3 }, (_, i) =>
        runwayFrame(config, pos[3 * i] - half, pos[3 * i + 2] - half),
      )
      let area = 0
      for (let i = 0; i < tri.length; i += 3) {
        const a = worldPoints[tri[i]],
          b = worldPoints[tri[i + 1]],
          c = worldPoints[tri[i + 2]]
        const signed =
          ((b.across - a.across) * (c.along - a.along) - (b.along - a.along) * (c.across - a.across)) / 2
        assert.ok(signed >= -1e-8, 'winding inverted')
        area += signed
        for (const p of panels) {
          const width = p.width / 2 - underlap - 1e-6,
            length = p.length / 2 - underlap - 1e-6
          assert.ok(
            Math.min(a.across, b.across, c.across) >= p.x + width ||
              Math.max(a.across, b.across, c.across) <= p.x - width ||
              Math.min(a.along, b.along, c.along) >= -p.z + length ||
              Math.max(a.along, b.along, c.along) <= -p.z - length,
            config.runway.name + ' soil inside pavement',
          )
        }
      }
      // Service lane overlaps the shoulder. Subtract it once, not twice.
      const margin = 2 * underlap
      const total = panels.reduce((sum, p) => sum + (p.width - margin) * (p.length - margin), 0)
      const overlap = (service.x + service.width / 2 + strip.width / 2 - margin) * (service.length - margin)
      assert.ok(
        Math.abs(4 * half * half - area - (total - overlap)) < 1e-4,
        `${config.runway.name} area error`,
      )
    }
  }
})
test('a distant terrain tile keeps its index stream and adds no vertices', () => {
  const indices = [0, 1, 2]
  assert.equal(
    inlay(sound, { x: 1920, z: -1920, edge: 1920 }, [], indices, () => {
      throw Error('unexpected cut')
    }),
    indices,
  )
})
