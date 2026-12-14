// Fixed ground stripe crossing the same 0.129 pixel/frame trace. Compare
// linear-light values and temporal residual against a 4x per-axis reference.
import { isolated } from './isolate.mjs'
import { PNG } from 'pngjs'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const w = 162,
  h = 116,
  samples = 18
const linear = Array.from({ length: 256 }, (_, n) =>
  n / 255 <= 0.04045 ? n / 255 / 12.92 : ((n / 255 + 0.055) / 1.055) ** 2.4,
)
function read(image, x, y) {
  const scale = image.width / w
  let acc = 0
  for (let i = x * scale; i < (x + 1) * scale; i++)
    for (let j = y * scale; j < (y + 1) * scale; j++) {
      const k = 4 * (j * image.width + i),
        p = image.data
      acc += 0.2126 * linear[p[k]] + 0.7152 * linear[p[k + 1]] + 0.0722 * linear[p[k + 2]]
    }
  return acc / scale ** 2
}
const stats = (values) => {
  values.sort((a, b) => a - b)
  return {
    n: values.length,
    p50: values[Math.ceil(values.length * 0.5) - 1],
    p95: values[Math.ceil(values.length * 0.95) - 1],
    worst: values.at(-1),
  }
}
const fake = () => {
  const GL = WebGL2RenderingContext.prototype,
    real = GL.getInternalformatParameter
  GL.getInternalformatParameter = function (t, format, what) {
    if (format === this.RGBA16F && what === this.SAMPLES) return new Int32Array(0)
    return real.call(this, t, format, what)
  }
}
await isolated(
  'shimmer',
  async ({ launch, folder, browser }) => {
    for (const backend of ['webgl2', 'webgpu']) {
      const rows = []
      let reference
      for (const aa of [
        'reference',
        'msaa',
        'single',
        'fxaa',
        ...(backend === 'webgl2' ? ['missing'] : []),
      ]) {
        const { page, info, end } = await launch(
          backend,
          { aa },
          { width: w, height: h },
          aa === 'missing' ? fake : null,
        )
        const frames = []
        let output
        for (let i = 0; i < samples; i++) {
          const data = await page.evaluate((i) => window.lab.draw(i), i)
          assert.deepEqual(data.failures, [])
          const png = Buffer.from(data.base64, 'base64')
          if (i === 0) writeFileSync(folder + '/' + backend + '-' + aa + '.png', png)
          const image = PNG.sync.read(png)
          assert.equal(image.width, aa === 'reference' ? w * 4 : w)
          assert.ok(read(image, w / 2, h / 2) - read(image, 8, 8) > 0.48)
          frames.push({ image, edges: data.edges })
          output = data.output
        }
        const hardware = await end()
        if (aa === 'reference') reference = frames
        if (aa === 'missing') assert.equal(info.samples, 0)
        if (aa === 'msaa') {
          assert.equal(info.samples, 4)
          assert.ok(hardware.samples.targets.some((t) => t.count === 4))
          assert.ok(hardware.samples.resolves >= samples)
        }
        const light = [],
          residual = [],
          direct = []
        for (let i = 0; i < samples; i++) {
          const a = frames[i],
            b = reference[i]
          assert.deepEqual(a.edges, b.edges)
          for (let y = 5; y < h - 5; y++)
            for (const edge of b.edges[y]) {
              // Register by projected edge and include samples within ±1.5 px.
              for (let x = Math.floor(edge) - 1; x <= Math.floor(edge) + 1; x++) {
                const lum = read(a.image, x, y),
                  ref = read(b.image, x, y)
                light.push(Math.abs(lum - ref))
                if (i === 0) continue
                const dt = lum - read(frames[i - 1].image, x, y),
                  referenceDt = ref - read(reference[i - 1].image, x, y)
                residual.push(Math.abs(dt - referenceDt))
                direct.push(Math.abs(dt))
              }
            }
        }
        const row = {
          info,
          output,
          hardware,
          error: stats(light),
          temporalError: stats(residual),
          temporalContrast: stats(direct),
        }
        console.log(
          backend,
          aa,
          info.samples,
          row.error.p95,
          row.temporalError.p95,
          hardware.samples.resolves,
        )
        rows.push(row)
        writeFileSync(
          folder + '/' + backend + '.json',
          JSON.stringify(
            {
              browser,
              w,
              h,
              samples,
              source:
                '9-unit stripe, 0.197 rad, 0.129 units/frame at 1 px/unit; 4x per axis reference, no MSAA, area filter in linear light; p95 nearest-rank',
              rows,
            },
            null,
            2,
          ),
        )
      }
    }
  },
  w,
  h,
)
