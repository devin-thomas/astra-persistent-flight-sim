import { isolated } from './isolate.mjs'
import { PNG } from 'pngjs'
import { writeFileSync } from 'node:fs'
import { digest } from './harness.mjs'
import assert from 'node:assert/strict'
const pixelData = (encoded) => PNG.sync.read(Buffer.from(encoded, 'base64'))
function meanCentre(encoded, shift = 0) {
  const { data, width, height } = pixelData(encoded)
  const total = [0, 0, 0]
  for (let j = -2; j <= 2; j++)
    for (let i = -2; i <= 2; i++) {
      const k = 4 * ((Math.floor(height * 0.5) + j) * width + Math.floor(width * 0.5 + shift) + i)
      for (let a = 0; a < 3; a++) total[a] += data[k + a] / (255 * 25)
    }
  return total
}
const arg = (name, fallback) =>
  process.argv.find((x) => x.startsWith('--' + name + '='))?.slice(name.length + 3) ?? fallback
const tools = arg('only', '.')
await isolated(
  'meter',
  async ({ launch, browser, folder }) => {
    for (const backend of arg('backend', 'webgl2,webgpu').split(',')) {
      const cross = new Map()
      for (const profile of arg('profile', 'economy,balanced,enhanced,extreme').split(',')) {
        const { page, info, end } = await launch(backend, { profile })
        const prefix = folder + '/' + backend + '-' + profile
        const rows = { suns: [], wedges: [], maps: [] }
        const keep = (name, encoded) => {
          const b = Buffer.from(encoded, 'base64')
          writeFileSync(prefix + '-' + name + '.png', b)
          return digest(b)
        }
        const enabled = (key) => new RegExp(tools).test(key)
        if (enabled('sun'))
          for (const az of [26, 206])
            for (const el of [12, 55])
              for (const alt of [75, 1800]) {
                const o = { az, el, alt, origin: alt > 1000 ? 960 : 0 }
                const { png, errors, ...result } = await page.evaluate((o) => window.lab.sun(o), o)
                assert.deepEqual(errors, [])
                const { data, width } = pixelData(png)
                let X = 0,
                  Y = 0,
                  N = 0,
                  max = 0
                const value = (i) => Math.min(data[i], data[i + 1], data[i + 2])
                for (let i = 0; i < data.length; i += 4) max = Math.max(max, value(i))
                for (let i = 0; i < data.length; i += 4)
                  if (value(i) >= max - 1) {
                    X += ((i / 4) % width) + 0.5
                    Y += Math.floor(i / 4 / width) + 0.5
                    N++
                  }
                const shift = Math.hypot(result.predicted[0] - X / N, result.predicted[1] - Y / N)
                const errorDegrees = (Math.atan(shift / result.minimumFocalPx) * 180) / Math.PI
                const sha = keep('sun-' + [az, el, alt].join('-'), png)
                rows.suns.push({ ...o, ...result, observed: [X / N, Y / N], max, N, errorDegrees, sha })
                console.log(backend, profile, 'sun', az, el, alt, max, N, errorDegrees.toFixed(4))
                assert.ok(N > 0 && max >= 224 && result.angular < 0.5 && errorDegrees < 0.5)
              }
        if (enabled('wedge'))
          for (const y of [50, 1600])
            for (const storm of [0, 0.83]) {
              let previous = 1
              for (const depth of [150, 600, 1600, 3000]) {
                const o = { y, storm, depth }
                const { capture, shift, expected, errors } = await page.evaluate(
                  (o) => window.lab.cards(o),
                  o,
                )
                assert.deepEqual(errors, [])
                const [off, on] = [-shift, shift].map((x) => meanCentre(capture, x))
                const tr = on.map((x, i) => x - off[i]),
                  v = tr.reduce((a, b) => a + b) / 3
                const key = JSON.stringify(o)
                const delta = Math.abs(v - (cross.get(key) ?? v))
                cross.set(key, cross.get(key) ?? v)
                rows.wedges.push({ ...o, off, on, tr, expected, v, delta })
                assert.ok(
                  v < previous && v >= 0 && delta < 0.03 && Math.abs(v - expected) < 0.03,
                  JSON.stringify(rows.wedges.at(-1)),
                )
                previous = v
              }
            }
        if (enabled('sea') && ['economy', 'balanced'].includes(profile)) {
          const plates = [
            { mode: 'beauty' },
            ...info.channels.map((mode) => ({ mode })),
            { mode: 'cover', runway: true, angle: 1.19 },
            { mode: 'foam', x: 479 },
            { mode: 'foam', x: 481 },
            { mode: 'normal', flightTick: 242 },
            { mode: 'normal', flightTick: 240 },
          ]
          let initial, repeat
          for (const [i, o] of plates.entries()) {
            const { png, errors, ...metrics } = await page.evaluate((o) => window.lab.plate(o), o)
            assert.deepEqual(errors, [])
            const { data } = pixelData(png)
            let count = 0,
              min = Infinity,
              max = 0,
              intense = 0
            for (let k = 0; k < data.length; k += 4) {
              const v = data[k] + data[k + 1] + data[k + 2]
              if (v === 0) continue
              count++
              min = Math.min(min, v)
              max = Math.max(max, v)
              if (o.mode === 'whitecaps' && data[k] > 1 && data[k + 1] >= 252) intense++
            }
            const sha = keep(o.mode + '-' + i, png)
            if (o.mode === 'cover')
              assert.ok(
                count >= 30 && min >= 253 && max <= 257,
                'unbounded cover coefficients ' + JSON.stringify([min, max, count]),
              )
            if (o.mode === 'whitecaps') assert.equal(intense, 0, 'offshore foam')
            if (o.mode === 'normal' && (o.flightTick ?? 240) === 240) {
              if (initial) repeat = sha
              else initial = sha
            }
            console.log(backend, profile, i, o.mode, count, min, max)
            rows.maps.push({ input: o, index: i, count, min: count ? min : null, max, sha, ...metrics })
          }
          assert.equal(initial, repeat, 'paused water phase changed after a seek')
          assert.ok(rows.maps.some((x) => x.input.mode === 'foam' && x.count > 0))
        }
        const hardware = await end()
        writeFileSync(prefix + '.json', JSON.stringify({ info, browser, hardware, ...rows }, null, 2) + '\n')
      }
    }
  },
  540,
  304,
)
