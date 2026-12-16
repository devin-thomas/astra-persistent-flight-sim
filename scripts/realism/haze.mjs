// A fixed sliver of the distant treeline above a wet runway. At full
// resolution a single-pixel sky spike is conspicuous as the camera pans.
// This is a spatial outlier test across adjacent angles, not a TAA score.
import { isolated } from './isolate.mjs'
import { PNG } from 'pngjs'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const receipts = []
await isolated(
  'haze',
  async ({ launch, folder }) => {
    for (const api of ['webgl2', 'webgpu']) {
      const { page, end } = await launch(api)
      for (const offset of [-2, -1, 0, 1, 2]) {
        const azimuth = 1.03 + offset * 0.001
        for (const [label, cover] of [
          ['coverage', true],
          ['current', null],
        ]) {
          const buf = Buffer.from(
            await page.evaluate((settings) => window.lab.render(settings), { cover, azimuth }),
            'base64',
          )
          if (offset === 0) writeFileSync(folder + '/' + api + '-' + label + '.png', buf)
          const { data, width, height } = PNG.sync.read(buf)
          assert.equal(width, 1280)
          assert.equal(height, 720)
          let peaking = 0,
            peak = 0
          for (let y = 40; y < 216; y++)
            for (let x = 302; x < 1244; x++) {
              const i = 4 * (y * width + x)
              const contrast =
                data[i] - Math.max(data[i - 4], data[i + 4], data[i - 4 * width], data[i + 4 * width])
              if (contrast >= 24) peaking++
              peak = Math.max(contrast, peak)
            }
          receipts.push({ api, label, azimuth, peaking, peak })
          console.log(api, label, azimuth, peaking, peak)
          if (label === 'current') assert.ok(peak < 24)
        }
      }
      await end()
    }
    writeFileSync(folder + '/evidence.json', JSON.stringify(receipts, null, 2) + '\n')
  },
  1280,
  720,
)
