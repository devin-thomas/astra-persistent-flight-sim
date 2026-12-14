// Short sequential crossover for cost attribution only. Not the matched guard.
// Pass --read=<archive> to audit a capsule without any browser jobs.
import { gzipSync, gunzipSync } from 'node:zlib'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { digest } from './harness.mjs'
const option = (k, v) => process.argv.find((x) => x.startsWith('--' + k + '='))?.slice(k.length + 3) ?? v
const stages = option('stages', 'control,ice,heat,ferry').split(',')
const into = option('to', '.test-output/realism/proof')
const source = option('read', null)
const label = option('tag', 'chain')
const load = (d, k) =>
  JSON.parse(readFileSync(join('../flight-realism-' + d, '.test-output/realism', k + '.json')))
const cases = ['economy', 'balanced']
const raw = source
  ? readFileSync(source)
  : gzipSync(
      Buffer.from(
        JSON.stringify(
          cases.map((quality) => ({
            quality,
            visits: stages.map((tag) => ({
              tag,
              trace: load(tag, 'bench/' + label + '-webgl2-' + quality),
              isolate: ['ice', 'control'].includes(tag)
                ? null
                : load(tag, 'cost/pose-webgl2-' + quality + '-msaa'),
            })),
          })),
        ),
      ),
      { level: 9 },
    )
const data = JSON.parse(gunzipSync(raw))
const sample = (v) =>
  [0.5, 0.95, 0.99, 1].map(
    (p) =>
      +v
        .slice()
        .sort((a, b) => a - b)
        [Math.ceil(p * v.length) - 1].toFixed(3),
  )
const dist = (frames, k) => sample(frames.map((r) => r[k]))
const rows = data.map(({ quality, visits }) => {
  const control = visits[0].trace
  assert.equal(control.commit, 'b336c3c29a5201a614a36c88eec559d709f44657')
  const entries = visits.map(({ tag, trace, isolate }) => {
    for (const field of [
      'browser',
      'size',
      'adapter',
      'backend',
      'profile',
      'shot',
      'setup',
      'stateHash',
      'width',
      'height',
      'warm',
      'count',
    ])
      assert.deepEqual(trace[field], control[field], field)
    assert.equal(trace.profile, quality)
    assert.equal(trace.frames.length, trace.warm + trace.count)
    assert.equal(trace.backend, 'webgl2')
    assert.deepEqual(dist(trace.frames.slice(trace.warm), 'total'), trace.summary.total)
    const splits = isolate?.results.map(({ imageHash, frame, mode, rows: frames, output, losses }) => {
      if (imageHash) {
        assert.ok(frame.opaqueStride4 > 100)
        assert.equal(frame.width, trace.width)
        assert.equal(frame.height, trace.height)
        assert.equal(imageHash, isolate.results[0].imageHash)
      }
      assert.deepEqual(losses, [])
      return {
        mode,
        imageHash,
        frame,
        n: frames.length,
        output,
        cpu: dist(frames, 'cpu'),
        total: dist(frames, 'total'),
        calls: dist(frames, 'calls'),
        tri: dist(frames, 'tri'),
      }
    })
    const ratios = trace.summary.total.map((n, i) => +(n / control.summary.total[i]).toFixed(3))
    console.log(quality, tag, trace.summary.total, ratios.slice(0, 2))
    return { tag, commit: trace.commit, clock: trace.utc, summary: trace.summary, ratios, splits }
  })
  return { quality, n: control.count, warm: control.warm, stateHash: control.stateHash, entries }
})
const report = {
  raw: digest(raw),
  label,
  rows,
  protocol:
    'Pilot, not acceptance. One WebGL2 cycle per revision; same flight, canvas, DPR, profile and camera. Times are ms, shown as p50, p95, p99, maximum. The second test isolates a fixed pose, not that cycle. Full-repeat gives a noise check. Freeze skips depth work but samples the same stationary map; shadow also removes shadow receival. Surfaces substitutes one basic material on land and sea. Atmosphere disables aerial fog. Bulksky substitutes a flat skydome. Variants can interact. Never sum estimated savings.',
}
if (source)
  assert.deepEqual(
    JSON.parse(JSON.stringify(report)),
    JSON.parse(readFileSync(source.replace('-raw.json.gz', '-cost.json'))),
  )
else {
  mkdirSync(into, { recursive: true })
  writeFileSync(join(into, label + '-raw.json.gz'), raw)
  writeFileSync(join(into, label + '-cost.json'), JSON.stringify(report, null, 2) + '\n')
}
