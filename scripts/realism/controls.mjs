import { isolated } from './isolate.mjs'
import { writeFileSync } from 'node:fs'
import { digest } from './harness.mjs'
import assert from 'node:assert/strict'
const arg = (k, v) => process.argv.find((s) => s.startsWith('--' + k + '='))?.slice(k.length + 3) ?? v
const profile = arg('profile', 'balanced'),
  only = new RegExp(arg('only', '.'))
const jobs = [
  ...['prop', 'glider', 'jet', 'halo'].flatMap((aircraft) =>
    [
      { pose: [Math.PI / 2, -0.064, 9, 33] },
      { pose: [-Math.PI / 2, 0, 10, 33] },
      { pose: [1.295, -0.11, 9, 29], sun: [168, 9] },
      { pose: [0.36, 0.085, 22, 58], peer: true },
    ].map((o, i) => ({ kind: 'park', aircraft, id: 'foot-' + aircraft + '-' + i, ...o })),
  ),
  ...[0.0, 1].map((wet) => ({
    kind: 'weather',
    id: 'weather-' + wet,
    wet,
    overcast: wet * 0.89,
    pose: [0.675, 0.155, 17, 42],
  })),
  ...[
    { id: 'key', sun: [26, 22] },
    { id: 'noon', sun: [164, 71] },
    { id: 'diffuse', sun: [164, 71], overcast: 0.915 },
    { id: 'shadowless', key: false },
  ].map((o) => ({ kind: 'air', tick: 242, pose: [-0.606, 0.236, 20, 42], ...o })),
  ...[4640, 4648, 4650, 4651, 4653, 4658, 4662, 4672, 4680, 4708].map((tick) => ({
    kind: 'hop',
    tick,
    id: 'impact-' + tick,
    pose: [1.57, 0.03, 9, 32],
    face: 'wheel',
  })),
  ...[false, true].flatMap((lightOnly) =>
    Array.from({ length: 8 }, (_, i) => ({
      id: 'helix-' + Number(lightOnly) + '-' + i,
      kind: 'park',
      lightOnly,
      wet: 0.84,
      apron: true,
      pose: [(2 * Math.PI * i) / 8, 0.081 + i * 0.077, 14.3, 46],
    })),
  ),
  ...[
    { id: 'channels', face: 'normals' },
    { id: 'full' },
    { id: 'mip', lowMap: true },
    { id: 'missing', lowMap: 'missing' },
    { id: 'late' },
  ].map((o) => ({
    kind: 'park',
    apron: true,
    lightOnly: true,
    wet: 0.84,
    pose: [-0.55, 0.41, 10, 37],
    ...o,
  })),
].filter((x) => only.test(x.id))
await isolated(
  'controls',
  async ({ launch, folder, browser }) => {
    for (const backend of arg('backend', 'webgl2,webgpu').split(',')) {
      const { page, info, end } = await launch(backend, { profile })
      const readings = []
      const target = folder + '/' + backend + '-' + profile
      assert.ok(jobs.length)
      for (const job of jobs) {
        const { reading, state, image } = await page.evaluate((o) => window.lab.shot(o), job)
        const file = Buffer.from(image, 'base64')
        const row = { ...reading, stateHash: digest(state), imageHash: digest(file) }
        assert.equal(reading.tick, job.tick ?? 0)
        assert.ok(file.length > 3000)
        assert.ok(row.sky.every((x, k) => Math.abs(x - row.slope[k]) < 1e-6))
        const gap = (values) => Math.max(...values.map((r) => Math.abs(r.clearance)))
        if (job.kind === 'park') assert.ok(gap(row.tires) < 0.001, JSON.stringify(row.tires))
        if (job.peer) assert.ok(gap(row.peerTires) < 0.001, JSON.stringify(row.peerTires))
        if (job.id === 'late' && readings.find((r) => r.id === 'full'))
          assert.equal(row.imageHash, readings.find((r) => r.id === 'full').imageHash)
        readings.push(row)
        writeFileSync(target + '-' + job.id + '.png', file)
        console.log(
          backend,
          row.id,
          row.imageHash.slice(0, 8),
          row.stroke.toFixed(4),
          row.tires[1].clearance.toFixed(4),
        )
      }
      const lighting = readings.filter((x) => ['key', 'noon', 'diffuse', 'shadowless'].includes(x.id))
      if (lighting.length > 1) {
        assert.equal(new Set(lighting.map((x) => x.stateHash)).size, 1)
        assert.equal(new Set(lighting.map((x) => x.imageHash)).size, lighting.length)
      }
      const result = { browser, info, jobs, readings, hardware: await end() }
      writeFileSync(target + '.json', JSON.stringify(result, null, 2) + '\n')
    }
  },
  960,
  540,
)
