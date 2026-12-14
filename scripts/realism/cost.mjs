import { PNG } from 'pngjs'
import { digest } from './harness.mjs'
import assert from 'node:assert/strict'
import { isolated } from './isolate.mjs'
import { writeFileSync } from 'node:fs'
const arg = (k, v) => process.argv.find((s) => s.startsWith('--' + k + '='))?.split('=')[1] ?? v
const n = Number(arg('count', 9)),
  tag = arg('tag', 'cost')
await isolated(
  'cost',
  async ({ launch, folder, browser }) => {
    for (const backend of arg('backend', 'webgl2').split(','))
      for (const quality of arg('quality', 'balanced').split(',')) {
        for (const variant of arg('variant', 'msaa,single,fxaa,basic').split(',')) {
          const { page, info, end } = await launch(backend, {
            quality,
            aa: variant === 'basic' ? 'msaa' : variant,
            basic: variant === 'basic',
          })
          const prefix = [folder + '/' + tag, backend, quality, variant].join('-')
          const results = []
          const split = [
            'full',
            'freeze',
            'shadow',
            'full-repeat',
            'rock',
            'sea',
            'surfaces',
            'atmosphere',
            'bulksky',
            'full-repeat',
          ]
          const stages = process.argv.includes('--split')
            ? split
            : variant === 'msaa' && !process.argv.includes('--quick')
              ? [
                  'full',
                  'shadow',
                  'sea',
                  'rock',
                  'air',
                  'sky',
                  'plane',
                  'trees',
                  'airport',
                  'bare',
                  'full-repeat',
                ]
              : ['full']
          for (const name of stages) {
            const { image, ...row } = await page.evaluate(
              ([name, n]) => window.lab.timings(name, n),
              [name, n],
            )
            if (image) {
              const png = Buffer.from(image, 'base64')
              const { width, height, data } = PNG.sync.read(png)
              const rgb = new Set()
              for (let i = 0; i < data.length; i += 16)
                if (data[i + 3] > 240) rgb.add((data[i] << 16) | (data[i + 1] << 8) | data[i + 2])
              assert.ok(rgb.size > 100, 'Blank, transparent or uniform framebuffer')
              row.frame = { width, height, opaqueStride4: rgb.size }
              row.imageHash = digest(png)
              if (name === 'full') writeFileSync(prefix + '.png', png)
              else if (process.argv.includes('--split'))
                assert.equal(row.imageHash, results[0].imageHash, name + ' changed the fixed frame')
            }
            const sorted = row.rows.map((r) => r.total).sort((a, b) => a - b)
            row.median = sorted[Math.floor(sorted.length / 2)]
            console.log(
              backend,
              quality,
              variant,
              name,
              Math.round(row.median),
              row.rows[0].calls,
              row.rows[0].tri,
            )
            results.push(row)
          }
          writeFileSync(
            prefix + '.json',
            JSON.stringify({ info, results, browser, hardware: await end() }, null, 2),
          )
        }
      }
  },
  Number(arg('width', 760)),
  Number(arg('height', 480)),
)
