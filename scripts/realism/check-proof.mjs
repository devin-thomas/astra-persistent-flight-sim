// Recalculate the numbers from immutable synthetic receipts. For pixel-level
// revalidation, rerun plates and film against the actual masters as described
// in evidence/realism/REPRODUCE.md; the repository carries digests, not GBs
// of replacement images, and this checker cannot sign off art or hardware.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { revisions } from './revisions.mjs'
import { shots, inspections, version } from './shots.mjs'

const root = 'evidence/realism'
const file = (name) => join(root, name)
const text = (name) => readFileSync(file(name), 'utf8')
const load = (name) => JSON.parse(text(name))
const replay = (script, name, ...args) => {
  const cmd = ['scripts/realism/' + script + '.mjs', '--read=' + file(name), ...args]
  execFileSync(process.execPath, cmd, { stdio: ['ignore', 'pipe', 'inherit'] })
  console.log('Recomputed', name)
}
const hash = (value) => assert.match(value, /^[a-f0-9]{64}$/)
const equalSet = (a, b) => {
  assert.equal(a.length, b.length)
  assert.equal(new Set(a).size, a.length)
  assert.deepEqual(new Set(a), new Set(b))
}
const apis = ['webgl2', 'webgpu']
const profiles = ['economy', 'balanced', 'enhanced', 'extreme']
const shotsAt = (rows) => rows.flatMap((shot) => (shot.ticks ?? [0]).map((t) => shot.id + '-' + t))

