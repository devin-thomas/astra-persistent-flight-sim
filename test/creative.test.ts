import { test } from 'node:test'
import assert from 'node:assert/strict'
import { recorded } from '../src/providers/recorded.ts'
import { exhibitLink, synthetic } from '../src/providers/contracts.ts'
import { worldAt } from '../src/providers/airports.ts'
import { makeWorld, dream } from '../src/engine/world.ts'
import { atlasField, quakeField, nearest, dreamRings, forceReadout } from '../src/experiments/fields.ts'
import { Flight } from '../src/engine/game.ts'
import { CameraSequence, Director, track } from '../src/experiments/director.ts'
test('spatial articles retain integer source links and reachable world coordinates', () => {
  const w = makeWorld(worldAt('KSAT'))
  const points = atlasField(recorded.atlas, w, 1)
  assert.ok(points.length >= 4)
  const first = nearest(points, points[0])!
  assert.equal(first.site.id, 269635)
  assert.equal(exhibitLink(first.site), 'https://en.wikipedia.org/?curid=269635')
  assert.equal(exhibitLink({ ...first.site, id: NaN }), null)
  const geo = w.geo(first.x, first.z)
  assert.ok(Math.abs(geo.lat - first.site.lat) < 1e-8)
})
test('seeded sculptures differ on seed; earthquake field explicitly maps magnitude', () => {
  const w = makeWorld(dream)
  assert.deepEqual(dreamRings(w), dreamRings(makeWorld(dream)))
  assert.notDeepEqual(dreamRings(w), dreamRings(makeWorld({ ...dream, seed: 34 })))
  const a = quakeField(recorded.quakes, w, 1)
  assert.equal(a[0].height, recorded.quakes[0].mag * 87)
  assert.deepEqual(a, quakeField(recorded.quakes, w, 1))
  assert.notDeepEqual(a, quakeField(synthetic(45).quakes, w, 1))
})
test('anatomy data comes from the same step as the displayed forces', () => {
  const f = new Flight()
  f.advance()
  const readout = forceReadout(f.state)
  assert.equal(readout.lift, f.state.forces.lift)
  assert.equal(readout.weight, f.aircraft.mass * 9.80665)
  assert.ok(readout.thrust > 0 && readout.drag > 0)
})
test('director uses absolute ticks and shortest heading; invalid time order rejected', () => {
  const d = new Director()
  d.add({ azimuth: 3.08, elevation: 0.4, distance: 61, fov: 44 }, 20)
  d.add({ azimuth: -3.04, elevation: 0.4, distance: 46, fov: 52 }, 22)
  const copy = CameraSequence.parse(JSON.parse(JSON.stringify(d.sequence)))
  assert.ok(track(copy, 21).azimuth > 3)
  for (let t = 0; t < 24; t += 1 / 24) assert.deepEqual(track(copy, t), track(d.sequence, t))
  assert.throws(() => CameraSequence.parse({ v: 1, frames: [copy.frames[1], copy.frames[0]] }))
})
