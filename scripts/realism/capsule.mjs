// Package only the explicitly named, synthetic local fixtures. Do not walk
// a whole browser profile or include any URLs, credentials or captured media.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync, gunzipSync } from 'node:zlib'
import assert from 'node:assert/strict'
import { digest } from './harness.mjs'
const arg = (k, v) => process.argv.find((x) => x.startsWith('--' + k + '='))?.slice(k.length + 3) ?? v
const root = join(arg('after', '.'), '.test-output/realism')
const destination = arg('to', '.test-output/realism/proof')
const source = arg('read', null)
const data = source ? JSON.parse(gunzipSync(readFileSync(source))) : {}
const read = (suite, name) => {
  const key = suite + '/' + name + '.json'
  if (!source) data[key] = JSON.parse(readFileSync(join(root, key)))
  assert.ok(data[key], 'Missing ' + key)
  return data[key]
}
const subset = (obj, keys) => Object.fromEntries(keys.map((k) => [k, obj[k]]))
const clock = (n) => Math.round(n * 1e3) / 1e3
const around = (rows) => ({ n: rows.length, minimum: Math.min(...rows), maximum: Math.max(...rows) })
const tasks = { navigation: 373, explore: 5280, landing: 4651, race: 8906 }
const relative = new Map()
const peaks = [],
  views = [],
  light = [],
  crew = [],
  edges = [],
  poles = [],
  schedules = [],
  flights = []
