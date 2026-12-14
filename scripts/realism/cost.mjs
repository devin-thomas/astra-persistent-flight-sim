import { isolated } from './isolate.mjs'
import { writeFileSync } from 'node:fs'
const arg = (k, v) => process.argv.find((s) => s.startsWith('--' + k + '='))?.split('=')[1] ?? v
const n = Number(arg('count', 9)),
  tag = arg('tag', 'cost')
await isolated('cost', async ({ launch, folder, browser }) => {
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
        for (const name of variant === 'msaa' && !process.argv.includes('--quick')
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
          : ['full']) {
          const { image, ...row } = await page.evaluate(([name, n]) => window.lab.timings(name, n), [name, n])
          if (image) writeFileSync(prefix + '.png', Buffer.from(image, 'base64'))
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
})
