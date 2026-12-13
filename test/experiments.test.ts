import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Registry, keys, catalog } from '../src/experiments/registry.ts'
import { recorded } from '../src/providers/recorded.ts'
import { Flight } from '../src/engine/game.ts'
test('all experiments compose, update, validate, serialize and dispose once', () => {
  const r = new Registry(),
    hooks: string[] = []
  r.lifecycle = (c, s) => {
    s.onabort = () => hooks.push(c.id)
    return () => hooks.push('done')
  }
  for (const k of keys) {
    assert.ok(catalog[k].fallback)
    r.set(k)
    r.set(k, 1.4)
  }
  assert.equal(r.active.size, 10)
  const state = structuredClone(r.snapshot())
  assert.throws(() => r.restore([...state, state[0]]))
  assert.throws(() => r.set('gpu', Infinity))
  assert.deepEqual(r.snapshot(), state)
  r.clear()
  assert.equal(hooks.length, 20)
  r.restore(state)
  assert.deepEqual(r.snapshot(), state)
})
test('Living Earth alters flight and lighting, repeatable recorded weather', () => {
  const run = (weather: boolean) => {
    const r = new Registry()
    if (weather) r.set('living')
    const f = new Flight()
    for (let i = 0; i < 1200; i++) f.advance(undefined, r.wind(recorded.weather))
    return [f.state.x, f.state.y, r.darkness(recorded.weather)]
  }
  assert.deepEqual(run(true), run(true))
  assert.notEqual(run(false)[0], run(true)[0])
  assert.ok(run(true)[2] > run(false)[2])
})
