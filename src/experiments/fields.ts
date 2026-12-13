import { type Quake, type Site } from '../providers/contracts.ts'
import { type World, tangent } from '../engine/world.ts'
import { type State, type Point } from '../engine/sim.ts'
import { type Registry } from './registry.ts'
import { clamp, random } from '../engine/random.ts'
import { worldAt } from '../providers/airports.ts'
import { distance } from '../engine/activity.ts'

export function quakeField(data: Quake[], w: World, spread: number) {
  return data.map((q) => {
    const x = q.lon * 16 * spread,
      z = -q.lat * 27 * spread
    return {
      id: q.id,
      x,
      z,
      y: w.ground(x, z),
      height: Math.max(20, q.mag * 87),
      radius: 18 + Math.sqrt(Math.max(0, q.km)) * 2,
      mag: q.mag,
      km: q.km,
    }
  })
}
export function atlasField(sites: Site[], w: World, scale: number) {
  const base = worldAt('KSAT').center
  return sites.map((site, i) => {
    const p = w.config.kind === 'earth' ? w.project(site) : tangent(base, site)
    return { ...p, y: w.ground(p.x, p.z) + 137 * scale, site, index: i }
  })
}
export function nearest<T extends Point>(points: T[], s: Point) {
  return points.reduce<T | undefined>(
    (best, p) => (!best || distance(p, s) < distance(best, s) ? p : best),
    undefined,
  )
}
export function forceReadout(s: State) {
  const { lift, drag, weight, thrust } = s.forces
  return { lift, weight, thrust, drag }
}
export function dreamRings(w: World) {
  const rng = random(w.config.seed)
  const points = w.landmarks.filter((x) => x.kind === 'gate')
  const set = points.length
    ? points
    : Array.from({ length: 24 }, (_, i) => ({ x: 335 * Math.sin(i * 0.9), z: 2250 - i * 340, y: 0 }))
  return set.map((p, i) => ({
    x: p.x,
    z: p.z,
    y: Math.max(w.ground(p.x, p.z) + 140, 220) + rng() * 300,
    radius: 58 + rng() * 210,
    phase: rng() * Math.PI * 2,
    color: i % 3,
  }))
}
export class Score {
  context?: AudioContext
  mixer?: GainNode
  notes: OscillatorNode[] = []
  async begin() {
    if (this.context) {
      await this.context.resume()
      return
    }
    const ctx = new AudioContext()
    this.context = ctx
    const mix = ctx.createGain()
    mix.gain.value = 0.0001
    mix.connect(ctx.destination)
    this.mixer = mix
    for (let i = 0; i < 4; i++) {
      const voice = ctx.createOscillator()
      voice.type = i === 0 ? 'triangle' : 'sine'
      voice.frequency.value = [110, 164.81, 220, 329.63][i]
      voice.connect(mix)
      voice.start()
      this.notes.push(voice)
    }
    await ctx.resume()
  }
  respond(s: State, r: Registry, muted: boolean) {
    const ctx = this.context
    if (!ctx || !this.mixer) return
    const t = ctx.currentTime
    this.mixer.gain.setTargetAtTime(muted || !r.activeIn('dream') ? 0 : 0.021 * r.parameter('dream'), t, 0.08)
    for (let i = 0; i < this.notes.length; i++) {
      const cents = clamp(s.agl / 13, 0, 180) + Math.sin(s.bank) * (i + 1) * 8 + s.speed * 0.11
      this.notes[i].detune.setTargetAtTime(cents, t, 0.13)
    }
  }
  stop() {
    for (const voice of this.notes) voice.stop()
    this.notes = []
    void this.context?.close()
    this.context = undefined
    this.mixer = undefined
  }
}
