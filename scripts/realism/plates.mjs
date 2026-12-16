// Offline validation of original/candidate stills. Source and state digests
// are not perceptual scores. HUD is a separate DOM screenshot, never graded
// into the renderer capture. No missing profile is silently substituted.
import { match, digest } from './harness.mjs'
import { shots, inspections, version, viewport } from './shots.mjs'
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import assert from 'node:assert/strict'
const flag = (k, v) => process.argv.find((x) => x.startsWith('--' + k + '='))?.slice(k.length + 3) ?? v
const roots = [flag('before', '../flight-realism-control'), flag('after', '.')].map((dir) =>
  join(dir, '.test-output', 'realism'),
)
const output = flag('to', '.test-output/realism/proof')
const cases = [
  ['webgl2', 'balanced', shots, 'before', 'after'],
  ['webgpu', 'balanced', shots, 'before', 'after'],
  ['webgl2', 'economy', shots, 'before-low', 'after-low'],
  ['webgl2', 'balanced', inspections, 'before-all', 'after-all'],
  ['webgpu', 'balanced', inspections, 'before-all', 'after-all'],
]
const receipts = [],
  decks = [],
  sources = [new Set(), new Set()],
  browsers = new Set(),
  states = new Map(),
  definition = {}
const read = (...p) => JSON.parse(readFileSync(join(...p), 'utf8'))
const sha = (...p) => digest(readFileSync(join(...p)))
const dims = (...p) => {
  const b = readFileSync(join(...p))
  return [b.readUInt32BE(16), b.readUInt32BE(20)]
}
for (const [backend, profile, rows, src, dst] of cases) {
  const dirs = roots.map((r, i) => join(r, i ? dst : src))
  const manifests = dirs.map((dir) => read(dir, backend + '.json'))
  assert.equal(manifests[0].commit, 'b336c3c29a5201a614a36c88eec559d709f44657')
  assert.deepEqual(manifests[0].adapter, manifests[1].adapter)
  const keys = rows.flatMap((shot) => (shot.ticks ?? [0]).map((tick) => shot.id + '-' + tick))
  for (const [i, m] of manifests.entries()) {
    assert.equal(m.version, version)
    assert.equal(m.backend, backend)
    assert.equal(m.profile, profile)
    assert.deepEqual(m.viewport, viewport)
    assert.ok(m.contexts >= 2)
    sources[i].add(m.source)
    browsers.add(m.browser)
    assert.equal(m.frames.length, keys.length)
    assert.deepEqual(new Set(m.frames.map((f) => f.id)), new Set(keys))
  }
  const pairs = []
  for (const id of keys) {
    const [a, b] = manifests.map((m) => m.frames.find((s) => s.id === id))
    match(a, b)
    assert.deepEqual(a.input, b.input)
    assert.equal(a.mode, 'recorded')
    assert.equal(a.backend, backend)
    assert.equal(a.profile, profile)
    assert.equal(digest(a.input), a.inputHash)
    if (states.has(id)) assert.equal(states.get(id), a.stateHash, 'state differs across APIs at ' + id)
    states.set(id, a.stateHash)
    definition[id] ??= { tick: a.tick, input: a.inputHash, state: a.stateHash, camera: a.camera }
    const file = backend + '-' + id
    const pair = { id, viewport: [a.width, a.height], state: b.stateHash, input: b.inputHash, crop: b.crop }
    for (const [i, frame] of [a, b].entries()) {
      assert.equal(sha(dirs[i], file + '.png'), frame.sha256)
      assert.deepEqual(dims(dirs[i], file + '.png'), [frame.width, frame.height])
      assert.deepEqual(dims(dirs[i], file + '-crop.png'), frame.crop.slice(2))
      const hud = join(dirs[i], file + '-hud.png')
      if (i === 1) assert.ok(existsSync(hud), 'missing paired user view: ' + file)
      pair[i ? 'candidate' : 'control'] = {
        image: frame.sha256,
        rawDetail: sha(dirs[i], file + '-crop.png'),
        hud: existsSync(hud) ? sha(hud) : null,
        triangles: frame.work.triangles,
        draws: frame.work.calls,
        passes: frame.work.passes,
      }
    }
    pairs.push(pair)
  }
  if (rows === shots) {
    const sets = dirs.map((dir) => read(dir, backend + '-deck.json'))
    for (const [i, a] of sets[0].entries()) {
      const b = sets[1][i]
      for (const k of ['id', 'backend', 'profile', 'adapter', 'width', 'height', 'aircraft', 'ui'])
        assert.deepEqual(a[k], b[k])
      assert.equal(b.ui.visible, true)
      assert.equal(b.profile, profile)
      assert.equal(b.backend, backend)
      const file = backend + '-' + b.id + '.png'
      for (const [j, d] of [a, b].entries()) assert.equal(d.digest, sha(dirs[j], file))
      decks.push({
        id: a.id,
        backend,
        profile,
        size: [a.width, a.height],
        raster: [a.ui.w, a.ui.h],
        control: a.digest,
        candidate: b.digest,
      })
    }
  }
  receipts.push({
    backend,
    profile,
    version,
    src,
    dst,
    count: pairs.length,
    // Identity checked above; do not copy adapter details into public evidence.
    contexts: manifests.map((m) => m.contexts),
    pairs,
  })
}
assert.equal(browsers.size, 1)
for (const s of sources) assert.equal(s.size, 1)
assert.equal(decks.length, 12)
const totals = receipts.reduce((total, q) => total + q.count, 0)
const summary = {
  version,
  browser: [...browsers][0],
  sourceKeys: sources.map((x) => [...x][0]),
  note: 'Source fingerprint covers src, public, index.html, package-lock and Vite config. Pair requires camera, backend, input, exact simulation result, target, tick and framebuffer equality. PNG digest difference alone does not certify quality.',
  uniqueStates: states.size,
  comparisons: totals,
  decks,
  receipts,
  definition,
}
mkdirSync(output, { recursive: true })
writeFileSync(join(output, 'plates.json'), JSON.stringify(summary) + '\n')
console.log(totals, 'exact frame pairs,', states.size, 'fixture positions,', decks.length, 'deck comparisons')
