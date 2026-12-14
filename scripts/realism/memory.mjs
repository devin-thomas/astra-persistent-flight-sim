// Compare the same transitions in the same order. The outgoing view, including
// its full reservation before retirement, keeps its own separate high-water mark.
import { MiB, imageBytes } from './ledger.mjs'
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync, gunzipSync } from 'node:zlib'
import { digest } from './harness.mjs'
import assert from 'node:assert/strict'
const arg = (k, v) => process.argv.find((x) => x.startsWith('--' + k + '='))?.slice(k.length + 3) ?? v
const dirs = [arg('before', '../flight-realism-control'), arg('after', '.')].map((root) =>
  join(root, '.test-output/realism/residency'),
)
const base = arg('base', 'before'),
  tag = arg('tag', 'current'),
  out = arg('to', '.test-output/realism/proof')
const allowances = { economy: 24, balanced: 64, enhanced: 128, extreme: 224 }
assert.equal(imageBytes(1280, 720, 8) / MiB, 7.03125)
assert.equal(imageBytes(3840, 2160, 8) / MiB, 63.28125)
const source = arg('read', null)
const original = source ? readFileSync(source) : null
const population = source ? JSON.parse(gunzipSync(original)) : null
if (source)
  assert.deepEqual(
    population.map((r) => r.backend),
    ['webgl2', 'webgpu'],
  )
const rows = [],
  evidence = []
const range = (x) => [Math.min(...x), Math.max(...x)]
const metrics = (x) => ({
  retained: x.bytes,
  overlap: x.peak,
  prior: x.outgoing,
  renderer: x.renderer.total,
  output: x.output.targets.reduce((s, t) => s + t.bytes, 0),
})
for (const backend of ['webgl2', 'webgpu']) {
  const locked = population?.find((q) => q.backend === backend)
  const [a, b] = locked
    ? [locked.control, locked.candidate]
    : dirs.map((dir, i) => JSON.parse(readFileSync(join(dir, (i ? tag : base) + '-' + backend + '.json'))))
  assert.equal(a.browser, b.browser)
  assert.ok(a.cycles >= 2 && b.cycles >= 10)
  assert.equal(a.rows.length, a.cycles * 12)
  assert.equal(b.rows.length, b.cycles * 12)
  assert.equal(a.info.backend, backend)
  assert.equal(b.info.backend, backend)
  assert.deepEqual(b.anomalies, [])
  evidence.push({ backend, control: a, candidate: b })
  for (let i = 0; i < 12; i++) {
    const x = a.rows[12 + i],
      y = b.rows[12 + i],
      canonical = b.rows[i]
    const series = b.rows.filter((_, n) => n % 12 === i)
    for (const key of ['world', 'profile', 'aircraft', 'mode', 'output']) assert.deepEqual(x[key], y[key])
    const from = a.rows[11 + i].profile
    const metricsA = metrics(x),
      metricsB = metrics(y)
    const delta = Object.fromEntries(Object.keys(metricsA).map((k) => [k, metricsB[k] - metricsA[k]]))
    const budget = allowances[y.profile] * MiB
    const retired = series.filter((q) => q.released > 0).length
    const appCheck =
      delta.retained <= budget && delta.overlap <= budget && delta.prior <= allowances[from] * MiB
    const entry = {
      backend,
      from,
      world: y.world,
      profile: y.profile,
      aircraft: y.aircraft,
      mode: y.mode,
      cap: budget,
      outgoingCap: allowances[from] * MiB,
      control: metricsA,
      candidate: metricsB,
      delta,
      appCheck,
      retired,
      stableSize: range(series.map((q) => q.bytes)),
      rendererRange: range(series.map((q) => q.renderer.total)),
      work: [x.w, y.w],
      targets: canonical.targets,
    }
    rows.push(entry)
    console.log(
      backend,
      from,
      'to',
      y.profile,
      y.world,
      appCheck,
      retired,
      (delta.overlap / MiB).toFixed(3),
      'MiB extra peak',
    )
  }
}
const archive = original ?? gzipSync(Buffer.from(JSON.stringify(evidence)), { level: 9 })
const note =
  'Bytes are estimated app-owned reservations, not process memory, free VRAM or committed physical GPU memory. Incoming overlap includes both assembled views after any synchronous retirements. Prior lists the complete outgoing view before that handoff, tested against its own tier cap. Renderer counts are independent, overlapping observations; never add these columns together. Output color, depth and framebuffer accounting use the actual 640x360 CSS canvas at its selected scale. Driver allocation and destruction lag remain unknown.'
const result = { note, raw: digest(archive), rows }
if (source) {
  assert.deepEqual(
    JSON.parse(JSON.stringify(result)),
    JSON.parse(readFileSync(source.replace('allocation.json.gz', 'allocation.json'))),
  )
} else {
  mkdirSync(out, { recursive: true })
  writeFileSync(join(out, 'allocation.json.gz'), archive)
  writeFileSync(join(out, 'allocation.json'), JSON.stringify(result, null, 2) + '\n')
}
