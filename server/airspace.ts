import { randomUUID } from 'node:crypto'
import type { Action } from '../src/engine/commands.ts'
import { Flight, type Setup } from '../src/engine/game.ts'
import { command, HZ, neutral, type Weather } from '../src/engine/sim.ts'
import type { Replay } from '../src/engine/archive.ts'
import type { AircraftSnapshot } from '../src/engine/session.ts'
import { Stream } from '../src/providers/terrain.ts'
import { fixture } from '../src/providers/sources.ts'
import { flightWind } from '../src/providers/contracts.ts'
import { catalog } from '../src/experiments/registry.ts'
import { Problem } from './storage.ts'

export type Ship = AircraftSnapshot & { tape: Replay; playback?: { replay: Replay; index: number } }
function simulation(setup: Setup) {
  const stream = new Stream()
  stream.choose('recorded', setup.world.center)
  return new Flight(setup, stream.sample)
}
export function makeShip(setup: Setup, owner: string, id: string = randomUUID()): Ship {
  const f = simulation(setup)
  const ship: Ship = {
    id,
    owner,
    setup: f.setup,
    state: f.state,
    epoch: randomUUID(),
    composition: [],
    run: { index: 0, start: 0, visited: [], result: null },
    camera: { mode: 'chase', start: 0, version: 0 },
    tape: {
      v: 1,
      hz: HZ,
      engine: 'astra-si-1',
      initial: structuredClone(f.state),
      seed: f.setup.world.seed,
      duration: 0,
      inputs: [],
      path: [],
      terrain: [],
    },
  }
  f.release()
  return ship
}
export function projection(s: Ship): AircraftSnapshot {
  const { tape: _t, playback: _p, ...snapshot } = s
  return snapshot
}
export function halt(a: Ship) {
  if (a.playback) {
    a.tape.inputs = a.tape.inputs.filter((row) => row.tick < a.state.tick)
    a.tape.duration = a.state.tick
  }
  a.playback = undefined
  a.state.controls = neutral(a.state.controls.throttle)
  a.state.paused = true
}
function environment(ship: Ship): Weather {
  const weather = ship.composition.find((c) => c.id === 'living')
  return weather
    ? flightWind(fixture('recorded', ship.setup.world.seed).payload.weather, weather.value)
    : { east: 0, north: 0, thermal: 0, turbulence: 0 }
}
/** Only the authority advances physics. Rebuild the immutable recorded world
 * from its descriptor, then run a fixed number of ticks from the last state.
 * Tape stores control and wind changes, not a per-request scene or hidden identity. */
export function fly(ship: Ship, ticks: number) {
  if (!ticks || ship.state.paused || ship.state.phase === 'crashed') return
  const f = simulation(ship.setup)
  f.state = ship.state
  Object.assign(f.activity, { ...ship.run, visited: new Set(ship.run.visited) })
  const wind = environment(ship)
  const tape = ship.tape
  if (!ship.playback) {
    const prev = tape.inputs.at(-1)
    if (!prev || JSON.stringify([prev.controls, prev.wind]) !== JSON.stringify([ship.state.controls, wind])) {
      tape.inputs.push({ tick: ship.state.tick, controls: { ...ship.state.controls }, wind })
    }
  }
  for (let i = 0; i < ticks; i++) {
    if (f.state.phase === 'crashed') break
    if (ship.playback) {
      const p = ship.playback
      if (f.state.tick >= p.replay.duration) {
        halt(ship)
        break
      }
      const rows = p.replay.inputs
      while (p.index + 1 < rows.length && rows[p.index + 1].tick <= f.state.tick) p.index++
      const next = rows[p.index]
      f.advance(next.controls, next.wind)
    } else {
      f.advance(undefined, wind)
      tape.duration = f.state.tick
    }
  }
  const a = f.activity
  ship.run = { index: a.index, start: a.start, visited: Array.from(a.visited), result: a.result }
  f.release()
}
export function resetShip(ship: Ship, setup: Setup) {
  const old = ship.composition
  Object.assign(ship, makeShip(setup, ship.owner, ship.id))
  ship.composition = old
  ship.playback = undefined
}
export function act(ship: Ship, c: Action) {
  const a = ship
  switch (c.type) {
    case 'pause':
      a.state.paused = c.value
      break
    case 'controls':
      if (a.playback) throw new Problem(409, 'Cancel replay before flying.')
      Object.assign(a.state.controls, c.value)
      break
    case 'reset':
      resetShip(a, a.setup)
      break
    case 'recover': {
      const f = simulation(a.setup)
      command(a.state, c, a.setup.aircraft, a.setup.departure ?? f.world.spawn(a.setup.start), f.world)
      f.release()
      a.epoch = randomUUID()
      a.playback = undefined
      a.camera.start = a.state.tick
      a.run = { start: a.state.tick, index: 0, visited: [], result: null }
      a.tape = {
        ...a.tape,
        duration: a.state.tick,
        initial: structuredClone(a.state),
        inputs: [],
        terrain: [],
        path: [],
      }
      break
    }
    case 'cancel':
      halt(a)
      break
    case 'aircraft':
      resetShip(a, { ...a.setup, aircraft: c.aircraft })
      break
    case 'experiment':
      if (['skies', 'pilot', 'split'].includes(c.id))
        throw new Problem(422, 'Session and delegation controls are not effects.')
      a.composition = a.composition.filter((e) => e.id !== c.id)
      if (c.enabled) a.composition.push({ v: 1, id: c.id, value: c.value ?? catalog[c.id].initial })
      break
    case 'camera':
      a.camera = { ...a.camera, mode: c.mode, pose: c.pose, version: a.camera.version + 1 }
      break
    case 'track':
      a.camera = { mode: 'director', track: c.sequence, start: a.state.tick, version: a.camera.version + 1 }
      break
    case 'replay':
      if (c.operation === 'play') {
        if (!a.tape.inputs.length) throw new Problem(409, 'There is no flight to replay yet.')
        a.playback = { replay: structuredClone(a.tape), index: 0 }
        a.epoch = randomUUID()
        a.state = structuredClone(a.tape.initial)
        a.state.paused = false
        a.run = { index: 0, start: a.state.tick, result: null, visited: [] }
        a.camera.start = a.state.tick
      }
      break
  }
}
