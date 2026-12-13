import { z } from 'zod'
import { clamp } from '../engine/random.ts'
import { flightWind, type Conditions } from '../providers/contracts.ts'
import { calm } from '../engine/sim.ts'
export const catalog = {
  living: {
    title: 'Living Earth',
    line: 'Watch the sky change, then feel a crosswind push the aircraft.',
    parameter: 'Weather strength',
    initial: 1,
    capability: 'data',
    fallback: 'Recorded station observations',
  },
  atlas: {
    title: 'Internet Atlas',
    line: 'Fly from a map pin to a linked article in the landscape.',
    parameter: 'Beacon height',
    initial: 1,
    capability: 'data',
    fallback: 'Recorded article locations',
  },
  dream: {
    title: 'Dreamspace',
    line: 'Thread a field of floating loops. Let altitude and bank play the score.',
    parameter: 'Pulse',
    initial: 1,
    capability: 'audio',
    fallback: 'Silent kinetic sculpture',
  },
  split: {
    title: 'Split Cockpit',
    line: 'Move instruments to a second window and hand off selected controls.',
    parameter: 'Instrument scale',
    initial: 1,
    capability: 'session',
    fallback: 'Local second-window telemetry',
  },
  storm: {
    title: 'Data Storm',
    line: 'Follow pillars drawn from a day of earthquakes. Height is magnitude.',
    parameter: 'Field spread',
    initial: 1,
    capability: 'data',
    fallback: 'Recorded USGS events',
  },
  anatomy: {
    title: 'Flight Anatomy',
    line: 'See lift, weight, drag and thrust change as you fly.',
    parameter: 'Vector scale',
    initial: 1,
    capability: 'graphics',
    fallback: 'Numeric force readout',
  },
  director: {
    title: 'Director',
    line: 'Set keyframes around the airframe. Replay your flight as a tracking shot.',
    parameter: 'Track speed',
    initial: 1,
    capability: 'video',
    fallback: 'Still frames and camera JSON',
  },
  gpu: {
    title: 'GPU Playground',
    line: 'Paint a wake in a moving chemical field. Explore eight visual systems.',
    parameter: 'Field speed',
    initial: 1,
    capability: 'compute',
    fallback: 'Reduced software field + GPU display',
  },
  skies: {
    title: 'Shared Skies',
    line: 'Enter shared airspace. Fly together or pass the controls.',
    parameter: 'Marker scale',
    initial: 1,
    capability: 'session',
    fallback: 'Independent solo flight',
  },
  pilot: {
    title: 'Agent Pilot',
    line: 'Fly a scripted demonstration with typed commands, then take back control.',
    parameter: 'Demo bank',
    initial: 1,
    capability: 'commands',
    fallback: 'Local control only',
  },
} as const
export const keys = Object.keys(catalog) as (keyof typeof catalog)[]
export const Experiment = z.enum(keys)
export type Experiment = z.infer<typeof Experiment>
export const ExperimentConfig = z.strictObject({
  v: z.literal(1),
  id: Experiment,
  value: z.number().min(0.1).max(2.5),
})
export type Config = z.infer<typeof ExperimentConfig>
export const Composition = z
  .array(ExperimentConfig)
  .max(keys.length)
  .refine((a) => new Set(a.map((x) => x.id)).size === a.length, 'Duplicate experiment')
export type Start = (config: Config, signal: AbortSignal) => void | (() => void)
export class Registry {
  active = new Map<
    Experiment,
    { config: Config; controller: AbortController; dispose: void | (() => void) }
  >()
  lifecycle: Start = () => {}
  changed: () => void = () => {}
  activeIn(id: Experiment) {
    return this.active.has(id)
  }
  parameter(id: Experiment) {
    return this.active.get(id)?.config.value ?? catalog[id].initial
  }
  set(id: Experiment, value: number = catalog[id].initial) {
    const config = ExperimentConfig.parse({ v: 1, id, value })
    const old = this.active.get(id)
    if (old) {
      old.config.value = config.value
      this.changed()
      return
    }
    const controller = new AbortController()
    try {
      const dispose = this.lifecycle(config, controller.signal)
      this.active.set(id, { config, controller, dispose })
      this.changed()
    } catch (error) {
      controller.abort()
      throw error
    }
  }
  remove(id: Experiment) {
    const old = this.active.get(id)
    if (!old) return
    this.active.delete(id)
    old.controller.abort()
    old.dispose?.()
    this.changed()
  }
  snapshot() {
    return Array.from(this.active.values(), (x) => ({ ...x.config }))
  }
  restore(data: unknown) {
    const next = Composition.parse(data)
    for (const id of [...this.active.keys()]) if (!next.some((x) => x.id === id)) this.remove(id)
    for (const item of next) this.set(item.id, item.value)
  }
  clear() {
    this.restore([])
  }
  wind(data: Conditions) {
    return this.activeIn('living') ? flightWind(data, this.parameter('living')) : calm
  }
  darkness(data: Conditions) {
    return this.activeIn('living') ? clamp(0.13 + data.clouds * this.parameter('living') * 0.68, 0, 0.92) : 0
  }
}
