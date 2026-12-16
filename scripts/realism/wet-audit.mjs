// Audit the raw guest captures before reducing them to the public receipt.
// This intentionally fails on --quick output, partial runs or stale PNGs.
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { PNG } from 'pngjs'
import assert from 'node:assert/strict'
import { digest } from './harness.mjs'

const root = '.test-output'
const read = (name) => JSON.parse(readFileSync(join(root, name + '.json'), 'utf8'))
const loss = read('wet-loss')
const split = process.argv.includes('--split-guests')
const sessions = (split ? ['touch', 'desktop'] : ['results']).map((id) => read('realism/wet-guest/' + id))
const guest = sessions.flatMap((report) => report.receipts)
if (split) {
  assert.deepEqual(
    sessions.map((x) => x.receipts.length),
    [6, 2],
  )
  assert.ok(sessions[0].receipts.every((x) => x.id !== 'desktop'))
  assert.ok(sessions[1].receipts.every((x) => x.id === 'desktop'))
}
const apiNames = ['webgl2', 'webgpu']
const fleet = ['prop', 'jet', 'halo', 'glider']
const sequence = read('realism/wet-takeoff/evidence'),
  park = read('realism/showers/evidence'),
  haze = read('realism/haze/evidence')
const git = (ref) => execFileSync('git', ['rev-parse', ref], { encoding: 'utf8' }).trim()
for (const report of [loss, ...sessions]) {
  assert.equal(report.commit, git('HEAD'))
  assert.equal(report.dirty, false)
}
assert.equal(loss.rows.length, 2)
assert.equal(guest.length, 8)
assert.equal(sequence.length, 8)
assert.equal(park.length, 8)
assert.equal(haze.length, 20)
function check(folder, key, rows) {
  const result = {}
  let base
  let changed
  for (const frame of rows) {
    assert.ok(!result[frame.name])
    const file = join(root, 'realism', folder, key + '-' + frame.name + '.png')
    const image = PNG.sync.read(readFileSync(file))
    assert.equal(image.width, frame.width)
    assert.equal(image.height, frame.height)
    assert.equal(digest(image.data), frame.rgb, file)
    if (frame.name === 'wet') base = image.data
    if (frame.name === 'wake' || frame.difference) {
      assert.ok(base, 'Missing wet image')
      assert.equal(image.data.length, base.length)
      let count = 0
      for (let i = 0; i < base.length; i += 4) {
        const delta =
          Math.abs(base[i] - image.data[i]) +
          Math.abs(base[i + 1] - image.data[i + 1]) +
          Math.abs(base[i + 2] - image.data[i + 2])
        if (delta >= 9) count++
      }
      if (frame.name === 'wake') changed = count
      else assert.equal(count, frame.difference.count, file)
    }
    result[frame.name] = frame
  }
  assert.deepEqual(result.wet.work, result.restored.work)
  assert.equal(result.wet.rgb, result.restored.rgb)
  return { ...result, changed }
}
const rolls = [],
  phones = [],
  tree = [],
  states = new Map()
