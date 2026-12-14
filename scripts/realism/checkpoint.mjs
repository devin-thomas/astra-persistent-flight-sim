// Small, honest checkpoint. A complete film receipt is always checked
// separately. Work in progress is never a green slot or a live-device result.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync, gunzipSync } from 'node:zlib'
import { digest, match } from './harness.mjs'
import { shots, inspections, version } from './shots.mjs'
import { revisions } from './revisions.mjs'
const arg = (k, v) => process.argv.find((x) => x.startsWith('--' + k + '='))?.slice(k.length + 3) ?? v
const destination = arg('to', '.test-output/realism/checkpoint')
const input = arg('read', null)
const folder = (key) =>
  join(arg(key === 'control' ? 'before' : 'after', '../flight-realism-' + key), '.test-output/realism')
const cases = [
  ['webgl2', 'balanced', ''],
  ['webgpu', 'balanced', ''],
  ['webgl2', 'economy', '-low'],
  ['webgl2', 'balanced', '-all'],
  ['webgpu', 'balanced', '-all'],
]
const apis = ['webgl2', 'webgpu']
const profiles = ['economy', 'balanced', 'enhanced', 'extreme']
const take = shots.filter((s) => s.id.startsWith('tour-')).map((s) => s.id)
const more = {
  rotation: 60,
  gear: 60,
  landing: 60,
  contact: 90,
  seat: 90,
  sweep: 60,
  pan: 240,
  glint: 60,
  west: 132,
  east: 132,
  cloud: 90,
  dream: 90,
  passage: 240,
}
const files = apis.flatMap((api) =>
  profiles.flatMap((p) =>
    (p === 'balanced' ? [...take, ...Object.keys(more)] : take).map((id) => [api, p, id]),
  ),
)
const keys = ['control', 'summit']
const read = (file) => JSON.parse(readFileSync(file))
const select = (o, list) => Object.fromEntries(list.map((k) => [k, o[k]]))
const encode = (dir, name) => digest(readFileSync(join(dir, name)))
const expectedKeys = (n) =>
  (n === '-all' ? inspections : shots).flatMap((s) => (s.ticks ?? [0]).map((k) => s.id + '-' + k))
const testSource = (q, d) => {
  assert.ok(revisions[d].slice(0, 2).includes(q.commit))
  if (q.source) assert.equal(q.source, revisions[d][3])
  assert.equal(q.version, version)
}
const hash = (value) => assert.match(value, /^[a-f0-9]{64}$/)
function collect() {
  const records = [],
    films = []
  for (const [backend, profile, suffix] of cases) {
    const names = expectedKeys(suffix)
    const row = { backend, profile, suffix, expected: names.length }
    for (const side of keys) {
      const dir = join(folder(side), (side === 'control' ? 'before' : 'after') + suffix)
      const file = join(dir, backend + '.json')
      if (!existsSync(file)) continue
      const raw = read(file)
      testSource(raw, side)
      assert.equal(raw.backend, backend)
      assert.equal(raw.profile, profile)
      const record = (row[side] = {
        ...select(raw, [
          'commit',
          'source',
          'browser',
          'backend',
          'profile',
          'adapter',
          'version',
          'contexts',
          'viewport',
        ]),
        frames: [],
      })
      if (raw.contexts === 0) {
        record.interrupted = raw.frames.length
        continue
      }
      assert.deepEqual(
        raw.frames.map((x) => x.id),
        names,
      )
      for (const x of raw.frames) {
        const prefix = backend + '-' + x.id
        assert.equal(encode(dir, prefix + '.png'), x.sha256)
        assert.equal(digest(x.input), x.inputHash)
        const detail = encode(dir, prefix + '-crop.png')
        const hud = encode(dir, prefix + '-hud.png')
        record.frames.push({
          ...select(x, [
            'id',
            'tick',
            'version',
            'width',
            'height',
            'profile',
            'backend',
            'inputHash',
            'stateHash',
            'camera',
            'mode',
            'sha256',
            'crop',
          ]),
          detail,
          hud,
        })
      }
    }
    records.push(row)
  }
  for (const [backend, profile, id] of files) {
    const row = { backend, profile, id }
    for (const side of keys) {
      const dir = join(
        folder(side),
        side === 'control' ? 'before-motion' : 'motion',
        backend + '-' + profile,
        id,
      )
      const file = join(dir, 'motion.json')
      if (!existsSync(file)) continue
      const q = read(file)
      testSource(q, side)
      assert.equal(q.videoHash, encode(dir, 'motion.mp4'))
      assert.equal(q.frames.length, q.count)
      for (const [j, f] of q.frames.entries()) {
        assert.equal(f.index, j)
        assert.equal(f.tick, q.from + 2 * (j + 1))
        hash(f.hash)
        hash(f.png)
      }
      const item = select(q, [
        'id',
        'commit',
        'backend',
        'profile',
        'adapter',
        'browser',
        'count',
        'version',
        'frameRate',
        'ticksPerFrame',
        'videoHash',
        'decoded',
      ])
      row[side] = {
        ...item,
        controls: digest({ shot: q.shot, setup: q.setup }),
        states: digest(q.frames.map((f) => f.hash)),
        rgb: q.master?.raw ?? null,
        pixels: digest(q.frames.map((f) => f.png)),
      }
    }
    films.push(row)
  }
  return { version, records, films }
}
const data = input ? JSON.parse(gunzipSync(readFileSync(input))) : collect()
assert.equal(data.version, version)
assert.doesNotMatch(
  JSON.stringify(data),
  /https?:|localhost|127\.0\.0\.1|\/workspace\/|\/tmp\/|@|authorization|bearer/i,
)
assert.equal(data.records.length, cases.length)
assert.equal(data.films.length, files.length)
let single = 0,
  paired = 0,
  stillTotal = 0
