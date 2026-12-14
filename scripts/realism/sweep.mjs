// Compare registered moving features, not unrelated pixels at the same screen
// coordinates. No user video or capture uploads: inputs are the local study's
// raw PNGs and per-frame transform records.
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { PNG } from 'pngjs'
import { digest } from './harness.mjs'
import assert from 'node:assert/strict'

const root = '.test-output/realism/lenses'
const modes = ['opaque-msaa', 'native', 'mrt', 'traa', 'taau', 'motion']
const gamma = Float64Array.from({ length: 256 }, (_, i) => {
  const c = i / 255
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
})
function image(name, proof, w, h) {
  const bits = readFileSync(join(root, name + '.png'))
  assert.equal(digest(bits), proof.sha)
  const { width, height, data } = PNG.sync.read(bits)
  const scale = width / w
  assert.ok([1, 4].includes(scale) && height / h === scale)
  const result = new Float64Array(w * h)
  for (let y = 0, p = 0; y < height; y++)
    for (let x = 0; x < width; x++, p += 4) {
      result[Math.floor(y / scale) * w + Math.floor(x / scale)] +=
        (0.2126 * gamma[data[p]] + 0.7152 * gamma[data[p + 1]] + 0.0722 * gamma[data[p + 2]]) / scale ** 2
    }
  return (x, y) => {
    const i = Math.floor(x),
      j = Math.floor(y)
    assert.ok(i >= 0 && j >= 0 && i + 1 < w && j + 1 < h)
    const u = x - i,
      v = y - j,
      k = j * w + i
    return (
      (1 - v) * ((1 - u) * result[k] + u * result[k + 1]) +
      v * ((1 - u) * result[k + w] + u * result[k + w + 1])
    )
  }
}
const describe = (values) => {
  if (!values.length) return { n: 0 }
  const sorted = values.toSorted((a, b) => a - b)
  return {
    n: values.length,
    median: sorted[Math.ceil(values.length * 0.5) - 1],
    p95: sorted[Math.ceil(values.length * 0.95) - 1],
    worst: sorted.at(-1),
  }
}
const summary = []
for (const api of ['webgl2', 'webgpu']) {
  const prefix = api + '-sweep-'
  const read = (mode) => JSON.parse(readFileSync(join(root, prefix + mode + '.json')))
  const ref = read('reference')
  assert.ok(ref.ok)
  const w = ref.width,
    h = (w * 9) / 16
  assert.deepEqual(ref.info.dim, [4 * w, 4 * h])
  const planes = ref.frames.map((f) => image(prefix + 'reference-' + f.j, f.plate, w, h))
  for (const mode of modes) {
    const candidate = read(mode)
    if (!candidate.ok) {
      summary.push({ api, mode, failure: candidate.failure })
      continue
    }
    assert.equal(candidate.n, ref.n)
    assert.deepEqual(candidate.info.dim, [w, h])
    assert.equal(candidate.frames.length, ref.frames.length)
    const errors = [],
      residual = [],
      afterCut = [],
      below = [],
      rejected = { crop: 0, flatOrOccluded: 0, saturated: 0, changed: 0 }
    let previous = new Map()
    for (const [index, frame] of candidate.frames.entries()) {
      const truth = ref.frames[index],
        proxy = image(prefix + mode + '-' + index, frame.plate, w, h)
      const high = planes[index]
      for (const key of ['tick', 'cut', 'state', 'pose', 'referenceEdge'])
        assert.deepEqual(frame[key], truth[key], key)
      const mask = new Map()
      if (frame.cut) previous.clear()
      for (const [side, j, px, py] of frame.referenceEdge) {
        const cx = px * w - 0.5,
          cy = py * h - 0.5
        if (cx < 3 || cy < 3 || cx >= w - 4 || cy >= h - 4) {
          rejected.crop++
          continue
        }
        const around = [high(cx - 1, cy), high(cx + 1, cy), high(cx, cy - 1), high(cx, cy + 1)]
        if (Math.max(...around) - Math.min(...around) < 0.035) {
          rejected.flatOrOccluded++
          continue
        }
        for (const dx of [-1, 0, 1])
          for (const dy of [-1, 0, 1]) {
            const v = high(cx + dx, cy + dy)
            if (v > 0.94) {
              rejected.saturated++
              continue
            }
            const key = [side, j, dx, dy].join(':'),
              d = proxy(cx + dx, cy + dy) - v
            const old = previous.get(key)
            if (index >= candidate.n) afterCut.push(Math.abs(d))
            else if (index < 2) below.push(Math.abs(d))
            else errors.push(Math.abs(d))
            if (old && index >= 2 && index < candidate.n) {
              if (Math.abs(old.v - v) < 0.075) residual.push(Math.abs(old.d - d))
              else rejected.changed++
            }
            mask.set(key, { v, d })
          }
      }
      previous = mask
    }
    summary.push({
      api,
      mode,
      frameCount: candidate.n,
      absolute: describe(errors),
      temporal: describe(residual),
      cold: describe(below),
      cut: describe(afterCut),
      rejected,
    })
  }
}
const result = {
  unit: 'Linearised sRGB luminance, 0 to 1. Reference is a 4x per-axis, box-integrated display render; not radiometric ground truth.',
  method:
    'Forty Kestrel wing leading-edge stations are projected before jitter, and sampled on a 3x3 bilinear stencil. Compare against the same station and offset in the reference. The absolute score excludes the first two and the cold cut plus its successor. Temporal residual measures absolute change in signed error at the reprojected point. Treat samples as correlated, not independent trials. Reject edges outside crop, with under .035 local reference range, saturated above .94, or changing by at least .075 in the reference for temporal metrics. This is a visibility proxy, not a perfect geometric occlusion mask. The flight hides transparency, labels and particles. No live history has passed.',
  summary,
}
writeFileSync(join(root, 'sweep.json'), JSON.stringify(result, null, 2) + '\n')
for (const q of summary)
  console.log(q.api, q.mode, q.absolute?.p95, q.temporal?.p95, q.cut?.p95, q.failure ?? '')
