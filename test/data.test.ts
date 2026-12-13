import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Cache, ProviderFailure, retryDelay } from '../src/providers/cache.ts'
import { observe, fixture } from '../src/providers/sources.ts'
import { normalizeAtlas, normalizeQuakes, normalizeWeather } from '../server/data.ts'
import { Stream, tilePoint } from '../src/providers/terrain.ts'
import { worldAt, runways } from '../src/providers/airports.ts'
import { makeWorld } from '../src/engine/world.ts'
import { trainer, spawn, step } from '../src/engine/sim.ts'
test('provider-local 429, request coalescing, stale fallback, backoff expiry', async () => {
  let count = 0,
    t = 100
  const c = new Cache<number>()
  const get = () =>
    c.get(
      'w',
      1000,
      async () => {
        if (++count === 2) throw new ProviderFailure(429, 120000)
        return count
      },
      () => t,
    )
  const a = await Promise.all([get(), get(), get()])
  assert.equal(count, 1)
  assert.equal(a[2].data, 1)
  t += 3000
  const old = await get()
  assert.ok(old.stale)
  assert.equal(old.error, 'Provider 429')
  t += 119999
  assert.equal((await get()).data, 1)
  assert.equal(count, 2)
  assert.equal((await c.get('other', 10, async () => 45)).data, 45)
  t += 1
  assert.equal((await get()).data, 3)
  assert.equal(c.counts.limited, 1)
  assert.equal(retryDelay('2'), 2000)
})
test('recorded and synthetic exact, offline sources recover independently', async () => {
  const a = fixture('recorded', 8)
  assert.deepEqual(a, await observe('recorded', 9))
  assert.notDeepEqual(a.payload, fixture('synthetic', 8).payload)
  const mixed = await observe('live', 8, 'KSAT', undefined, async (url) =>
    String(url).includes('quakes')
      ? Response.json({ at: Date.now(), stale: false, error: null, data: a.payload.quakes })
      : new Response(null, { status: 429 }),
  )
  assert.equal(mixed.history.quakes.mode, 'live')
  assert.equal(mixed.history.weather.error, 'HTTP 429')
  assert.deepEqual(mixed.payload, a.payload)
  assert.throws(() =>
    normalizeAtlas({ query: { geosearch: [{ title: '<script>alert(1)', lat: 1, lon: 0, pageid: 1 }] } }),
  )
  assert.throws(() =>
    normalizeQuakes({ features: [{ id: 'bad', geometry: { coordinates: [1, 3, Infinity] } }] }),
  )
  assert.throws(() => normalizeWeather([], 'KSAT'))
})
test('bounded recorded elevation, distant airfields, correct alignment, synthetic fallback', () => {
  const stream = new Stream()
  for (const [id] of runways) {
    const cfg = worldAt(id)
    stream.choose('recorded', cfg.center)
    const w = makeWorld(cfg, stream.sample),
      s = spawn(trainer, w.spawn('air'), w)
    if (id === 'KSAT') {
      const p = tilePoint(cfg.center, 10)
      assert.deepEqual([Math.floor(p.x), Math.floor(p.y)], [231, 424])
      assert.ok(stream.sample(0, 0)! > 100)
    }
    const prev = Math.hypot(s.x, s.z)
    for (let i = 0; i < 600; i++) step(s, trainer, w)
    assert.equal(s.phase, 'air')
    assert.ok(Math.hypot(s.x, s.z) < prev)
  }
  stream.choose('synthetic', worldAt('KSAT').center)
  assert.equal(stream.sample(0, 0), undefined)
})
