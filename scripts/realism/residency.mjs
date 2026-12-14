import { isolated } from './isolate.mjs'
import assert from 'node:assert/strict'
import { writeFileSync, readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
const arg = (k, v) => process.argv.find((s) => s.startsWith('--' + k + '='))?.split('=')[1] ?? v
const tag = arg('tag', 'current'),
  cycles = +arg('cycles', 10)
const sha = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
await isolated(
  'residency',
  async ({ folder, launch, browser }) => {
    for (const backend of arg('backend', 'webgl2,webgpu').split(',')) {
      const name = folder + '/' + tag + '-' + backend + '.json'
      const { page, info, end } = await launch(backend)
      const rows = [],
        anomalies = []
      const report = { info, browser, sha, cycles, rows, anomalies }
      for (let i = 0; i < cycles * 12; i++) {
        const row = await page.evaluate((i) => window.lab.visit(i), i)
        assert.deepEqual(row.losses, [])
        if (i >= 12) {
          const prior = rows[i - 12]
          for (const key of ['bytes', 'materials', 'meshes', 'textures', 'geometries'])
            if (row[key] !== prior[key]) anomalies.push([i, key, prior[key], row[key]])
          for (const key of [
            'geometries',
            'textures',
            'renderTargets',
            'uniformBuffers',
            'attributes',
            'indexAttributes',
            'programs',
          ]) {
            if (row.renderer[key] > prior.renderer[key])
              anomalies.push([i, 'renderer:' + key, prior.renderer[key], row.renderer[key]])
          }
          delete row.targets
        }
        rows.push(row)
        if (i % 12 === 11) {
          console.log(
            backend,
            i + 1,
            'swaps',
            'resident',
            row.bytes,
            'tracked',
            row.renderer.total,
            'changes',
            anomalies.length,
          )
          writeFileSync(name, JSON.stringify(report))
        }
      }
      report.hardware = await end()
      writeFileSync(name, JSON.stringify(report))
      if (anomalies.length) console.log('inspect', anomalies.slice(0, 10))
    }
  },
  640,
  360,
)