const table = []
for (const [i, r] of data.records.entries()) {
  const [api, p, suffix] = cases[i]
  const names = expectedKeys(suffix)
  assert.deepEqual([r.backend, r.profile, r.suffix], [api, p, suffix])
  assert.equal(r.expected, names.length)
  stillTotal += names.length
  for (const d of keys) {
    const q = r[d]
    if (!q) continue
    testSource(q, d)
    assert.deepEqual(
      q.frames.map((x) => x.id),
      q.contexts >= 1 ? names : [],
    )
    for (const f of q.frames) {
      for (const key of ['detail', 'hud', 'inputHash', 'stateHash', 'sha256']) hash(f[key])
      assert.equal(f.backend, api)
      assert.equal(f.profile, p)
    }
  }
  const count = keys.map((k) => r[k]?.contexts ?? 0)
  const locked = Math.min(...count)
  if (locked) {
    for (const k of ['browser', 'adapter', 'viewport']) assert.deepEqual(r.control[k], r.summit[k])
    for (const [j, x] of r.control.frames.entries()) match(x, r.summit.frames[j])
    single += names.length
    if (locked >= 2) paired += names.length
  }
  table.push({
    backend: api,
    profile: p,
    kind: suffix === '-all' ? 'inspection' : 'base',
    n: names.length,
    contexts: count,
    matched: locked > 0,
    repeated: locked >= 2,
  })
}
const motion = []
let complete = 0,
  extra = 0,
  slots = 0
for (const [i, q] of data.films.entries()) {
  const [api, p, id] = files[i],
    n = more[id] ?? 240
  assert.deepEqual([q.backend, q.profile, q.id], [api, p, id])
  for (const d of keys) {
    const r = q[d]
    if (!r) continue
    testSource(r, d)
    assert.deepEqual(
      [r.id, r.backend, r.profile, r.frameRate, r.ticksPerFrame, r.count],
      [id, api, p, 60, 2, n],
    )
    assert.equal(r.decoded.r_frame_rate, '60/1')
    assert.equal(+r.decoded.nb_read_frames, n)
    for (const k of ['controls', 'videoHash', 'states', 'pixels']) hash(r[k])
    if (r.rgb) assert.match(r.rgb, /^SHA256=[a-f0-9]{64}$/)
  }
  if (q.control && q.summit) {
    for (const k of ['browser', 'adapter', 'controls', 'states', 'decoded'])
      assert.deepEqual(q.control[k], q.summit[k])
    if (take.includes(id)) complete++
    else extra++
    slots += n
  }
  motion.push({
    backend: api,
    profile: p,
    id,
    count: n,
    result:
      q.control && q.summit ? 'matched' : q.control ? 'control only' : q.summit ? 'candidate only' : 'open',
  })
}
const report = {
  version,
  control: revisions.control[0],
  candidate: revisions.summit[0],
  hash: digest(data),
  frames: { expected: stillTotal, matched: single, bothRepeated: paired, table },
  motion: {
    expected: take.length * apis.length * profiles.length,
    matched: complete,
    extraExpected: Object.keys(more).length * apis.length,
    extraMatched: extra,
    ticksPerFrame: 2,
    slotCount: slots,
    table: motion,
  },
}
if (!input) {
  mkdirSync(destination, { recursive: true })
  writeFileSync(join(destination, 'checkpoint.json.gz'), gzipSync(JSON.stringify(data), { level: 9 }))
  writeFileSync(join(destination, 'checkpoint.json'), JSON.stringify(report, null, 2) + '\n')
} else {
  const summary = read(input.replace(/\.gz$/, ''))
  assert.deepEqual(report, summary)
}
console.log('Verified shot matches:', single, 'of', stillTotal, 'of which repeated in both:', paired)
console.log(
  'Pose-matched tour pairs:',
  complete,
  'of',
  report.motion.expected,
  'plus extensions:',
  extra,
  'of',
  report.motion.extraExpected,
)
console.log('Metadata checkpoint only. No approval of unrendered cells or performance.')
