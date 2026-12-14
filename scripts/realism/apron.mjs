// FLT-064. A bounded numerical experiment on a single surrogate apron,
// not an irradiance solution for the shipped worlds. Units: metres,
// linear RGB radiance; integration is diffuse exitance divided by pi.
import { PNG } from 'pngjs'
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { skyState, gear } from '../../src/view/optics.ts'
import { digest } from './harness.mjs'
const out = '.test-output/realism/apron'
mkdirSync(out, { recursive: true })
const state = skyState('sound')
const direct = state.direct.toArray(),
  sun = state.sun.toArray(),
  blue = state.sky.toArray(),
  horizon = state.horizon.toArray(),
  grey = state.ground.toArray()
const apron = [0.154, 0.162, 0.165],
  bay = [0.154, 0.183, 0.189],
  white = [0.68, 0.691, 0.635],
  paint = [0.52, 0.067, 0.035]
const height = gear.prop.body + 0.32
const boxes = [
  [[-20, -0.3, -20], [20, 0, 20], apron],
  [[-4.8, height, -0.79], [4.8, height + 0.128, 0.79], white],
  [[-4, 3.33, -3.85], [4, 3.45, -0.83], bay],
  [[-4, 0, -3.84], [4, 3.35, -3.76], bay],
  [[-4.02, 0, -3.79], [-3.9, 3.35, -0.84], bay],
  [[3.9, 0, -3.79], [4.02, 3.35, -0.84], white],
  [[-0.03, 0, -3.8], [0.03, 3.35, -1.53], paint],
  [[1.52, 0.01, -2.8], [2.6, 1.58, -1.89], white],
]
const config = {
  kind: 'apron-local-1',
  boxes,
  sky: { sun, direct, horizon, blue, grey },
  width: 48,
  rows: 16,
  samples: { reference: 2048, occlusion: 32, probe: 384 },
}
const signature = (x) => digest(x)
const signature1 = signature(config)
const changed = structuredClone(config)
changed.boxes[6][1][2] -= 0.2
assert.notEqual(signature1, signature(changed), 'stale occluder reused the bake')
const unit = (v) => {
  const n = Math.hypot(...v)
  return v.map((x) => x / n)
}
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const add = (p, d, t) => [p[0] + d[0] * t, p[1] + d[1] * t, p[2] + d[2] * t]
const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t)
const sat = (x) => Math.min(1, Math.max(x, 0))
function cast(p, d) {
  let nearest = 1e9,
    hit = -1,
    normal = 0
  const inv = [1 / (d[0] || 1e-9), 1 / (d[1] || 1e-9), 1 / (d[2] || 1e-9)]
  for (let i = 0; i < boxes.length; i++) {
    let front = 0,
      back = nearest,
      s = 0
    const [lo, hi] = boxes[i]
    for (let k = 0; k < 3; k++) {
      const a = (lo[k] - p[k]) * inv[k],
        b = (hi[k] - p[k]) * inv[k]
      if (Math.min(a, b) > front) {
        front = Math.min(a, b)
        s = k
      }
      back = Math.min(back, Math.max(a, b))
      if (front > back) break
    }
    if (front <= back && front > 1e-5 && front < nearest) {
      hit = i
      nearest = front
      normal = s
    }
  }
  return { hit, nearest, normal }
}
function sky(d, cover) {
  const clear = d[1] < 0 ? grey : lerp(horizon, blue, sat(d[1] * 1.2))
  return lerp(clear, d[1] < 0 ? [0.052, 0.054, 0.052] : [0.28, 0.318, 0.35], cover)
}
function radiance(p, d, cover) {
  const { hit, nearest, normal } = cast(p, d)
  if (hit === -1) return sky(d, cover)
  const cos = Math.max(0, -Math.sign(d[normal]) * sun[normal])
  const q = add(p, d, nearest - 0.0004)
  const vis = cos > 0 && cast(q, sun).hit === -1
  const k = vis ? cos * (1 - cover) * 1.52 : 0
  const bounce = hit === 0 ? 0.33 : hit === 6 ? 0.128 : 0.205
  return boxes[hit][2].map((a, i) => a * (k * direct[i] + bounce * (1 - 0.36 * cover)))
}
function lattice(n, both, s = 1) {
  return Array.from({ length: n }, (_, i) => {
    const y = both ? 1 - (2 * (i + 0.5)) / n : s * Math.sqrt((i + 0.5) / n)
    const a = i * 2.399963229728653
    const radial = Math.sqrt(1 - y * y)
    return [radial * Math.cos(a), y, radial * Math.sin(a)]
  })
}
// Real orthonormal basis, through l=2. The diffuse convolution is
// normalized: band weights 1, 2/3 and 1/4, respectively.
function sh([x, y, z]) {
  return [
    0.282094792,
    0.488602512 * y,
    0.488602512 * z,
    0.488602512 * x,
    1.09254843 * x * y,
    1.09254843 * y * z,
    0.315391565 * (3 * z * z - 1),
    1.09254843 * x * z,
    0.546274215 * (x * x - y * y),
  ]
}
const grid = [8, 4, 6],
  lo = [-3.7, 0.19, -3.55],
  hi = [3.7, 3.1, 1.12]
