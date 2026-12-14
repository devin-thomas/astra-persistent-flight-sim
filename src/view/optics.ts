import { HZ, type State } from '../engine/sim.ts'
// All distance calculations are in metres, material response is scene-linear.
// This is presentation data, never serialized into the flight/authority state.
import * as T from 'three/webgpu'
import { clamp, rad, smooth } from '../engine/random.ts'
import type { Archetype } from '../engine/aircraft.ts'
import type { WorldDefinition } from '../engine/world.ts'

export const lookVersion = 'sound-2'
export const pavement = 0.012 // top coat above the solver datum. Paint is in the same texture.
export const gear = {
  prop: { body: 1.53, track: 2.05, radius: 0.278, main: 0.54, nose: -1.95, fixed: true },
  glider: { body: 1.04, track: 1.42, radius: 0.205, main: 0.52, nose: -1.73, fixed: false },
  jet: { body: 1.85, track: 3.06, radius: 0.352, main: 1.16, nose: -3.38, fixed: false },
  halo: { body: 1.64, track: 4.86, radius: 0.265, main: 1.25, nose: -2.13, fixed: false },
} as const
export const finishes = {
  skin: { roughness: 0.31, metalness: 0.09 },
  accent: { roughness: 0.255, metalness: 0.12 },
  glass: { roughness: 0.085, metalness: 0.22 },
  seal: { roughness: 0.76, metalness: 0 },
  rubber: { roughness: 0.88, metalness: 0 },
  steel: { roughness: 0.255, metalness: 0.82 },
  nickel: { roughness: 0.16, metalness: 0.88 },
  exhaust: { roughness: 0.49, metalness: 0.7 },
  cockpit: { roughness: 0.72, metalness: 0.025 },
  rock: { roughness: 0.56, metalness: 0 },
  asphalt: { roughness: 0.92, metalness: 0 },
  leaf: { roughness: 0.9, metalness: 0 },
} as const
export type Finish = keyof typeof finishes
export function livery(hex: string, finish: Finish = 'skin') {
  const m = new T.MeshStandardMaterial({ color: hex, ...finishes[finish] })
  m.name = finish
  return m
}

export function sunVector(azimuth: number, elevation: number) {
  const y = Math.sin(elevation * rad),
    c = Math.cos(elevation * rad)
  return new T.Vector3(c * Math.sin(azimuth * rad), y, -c * Math.cos(azimuth * rad)).normalize()
}
export function skyState(kind: WorldDefinition['kind']) {
  const magic = kind === 'dream'
  return {
    sun: magic ? sunVector(-23, 14) : sunVector(26, 22),
    sky: new T.Color(magic ? '#534583' : '#2267aa'),
    horizon: new T.Color(magic ? '#9396c0' : '#aecbd8'),
    direct: new T.Color(magic ? '#ffd09d' : '#fff1d3'),
    ground: new T.Color(magic ? '#5e475f' : '#514e46'),
    extinction: magic ? 0.000238 : 0.00019,
  }
}
export function gearTravel(id: Archetype, agl: number) {
  return gear[id].fixed ? 0 : smooth(18, 78, agl)
}
// Keep the lowest loaded axle on the surface as the nose lifts. Pivot
// around its tyre, not the aircraft origin. Never move the collider.
export function bodyDatum(id: Archetype, pitch: number, bank: number, agl: number) {
  const g = gear[id]
  const lowest =
    (g.body - g.radius) * Math.cos(pitch) * Math.cos(bank) +
    g.radius +
    Math.max(g.main * Math.sin(pitch), g.nose * Math.sin(pitch)) +
    g.track * 0.5 * Math.abs(Math.sin(bank)) * Math.cos(pitch)
  return pavement + g.body + (lowest - g.body) * (1 - smooth(0.02, 1.3, agl))
}
export function groundShadow(p: T.Vector3, s: T.Vector3, height: number) {
  return p.clone().addScaledVector(s, -Math.max(0, height) / Math.max(0.08, s.y))
}
export function transmittance(distance: number, fromY: number, toY: number, extinction: number) {
  const diff = clamp((toY - fromY) / 1760, -16, 16)
  const ratio = Math.abs(diff) < 1e-4 ? 1 - diff * 0.5 : -Math.expm1(-diff) / diff
  return Math.exp(-Math.max(0, extinction) * Math.max(0, distance) * Math.exp(-fromY / 1760) * ratio)
}
export const fresnel = (cosine: number) => 0.0204 + 0.9796 * (1 - clamp(cosine, 0, 1)) ** 5
export const bottom = (depth: number) => Math.exp(-0.123 * Math.max(0, depth))
export const projectedHeight = (height: number, depth: number, bufferHeight: number, fov: number) =>
  (height * bufferHeight) / (2 * depth * Math.tan(fov * rad * 0.5))

// The presentation spring uses the step's recorded impact event. It does
// not integrate on draws and cannot feed energy back into the simulation.
export function stroke(id: Archetype, s?: State) {
  if (!s?.touchdown || s.phase !== 'ground') return 0
  const t = (s.tick - s.touchdown.tick) / HZ
  if (t < 0 || t > 0.54) return 0
  const limit = id === 'glider' ? 0.11 : id === 'jet' ? 0.22 : 0.178
  const sink = clamp(s.touchdown.sink / 3.9, 0, 1)
  return limit * sink * smooth(0, 0.052, t) * (1 - smooth(0.065, 0.54, t))
}
