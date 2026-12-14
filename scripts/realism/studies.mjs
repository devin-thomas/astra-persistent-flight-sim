// Re-evaluate explicitly named, synthetic study runs. A valid archive proves
// that the stated test ran. It never promotes an option into the game.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { gzipSync, gunzipSync } from 'node:zlib'
import { join } from 'node:path'
import { digest } from './harness.mjs'
import assert from 'node:assert/strict'

const arg = (k, v) => process.argv.find((x) => x.startsWith('--' + k + '='))?.slice(k.length + 3) ?? v
const paths = [
  'apron/apron',
  'nearbank/integrals',
  'contact/offline',
  'forest/webgl2',
  'forest/webgpu',
  'trim/webgl2',
  'trim/webgpu',
]
const input = arg('from', '.test-output/realism')
const destination = arg('to', '.test-output/realism/proof')
const load = arg('read', null)
const bytes = load && readFileSync(load)
const data = load
  ? JSON.parse(gunzipSync(bytes))
  : Object.fromEntries(paths.map((k) => [k, JSON.parse(readFileSync(join(input, k + '.json'), 'utf8'))]))
assert.deepEqual(Object.keys(data), paths)
const body = JSON.stringify(data)
assert.doesNotMatch(body, /https?:|localhost|127\.0\.0\.1|\/workspace\/|\/tmp\/|@|authorization|bearer/i)
const archive = bytes || gzipSync(Buffer.from(body), { level: 9 })
const at = (values, p = 0.95) => values.toSorted((a, b) => a - b)[Math.ceil(values.length * p) - 1]
const sumList = (items) => items.reduce((a, b) => a + b, 0)
const image = (path, hash) => {
  assert.match(hash, /^[0-9a-f]{64}$/)
  if (!load) assert.equal(digest(readFileSync(join(input, path + '.png'))), hash)
}

const a = data['apron/apron']
assert.equal(digest(a.config), a.signature)
assert.notEqual(a.signature, a.invalidated)
assert.equal(a.config.samples.reference, 2048)
assert.deepEqual(
  a.rows.map((q) => q.name),
  ['bay-0', 'wing-0', 'bay-1', 'wing-1'],
)
const lighting = a.rows.map((r) => {
  assert.equal(r.referenceRays, a.config.width * a.config.rows * a.config.samples.reference)
  assert.equal(r.misses, 0)
  image('apron/' + r.name, r.plate)
  const { sky, authored, sh, guardedSH } = r.meanAbsoluteRGB
  return {
    name: r.name,
    sky,
    authored,
    sh,
    guardedSH,
    bytes: r.bytes,
    wallPeak: r.wallPeak,
    beatsAuthored: guardedSH < authored,
  }
})
const b = data['nearbank/integrals']
assert.equal(b.rows.length, 13)
const held = b.rows.filter((r) => r.view.offset === 175)
assert.equal(new Set(held.map((r) => r.transmissionHash)).size, 1)
for (const r of b.rows) {
  image('nearbank/' + r.reason, r.pixels)
  assert.ok(r.info.maximum <= 24)
  if (!r.eligible) assert.deepEqual(r.deterministic, r.limitedHistory)
}
const mist = {
  poses: b.rows.length,
  planeBytes: b.bytesPerScalarPlane,
  maxSamples: Math.max(...b.rows.map((r) => r.info.maximum)),
  pixels: sumList(b.rows.map((r) => r.info.pixels)),
  earlyTermination: sumList(b.rows.map((r) => r.info.terminated)),
  shaded: sumList(b.rows.map((r) => r.info.shaded)),
  eligibleHistory: b.rows.filter((r) => r.eligible).map((r) => r.reason),
  firstPaint: b.rows.find((r) => r.reason === 'enter'),
  highestP95: Math.max(...b.rows.map((r) => r.deterministic.p95)),
  cpuP95: at(b.rows.map((r) => r.info.cpuMs)),
}
const c = data['contact/offline']
assert.equal(c.hz, 120)
assert.equal(c.recorded.tick, 4651)
const [mute, tyre, outside, cabin, hidden] = c.channels
assert.equal(mute.peak, 0)
assert.equal(tyre.first, Math.round(c.at * tyre.rate) + 1)
assert.equal(hidden.ending, 0)
assert.ok(cabin.peak < outside.peak && cabin.stereoDifference < outside.stereoDifference)
for (const state of c.states) {
  assert.equal(state.marks[4].events, 0)
  assert.equal(state.marks.at(-1).events, state.name === 'disconnect' ? 0 : 1)
}
const contact = {
  event: c.recorded,
  firstCompression: c.samples.find((r) => r.stroke > 0),
  peak: c.samples.reduce((a, b) => (a.stroke > b.stroke ? a : b)),
  triggerSample: Math.round(c.at * tyre.rate),
  firstNonzero: tyre.first,
  rate: tyre.rate,
  peaks: Object.fromEntries(c.channels.map((q) => [q.mode, q.peak])),
  checks: c.states.map((r) => r.name),
}
const identities = new Map(),
  trim = [],
  forest = []
