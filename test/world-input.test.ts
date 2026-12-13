import { test } from 'node:test'
import assert from 'node:assert/strict'
import { makeWorld, sound, dream, loadWorld, rebase } from '../src/engine/world.ts'
import { Input, defaults } from '../src/engine/input.ts'
import { neutral, spawn, trainer, step } from '../src/engine/sim.ts'
test('curated course, repeatable runway, world switch and corrupt fallback', () => {
  const a = makeWorld(sound),
    b = makeWorld(sound)
  assert.deepEqual(a.landmarks, b.landmarks)
  assert.deepEqual(a.spawn('runway'), b.spawn('runway'))
  const s = spawn(trainer, a.spawn('air'), a)
  for (let i = 0; i < 1200; i++) step(s, trainer, a)
  assert.equal(s.phase, 'air')
  assert.ok(s.z < 2100)
  assert.equal(loadWorld({ seed: Infinity }).fallback, true)
  assert.equal(loadWorld(dream).fallback, false)
  a.release()
  assert.equal(a.signal.aborted, true)
  assert.equal(b.signal.aborted, false)
})
test('date line, displaced local origin, and editable seed replay', () => {
  const a = makeWorld({ ...dream, center: { lat: 53, lon: 179.9 } }),
    b = makeWorld(dream)
  const p = a.project(a.geo(150000, 450000))
  assert.ok(Math.abs(p.x - 150000) < 0.00001 && Math.abs(p.z - 450000) < 0.00001)
  assert.deepEqual(a.landmarks, b.landmarks)
  assert.ok(rebase(a.origin, { ...p, y: 0 }))
  assert.ok(Math.hypot(p.x - a.origin.x, p.z - a.origin.z) < 750)
  assert.notDeepEqual(a.landmarks, makeWorld({ ...dream, seed: 13 }).landmarks)
  assert.ok(makeWorld({ ...dream, structures: 0 }).landmarks.length < a.landmarks.length)
})
test('keyboard, pointer, gamepad and separate throttle converge; unplug returns to neutral', () => {
  const input = new Input()
  input.key('ArrowRight', true)
  const expected = input.sample(neutral(), 0.1)
  input.clear()
  input.drag(7, 1, 0)
  assert.deepEqual(input.sample(neutral(), 0.1), expected)
  input.clear()
  input.drag(4, 1, 0, true)
  assert.deepEqual(input.sample(neutral(), 0.1), expected)
  input.clear()
  const device = { axes: [1, 0.04, 0], buttons: [], connected: true }
  input.poll([device])
  assert.deepEqual(input.sample(neutral(), 0.1), expected)
  assert.equal(input.steering(), true)
  input.disconnect(0)
  assert.equal(input.steering(), false)
  input.poll([device])
  assert.deepEqual(input.sample(neutral(), 0.1), neutral())
  input.connect(0)
  input.poll([device])
  assert.deepEqual(input.sample(neutral(), 0.1), expected)
  const custom = structuredClone(defaults)
  custom.axes.throttle = { device: 1, index: 0, invert: true }
  custom.keys.right = 'KeyF'
  input.bind(custom)
  input.key('KeyF', true)
  input.poll([null, { ...device, axes: [-0.8] }])
  assert.deepEqual(input.sample(neutral(), 0.1), { ...expected, throttle: 0.9 })
  assert.throws(() => input.bind({ ...defaults, deadzone: 1 }))
  assert.throws(() => input.bind({ ...defaults, keys: { ...defaults.keys, pull: 'KeyW' } }))
  assert.throws(() => input.bind({ ...defaults, axes: { ...defaults.axes, yaw: { index: 1.1 } } }))
  assert.equal(input.bindings.keys.right, 'KeyF')
})