const stride = 27,
  probes = grid.reduce((a, b) => a * b)
const address = (x, y, z) => x + grid[0] * (y + grid[1] * z)
const probeDirs = lattice(config.samples.probe, true).map((d) => ({ d, b: sh(d) }))
function bake(overcast) {
  const a = new Float32Array(probes * stride)
  for (let z = 0; z < grid[2]; z++)
    for (let y = 0; y < grid[1]; y++)
      for (let x = 0; x < grid[0]; x++) {
        const p = [x, y, z].map((t, i) => lo[i] + (t * (hi[i] - lo[i])) / (grid[i] - 1))
        const offset = address(x, y, z) * stride
        for (const { d, b } of probeDirs) {
          const l = radiance(p, d, overcast)
          for (let j = 0; j < 9; j++)
            for (let c = 0; c < 3; c++)
              a[offset + j * 3 + c] += l[c] * b[j] * ((4 * Math.PI) / probeDirs.length)
        }
      }
  return a
}
function evaluate(a, p, n, guard) {
  const t = p.map((x, i) => sat((x - lo[i]) / (hi[i] - lo[i])) * (grid[i] - 1))
  const b = t.map((x, i) => Math.min(grid[i] - 2, Math.floor(x)))
  const rgb = [0, 0, 0],
    basis = sh(n)
  let den = 0
  for (let j = 0; j < 8; j++) {
    const sel = b.map((x, i) => x + ((j >> i) & 1))
    const q = sel.map((x, i) => lo[i] + (x * (hi[i] - lo[i])) / (grid[i] - 1))
    if (guard) {
      const step = q.map((v, i) => v - p[i]),
        dk = Math.hypot(...step)
      if (dk > 0.001 && cast(p, unit(step)).nearest < dk - 0.001) continue
    }
    const w = sel.reduce((r, x, i) => r * (1 - Math.abs(x - t[i])), 1)
    const at = address(...sel) * stride
    for (let c = 0; c < 3; c++)
      for (let i = 0; i < 9; i++)
        rgb[c] += a[at + 3 * i + c] * basis[i] * (i === 0 ? 1 : i < 4 ? 2 / 3 : 1 / 4) * w
    den += w
  }
  return den > 1e-4 ? rgb.map((v) => Math.max(0, v / den)) : null
}
function integrate(p, directions, cover) {
  const rgb = [0, 0, 0]
  for (const d of directions) {
    const l = radiance(p, d, cover)
    for (let c = 0; c < 3; c++) rgb[c] += l[c] / directions.length
  }
  return rgb
}
function image(name, bands, w, h) {
  const p = new PNG({ width: w * bands.length, height: h })
  for (let j = 0; j < h; j++)
    for (let i = 0; i < p.width; i++) {
      const target = 4 * (j * p.width + i)
      const src = bands[Math.floor(i / w)][j * w + (i % w)]
      for (let c = 0; c < 3; c++) p.data[target + c] = Math.round(255 * Math.pow(sat(src[c]), 1 / 2.2))
      p.data[target + 3] = 255
    }
  const b = PNG.sync.write(p)
  writeFileSync(out + '/' + name + '.png', b)
  return digest(b)
}
const error = (ref, q) =>
  ref.reduce((t, v, j) => t + v.reduce((a, n, i) => a + Math.abs(n - q[j][i]), 0), 0) / (ref.length * 3)
