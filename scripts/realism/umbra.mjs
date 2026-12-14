import { isolated } from './isolate.mjs'
import { PNG } from 'pngjs'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { digest } from './harness.mjs'
const arg = (k, v) => process.argv.find((x) => x.startsWith('--' + k + '='))?.slice(k.length + 3) ?? v
await isolated(
  'umbra',
  async ({ launch, folder, browser }) => {
    for (const backend of arg('backend', 'webgl2,webgpu').split(','))
      for (const profile of arg('profile', 'economy,balanced,enhanced,extreme').split(',')) {
        const { page, info, end } = await launch(backend, { profile })
        const file = folder + '/' + backend + '-' + profile
        const rows = []
        for (const origin of [0, 960])
          for (const [azimuth, elevation, height, slope] of [
            [26, 12, 7, 0],
            [206, 12, 7, 0],
            [26, 55, 91, 0],
            [26, 55, 92, 0],
            [26, 55, 93, 0],
            [206, 55, 92, -0.083],
            [26, 55, 92, 0.083],
          ]) {
            const o = { azimuth, elevation, height, slope, origin }
            const { dark, clear, failures, ...facts } = await page.evaluate((o) => window.lab.cast(o), o)
            assert.deepEqual(failures, [])
            const [a, b] = [dark, clear].map((p) => Buffer.from(p, 'base64'))
            const { width, height: h, data } = PNG.sync.read(a)
            const lit = PNG.sync.read(b).data
            let weight = 0,
              X = 0,
              Y = 0,
              max = 0
            for (let i = 0; i < data.length; i += 4) {
              const w = Math.max(0, lit[i] - data[i])
              const x = ((i / 4) % width) + 0.5 - width * 0.5,
                z = Math.floor(i / 4 / width) + 0.5 - h * 0.5
              X += x * w
              Y += z * w
              weight += w
              max = Math.max(max, w)
            }
            const discrepancy = Math.hypot(X / weight, Y / weight) * facts.metresPerPixel
            const limit = facts.texel + facts.normalBias + Math.abs(facts.depthBias) * 384.5
            // The footprint is measured in light space. A low sun projects
            // one light texel over several ground texels. Do not inflate
            // the tolerance along a perpendicular direction. Transform
            // the measured receiver displacement back into the light plane.
            const x = (X * facts.metresPerPixel) / weight,
              z = (Y * facts.metresPerPixel) / weight,
              y = slope * x
            const [a0, b0, c0] = facts.sunlight
            const axial = a0 * x + b0 * y + c0 * z
            const projected = Math.hypot(x - axial * a0, y - axial * b0, z - axial * c0)
            const pass = projected <= limit && weight > 0 && max > 5
            if (!pass || rows.length === 0 || rows.length === 3)
              writeFileSync(file + '-' + rows.length + '.png', a)
            rows.push({
              o,
              ...facts,
              weight,
              max,
              discrepancy,
              projected,
              unprojectedExceeded: discrepancy > limit,
              limit,
              pass,
              shadow: digest(a),
              unshadowed: digest(b),
            })
          }
        const hardware = await end()
        writeFileSync(file + '.json', JSON.stringify({ browser, hardware, info, rows }, null, 2) + '\n')
        console.log(
          backend,
          profile,
          rows.length,
          rows.filter((r) => !r.pass).length,
          'failures;',
          Math.max(...rows.map((r) => r.discrepancy)),
          'm',
        )
        for (const r of rows) assert.ok(r.pass, JSON.stringify([r.o, r.max, r.discrepancy, r.limit]))
      }
  },
  448,
  252,
)
