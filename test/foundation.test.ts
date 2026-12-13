import { test } from 'node:test'
import assert from 'node:assert/strict'
import { random, DEFAULT_SEED } from '../src/engine/random.ts'
test('fixed fixture seed isolates repeated runs', () => {
  const a = random(DEFAULT_SEED),
    b = random(1773)
  for (let i = 0; i < 1000; i++) assert.equal(a(), b())
  assert.notEqual(a(), random(13)())
})
