// FLT-068 near-bank viability. Integrate the production weather field on a
// spatial grid using the identical solar projection, wind sign, origin and
// period as the renderer. This does not masquerade as a shader benchmark.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { PNG } from 'pngjs'
import { bankBytes, bankBase, cloudCoordinate, weatherPhase, coverAt } from '../../src/view/weather.ts'
import { sunVector } from '../../src/view/optics.ts'
import { smooth } from '../../src/engine/random.ts'
import { digest } from './harness.mjs'
const root = '.test-output/realism/nearbank'
mkdirSync(root, { recursive: true })
const seed = 1773,
  phase = weatherPhase(seed),
  floor = bankBase(19),
  sun = sunVector(26, 12),
  wind = [5.8, 2.3]
const W = 120,
  H = 68,
  maxDistance = 3500,
  ceiling = floor + 540
const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
const hash = (x, y, i) =>
  ((Math.imul(x + 8743119, y + 344471) ^ Math.imul(162701 + i, x + 584719381)) >>> 0) / 4294967296
const p95 = (arr) => [...arr].sort((a, b) => a - b)[Math.ceil(0.95 * arr.length) - 1]
const rows = []
const mean = (x) => x.reduce((a, b) => a + b) / x.length
const image = (planes, key) => {
  const pic = new PNG({ width: W * planes.length, height: H })
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W * planes.length; i++) {
      const p = planes[Math.floor(i / W)][j * W + (i % W)]
      const c = clamp(Math.round(255 * p), 0, 255)
      const k = (j * pic.width + i) * 4
      pic.data[k] = pic.data[k + 1] = pic.data[k + 2] = c
      pic.data[k + 3] = 255
    }
  const png = PNG.sync.write(pic)
  writeFileSync(root + '/' + key + '.png', png)
  return digest(png)
}
function integrate(view, budget, noise, beam = false) {
  const eyeHeight = floor + view.offset
  const out = new Float32Array(W * H)
  const steps = []
  let blocked = 0,
    terminated = 0,
    shaded = 0,
    skipped = 0
  const c = Math.cos(view.roll),
    s = Math.sin(view.roll)
  const t0 = performance.now()
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const sx = (i + 0.5 - W * 0.5) / W,
        sy = (H * 0.5 - j - 0.5) / W
      const px = sx * c - sy * s,
        py = sy * c + sx * s
      const norm = Math.sqrt(1 + px * px + py * py)
      const dx = px / norm,
        dy = py / norm,
        dz = -1 / norm
      const at = j * W + i
      const wing = j > H * 0.61 && j < H * 0.66 && i > W * 0.1 && i < W * 0.88
      // Explicit foreground occluder stands in for the forward wing.
      const depth = wing ? 11 : maxDistance
      let start = 0,
        end = depth
      if (Math.abs(dy) < 1e-6) {
        if (eyeHeight < floor || eyeHeight > ceiling) end = 0
      } else {
        const a = (floor - eyeHeight) / dy,
          b = (ceiling - eyeHeight) / dy
        start = Math.max(0, Math.min(a, b))
        end = Math.min(depth, Math.max(a, b))
      }
      if (end <= start) {
        skipped++
        steps.push(0)
        continue
      }
      const n = Math.min(budget, Math.max(2, Math.ceil((end - start) / 7)))
      const ds = (end - start) / n
      const jitter = noise ? hash(i, j, view.frame) : 0.5
      let through = 1,
        lamp = 0,
        taken = 0
      for (let k = 0; k < n; k++) {
        const d = start + (k + jitter) * ds
        assert.ok(d < depth + 1e-6)
        const x = view.x + d * dx,
          y = eyeHeight + d * dy,
          z = view.z + d * dz
        const column = coverAt(x - phase.x - wind[0] * view.time, z - phase.y + wind[1] * view.time, 0.31)
        const shoulder = column * 414 + 72
        const edge = smooth(0, 68, y - floor) * (1 - smooth(shoulder - 152, shoulder, y - floor))
        const sigma = 0.0063 * column * edge
        const a = 1 - Math.exp(-sigma * ds)
        if (beam && a > 0) {
          const projection = cloudCoordinate(x, y, z, sun, floor, phase, view.time, ...wind)
          const obstruction = coverAt(projection.east, projection.south, 0.31)
          lamp += through * a * (1 - obstruction * projection.weight)
        }
        taken++
        through *= 1 - a
        if (through < 0.006 && budget < 128) {
          terminated++
          break
        }
      }
      if (wing) {
        blocked++
        assert.ok(through >= Math.exp(-0.0063 * 11) - 1e-6)
      }
      if (through < 0.992) shaded++
      out[at] = beam ? lamp : through
      steps.push(taken)
    }
  return {
    pixels: W * H,
    through: out,
    blocked,
    terminated,
    skipped,
    shaded,
    sampleSum: steps.reduce((a, b) => a + b),
    meanSteps: mean(steps),
    maximum: Math.max(...steps),
    p95Steps: p95(steps),
    cpuMs: performance.now() - t0,
  }
}
const compare = (x, y) => {
  const error = Array.from(x, (v, i) => Math.abs(v - y[i]))
  return { mean: mean(error), p95: p95(error), maximum: Math.max(...error) }
}
const reset = new Set(['initial', 'cut', 'device-loss', 'frozen', 'reduced', 'fast-bank', 'jump'])
const offsets = [-40, 40, 72, 145, 175, 175, 175, 175, 175, 205, 322, 525, 585]
let previous
const clock = []
for (const [frame, offset] of offsets.entries()) {
  const reason = [
    'initial',
    'enter',
    'translate',
    'fast-bank',
    'jump',
    'cut',
    'frozen',
    'device-loss',
    'reduced',
    'bank',
    'exit',
    'edge',
    'above',
  ][frame]
  const freeze = offset === 175
  const view = {
    offset,
    x: freeze ? 505 : 505 + frame * 80,
    z: 2380 - frame * 27,
    roll: reason === 'fast-bank' ? 1.3 : 0,
    frame,
    time: frame / 60,
  }
  if (freeze) {
    view.time = 3
    view.z = 1980
  }
  const reference = integrate(view, 384, false)
  const two = integrate(view, 2, false)
  const { through, ...info } = integrate(view, 24, false)
  const small = integrate(view, 24, true)
  const beam = integrate(view, 24, false, true)
  const eligible =
    !reset.has(reason) &&
    previous &&
    previous.view.roll === view.roll &&
    Math.abs(previous.view.offset - view.offset) <= 35
  const accumulated = eligible
    ? Float32Array.from(small.through, (value, k) =>
        Math.abs(value - previous.frame[k]) < 0.035 ? 0.75 * value + 0.25 * previous.frame[k] : value,
      )
    : through
  if (!eligible) assert.deepEqual(accumulated, through)
  const pixels = image(
    [reference.through, two.through, through, small.through, accumulated, beam.through],
    reason,
  )
  const dataDigest = digest(Buffer.from(through.buffer))
  const row = {
    reason,
    view,
    eligible,
    info,
    transmissionHash: dataDigest,
    reference: reference.sampleSum,
    coarse2: compare(two.through, reference.through),
    deterministic: compare(through, reference.through),
    jitter: compare(small.through, reference.through),
    limitedHistory: compare(accumulated, reference.through),
    pixels,
  }
  rows.push(row)
  clock.push(info.cpuMs)
  previous = { view, frame: accumulated }
}
assert.equal(new Set(rows.filter((r) => r.view.offset === 175).map((r) => r.transmissionHash)).size, 1)
assert.ok(rows.some((r) => r.info.shaded > 0))
assert.ok(rows.some((r) => r.info.terminated > 0))
assert.ok(rows.some((r) => r.eligible))
const report = {
  note: 'CPU only. High-step, two-slice control, 24 steps deterministic, jittered, limited rejection history, and sunlight through projected gaps, left to right. White indicates high transmittance in the first five columns. An 11 m geometry mask bounds ray depth on the lower strip. A two-slice integral is not a capture of the game skydome. Timings include the JavaScript integrator; no GPU p95 substitution.',
  seed,
  field: digest(Buffer.from(bankBytes())),
  floor,
  ceiling,
  sun: sun.toArray(),
  wind,
  bytesPerScalarPlane: 4 * W * H,
  p95SoftwareMs: p95(clock),
  rows,
}
writeFileSync(root + '/integrals.json', JSON.stringify(report, null, 2) + '\n')
console.log(rows.map((r) => [r.reason, r.info.maximum, r.info.terminated, r.deterministic.p95.toFixed(4)]))