function frames() {
  const p = load('plates.json')
  assert.deepEqual(p.sourceKeys, [revisions.control[3], revisions.summit[3]])
  assert.equal(p.version, version)
  const basic = shotsAt(shots),
    extended = shotsAt(inspections)
  equalSet(
    p.receipts.map((v) => v.backend + ':' + v.dst),
    ['webgl2:after', 'webgl2:after-low', 'webgpu:after', 'webgl2:after-all', 'webgpu:after-all'],
  )
  const ids = [...new Set([...basic, ...extended])]
  equalSet(Object.keys(p.definition), ids)
  assert.equal(p.uniqueStates, ids.length)
  assert.equal(p.comparisons, basic.length * 3 + extended.length * 2)
  for (const r of p.receipts) {
    assert.ok(r.contexts.every((k) => k >= 2))
    assert.equal(r.count, r.pairs.length)
    assert.equal(r.profile, r.dst === 'after-low' ? 'economy' : 'balanced')
    equalSet(
      r.pairs.map((x) => x.id),
      r.dst === 'after-all' ? extended : basic,
    )
    for (const x of r.pairs) {
      const k = p.definition[x.id]
      for (const field of ['state', 'input']) {
        hash(x[field])
        assert.equal(x[field], k[field])
      }
      const [left, top, w, h] = x.crop
      assert.ok(
        left >= 0 && top >= 0 && w > 0 && h > 0 && left + w <= x.viewport[0] && top + h <= x.viewport[1],
      )
      for (const y of [x.control, x.candidate]) {
        hash(y.image)
        hash(y.rawDetail)
        assert.ok(y.triangles > 0 && y.draws > 0)
      }
      hash(x.candidate.hud)
    }
  }
  assert.equal(p.decks.length, 12)
  equalSet(
    p.decks.map((d) => [d.id, d.backend, d.profile].join(':')),
    [...new Set(p.decks.map((d) => d.id))].flatMap((id) =>
      ['webgpu:balanced', 'webgl2:balanced', 'webgl2:economy'].map((k) => id + ':' + k),
    ),
  )
  for (const x of p.decks) {
    hash(x.control)
    hash(x.candidate)
  }
  console.log(p.comparisons, 'frame receipts,', p.decks.length, 'deck receipts')
}
function films() {
  const f = load('films.json')
  const tours = shots.filter((k) => k.id.startsWith('tour-')).map((k) => k.id)
  const extras = {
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
  const required = apis.flatMap((api) =>
    profiles.flatMap((q) =>
      (q === 'balanced' ? [...tours, ...Object.keys(extras)] : tours).map((id) => api + ':' + q + ':' + id),
    ),
  )
  equalSet(
    f.receipts.map((q) => q.api + ':' + q.quality + ':' + q.id),
    required,
  )
  assert.equal(f.cells, tours.length * profiles.length * apis.length)
  assert.equal(f.complete, true)
  assert.equal(f.extras, Object.keys(extras).length * apis.length)
  const states = new Map()
  for (const x of f.receipts) {
    assert.equal(x.control, revisions.control[1])
    assert.ok(revisions.summit.slice(0, 2).includes(x.candidate))
    assert.equal(x.hz, 60)
    hash(x.shotHash)
    hash(x.stateStream)
    if (states.has(x.id)) assert.equal(x.stateStream, states.get(x.id))
    states.set(x.id, x.stateStream)
    assert.equal(x.frames, extras[x.id] ?? 240)
    assert.equal(x.count, x.frames)
    for (const y of [x.old, x.new]) {
      hash(y.mp4)
      hash(y.pngStream)
      assert.match(y.rgb, /^SHA256=[a-f0-9]{64}$/)
      assert.ok(y.keptPng.every((k) => k >= 0 && k < x.frames))
      assert.equal(y.stream.r_frame_rate, '60/1')
      assert.equal(+y.stream.nb_read_frames, x.frames)
      if (!extras[x.id]) assert.equal(y.unique, x.count)
    }
  }
  assert.equal(
    f.pairs,
    f.receipts.reduce((n, x) => n + x.count, 0),
  )
  console.log(f.cells, 'tour pairs,', f.extras, 'other matched cuts,', f.pairs, 'paired samples')
}
function fence() {
  for (const tag of ['release', 'recheck']) {
    replay('throughput', 'fences/' + tag + '-raw.json.gz', '--tag=' + tag)
    const q = load('fences/' + tag + '-cost.json')
    assert.equal(q.rows.length, 4)
    for (const x of q.rows) {
      assert.equal(x.samples.length, 3)
      for (const s of x.samples) assert.equal(s.before.count, 240)
    }
  }
  replay('chain', 'fences/chain-raw.json.gz')
}
function evidence() {
  replay('capsule', 'controls.json.gz')
  replay('memory', 'allocation.json.gz')
  assert.equal(load('allocation.json').rows.length, 24)
  const ids = [...text('REGISTER.md').matchAll(/^\| (0\d\d) \|/gm)].map((m) => Number(m[1]))
  equalSet(
    ids,
    Array.from({ length: 44 }, (_, i) => i + 32),
  )
  console.log('44 ticket entries accounted for, not 44 release sign-offs')
}
function checkpoint() {
  fence()
  execFileSync(process.execPath, ['scripts/realism/reference.mjs'], { stdio: 'inherit' })
  execFileSync(process.execPath, ['scripts/realism/readback.mjs', '--check'], { stdio: 'inherit' })
  replay('studies', 'studies.json.gz')
  replay('optics', 'optics-pilot.json.gz', '--pilot')
  replay('checkpoint', 'checkpoint.json.gz')
  const index = load('checkpoint.json')
  const f = load('films-webgl2-balanced.json')
  const reel = load('four-flights.json')
  const full = shots.filter((s) => s.id.startsWith('tour-')).map((s) => s.id)
  assert.equal(index.motion.matched, 4)
  assert.equal(index.motion.expected, 32)
  assert.equal(index.motion.extraExpected, 26)
  assert.equal(index.frames.expected, 359)
  assert.equal(f.complete, false)
  assert.equal(f.cells, 4)
  assert.equal(f.pairs, 960)
  assert.equal(f.extras, 0)
  equalSet(
    f.receipts.map((q) => q.id),
    full,
  )
  for (const r of f.receipts) {
    assert.equal(r.control, revisions.control[1])
    assert.ok(revisions.summit.slice(0, 2).includes(r.candidate))
    assert.equal(r.quality, 'balanced')
    assert.equal(r.api, 'webgl2')
    assert.equal(r.frames, 240)
    assert.deepEqual(r.raster, [1280, 720])
    assert.equal(r.hz, 60)
    hash(r.stateStream)
    for (const y of [r.old, r.new]) {
      hash(y.mp4)
      hash(y.pngStream)
      assert.match(y.rgb, /^SHA256=[a-f0-9]{64}$/)
      assert.equal(y.unique, 240)
      assert.equal(+y.stream.nb_read_frames, 240)
      assert.equal(y.stream.r_frame_rate, '60/1')
    }
  }
  hash(reel.sha256)
  assert.equal(reel.source, 'webgl2-balanced')
  assert.deepEqual(
    reel.inputPairs,
    f.receipts.map((q) => q.stateStream),
  )
  assert.equal(reel.unique, 960)
  assert.equal(+reel.nb_read_frames, 960)
  assert.equal(reel.r_frame_rate, '60/1')
  assert.equal(+reel.duration, 16)
  const previous = load('verification/first.json')
  const clean = load('verification/isolated.json')
  assert.equal(previous.commit, revisions.summit[0])
  assert.equal(previous.dirty, false)
  assert.ok(previous.results.some((r) => r.exit !== 0))
  assert.equal(clean.tree, '2f439d5a33d6a91f6104136eec1d528d8084b59b')
  assert.equal(clean.dirty, false)
  assert.equal(clean.results.length, 19)
  assert.equal(clean.results.find((r) => r.task === 'test').tests, 50)
  assert.ok(clean.results.every((r) => r.exit === 0))
  assert.equal(clean.receipts.length, 15)
  for (const r of clean.receipts) {
    assert.equal(r.fresh, true)
    assert.equal(r.dirty, false)
    hash(r.sha256)
  }
  for (const doc of ['REGISTER.md', 'STATUS.md']) {
    const ids = [...text(doc).matchAll(/^\| (0\d\d) \|/gm)].map((m) => Number(m[1]))
    equalSet(
      ids,
      Array.from({ length: 44 }, (_, i) => i + 32),
    )
  }
  console.log('Verified the checkpoint only: four of 32 tour pairs. The complete matrix remains open.')
}

const groups = { fence, frames, films, evidence, checkpoint }
const names = process.argv.slice(2)
for (const key of names.length ? names : ['fence', 'frames', 'films', 'evidence']) {
  assert.ok(Object.hasOwn(groups, key), 'unknown evidence group ' + key)
  groups[key]()
}
