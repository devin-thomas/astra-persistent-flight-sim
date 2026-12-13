import { z } from 'zod'
import { type Point, type State, HZ } from './sim.ts'
import { type World, runwayFrame } from './world.ts'
export const choices = {
  free: 'Free flight',
  navigation: 'Navigation',
  landing: 'Landing',
  race: 'Time trial',
  explore: 'Exploration',
}
export const activityId = z.enum(['free', 'navigation', 'landing', 'race', 'explore'])
export type ActivityId = z.infer<typeof activityId>
export const ActivityResult = z.strictObject({
  v: z.literal(1),
  activity: activityId,
  tick: z.int().nonnegative(),
  value: z.number(),
  unit: z.enum(['s', 'm/s', 'sites']),
})
export type Result = z.infer<typeof ActivityResult>
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
export class Activity {
  id: ActivityId
  target: Point | null = null
  visited = new Set<number>()
  index = 0
  result: Result | null = null
  start = 0
  title = ''
  constructor(id: ActivityId = 'free') {
    this.id = id
  }
  update(w: World, s: State) {
    if (this.result || s.phase === 'crashed') return
    const done = (value: number, unit: Result['unit']) => {
      this.result = { v: 1, activity: this.id, value, unit, tick: s.tick }
      this.target = null
      this.title = choices[this.id] + ' complete · ' + value.toFixed(unit === 'sites' ? 0 : 2) + ' ' + unit
    }
    const seconds = (s.tick - this.start) / HZ
    if (this.id === 'free') {
      this.title = 'Free flight'
      return
    }
    if (this.id === 'navigation' || this.id === 'race') {
      const route = this.id === 'navigation' ? [w.course[0]] : w.course
      this.target = route[this.index]
      this.title =
        this.id === 'race'
          ? 'Gate ' + (this.index + 1) + ' / ' + route.length + ' · ' + seconds.toFixed(1) + ' s'
          : 'Cross the approach ring'
      if (distance(this.target, s) < 78) {
        this.index++
        if (this.index === route.length) done(seconds, 's')
        else this.target = route[this.index]
      }
    } else if (this.id === 'landing') {
      this.target = { x: 0, y: w.config.elevation + 1, z: 0 }
      this.title = 'Touch down on the runway · under 5 m/s'
      if (s.touchdown && s.phase === 'ground' && s.touchdown.tick === s.tick) {
        const q = runwayFrame(w.config, s.x, s.z),
          run = w.config.runway
        if (
          Math.abs(q.across) < run.width * 0.5 &&
          Math.abs(q.along) < run.length * 0.5 &&
          s.touchdown.sink < 5
        )
          done(s.touchdown.sink, 'm/s')
      }
    } else {
      let min = Infinity
      for (const [i, site] of w.landmarks.slice(0, 5).entries()) {
        const p = { ...site, y: site.y + 155 }
        if (distance(s, p) < 260) this.visited.add(i)
        if (this.visited.has(i)) continue
        if (distance(s, p) < min) {
          this.target = p
          min = distance(s, p)
          this.title = 'Discover ' + site.name + ' · ' + this.visited.size + ' / 3'
        }
      }
      if (this.visited.size >= 3) done(this.visited.size, 'sites')
    }
  }
}
