import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Stream, flightLevel, tilePoint, type Tile } from '../src/providers/terrain.ts'
import { Budget, automatic, profileNames } from '../src/engine/quality.ts'
import { makeWorld, type Geo, geodetic, coursePoint } from '../src/engine/world.ts'
import { worldAt } from '../src/providers/airports.ts'
import { Flight, original } from '../src/engine/game.ts'
import { Playback, Tape } from '../src/engine/archive.ts'

const cfg = worldAt('KSAT')
function tile(p: Geo, level: number, n: number): Tile {
  const at = tilePoint(p, level)
  return {
    id: [level, Math.floor(at.x), Math.floor(at.y)].join('/'),
    size: 2,
    samples: [n, n, n, n],
    at: 75 + level,
    stale: false,
  }
}
test('terrain: z10/11/12 disagreement stays deterministic on a profile flip and a frozen replay', () => {
  const stream = new Stream()
  const b = new Budget()
  const p = cfg.center
  const t = [10, 11, 12].map((z) => tile(p, z, z * 123))
  stream.choose('live', p, [])
  const prior = stream.signal.signal
  stream.choose('live', p)
  let count = 0
  stream.onChange = () => count++
  assert.ok(!stream.commit(t[2], prior))
  for (const [i, a] of t.entries()) {
    assert.ok(stream.commit(a, stream.signal.signal))
    assert.equal(stream.sample(0, 0), a.samples[0])
    assert.equal(count, i + 1)
  }
  const w = makeWorld(cfg, stream.sample)
  for (const name of profileNames) {
    b.configure({ ...automatic, mode: name })
    assert.equal(b.name, name)
    for (const y of [2499, 2500, 2501, 2500, 2499]) {
      assert.equal(flightLevel(y), y > 2500 ? 10 : 11)
      assert.equal(stream.sample(0, 0), 1476)
      for (const m of [-800, 0, 800]) {
        const p = coursePoint(cfg, 0, m, 0)
        assert.equal(w.ground(p.x, p.z), cfg.elevation)
      }
    }
  }
  stream.choose('recorded', p, t.slice(0, 2))
  assert.ok(!stream.commit(t[2], stream.signal.signal))
  assert.equal(stream.sample(0, 0), 1353)
  assert.match(stream.status(0, 0), /Replay/)
  w.release()
})
test('terrain: coalesced arrivals land on recorded physics ticks; no new request during replay', () => {
  const s = new Stream(),
    f = new Flight({ ...original, world: cfg }, s.sample)
  s.choose('live', cfg.center)
  const tape = new Tape(f, s)
  s.onChange = () => tape.recordTerrain(f.state.tick, s)
  const values = []
  for (let i = 0; i < 40; i++) {
    if (i === 5 || i === 23)
      s.commit(tile(cfg.center, i === 5 ? 11 : 12, i === 5 ? 233 : 238), s.signal.signal)
    tape.record(f.state, f.state.controls, f.world.wind)
    f.advance(f.state.controls, f.world.wind)
    values.push(structuredClone(f.state))
  }
  assert.deepEqual(
    tape.data.terrain.map((row) => row.tick),
    [0, 5, 23],
  )
  const q = new Stream()
  q.choose('recorded', cfg.center, tape.data.terrain[0].tiles)
  const g = new Flight({ ...original, world: cfg }, q.sample)
  const playback = new Playback(tape.data)
  for (const state of values) {
    assert.ok(playback.step(g, q))
    assert.deepEqual(g.state, state)
    assert.equal(q.frozen, true)
    q.request(cfg.center, flightLevel(g.state.y))
    assert.equal(q.pending.size, 0)
  }
  f.release()
  g.release()
})
test('terrain: signed tile edges, delayed world switch, polar refusal, date line and retry backoff', async () => {
  const requested: string[] = []
  class TestSource extends Stream {
    override async load(id: string, signal: AbortSignal) {
      requested.push(id)
      await Promise.resolve()
      if (!signal.aborted) this.pending.delete(id)
    }
  }
  const s = new TestSource()
  for (const lon of [-179.99999, 179.99999]) {
    const p = { lat: 0, lon }
    s.choose('live', p)
    s.request(p, 11)
    for (const key of [...s.pending]) {
      const x = +key.split('/')[1]
      assert.ok(x === 0 || x === 2047)
    }
    assert.equal(s.pending.size, 4)
    await Promise.resolve()
    assert.equal(s.pending.size, 0)
  }
  for (const [lon, lat] of [
    [0, 89.1],
    [0, -88.9],
  ]) {
    s.choose('live', { lat, lon })
    s.request({ lat, lon }, 11)
    assert.equal(s.pending.size, 0)
    assert.equal(s.sample(0, 0), undefined)
    assert.match(s.status(0, 0), /coarse terrain/i)
  }
  assert.equal(requested.length, 8)
  const p = { lat: 48.0007, lon: 0 }
  s.choose('live', p)
  const origin = s.signal.signal
  s.request(p, 11)
  const cells = [...s.pending]
  s.choose('live', p)
  assert.equal(s.pending.size, 0)
  for (const id of cells) s.retry.set(id, Date.now() + 50000)
  s.request(p, 11)
  assert.equal(s.pending.size, 0)
  assert.equal(s.commit(tile(p, 11, 500), origin), false)
  for (const x of [-1, 1]) {
    const g = geodetic(p, x, 0),
      t = tile(g, 11, 211)
    assert.ok(s.commit(t, s.signal.signal))
  }
  for (const x of [-3, -1, 1, 3, 1, -1]) assert.equal(s.sample(x, 0), 211)
})
