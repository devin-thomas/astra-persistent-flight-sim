// Re-evaluate stored data; do not substitute paired-frame rates, discard an
// outlier run, or count a missing timer as zero cost. Keep raw frames intact.
import { gzipSync, gunzipSync } from 'node:zlib'
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { digest } from './harness.mjs'
const flag = (k, v) => process.argv.find((x) => x.startsWith('--' + k + '='))?.slice(k.length + 3) ?? v
const tag = flag('tag', 'release'),
  source = flag('read', null)
const prefix = flag('to', '.test-output/realism/proof')
const file = join(prefix, tag + '-raw.json.gz')
const paths = ['before', 'after'].map((name, i) =>
  join(flag(name, i ? '.' : '../flight-realism-control'), '.test-output', 'realism'),
)
const load = (...parts) => JSON.parse(readFileSync(join(...parts), 'utf8'))
const populations = source ? JSON.parse(gunzipSync(readFileSync(source))) : []
const rounded = (n) => +n.toFixed(3)
const ranked = (values, q = 0.5) => [...values].sort((a, b) => a - b)[Math.ceil(q * values.length) - 1]
const metrics = ['cpu', 'fence', 'total', 'raf', 'draws', 'tri', 'uploads', 'bytes', 'submits', 'passes']
const distribution = (v) => [0.5, 0.95, 0.99, 1].map((p) => rounded(ranked(v, p)))
const mode = (v, k) => distribution(v.map((x) => x[k]))
function summarize(result) {
  const { warm, count, frames } = result
  assert.ok(warm >= 60 && count >= 240)
  assert.equal(warm + count, frames.length)
  for (const [i, f] of frames.entries()) {
    assert.equal(f.tick, (i + 1) * 2)
    for (const key of metrics) if (i > 0 || key !== 'raf') assert.ok(Number.isFinite(f[key]) && f[key] >= 0)
  }
  const measured = frames.slice(warm)
  const samples = Object.fromEntries(metrics.map((k) => [k, mode(measured, k)]))
  assert.deepEqual(samples, result.summary)
  // Intervals refer to callbacks waiting for an explicit software fence.
  // They are neither presentation nor scan-out timestamps.
  const raf = measured.map((x) => x.raf)
  const slow = (hz) => raf.filter((t) => t > 1500 / hz).length
  return {
    commit: result.commit,
    utc: result.utc,
    browser: result.browser,
    adapter: result.adapter,
    openMs: rounded(result.start),
    setupMs: rounded(result.loadMs),
    firstBatchMs: rounded(frames[0].total),
    warmupTotalMs: mode(frames.slice(0, warm), 'total'),
    warm,
    count,
    samples,
    framesSha256: digest(frames),
    over1_5x60: slow(60),
    over1_5x120: slow(120),
  }
}
function harvest(api, quality) {
  const id = api + '-' + quality
  const manifest = load('.test-output', 'realism', 'paired', tag, id + '.json')
  const runs = manifest.rows.map(({ first, before, candidate }, j) => {
    const pair = paths.map((dir, i) => {
      const data = load(dir, 'bench', tag + '-' + j + '-' + id + '.json')
      assert.equal(digest(data.frames), [before, candidate][i].framesHash)
      return data
    })
    return { first, pair }
  })
  const clocks = paths.map((dir) => {
    const path = join(dir, 'clocks', id + '.json')
    return existsSync(path) ? load(path) : null
  })
  return { api, quality, runs, clocks }
}
if (!source)
  for (const api of ['webgl2', 'webgpu'])
    for (const q of ['economy', 'balanced']) populations.push(harvest(api, q))
assert.equal(populations.length, 4)
const seen = new Set()
const rows = []
for (const { api, quality, runs, clocks } of populations) {
  const id = api + '-' + quality
  seen.add(id)
  assert.ok(['webgl2', 'webgpu'].includes(api))
  assert.ok(['economy', 'balanced'].includes(quality))
  assert.ok(runs.length >= 3 && runs.length % 2 === 1)
  const bound = quality === 'economy' ? 1.25 : 1.35
  const original = runs[0].pair[0]
  const { size, width, height, shot, setup, stateHash } = original
  const samples = runs.map(({ first, pair }, index) => {
    assert.equal(first, index % 2 ? 'candidate' : 'before')
    const [a, b] = pair
    assert.equal(a.commit, 'b336c3c29a5201a614a36c88eec559d709f44657')
    for (const rec of pair) {
      assert.equal(rec.backend, api)
      assert.equal(rec.profile, quality)
      for (const key of [
        'size',
        'width',
        'height',
        'browser',
        'adapter',
        'shot',
        'setup',
        'stateHash',
        'warm',
        'count',
      ])
        assert.deepEqual(rec[key], original[key])
    }
    const before = summarize(a),
      candidate = summarize(b)
    const ratios = a.summary.total.map((n, i) => b.summary.total[i] / n)
    return { first, before, candidate, ratios }
  })
  const medians = [0, 1, 2, 3].map((i) => ranked(samples.map((r) => r.ratios[i])))
  const ranges = [0, 1, 2, 3].map((i) => {
    const a = samples.map((r) => r.ratios[i])
    return [Math.min(...a), Math.max(...a)].map(rounded)
  })
  const timers = clocks.map((c) =>
    !c
      ? { reason: 'No separate timer capture' }
      : {
          scope: c.scope,
          capability: c.capability,
          admitted: c.valid,
          rejected: c.rows.length - c.valid,
          reason: c.reason,
          msByPass: c.spans,
        },
  )
  rows.push({
    id,
    size,
    width,
    height,
    setupHash: digest({ shot, setup }),
    stateHash,
    bound,
    medianRatios: medians.map(rounded),
    ranges,
    pass: medians[0] <= bound && medians[1] <= bound,
    timers,
    samples,
  })
}
assert.equal(seen.size, 4)
const payload = source
  ? readFileSync(source)
  : gzipSync(Buffer.from(JSON.stringify(populations)), { level: 9 })
const report = {
  tag,
  raw: digest(payload),
  protocol:
    'S02 from tick 2 through tick 600. DPR 1. Same build of the software browser, size, camera, profile, inputs and two simulation ticks per draw. A pair uses two cold contexts. Alternate which process starts first. The guard uses the median of individual paired candidate/control ratios, separately for p50 and p95. No readback during these intervals.',
  units:
    'Nearest rank p50/p95/p99/worst; ms for cpu (issue and JS), fence (after issue), total (wall), raf (callback spacing, not display timing). Draw and upload counts are instrumented. Triangles count submitted triangle-list equivalents. Bytes are API buffer-write estimates; GL passes are runs of draw calls to one framebuffer. WebGPU submits and render passes come from the API. Timer runs are independent; overlapping spans must not be summed.',
  hardware: 'Not measured',
  rows,
}
if (!source) {
  mkdirSync(prefix, { recursive: true })
  writeFileSync(file, payload)
  writeFileSync(join(prefix, tag + '-cost.json'), JSON.stringify(report, null, 2) + '\n')
} else {
  const expected = load(source.replace(/-raw\.json\.gz$/, '-cost.json'))
  assert.deepEqual(JSON.parse(JSON.stringify(report)), expected)
}
for (const row of rows)
  console.log(
    row.id,
    row.pass,
    row.medianRatios.slice(0, 2),
    row.bound,
    'n=' + row.samples.reduce((t, s) => t + s.before.count, 0) + ' per revision',
  )
