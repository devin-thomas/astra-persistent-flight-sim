// Study eligibility, never a performance gate. This archive keeps the actual
// failed probes as well as the successful ones. Compare only matching poses.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { gzipSync, gunzipSync } from 'node:zlib'
import { join } from 'node:path'
import { PNG } from 'pngjs'
import { digest } from './harness.mjs'
import { revisions } from './revisions.mjs'

const arg = (k, v) => process.argv.find((s) => s.startsWith('--' + k + '='))?.slice(k.length + 3) ?? v
const source = arg('from', '.test-output/realism/lenses')
const output = arg('to', '.test-output/realism/proof')
const input = arg('read', null)
const apis = ['webgl2', 'webgpu']
const cases = {
  apron: [
    'spatial',
    'glass-control',
    'glass-post',
    'cascade-control',
    'csm2',
    'csm3',
    'gtao',
    'gtao-hi',
    'ssgi',
    'ssr',
    'planar',
    'ssr-hit',
    'ssr-only',
    'validity',
    'normals',
    'native',
    'mrt',
    'reference',
    'adapt',
    'bloom',
    'dof',
  ],
  coast: ['spatial', 'ssr', 'planar', 'ssr-hit', 'ssr-only', 'validity', 'native', 'mrt', 'reference'],
  sweep: ['opaque-msaa', 'velocity', 'native', 'mrt', 'reference', 'traa', 'taau', 'motion'],
}
const widths = [288, 192],
  narrow = new Set(['gtao', 'ssgi', 'normals', 'validity', 'ssr-hit'])
const named = (api, subject, mode, width = 288) =>
  api + '-' + subject + '-' + mode + (width === 288 ? '' : '-w' + width)
const id = (q) => named(q.api, q.subject, q.mode, q.width)
const planned = apis.flatMap((api) =>
  widths.flatMap((w) =>
    Object.entries(cases).flatMap(([subject, modes]) =>
      modes.filter((s) => w === 288 || narrow.has(s)).map((mode) => named(api, subject, mode, w)),
    ),
  ),
)
const json = (file) => JSON.parse(readFileSync(join(source, file + '.json'), 'utf8'))
const pct = (list, q = 0.95) =>
  list.length ? list.toSorted((a, b) => a - b)[Math.ceil(list.length * q) - 1] : null
