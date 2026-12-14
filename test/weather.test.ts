import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  coverAt,
  cloudCoordinate,
  weatherPhase,
  bankBase,
  dampness,
  weatherPeriod,
} from '../src/view/weather.ts'
import { makeWorld, sound, rebase } from '../src/engine/world.ts'
import { skyState } from '../src/view/optics.ts'
import { air } from '../src/view/air.ts'
import { release } from '../src/view/render.ts'
import { profiles } from '../src/engine/quality.ts'
import { fixture } from '../src/providers/sources.ts'
import { flightWind } from '../src/providers/contracts.ts'
import { Registry } from '../src/experiments/registry.ts'
import { HZ, calm } from '../src/engine/sim.ts'
import * as T from 'three/webgpu'

test('moving centroid and its solar footprint agree across rebases, wind reversal and wrap', () => {
  const w = makeWorld(sound),
    { sun } = skyState(sound.kind)
  const env = air(w, profiles.balanced)
  const base = bankBase(sound.elevation),
    phase = weatherPhase(sound.seed)
  const C = cloudCoordinate(620, 30, 720, sun, base, phase, 0, 8, 2)
  const ref = coverAt(C.east, C.south, 0.34)
  for (const { east, north } of [
    { east: 5.8, north: 2.3 },
    { east: -23.6, north: -4 },
    { east: 0, north: 0 },
  ]) {
    for (const tick of [0, 180, 73482, 3000000]) {
      const t = tick / HZ,
        point = new T.Vector3(620 + east * t, 30, 720 - north * t)
      const pos = cloudCoordinate(point.x, point.y, point.z, sun, base, phase, t, east, north)
      assert.ok(Math.abs(pos.east - C.east) < 1e-8 && Math.abs(pos.south - C.south) < 1e-8)
      for (const origin of [new T.Vector3(0, 0, 0), point]) {
        rebase(w.origin, origin)
        env.rig.update(t, 0.34, 6500, east, north)
        const a = env.rig.atFocus(point.clone().sub(w.origin), t, east, north)
        assert.ok(Math.abs(a - 1 + 0.4 * ref) < 1e-7)
        assert.equal(env.rig.atFocus(new T.Vector3(0, base + 606, 0), t, east, north), 1)
      }
    }
  }
  for (let i = -57; i < 61; i++) {
    let previous = 0
    for (const storm of [0, 0.22, 0.34, 0.46, 0.72, 0.83, 0.92, 1]) {
      const c = coverAt(i * 739, -i * 143, storm)
      assert.ok(c >= previous && c <= 1)
      assert.ok(Math.abs(c - coverAt(i * 739 + weatherPeriod, -i * 143 - 3 * weatherPeriod, storm)) < 1e-10)
      previous = c
    }
  }
  release(env.group)
})
test('an overcast KSAT observation does not create rain or alter the recorded wind', () => {
  const source = fixture('recorded', sound.seed)
  const conditions = source.payload.weather
  const r = new Registry()
  assert.equal(conditions.station, 'KSAT')
  assert.deepEqual(r.wind(conditions), calm)
  r.set('living', 1.45)
  assert.deepEqual(r.wind(conditions), flightWind(conditions, 1.45))
  assert.equal(dampness(null, 80000, HZ), 0)
  for (let i = 0; i < 1200; i++) {
    const wet = dampness(0, i, HZ)
    assert.ok(wet >= 0.31 && wet <= 0.93)
    assert.ok(wet <= dampness(0, i + 1, HZ))
  }
  const cross = { ...conditions, direction: 90, speed: 18 }
  assert.ok(r.wind(cross).east < 0)
  assert.deepEqual(r.wind(cross), flightWind(cross, 1.45))
  r.remove('living')
  assert.deepEqual(r.wind(conditions), calm)
  assert.equal(r.darkness(conditions), 0)
})
