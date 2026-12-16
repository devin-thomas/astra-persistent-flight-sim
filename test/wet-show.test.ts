import { test } from 'node:test'
import assert from 'node:assert/strict'
import { wetShot, wetWind } from '../src/app/wet-show.ts'
import { hop } from '../src/engine/commands.ts'
import { Flight } from '../src/engine/game.ts'
import { recorded } from '../src/providers/recorded.ts'
import { flightWind } from '../src/providers/contracts.ts'
import { Pose } from '../src/experiments/director.ts'
test('Northpoint rain showcase completes a scored landing in the recorded wind', () => {
  const setup = hop[1]
  if (setup.type !== 'load') throw Error('No departure')
  const f = new Flight(setup.setup)
  const wind = flightWind(recorded.weather, wetWind)
  for (const c of hop.slice(3)) {
    if (c.type === 'controls') f.apply(c)
    else if (c.type === 'advance') for (let i = 0; i < c.ticks; i++) f.advance(undefined, wind)
  }
  assert.equal(f.state.tick, 7080)
  assert.equal(f.activity.result?.activity, 'landing')
  assert.equal(f.activity.result?.tick, 5016)
  assert.equal(f.state.phase, 'ground')
  assert.ok(f.state.speed < 1)
  f.release()
})
test('rain camera fits a portrait screen, stays still with reduced motion and eases through rotation', () => {
  const wide = 16 / 9
  for (const aspect of [wide, 320 / 568, 402 / 874, 874 / 292]) {
    let previous = wetShot(0, aspect, false)
    for (let i = 0; i <= 7080; i += 2) {
      const pose = Pose.parse(wetShot(i, aspect, false))
      assert.deepEqual(wetShot(i, aspect, true), wetShot(0, aspect, true))
      assert.ok(Math.abs(pose.azimuth - previous.azimuth) < 0.006)
      assert.ok(Math.abs(pose.elevation - previous.elevation) < 0.003)
      assert.ok(Math.abs(pose.distance - previous.distance) < 0.15)
      assert.ok(pose.distance * Math.tan((pose.fov * Math.PI) / 360) * aspect >= 5.9)
      previous = pose
    }
  }
})