const signed = (values) => ({
  n: values.length,
  p50: pct(values, 0.5),
  p95: pct(values),
  worst: pct(values, 1),
})
const cellKey = (q, f) => id(q) + '-' + f.j
function readPixels(q, f) {
  const bytes = readFileSync(join(source, cellKey(q, f) + '.png'))
  assert.equal(digest(bytes), f.plate.sha)
  const image = PNG.sync.read(bytes)
  assert.deepEqual([image.width, image.height], q.info.dim)
  return image.data
}
function classify(bytes) {
  let opaque = 0,
    high = 0,
    dark = 0,
    nonzero = 0,
    red = 0,
    green = 0,
    blue = 0,
    substantial = 0,
    velocity = 0,
    mid = 0
  const n = bytes.length / 4
  for (let i = 0; i < bytes.length; i += 4) {
    const a = bytes[i],
      b = bytes[i + 1],
      c = bytes[i + 2]
    if (bytes[i + 3] === 255) opaque++
    if (a >= 253 && b >= 253 && c >= 253) high++
    if (a < 3 && b < 3 && c < 3) dark++
    if (a + b + c) nonzero++
    if (a > 0) red++
    if (b > 0) green++
    if (c > 0) blue++
    if (c > 12) substantial++
    if (c > 128 && (Math.abs(a - 127.5) > 1.5 || Math.abs(b - 127.5) > 1.5)) velocity++
    if (a < 249) mid++
  }
  return { n, opaque, high, dark, nonzero, red, green, blue, substantial, velocity, mid }
}
// Proxy extent in the displayed image, not a measurement of the HDR kernel:
// maximum L1 distance from a changed pixel to a control pixel >= 235/255
// in one channel. Null when the control has no such pixel.
function reach(bytes, other, width) {
  const heights = bytes.length / (4 * width)
  const n = width * heights
  const dist = new Uint16Array(n).fill(65500)
  let hits = 0
  for (let i = 0; i < n; i++) {
    const p = 4 * i
    if (Math.max(bytes[p], bytes[p + 1], bytes[p + 2]) >= 235) {
      dist[i] = 0
      hits++
    }
    if (i % width) dist[i] = Math.min(dist[i], dist[i - 1] + 1)
    if (i >= width) dist[i] = Math.min(dist[i], dist[i - width] + 1)
  }
  if (!hits) return null
  let far = 0,
    count = 0
  for (let i = n - 1; i >= 0; i--) {
    if (i % width !== width - 1) dist[i] = Math.min(dist[i], dist[i + 1] + 1)
    if (i + width < n) dist[i] = Math.min(dist[i], dist[i + width] + 1)
    for (let k = 0; k < 3; k++)
      if (Math.abs(bytes[4 * i + k] - other[4 * i + k]) >= 6) {
        count++
        far = Math.max(far, dist[i])
        break
      }
  }
  return { far, count, hits }
}
function compare(q, a, control, b, left, right) {
  for (const key of ['tick', 'cut', 'state', 'pose']) assert.deepEqual(a[key], b[key], key + ' / ' + id(q))
  assert.deepEqual(q.info.dim, control.info.dim)
  const hist = Array(256).fill(0)
  const n = left.length / 4
  let total = 0
  for (let i = 0; i < left.length; i += 4) {
    let max = 0
    for (let k = 0; k < 3; k++) {
      const d = Math.abs(left[i + k] - right[i + k])
      max = Math.max(max, d)
      total += d
    }
    hist[max]++
  }
  let threshold = 0,
    sum = hist[0]
  while (sum < 0.95 * n) {
    threshold++
    sum += hist[threshold]
  }
  return {
    control: cellKey(control, b),
    n,
    changed: n - hist[0],
    mae: total / (3 * n),
    p95: threshold,
    reach: q.mode === 'bloom' ? reach(right, left, q.width) : null,
  }
}
function blend(rows) {
  const pixels = {}
  const table = new Map(rows.map((q) => [id(q), q]))
  const controls = {
    bloom: 'glass-post',
    dof: 'glass-post',
    adapt: 'glass-control',
    gtao: 'gtao-hi',
    planar: 'spatial',
    ssr: 'mrt',
    motion: 'mrt',
    csm2: 'cascade-control',
    csm3: 'cascade-control',
  }
  for (const q of rows) {
    const pair = controls[q.mode]
    const obj = table.get(named(q.api, q.subject, pair, q.width))
    for (const f of q.frames) {
      const b = readPixels(q, f)
      const s = classify(b)
      if (obj) {
        const ref = obj.frames.find((t) => t.k === f.k && t.tick === f.tick)
        if (ref) s.pair = compare(q, f, obj, ref, b, readPixels(obj, ref))
      }
      pixels[cellKey(q, f)] = s
    }
  }
  return pixels
}
const pilot = process.argv.includes('--pilot')
const label = pilot ? 'optics-pilot' : 'optics'
function collect() {
  const rows = pilot
    ? planned
        .filter((name) => existsSync(join(source, name + '.json')))
        .map(json)
        .filter((q) => q.n === 10 && q.samples === 8)
    : [...json('apronAndChannel'), ...json('apronAndChannel-w192')]
  const earlier = existsSync(join(source, 'failed-first-probes.json')) ? json('failed-first-probes') : []
  return {
    source: revisions.summit[0],
    tree: revisions.summit[2],
    rows,
    earlier,
    pixels: blend(rows),
    pilot,
    sweep: pilot ? null : json('sweep'),
    interpretation:
      'Synthetic isolated test only. Render jobs overlapped. Per-mode eight software samples after two primes are descriptive, not paired acceptance. No supported physical timer claim. Aperture and glare are display proxies, not sensor measurements.',
  }
}
const raw = input ? JSON.parse(gunzipSync(readFileSync(input))) : collect()
assert.equal(raw.source, revisions.summit[0])
assert.equal(raw.tree, revisions.summit[2])
assert.equal(raw.pilot, pilot)
if (pilot) {
  assert.ok(raw.rows.length > 0 && raw.rows.length < planned.length)
  assert.equal(new Set(raw.rows.map(id)).size, raw.rows.length)
  assert.ok(raw.rows.every((q) => planned.includes(id(q))))
} else assert.deepEqual(raw.rows.map(id).sort(), planned.sort())
assert.equal(new Set(raw.rows.map((q) => q.browser)).size, 1)
assert.equal(new Set(planned).size, planned.length)
if (!pilot) assert.equal(raw.sweep.summary.length, 12)
assert.doesNotMatch(
  JSON.stringify(raw),
  /https?:|localhost|127\.0\.0\.1|\/workspace\/|\/tmp\/|@|authorization|bearer/i,
)
const report = []
// Nominal application-visible target floor only. Excludes hidden driver state,
// resolved MSAA storage, extra blur levels, history internals and intermediates
// whose backing size could not be proven by this isolated capture.
function storage(t) {
  const colours = t.surfaces.reduce(
    (a, b) => a + b.width * b.height * ({ 1016: 8, 1015: 16, 1009: 4 }[b.type] ?? 0),
    0,
  )
  const depth = t.surfaces.length ? t.surfaces[0].width * t.surfaces[0].height * 4 : 0
  const shadowDepth = t.cascades.reduce((s, k) => s + k.edge * k.edge * 4, 0)
  return {
    colours,
    depth,
    shadowDepth,
    planar: t.targets ?? 0,
    known: colours + depth + shadowDepth + (t.targets ?? 0),
  }
}
for (const q of raw.rows) {
  const row = { name: id(q), ok: q.ok, failure: q.failure ?? null, frames: q.frames.length }
  report.push(row)
  assert.equal(q.samples, 8)
  assert.equal(q.n, 10)
  if (!q.ok) assert.ok(q.failure)
  if (!q.info) continue
  assert.equal(q.info.backend, q.api)
  assert.deepEqual(
    q.info.policy.camera.filter((s) => s[1]).map((s) => s[0]),
    ['offline-orbit'],
  )
  assert.ok(q.info.policy.held && !q.info.policy.legacy && !q.info.policy.reduced)
  assert.ok(q.info.policy.zero.every((s) => s[1] === 0))
  assert.ok(q.info.policy.exposureResponse.every((s) => Math.abs(s) <= 0.36))
  const observed = []
  for (const [i, f] of q.frames.entries()) {
    const p = raw.pixels[cellKey(q, f)]
    assert.equal(i, f.j)
    assert.equal(p.n, f.plate.width * f.plate.height)
    assert.equal(f.plate.sha.length, 64)
    assert.deepEqual(f.timing.losses, [])
    if (p.pair) {
      assert.equal(p.n, p.pair.n)
      assert.ok(p.pair.changed <= p.n && p.pair.mae >= 0 && p.pair.mae <= 255)
    }
    observed.push(p)
  }
  if (!q.rows) continue
  assert.equal(q.rows.length, 8)
  assert.ok(q.rows.every((r) => r.total > 0))
  assert.equal(q.p95, pct(q.rows.map((x) => x.total)))
  assert.equal(
    q.p50,
    pct(
      q.rows.map((x) => x.total),
      0.5,
    ),
  )
  const photos = q.frames.map((a) => a.plate)
  const share = (k) => observed.map((b) => b[k] / b.n)
  Object.assign(row, {
    known: storage(q.timing),
    calls: pct(
      q.rows.map((x) => x.calls),
      0.5,
    ),
    passes: pct(
      q.rows.map((x) => x.passes),
      0.5,
    ),
    triangles: pct(
      q.rows.map((x) => x.triangles),
      0.5,
    ),
    p50: q.p50,
    p95: q.p95,
    engine: q.browser,
    darkest: Math.min(...photos.map((p) => p.mean)),
    brightest: Math.max(...photos.map((p) => p.mean)),
    coldColours: photos[0].colours,
    minimumColours: Math.min(...photos.map((p) => p.colours)),
    nearWhite: pct(share('high'), 1),
    nearBlack: pct(share('dark'), 1),
    paired: signed(observed.flatMap((p) => (p.pair ? [p.pair.mae] : []))),
  })
  if (q.mode.startsWith('csm') || q.mode === 'cascade-control') {
    const ref = q.mode === 'cascade-control'
    const n = ref ? 1 : Number(q.mode.at(-1))
    const states = q.frames
    const snapshots = states.map((k) => k.plate.sha)
    const reverseCheck = (m) => m.filter((f, j) => m.at(-1 - j) !== f).length
    const mismatches = ref
      ? reverseCheck(snapshots.slice(0, 8)) + reverseCheck(snapshots.slice(8))
      : reverseCheck(snapshots)
    const shadow = q.timing.cascades
    assert.equal(shadow.length, n)
    row.split = {
      reversalMismatches: mismatches,
      texels: shadow.map((s) => s.texel),
      normalBias: shadow.map((s) => s.normalBias),
      crossings: [],
    }
    for (let j = 0; j < n - 1; j++) {
      const crossing = q.timing.breaks[j] * 315
      const around = states.filter((k) => Math.abs(k.k - crossing) < 0.151)
      assert.equal(around.length, 6)
      row.split.crossings.push({
        crossing,
        walk: around.map((h) => ({
          depth: h.timing.cascades[0].cameraDepth,
          left: h.timing.cascades[j].fittedGroundError,
          right: h.timing.cascades[j + 1].fittedGroundError,
        })),
      })
    }
    row.split.groundCentre = shadow.map((s) => s.fittedGroundError)
  }
  if (q.mode === 'planar') {
    const v = q.timing.clip
    row.clip = {
      checked: v.length,
      invalid: v.filter((a) => !a.valid).length,
      minSlope: Math.min(...v.map((x) => x.slope)),
    }
  }
  if (q.mode === 'ssr-hit')
    row.hit = {
      raw: pct(share('red'), 1),
      valid: pct(share('green'), 1),
      weighted: pct(share('blue'), 1),
      above12: pct(share('substantial'), 1),
    }
  if (q.mode === 'ssr-only' || q.mode === 'ssgi') row.nonzero = signed(share('nonzero'))
  if (q.mode === 'validity')
    row.depth = {
      validRaw: pct(share('red'), 1),
      borderFaded: pct(share('green'), 1),
      normal: pct(share('blue'), 1),
    }
  if (q.mode === 'velocity') row.motion = signed(share('velocity'))
  if (q.mode === 'gtao' || q.mode === 'gtao-hi') row.occluded = signed(share('mid'))
  if (q.mode === 'bloom') row.extent = observed.map((s) => s.pair?.reach ?? null)
  if (q.mode === 'adapt') {
    row.step = q.frames.map((f) => f.ev)
    assert.equal(row.step[10], 0)
  }
  if (['traa', 'taau'].includes(q.mode)) {
    assert.equal(q.info.msaa, 0)
    assert.equal(q.restart.length, 10)
    assert.equal(q.frames.at(-1).timing.generation, 1)
    row.reboots = q.restartVariants
    row.input = q.timing.surfaces[0]
  }
  if (
    q.mode === 'motion' ||
    q.mode === 'native' ||
    q.mode === 'mrt' ||
    q.mode === 'opaque-msaa' ||
    q.mode === 'traa' ||
    q.mode === 'taau'
  ) {
    if (!pilot && q.subject === 'sweep') {
      assert.ok(q.frames.every((f, j) => f.tick === 242 + 2 * j))
      row.edge = raw.sweep.summary.find((u) => u.api === q.api && u.mode === q.mode)
      assert.ok(row.edge)
    }
  }
}
const summary = {
  pilot,
  pending: planned.filter((n) => !raw.rows.some((q) => id(q) === n)),
  previous: raw.earlier.map((q) => ({
    name: id(q),
    frames: q.frames.length,
    samples: q.samples,
    firstColours: q.frames[0]?.plate.colours ?? null,
    ok: q.ok,
    failure: q.failure ?? null,
    memory: q.timing ? storage(q.timing) : null,
    restarts: q.restartVariants ?? null,
    p95: q.p95 ?? null,
  })),
  source: raw.source,
  tree: raw.tree,
  archive: digest(raw),
  studies: report.length,
  unavailable: report.filter((k) => !k.ok).map((q) => q.name),
  samples: raw.rows.reduce((n, q) => n + (q.rows?.length ?? 0), 0),
  images: Object.keys(raw.pixels).length,
  statement: raw.interpretation,
  report,
}
if (!input) {
  mkdirSync(output, { recursive: true })
  writeFileSync(join(output, label + '.json.gz'), gzipSync(JSON.stringify(raw), { level: 9 }))
  writeFileSync(join(output, label + '.json'), JSON.stringify(summary, null, 2) + '\n')
}
console.log(
  'Isolated optical probes:',
  summary.studies,
  'images:',
  summary.images,
  'initial rejects:',
  summary.unavailable.length,
  'samples:',
  summary.samples,
)
if (input) assert.deepEqual(summary, JSON.parse(readFileSync(input.replace(/\.gz$/, ''))))
console.log('Receipt', summary.archive)
