import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Flight, original } from '../src/engine/game.ts'
import {
  Playback,
  Tape,
  FlightSession,
  inline,
  readInline,
  unpack,
  envelope,
  hex,
} from '../src/engine/archive.ts'
import { Stream } from '../src/providers/terrain.ts'
import { fixture } from '../src/providers/sources.ts'
import { tracking } from '../src/experiments/director.ts'
import { automatic } from '../src/engine/quality.ts'
import { defaults } from '../src/engine/input.ts'
import { worldAt } from '../src/providers/airports.ts'

function example() {
  const stream = new Stream(),
    world = worldAt('KSAT')
  stream.choose('recorded', world.center)
  const f = new Flight({ ...original, world }, stream.sample),
    t = new Tape(f, stream)
  for (let i = 0; i < 7200; i++) {
    if (i === 523) f.state.controls.roll = 0.44
    if (i === 1905) f.state.controls.roll = 0
    if (i === 2700) {
      stream.choose('synthetic', world.center)
      t.recordTerrain(i, stream)
    }
    const w = { east: i > 2400 ? 13 : 3, north: 0, turbulence: 0.7, thermal: 0.05 }
    t.record(f.state, f.state.controls, w)
    f.advance(f.state.controls, w)
  }
  return FlightSession.parse({
    v: 2,
    id: crypto.randomUUID(),
    ownership: 'local',
    revision: 1,
    savedAt: Date.now(),
    name: 'Test · 機',
    config: { v: 1, setup: f.setup, mode: 'recorded', pattern: 0, composition: [] },
    settings: { v: 1, bindings: defaults, touch: false, reduced: false, quality: automatic },
    state: f.state,
    replay: t.data,
    observations: fixture('recorded', 1773),
    camera: tracking,
    lens: 'chase',
    pose: tracking.frames[0] && { elevation: 0, azimuth: 0, distance: 22, fov: 42 },
    trackStart: 0,
    progress: [],
    run: { index: 0, start: 0, result: null, visited: [] },
  })
}
test('versioned flight replay exactly reproduces 7,200 ticks with changing weather and terrain', async () => {
  const value = example(),
    data = await unpack(await envelope(value))
  const stream = new Stream()
  stream.choose('recorded', data.config.setup.world.center)
  const f = new Flight(data.config.setup, stream.sample)
  const p = new Playback(data.replay)
  while (p.step(f, stream)) {}
  assert.deepEqual(f.state, value.state)
  assert.equal(stream.frozen, true)
  assert.deepEqual(readInline(inline(data.config)), data.config)
})
test('v1 migration, checksum, invalid geometry and unknown secret fields', async () => {
  const item = example()
  const v1 = { ...item, v: 1, revision: undefined }
  const upgraded = await unpack(
    JSON.stringify({ type: 'astra-flight', version: 1, digest: await hex(JSON.stringify(v1)), data: v1 }),
  )
  assert.deepEqual(upgraded, item)
  await assert.rejects(unpack((await envelope(item)).replace('Test', 'Edited')))
  assert.throws(() => FlightSession.parse({ ...item, accessToken: 'do not serialize' }))
  assert.throws(() => FlightSession.parse({ ...item, replay: { ...item.replay, hz: 61 } }))
  assert.throws(() =>
    FlightSession.parse({ ...item, replay: { ...item.replay, inputs: item.replay.inputs.reverse() } }),
  )
  assert.throws(() => readInline('#flight=not a valid configuration!'))
})