const sizes = [
  [390, 844, 1],
  [844, 390, 1],
  [760, 480, 1],
  [1280, 720, 1],
  [390, 844, 2],
  [844, 390, 2],
]
for (const api of ['webgl2', 'webgpu']) {
  const terrain = read('atelier', api)
  assert.equal(terrain.info.backend, api)
  assert.equal(terrain.rows.length, 68)
  assert.equal(new Set(terrain.rows.map((r) => r.name)).size, 68)
  const controls = read('controls', api + '-balanced')
  assert.equal(controls.info.backend, api)
  assert.deepEqual(controls.info.losses, [])
  assert.equal(controls.readings.length, 53)
  const contact = controls.readings
    .filter((r) => r.id.startsWith('impact-'))
    .map((r) => subset(r, ['id', 'tick', 'stroke', 'agl', 'stateHash', 'imageHash']))
  const seated = contact.reduce((a, b) => (a.stroke < b.stroke ? b : a))
  assert.ok(seated.stroke > 0)
  const calibration = read('rig', api)
  assert.equal(calibration.info.backend, api)
  assert.equal(calibration.frames.length, 15)
  assert.equal(calibration.stress.rows.length, 40)
  assert.deepEqual(calibration.stress.losses, [])
  for (const row of calibration.frames) assert.deepEqual(row.losses, [])
  poles.push({
    api,
    frames: calibration.frames.length,
    stress: calibration.stress.rows.length,
    pole: calibration.frames[0].pole,
    expected: calibration.frames[0].expected,
  })
  views.push({
    api,
    n: terrain.rows.length,
    craftAndWeather: controls.readings.length,
    camera: controls.jobs.length,
    contact,
    maxSampledStroke: seated,
  })
  const aa = read('shimmer', api)
  assert.equal(aa.rows.length, 5)
  for (const row of aa.rows) {
    assert.equal(row.info.backend, api)
    if (row.info.aa === 'msaa') assert.equal(row.info.samples, 4)
    if (row.info.aa === 'missing') assert.equal(row.info.samples, 0)
    edges.push({
      api,
      aa: row.info.aa,
      colourSamples: row.info.samples,
      intervals: aa.samples - 1,
      registeredError: row.error,
      temporalError: row.temporalError,
    })
  }
  for (const q of ['economy', 'balanced', 'enhanced', 'extreme']) {
    const tag = api + '-' + q
    const meter = read('meter', tag)
    assert.equal(meter.info.backend, api)
    assert.equal(meter.info.profile, q)
    assert.equal(meter.suns.length, 8)
    assert.equal(meter.wedges.length, 16)
    assert.equal(meter.maps.length, 15)
    for (const s of meter.suns) assert.ok(s.N > 0 && s.errorDegrees < 0.5 && s.angular < 0.5)
    for (const w of meter.wedges) assert.ok(Math.abs(w.v - w.expected) < 0.03 && w.delta < 0.03)
    const repeats = meter.maps.filter((r) => r.input.mode === 'normal' && (r.input.flightTick ?? 240) === 240)
    assert.ok(repeats.length >= 2)
    assert.equal(new Set(repeats.map((r) => r.sha)).size, 1)
    const u = read('umbra', tag)
    assert.equal(u.info.backend, api)
    assert.equal(u.info.profile, q)
    assert.equal(u.rows.length, 14)
    for (const row of u.rows) assert.ok(row.pass && row.projected <= row.limit && row.max > 5)
    const report = {
      api,
      profile: q,
      solarCentreAbsoluteDegrees: around(meter.suns.map((r) => r.errorDegrees)),
      wedgeAbsError: around(meter.wedges.map((r) => Math.abs(r.v - r.expected))),
      mapCount: meter.maps.length,
      repeat: repeats[0].sha,
      shadow: {
        size: u.rows[0].size,
        texel: u.rows[0].texel,
        limit: u.rows[0].limit,
        groundMetres: around(u.rows.map((r) => r.discrepancy)),
        lightMetres: around(u.rows.map((r) => r.projected)),
        groundBeyondLightTexelAndBias: u.rows.filter((r) => r.unprojectedExceeded).length,
      },
    }
    light.push(report)
    if (['economy', 'balanced'].includes(q)) {
      const traffic = read('traffic', tag)
      assert.equal(traffic.info.backend, api)
      assert.equal(traffic.info.profile, q)
      assert.equal(traffic.rows.length, 10)
      for (const r of traffic.rows) assert.deepEqual(r.losses, [])
      crew.push({ api, profile: q, n: traffic.rows.length, set: traffic.rows.map((x) => x.id) })
    }
  }
  for (const dpr of [1, 2, 3]) {
    const s = read('recovery', api + '-' + dpr)
    assert.equal(s.info.backend, api)
    assert.equal(s.info.devicePixelRatio, dpr)
    assert.deepEqual(
      s.sizes.map((r) => r.css),
      [
        [390, 844],
        [844, 390],
        [760, 480],
        [1280, 720],
        [390, 844],
      ],
    )
    assert.equal(s.recovery.old.model, 'economy')
    assert.equal(s.recovery.old.pixels, 0.82)
    assert.equal(s.recovery.old.count, 1)
    assert.equal(s.field.rows.length, 16)
    assert.ok(s.field.released)
    assert.ok(s.field.fallback.lost && s.field.fallback.disposed)
    assert.deepEqual(
      s.budget.events.map((x) => x.changed),
      [0, 1, 0, 0, 1],
    )
    schedules.push({
      api,
      dpr,
      sizes: s.sizes.map((v) => subset(v, ['css', 'canvas', 'model', 'scale', 'samples'])),
      fieldRebuilds: s.field.rows.length,
      events: s.budget.events,
      retreat: s.recovery.old.model,
      scale: s.recovery.old.pixels,
    })
  }
  for (const whd of sizes) {
    const p = read('player', [api, ...whd].join('-'))
    assert.equal(p.backend, api)
    assert.deepEqual([p.width, p.height, p.dpr], whd)
    assert.deepEqual(p.errors, [])
    assert.deepEqual(p.external, [])
    assert.ok(p.input.held && !p.input.hud && p.input.overflow <= 0 && p.input.takeovers.length)
    const times = {}
    for (const [id, tick] of Object.entries(tasks)) {
      const { result, trace } = p.results[id]
      assert.equal(result.tick, tick)
      const pose = trace.map((r) => [r.tick, r.hash])
      if (!relative.has(id)) relative.set(id, pose)
      else assert.deepEqual(pose, relative.get(id))
      times[id] = tick
    }
    flights.push({
      api,
      size: whd,
      activityTick: times,
      input: subset(p.input, ['wallToEvent', 'heading', 'canvas', 'overflow']),
      touch: p.touch,
    })
    peaks.push(p.input.wallToEvent)
  }
}
assert.equal(Object.keys(data).length, 46)
const browsers = [...new Set(Object.values(data).map((v) => v.browser))]
assert.equal(browsers.length, 1)
const safety = JSON.stringify(data)
assert.doesNotMatch(
  safety,
  /https?:[/][/]|Bearer\s+|Set-Cookie|[\\/]home[\\/]|[\\/]workspace[\\/]|[\w.+-]+@[\w.-]+\.[a-z]{2,}|data:image[/]/i,
)
const archive = source ? readFileSync(source) : gzipSync(Buffer.from(safety), { level: 9 })
const summary = {
  protocol:
    'Controlled fixtures. No storage privileges, live peers or physical devices. The light-space test projects the receiver displacement into the plane perpendicular to the sun before comparing it with a light-map texel and bias. Ground-plane displacement is also reported, including every low sun exception to that unprojected comparison. Stroke is the largest sampled presentation deflection, not an impulse or a change in tyre collision height.',
  browser: browsers[0],
  archive: digest(archive),
  trials: Object.keys(data).length,
  replay: Object.fromEntries(relative),
  activityBoundaryRecords:
    [...relative.values()].map((r) => r.length).reduce((a, b) => a + b) * flights.length,
  controls: views,
  lights: light,
  edges,
  traffic: crew,
  rig: poles,
  restores: schedules,
  flights,
  eventsMs: around(peaks.map(clock)),
}
if (source) {
  const ref = JSON.parse(readFileSync(source.replace('controls.json.gz', 'controls.json')))
  assert.deepEqual(JSON.parse(JSON.stringify(summary)), ref)
} else {
  mkdirSync(destination, { recursive: true })
  writeFileSync(join(destination, 'controls.json.gz'), archive)
  writeFileSync(join(destination, 'controls.json'), JSON.stringify(summary, null, 2) + '\n')
}
console.log({
  browser: browsers[0],
  suites: summary.trials,
  activityBoundaries: summary.activityBoundaryRecords,
  shadowCases: light.reduce((n, x) => n + x.shadow.lightMetres.n, 0),
  takeovers: flights.length,
})
