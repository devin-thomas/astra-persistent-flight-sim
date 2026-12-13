import { z } from 'zod'
import { type Aircraft, AircraftDefinition, fleet } from './aircraft.ts'
import { Activity, activityId, type Result } from './activity.ts'
import { type State, type Command, command, spawn, step, type Controls, type Weather } from './sim.ts'
import { type World, WorldDefinition, makeWorld, sound, type Terrain } from './world.ts'

export const Setup = z.strictObject({
  aircraft: AircraftDefinition,
  world: WorldDefinition,
  start: z.enum(['air', 'runway']),
  activity: activityId,
  departure: z
    .strictObject({
      x: z.number().min(-21000000).max(21000000),
      y: z.number().min(-500).max(32000),
      z: z.number().min(-21000000).max(21000000),
      heading: z.number().min(-7).max(7),
      start: z.literal('air'),
    })
    .optional(),
})
export type Setup = z.infer<typeof Setup>
export const original: Setup = { aircraft: fleet.prop, world: sound, start: 'air', activity: 'free' }
export class Flight {
  setup: Setup
  world: World
  state: State
  activity: Activity
  progress: Result[] = []
  constructor(input: Setup = original, terrain?: Terrain) {
    this.setup = Setup.parse(input)
    const { aircraft, world, start, activity } = this.setup
    this.world = makeWorld(world, terrain)
    this.state = spawn(aircraft, this.setup.departure ?? this.world.spawn(start), this.world)
    this.activity = new Activity(activity)
    this.activity.update(this.world, this.state)
  }
  get aircraft(): Aircraft {
    return this.setup.aircraft
  }
  apply(action: Command) {
    command(
      this.state,
      action,
      this.aircraft,
      this.setup.departure ?? this.world.spawn(this.setup.start),
      this.world,
    )
    if (action.type === 'reset' || action.type === 'recover') {
      this.activity = new Activity(this.setup.activity)
      this.activity.start = this.state.tick
      this.activity.update(this.world, this.state)
    }
  }
  advance(controls?: Controls, wind?: Weather) {
    if (this.state.paused || this.state.phase === 'crashed') return
    if (wind) this.world.wind = wind
    if (controls) this.state.controls = { ...controls }
    step(this.state, this.aircraft, this.world)
    const seen = this.activity.result
    this.activity.update(this.world, this.state)
    if (!seen && this.activity.result) this.progress.push(this.activity.result)
  }
  release() {
    this.world.release()
  }
}