let images = 0
for (const api of apiNames) {
  for (const aircraft of fleet) {
    const row = sequence.find((r) => r.api === api && r.aircraft === aircraft)
    const stills = park.find((r) => r.backend === api && r.aircraft === aircraft)
    assert.ok(row && stills)
    const id = api + '-' + aircraft
    const moving = check('wet-takeoff', id, row.takes)
    const stopped = check('showers', id, stills.evidence)
    images += row.takes.length + stills.evidence.length
    assert.ok(row.changed > 50)
    assert.equal(row.changed, moving.changed)
    assert.equal(moving.wet.tick, row.tick)
    assert.equal(moving.wet.state, moving.combined.state)
    assert.equal(moving.wake.state, moving.wet.state)
    assert.equal(stopped.mirror.work.passes, stopped.wet.work.passes + 1)
    assert.deepEqual(stopped.beads.work, stopped.wet.work)
    assert.ok(stopped.mirror.difference.count > 80 && stopped.beads.difference.count > 10)
    assert.ok(stopped.mirror.difference.box[1] > stopped.beads.difference.box[3])
    assert.equal(moving.combined.rgb, moving.repeated.rgb)
    assert.equal(moving.wake.work.triangles - moving.wet.work.triangles, 46 * row.activeWheels)
    assert.equal(moving.wake.work.calls - moving.wet.work.calls, 1)
    assert.equal(moving.wet.work.passes, moving.wake.work.passes)
    assert.equal(moving.combined.work.passes - moving.wet.work.passes, 1)
    assert.equal(
      stopped.both.difference.count,
      stopped.mirror.difference.count + stopped.beads.difference.count,
    )
    if (aircraft === 'prop') {
      for (const key of ['parked', 'seat', 'aloft']) assert.equal(moving[key].rgb, moving[key + '-on'].rgb)
      assert.equal(moving.playback.state, moving.wet.state)
    }
    if (states.has(aircraft)) assert.equal(states.get(aircraft), moving.wet.state)
    states.set(aircraft, moving.wet.state)
    rolls.push({
      api,
      aircraft,
      world: row.world,
      tick: row.tick,
      pose: row.pose,
      state: moving.wet.state,
      loadedWheels: row.activeWheels,
      changedPixels: row.changed,
      wet: moving.wet.work,
      spray: moving.wake.work,
      combined: moving.combined.work,
      originalWet: moving.wet.rgb,
      restored: moving.restored.rgb,
      parkedMirror: stopped.mirror.difference,
      parkedGlass: stopped.beads.difference,
    })
  }
  const recovery = loss.rows.find((r) => r.backend === api)
  assert.equal(recovery.restored, 'webgl2')
  assert.equal(recovery.tick, 1170)
  assert.equal(recovery.continued, 1180)
  for (const id of ['small', 'notch', 'portrait', 'desktop']) {
    const r = guest.find((r) => r.id === id && r.api === api)
    const { width, height, profile, actions, completion, inset, reduce } = r
    const targets = actions.filter((a) =>
      ['agent:wet', 'puddles', 'beads', 'showers', 'spray'].includes(a.action),
    )
    assert.ok(targets.some((a) => a.action === 'agent:wet'))
    const minimum = Math.min(...targets.flatMap((a) => [a.width, a.height]))
    if (id === 'desktop') {
      assert.equal(completion.result.tick, 5016)
      assert.equal(completion.tick, 7080)
      assert.equal(completion.phase, 'ground')
      assert.ok(completion.paused && completion.lifted)
    } else {
      assert.ok(minimum >= 44)
      for (const action of ['puddles', 'beads', 'showers'])
        assert.ok(targets.some((t) => t.action === action))
      assert.equal(
        targets.some((t) => t.action === 'spray'),
        !reduce && profile !== 'economy',
      )
    }
    const captures = {}
    for (const name of ['menu', 'rolling', ...(completion ? ['rotation', 'stopped'] : ['studies'])]) {
      const file = [id, api, name].join('-') + '.png'
      const bytes = readFileSync(join(root, 'realism/wet-guest', file))
      const screen = PNG.sync.read(bytes)
      assert.deepEqual([screen.width, screen.height], [width, height])
      captures[name] = digest(bytes)
    }
    phones.push({ id, api, width, height, inset, profile, reduce, minTarget: minimum, completion, captures })
  }
  for (const label of ['coverage', 'current']) {
    const rows = haze.filter((r) => r.api === api && r.label === label)
    assert.equal(rows.length, 5)
    const peak = Math.max(...rows.map((r) => r.peak))
    if (label === 'current') assert.ok(peak < 24)
    tree.push({
      api,
      label,
      angles: rows.length,
      brightPixels: rows.reduce((v, r) => v + r.peaking, 0),
      peak,
    })
  }
}
assert.equal(images, 94)
// Unscaled crops. Both halves show the same candidate frame with only
// one effect switched. Do not use these to compare two app releases.
const proof = join(root, 'realism/proof')
mkdirSync(proof, { recursive: true })
const crops = []
for (const [id, folder, key, range] of [
  ['glass', 'showers', ['prop-wet', 'prop-beads'], [476, 200, 392, 160]],
  ['reflection', 'showers', ['prop-wet', 'prop-mirror'], [334, 447, 622, 271]],
  ['contact', 'wet-takeoff', ['prop-wet', 'prop-wake'], [21, 320, 686, 260]],
  ['tree', 'haze', ['coverage', 'current'], [302, 40, 942, 176]],
]) {
  const [x, y, width, height] = range
  const out = new PNG({ width, height: height * 2 })
  const inputs = key.map((name, index) => {
    const file = 'webgl2-' + name + '.png'
    const data = readFileSync(join(root, 'realism', folder, file))
    const image = PNG.sync.read(data)
    assert.deepEqual([image.width, image.height], [1280, 720])
    PNG.bitblt(image, out, x, y, width, height, 0, height * index)
    return { file, hash: digest(data) }
  })
  const png = PNG.sync.write(out)
  writeFileSync(join(proof, id + '.png'), png)
  crops.push({ id, folder, range, inputs, hash: digest(png) })
}
const payload = {
  crops,
  guestRuns: sessions.map(({ commit, utc, receipts }) => ({
    commit,
    utc,
    routes: receipts.map(({ id, api }) => id + '-' + api),
  })),
  source: git('HEAD:src'),
  software: true,
  images,
  rolls,
  phones,
  tree,
  deviceLoss: loss.rows,
}
writeFileSync(join(proof, 'rain.json'), JSON.stringify(payload, null, 2) + '\n')
console.log(
  images,
  'PNG frames verified,',
  rolls.length,
  'rolls,',
  phones.length,
  'guest routes,',
  loss.rows.length,
  'forced recoveries',
)