for (const api of ['webgl2', 'webgpu']) {
  const { info, result, browser } = data['forest/' + api]
  assert.equal(info.backend, api)
  assert.equal(browser, c.browser)
  assert.equal(info.count, info.idCount)
  assert.equal(result.cancellation, 'retired')
  assert.deepEqual(result.retired.failed, [])
  assert.equal(result.rows.length, 27)
  assert.equal(result.checks.length, 9)
  for (const r of result.checks) {
    if (!identities.has(r.id)) identities.set(r.id, r.visible)
    assert.equal(r.visible, identities.get(r.id))
    assert.equal(r.missing, 0)
    assert.equal(r.lit, r.visible + r.extra)
  }
  forest.push({
    api,
    info,
    visible: sumList(result.checks.map((r) => r.visible)),
    extra: sumList(result.checks.map((r) => r.extra)),
    retired: result.retired,
    stats: Object.fromEntries(
      ['cpu', 'total', 'upload'].map((k) => [
        k,
        [0.5, 0.95].map((p) =>
          at(
            result.rows.map((r) => r[k]),
            p,
          ),
        ),
      ]),
    ),
  })
  const t = data['trim/' + api]
  assert.equal(t.browser, c.browser)
  assert.equal(t.info.backend, api)
  assert.equal(t.rows.length, 9)
  const costs = {}
  for (const [i, r] of t.rows.entries()) {
    assert.equal(r.reason, null)
    assert.equal(r.coarseOnly, r.expects)
    assert.equal(r.slots.length, 3)
    for (const [j, s] of r.slots.entries()) image('trim/' + api + '-' + i + '-' + j, s.h)
    if (i === 0 || i >= 4) continue
    const k = r.info.kind
    if (r.coarseOnly) {
      costs[k] = { status: 'unsupported' }
      continue
    }
    const bytes = k === 'png' ? t.payload.rgba.texturePayload : t.payload[k].texturePayload
    costs[k] = {
      transfer: r.info.dataBytes,
      bytes,
      plusBase: bytes + r.info.coarseBytes,
      together: bytes + t.payload.rgba.texturePayload + r.info.coarseBytes,
      mae: r.slots.map((q) => q.error.meanAbsolute8bit),
      levels: r.info.levels,
      generated: r.info.generates,
      readbackMs: r.info.uploadDrawReadMs,
    }
  }
  assert.deepEqual(
    t.rows[1].slots.map((s) => s.h),
    t.rows.at(-1).slots.map((s) => s.h),
  )
  trim.push({ api, bc: t.info.bc, mipPayload: t.payload, costs })
}
const summary = {
  protocol:
    'Eligibility studies only. CPU fixtures and software GPU probes under concurrent renders. Wall times are diagnostic and cannot decide performance, audio perception, physical VRAM or compatibility.',
  archive: digest(archive),
  browser: c.browser,
  lighting,
  reflection: a.reflection,
  mist,
  contact,
  forest,
  trim,
}
if (load) {
  assert.deepEqual(
    JSON.parse(JSON.stringify(summary)),
    JSON.parse(readFileSync(load.replace('.json.gz', '.json'))),
  )
} else {
  mkdirSync(destination, { recursive: true })
  writeFileSync(join(destination, 'studies.json.gz'), archive)
  writeFileSync(join(destination, 'studies.json'), JSON.stringify(summary, null, 2) + '\n')
}
console.log(
  'Five isolated studies: apron, near bank, tree selection, offline contact and trim.',
  summary.archive,
)
