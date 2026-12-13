import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Budget, automatic, profiles } from '../src/engine/quality.ts'
test('quality scales actual workloads; hysteresis, override, opt-in and cancel', () => {
  const b = new Budget()
  for (let i = 0; i < 240; i++) b.sample(15)
  assert.equal(b.name, 'enhanced')
  for (let i = 0; i < 210; i++) assert.equal(b.sample(43), false)
  for (let i = 0; i < 35; i++) b.sample(51)
  assert.equal(b.name, 'balanced')
  b.configure({ ...automatic, mode: 'extreme' })
  for (let i = 0; i < 600; i++) b.sample(500)
  assert.equal(b.levels.grid, profiles.extreme.grid)
  const stress = { ...automatic, mode: 'uncapped' as const, particles: 150000, grid: 386 }
  assert.throws(() => b.configure(stress))
  b.configure(stress, true)
  assert.equal(b.levels.particles, 150000)
  const before = b.estimatedMiB
  b.safe()
  assert.ok(before > b.estimatedMiB)
  assert.equal(b.name, 'economy')
  assert.throws(() => b.configure({ ...stress, grid: Infinity }, true))
})
