import { isolated } from './isolate.mjs'
import { writeFileSync } from 'node:fs'
import { digest } from './harness.mjs'
import assert from 'node:assert/strict'
const cases = [
  { id: 'previous', ratio: 0 },
  { id: 'between' },
  { id: 'shift', rear: true },
  { id: 'newest', ratio: 1, rear: true },
  { id: 'clean', mode: 'director' },
  { id: 'late', reverse: true },
  { id: 'distant', epoch: 'far' },
  { id: 'rejoined', epoch: 'new' },
  { id: 'reconstructed', epoch: 'new', rebuild: true },
  { id: 'absent', missing: true },
]
const near = (n, m) => assert.ok(Math.abs(n - m) < 1e-6, [n, m].join(' vs '))
await isolated(
  'traffic',
  async ({ launch, browser, folder }) => {
    for (const backend of ['webgl2', 'webgpu'])
      for (const profile of ['economy', 'balanced']) {
        const { page, end, info } = await launch(backend, { profile })
        const rows = []
        for (const o of cases) {
          const { image, ...r } = await page.evaluate((o) => window.lab.step(o), o)
          assert.equal(r.peers, r.displays)
          assert.equal(r.displays, o.missing ? 0 : 1)
          assert.equal(r.origin, o.rear ? 960 : 0)
          assert.deepEqual(r.losses, [])
          assert.deepEqual(r.ghost, { x: 463, z: -49, label: o.mode !== 'director' })
          if (!o.missing) {
            const t = o.reverse ? 0 : (o.ratio ?? 0.5)
            const x = o.epoch === 'new' ? 492 : o.epoch === 'far' ? 496 : 488 + 8 * t
            near(r.pose.worldX, x)
            near(r.pose.x, x)
            near(r.pose.altitude, 813)
            near(r.pose.heading, o.epoch === 'new' ? 0.12 : o.epoch === 'far' ? 0.08 : -0.08 + 0.16 * t)
            near(r.pose.bank, o.epoch === 'new' ? 0.1 : o.epoch === 'far' ? 0.3 : -0.2 + 0.5 * t)
            assert.equal(r.pose.z, o.epoch === 'far' ? -1600 : -44)
            assert.equal(r.pose.label, o.mode !== 'director')
            assert.equal(r.pose.far, o.epoch === 'far')
            assert.notEqual(r.pose.far, r.pose.close)
          } else {
            assert.ok(r.removed >= 4)
            assert.ok(r.markerRetirements >= 4)
          }
          const bytes = Buffer.from(image, 'base64')
          writeFileSync(folder + '/' + backend + '-' + profile + '-' + o.id + '.png', bytes)
          rows.push({ ...r, imageHash: digest(bytes) })
        }
        const hardware = await end()
        console.log(backend, profile, rows.length, rows.at(-1).removed, rows.at(-1).markerRetirements)
        writeFileSync(
          folder + '/' + backend + '-' + profile + '.json',
          JSON.stringify({ browser, info, rows, hardware }, null, 2) + '\n',
        )
      }
  },
  960,
  540,
)
