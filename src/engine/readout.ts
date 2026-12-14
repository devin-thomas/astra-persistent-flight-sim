import { rad } from './random.ts'
import type { State } from './sim.ts'

// One conversion and rounding policy for the HUD, split seat and forward
// instrument. The visible height is above ground, never sea level.
export function readings(s: Pick<State, 'speed' | 'agl' | 'heading' | 'velocity' | 'controls' | 'bank'>) {
  return {
    knots: Math.round(s.speed * 1.943844),
    feet: Math.round(s.agl * 3.28084),
    heading: ((Math.round(s.heading / rad + 360) % 360) + 360) % 360,
    bank: Math.round(s.bank / rad),
    climb: Math.round(s.velocity.y * 196.85),
    power: Math.round(s.controls.throttle * 100),
    trim: Math.round(s.controls.trim * 100),
  }
}
