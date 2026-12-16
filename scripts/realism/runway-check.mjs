// Offline regression check for a specific calibrated cross-track view.
// Render the two west inspections in each *built* checkout first (see the
// Northpoint receipt). The region is inside the painted surface, not the
// shoulder, in all four views. This colour test is not general segmentation.
import assert from 'node:assert/strict'
import { PNG } from 'pngjs'
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { digest, match } from './harness.mjs'
import { inspections, viewport } from './shots.mjs'

const option = (key, fallback) =>
  process.argv.find((x) => x.startsWith('--' + key + '='))?.slice(key.length + 3) ?? fallback
const control = option('control', '../phone-base/.test-output/realism/runway')
const after = option('after', '.test-output/realism/runway')
const out = option('out', '.test-output/realism/proof')
const roi = { left: 0, top: 631, width: 1280, height: 30 }
const results = []
const data = (path, api) => JSON.parse(readFileSync(join(path, api + '.json')))
const occupancy = (folder, frame) => {
  const png = readFileSync(join(folder, frame.backend + '-' + frame.id + '.png'))
  assert.equal(digest(png), frame.sha256)
  const { width, height, data } = PNG.sync.read(png)
  assert.deepEqual({ width, height }, viewport)
  assert.equal(roi.width, width)
  let grass = 0
  for (let y = roi.top; y < roi.top + roi.height; y++) {
    for (let x = roi.left; x < roi.left + roi.width; x++) {
      const i = 4 * (y * width + x)
      if (Math.min(data[i], data[i + 1]) - data[i + 2] >= 6) grass++
    }
  }
  return { sha256: frame.sha256, grass }
}
for (const api of ['webgl2', 'webgpu']) {
  const before = data(control, api),
    now = data(after, api)
  assert.equal(before.commit, '30d019449ea470623117a2f4ded04fa9061483a9')
  assert.deepEqual(before.adapter, now.adapter)
  assert.equal(before.browser, now.browser)
  assert.notEqual(before.source, now.source)
  for (const report of [before, now]) {
    assert.equal(report.profile, 'balanced')
    assert.equal(report.backend, api)
    assert.ok(report.contexts >= 1)
    assert.equal(report.dirty, false, 'Capture from a clean source checkout.')
  }
  for (const shot of inspections.filter((s) => /^west(479|481)$/.test(s.id))) {
    const id = shot.id + '-0'
    const [a, b] = [before, now].map((r) => r.frames.find((f) => f.id === id))
    assert.ok(a && b, 'Missing ' + api + ' ' + id)
    match(a, b)
    assert.deepEqual(a.input, b.input)
    assert.equal(a.inputHash, digest(a.input))
    assert.equal(a.mode, 'recorded')
    assert.equal(a.tick, 0)
    const controlFrame = occupancy(control, a),
      candidate = occupancy(after, b)
    // Reject a missing repro as well as a regression. The control threshold
    // leaves wide headroom for small renderer-specific rounding differences.
    assert.ok(controlFrame.grass > 1000, 'Control did not reproduce the broken strip')
    assert.equal(candidate.grass, 0, 'Terrain broke through the strip')
    results.push({
      api,
      id,
      browser: now.browser,
      inputHash: b.inputHash,
      stateHash: b.stateHash,
      before: { commit: before.commit, source: before.source, ...controlFrame },
      after: { commit: now.commit, source: now.source, ...candidate },
    })
    console.log(api, id, controlFrame.grass, '->', candidate.grass, 'of', roi.width * roi.height)
  }
}
assert.equal(results.length, 4)
for (const row of results) {
  const pair = results.find((r) => r.id === row.id && r.api !== row.api)
  assert.ok(pair)
  assert.equal(row.stateHash, pair.stateHash)
  assert.equal(row.inputHash, pair.inputHash)
}
mkdirSync(out, { recursive: true })
writeFileSync(join(out, 'runway.json'), JSON.stringify({ roi, results }, null, 2) + '\n')

// Unscaled crops, public phone build above, candidate below. Keep all
// columns and the bottom 208 rows so the ramp is in frame as well.
const strips = new PNG({ width: 1280, height: 416 })
for (const [index, folder] of [control, after].entries()) {
  const frame = PNG.sync.read(readFileSync(join(folder, 'webgpu-west481-0.png')))
  PNG.bitblt(frame, strips, 0, 512, 1280, 208, 0, index * 208)
}
writeFileSync(join(out, 'runway.png'), PNG.sync.write(strips))
