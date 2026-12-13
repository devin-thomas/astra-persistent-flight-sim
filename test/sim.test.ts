import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawn, step, command, flat, trainer, HANGAR, HZ, FixedClock, type State } from '../src/engine/sim.ts'
const high = { ...HANGAR, start: 'air' as const, y: 1300 }
function fly(s: State, seconds: number) {
  for (let i = 0; i < seconds * HZ; i++) step(s, trainer, flat)
}
test('launch, pause, reset and recovery', () => {
  const s = spawn(trainer, HANGAR)
  command(s, { type: 'controls', value: { throttle: 1, pitch: 0.75 } }, trainer, HANGAR, flat)
  fly(s, 15)
  assert.equal(s.phase, 'air')
  assert.ok(s.agl > 10)
  command(s, { type: 'pause', value: true }, trainer, HANGAR, flat)
  const frozen = structuredClone(s)
  fly(s, 4)
  assert.deepEqual(s, frozen)
  command(s, { type: 'reset' }, trainer, HANGAR, flat)
  assert.deepEqual(s, spawn(trainer, HANGAR))
})
test('complete approach and touchdown under control; brake stops ground roll', () => {
  const s = spawn(trainer, { ...high, y: 40 })
  s.controls.pitch = -0.105
  fly(s, 20)
  assert.equal(s.phase, 'ground')
  assert.ok(s.touchdown && s.touchdown.sink < 6.5)
  s.controls.throttle = 0
  s.controls.brake = 1
  fly(s, 20)
  assert.equal(s.speed, 0)
})
test('impact freezes the craft; command recovers at safe airspeed', () => {
  const s = spawn(trainer, high)
  s.controls.pitch = -1
  fly(s, 45)
  assert.equal(s.phase, 'crashed')
  command(s, { type: 'recover' }, trainer, high, flat)
  fly(s, 3)
  assert.equal(s.phase, 'air')
  assert.ok(s.agl > 120)
})
test('low energy stall and recovery by lowering nose and applying power', () => {
  const s = spawn(trainer, high)
  s.speed = 19
  s.pitch = 0.36
  s.controls.throttle = 0
  fly(s, 0.2)
  assert.equal(s.stalled, true)
  s.controls.throttle = 1
  s.controls.pitch = -0.55
  fly(s, 7)
  s.controls.pitch = 0
  fly(s, 5)
  assert.ok(!s.stalled && s.speed > 42 && s.phase === 'air')
})
test('24, 60, 120 and 165 Hz advance identical traces at 120 sim ticks/s', () => {
  function trace(rate: number) {
    const s = spawn(trainer, high),
      clock = new FixedClock()
    for (let i = 0; i < rate * 20; i++)
      clock.pump(1 / rate, () => {
        if (s.tick === 456) s.controls.roll = 0.42
        if (s.tick === 1091) s.controls.roll = 0
        step(s, trainer, flat)
      })
    assert.equal(s.tick, 20 * HZ)
    return s
  }
  for (const rate of [24, 120, 165]) assert.deepEqual(trace(rate), trace(60))
})