const rows = []
for (const cover of [0, 1]) {
  const start = performance.now()
  const a = bake(cover)
  const bakeMs = performance.now() - start
  const cache = Buffer.from(a.buffer)
  const file = out + '/' + signature1 + '-' + cover + '.bin'
  writeFileSync(file, cache)
  const load = performance.now(),
    bytes = readFileSync(file)
  const seconds = performance.now() - load
  assert.deepEqual(bytes, cache)
  for (const underside of [false, true]) {
    const reference = lattice(config.samples.reference, false, underside ? -1 : 1)
    const low = lattice(config.samples.occlusion, false, underside ? -1 : 1)
    const n = [0, underside ? -1 : 1, 0]
    const plain = [],
      occluded = [],
      nearby = [],
      bounded = [],
      exact = []
    let misses = 0
    for (let y = 0; y < config.rows; y++)
      for (let x = 0; x < config.width; x++) {
        const u = (x + 0.5) / config.width,
          v = (y + 0.5) / config.rows
        const p = underside
          ? [(u - 0.5) * 7.1, height - 0.021, (v - 0.5) * 1.4]
          : [(u - 0.5) * 7.34, 0.04, -3.62 + v * 2.3]
        if (!underside && p[0] > 1.52 && p[0] < 2.6 && p[2] > -2.8 && p[2] < -1.89) p[1] = 1.602 // sample the crate top, never inside solid geometry
        const base = sky(n, cover)
        const ratio = low.filter((d) => cast(p, d).hit === -1).length / low.length
        plain.push(base)
        occluded.push(base.map((v) => v * (0.27 + 0.73 * ratio)))
        nearby.push(evaluate(a, p, n, false))
        const b = evaluate(a, p, n, true)
        if (!b) misses++
        bounded.push(b ?? base)
        exact.push(integrate(p, reference, cover))
      }
    const name = (underside ? 'wing' : 'bay') + '-' + cover
    const scan = Array.from(
      { length: 80 },
      (_, i) => evaluate(a, [-1 + (2 * i) / 79, 0.25, -2.96], n, true) ?? sky(n, cover),
    )
    const jumps = scan.slice(1).map((v, i) => error([v], [scan[i]]))
    rows.push({
      name,
      cover,
      misses,
      bakeMs,
      reloadMs: seconds,
      bytes: a.byteLength,
      bake: digest(cache),
      wallPeak: Math.max(...jumps),
      referenceRays: exact.length * reference.length,
      meanAbsoluteRGB: {
        sky: error(exact, plain),
        authored: error(exact, occluded),
        sh: error(exact, nearby),
        guardedSH: error(exact, bounded),
      },
      plate: image(name, [plain, occluded, nearby, bounded, exact], config.width, config.rows),
    })
  }
}
// Local direction probe: quantize at the captured origin, then
// compare a bounded box exit with the uncorrected direction.
const anchor = [-1.93, 1.47, -2.53],
  origin = [-3.35, 0.76, -3.16]
function capture(d) {
  const s = d.map((v) => Math.abs(v)),
    k = s.indexOf(Math.max(...s))
  return unit(d.map((v) => Math.round((v / s[k]) * 8) / 8))
}
const mirror = lattice(256, true)
const ref = mirror.map((d) => radiance(origin, d, 0))
const raw = mirror.map((d) => radiance(anchor, capture(d), 0))
const local = mirror.map((d) => {
  const t = Math.min(
    ...d.map((v, i) => ((v >= 0 ? [-0.04, 3.3, -0.87][i] : [-3.89, 0.01, -3.73][i]) - origin[i]) / v),
  )
  const h = add(origin, d, t)
  return radiance(anchor, capture(unit(h.map((n, i) => n - anchor[i]))), 0)
})
const report = {
  note: 'A CPU surrogate of a single apron, not the game mesh or a GPU pass. One-bounce reference. Left to right: sky-only, authored occlusion, SH, guarded SH, reference. The capture function evaluates a quantized direction on demand; no cubemap allocation or driver timing claimed.',
  config,
  signature: signature1,
  invalidated: signature(changed),
  rows,
  probe: { grid, lo, hi, stride },
  reflection: { anchor, origin, rays: mirror.length, uncorrected: error(ref, raw), box: error(ref, local) },
}
writeFileSync(out + '/apron.json', JSON.stringify(report, null, 2) + '\n')
console.log(
  rows.map((r) => [r.name, r.meanAbsoluteRGB, r.misses]),
  report.reflection,
)
