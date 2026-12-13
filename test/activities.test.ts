import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Flight, original } from '../src/engine/game.ts'
import { Activity } from '../src/engine/activity.ts'
test('guest can navigate hands off and replay without a network', () => {
  const f = new Flight({ ...original, activity: 'navigation' })
  for (let i = 0; i < 800; i++) f.advance()
  assert.equal(f.progress.length, 1)
  f.apply({ type: 'reset' })
  for (let i = 0; i < 800; i++) f.advance()
  assert.deepEqual(f.progress[0], f.progress[1])
})
test('optional timed gates, discovery and landing scoring', () => {
  const f = new Flight()
  const w = f.world,
    s = f.state
  const race = new Activity('race')
  for (const p of w.course) {
    Object.assign(s, p)
    s.tick += 120
    race.update(w, s)
  }
  assert.equal(race.result?.value, 6)
  const explore = new Activity('explore')
  for (const p of w.landmarks.slice(0, 3)) {
    Object.assign(s, { x: p.x, y: p.y + 150, z: p.z })
    explore.update(w, s)
  }
  assert.equal(explore.result?.value, 3)
  const landing = new Activity('landing')
  s.phase = 'ground'
  s.touchdown = { tick: s.tick, sink: 4, bank: 0 }
  s.x = 100
  s.z = 0
  landing.update(w, s)
  assert.ok(!landing.result)
  s.x = 0
  landing.update(w, s)
  assert.equal(landing.result?.['value'], 4)
})
