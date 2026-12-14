import * as T from 'three/webgpu'
import { clamp, smooth, random } from '../engine/random.ts'
import { fieldBytes } from './grain.ts'

// Packed periodic weather field shared by reflected sky, projected light and
// layers through the cloud bank. 9216 m / 512 texels ≈ 18 m per base texel.
// R density, G light-facing gradient, B broad occlusion, A eroded edge.
export const weatherPeriod = 9216
export const bankBase = (elevation: number) => 1110 + Math.max(0, elevation)
const edge = 512,
  span = edge - 1
let weather: Uint8Array | undefined
export function bankBytes() {
  if (weather) return weather
  const f = fieldBytes()
  const detail = new Float32Array(edge * edge)
  const sample = (x: number, y: number, lane: number) => f[4 * ((y & span) * edge + (x & span)) + lane] / 255
  const mass = (x: number, y: number) => detail[(y & span) * edge + (x & span)]
  for (let j = 0; j < edge; j++)
    for (let i = 0; i < edge; i++) {
      const broad = sample(i, j, 2)
      const drift = Math.round((sample(j + 49, i + 71, 2) - 0.5) * 51)
      // Erode the margins and bunch the inside into billows. Integer
      // harmonics and masking keep the whole field continuous at wrap.
      const lobe = sample(i * 2 + drift, j * 2, 2)
      const cell = sample(j * 3, i * 3 + drift, 3)
      const halo = sample(i + 77, j + 11, 3)
      detail[j * edge + i] = clamp(
        0.5 + (broad - 0.5) * 0.92 + (lobe - 0.5) * 0.36 + (cell - 0.51) * 0.18 + (halo - 0.49) * 0.12,
        0,
        1,
      )
    }
  const byte = (x: number) => Math.round(clamp(x, 0, 1) * 255)
  const data = new Uint8Array(edge * edge * 4)
  for (let j = 0, k = 0; j < edge; j++)
    for (let i = 0; i < edge; i++, k += 4) {
      const m = mass(i, j)
      data[k] = byte(m)
      data[k + 1] = byte((mass(i - 1, j) - mass(i + 1, j)) * 2.1 + 0.5)
      data[k + 2] = byte((mass(i, j - 1) - mass(i, j + 1)) * 2.1 + 0.5)
      data[k + 3] = byte(
        0.5 + 0.61 * (sample(j * 5, i * 5 + 27, 3) - 0.48) + 0.4 * (sample(i * 4, j * 4, 2) - 0.5),
      )
    }
  weather = data
  return weather
}
export function weatherTexture() {
  const t = new T.DataTexture(bankBytes(), edge, edge)
  t.name = 'advected density and billow gradient'
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.minFilter = T.LinearMipMapLinearFilter
  t.magFilter = T.LinearFilter
  t.generateMipmaps = true
  t.needsUpdate = true
  return t
}
export function weatherPhase(seed: number) {
  const rng = random(seed + 911723)
  return new T.Vector2(rng() * weatherPeriod, rng() * weatherPeriod)
}
export function cloudCoordinate(
  x: number,
  y: number,
  z: number,
  sun: T.Vector3,
  base: number,
  phase: T.Vector2,
  t: number,
  east: number,
  north: number,
) {
  const length = Math.max(0, base + 111 - y) / Math.max(0.09, sun.y)
  return {
    east: x + length * sun.x - phase.x - east * t,
    south: z + length * sun.z - phase.y + north * t,
    weight: 1 - smooth(base + 80, base + 524, y),
  }
}
export function coverAt(u: number, v: number, storm: number) {
  const f = bankBytes()
  const x = ((u % weatherPeriod) * edge) / weatherPeriod - 0.5,
    y = ((v % weatherPeriod) * edge) / weatherPeriod - 0.5
  const i = Math.floor(x),
    j = Math.floor(y)
  const n = (a: number, b: number) => f[4 * ((a & span) + (b & span) * edge)] / 255
  const s = x - i,
    t = y - j
  const h =
    (n(i, j) * (1 - s) + n(i + 1, j) * s) * (1 - t) + (n(i, j + 1) * (1 - s) + n(i + 1, j + 1) * s) * t
  return smooth(0.526, 0.692, h + storm * 0.312)
}
export function dampness(start: number | null, tick: number, rate: number) {
  // Explicit preview, not a precipitation estimate. Follow simulation
  // time, not the frame rate, and reset on a change of flight or source.
  return start === null ? 0 : clamp(0.31 + 0.62 * smooth(0, 7, Math.max(0, tick - start) / rate), 0, 0.93)
}
