// One deterministic, periodic, filterable data field. RG = signed gradients;
// B = six octave relief; A = ridge/cellular detail. No colour transfer.
import * as T from 'three/webgpu'
import { random, clamp, lerp } from '../engine/random.ts'

let baked: Uint8Array | undefined
export function fieldBytes() {
  if (baked) return baked
  const size = 512,
    mask = size - 1
  const height = new Float32Array(size * size)
  const shape = new Float32Array(size * size)
  const rng = random(0x4d13e8f2)
  for (let level = 0; level < 7; level++) {
    const cells = 8 << level,
      period = cells - 1
    const lattice = Float32Array.from({ length: cells * cells }, () => rng() - 0.5)
    const weight = 0.56 * Math.pow(0.632, level)
    for (let y = 0, k = 0; y < size; y++) {
      const v = (y * cells) / size,
        iy = Math.floor(v),
        a = v - iy
      const y0 = iy * cells,
        y1 = ((iy + 1) & period) * cells
      for (let x = 0; x < size; x++, k++) {
        const u = (x * cells) / size,
          ix = Math.floor(u),
          ix1 = (ix + 1) & period,
          b = u - ix
        const tx = b * b * (3 - 2 * b),
          ty = a * a * (3 - 2 * a)
        const p = lerp(
          lerp(lattice[y0 + ix], lattice[y0 + ix1], tx),
          lerp(lattice[y1 + ix], lattice[y1 + ix1], tx),
          ty,
        )
        height[k] += weight * p
        if (level > 1) shape[k] += Math.abs(p) * weight * 2
      }
    }
  }
  const data = new Uint8Array(size * size * 4)
  const byte = (n: number) => Math.round(clamp(n, 0, 1) * 255)
  for (let y = 0, k = 0; y < size; y++)
    for (let x = 0; x < size; x++, k++) {
      data[k * 4] = byte(
        0.5 + 5.8 * (height[y * size + ((x + 1) & mask)] - height[y * size + ((x - 1) & mask)]),
      )
      data[k * 4 + 1] = byte(
        0.5 + 5.8 * (height[((y + 1) & mask) * size + x] - height[((y - 1) & mask) * size + x]),
      )
      data[k * 4 + 2] = byte(0.5 + height[k])
      data[k * 4 + 3] = byte(0.84 - shape[k] * 1.71)
    }
  baked = data
  return data
}
export function fieldTexture() {
  const t = new T.DataTexture(fieldBytes(), 512, 512, T.RGBAFormat, T.UnsignedByteType)
  t.name = 'sound/relief-slopes-v1'
  t.colorSpace = T.NoColorSpace
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.magFilter = T.LinearFilter
  t.minFilter = T.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.needsUpdate = true
  return t
}

// A dappled crown-height field (~6 m gaps) and fractured, directionally
// eroded stone. Both are procedural, not satellite or extracted imagery.
// Arbitrary patches share one tile fixed to absolute east/south coordinates.
let cover: Uint8Array | undefined
export function coverTexture() {
  if (!cover) {
    const n = 512,
      m = n - 1,
      rng = random(0xad28f3a1)
    const data = new Uint8Array(n * n * 4),
      heights = new Float32Array(n * n)
    const field = fieldBytes()
    const at = (x: number, y: number) => (y & m) * n + (x & m)
    const f = (x: number, y: number, channel: number) => field[at(x, y) * 4 + channel] / 255
    const byte = (x: number) => Math.round(255 * clamp(x, 0, 1))
    for (let k = 0; k < 4800; k++) {
      const X = Math.floor(rng() * n),
        Y = Math.floor(rng() * n),
        r = 2.5 + rng() * 6.4,
        h = 0.51 + rng() * 0.48
      const d = Math.ceil(r)
      for (let y = -d; y <= d; y++)
        for (let x = -d; x <= d; x++) {
          const index = at(X + x, Y + y)
          heights[index] = Math.max(heights[index], h * (1 - (x * x + y * y) / (r * r)) + 0.14 * rng())
        }
    }
    for (let y = 0, k = 0; y < n; y++)
      for (let x = 0; x < n; x++, k++) {
        const a = heights[k],
          s = heights[at(x + 1, y - 2)],
          b = heights[at(x + 3, y - 5)]
        const canopy = 0.22 + 0.47 * a + 0.47 * (a - s) + 0.24 * (a - b) + 0.19 * (rng() - 0.5)
        const t = f(x, y, 2),
          v = f(x * 5, y * 5, 2),
          warp = Math.round(56 * t + 14 * v)
        const rock = f(x * 2 + warp, y * 4 + warp, 3) * 0.72 + f(x + warp, y * 2, 2) * 0.28
        const strata = Math.abs(Math.sin(rock * 7.8 + y * 0.13 + t * 3.6 + v))
        data[k * 4] = byte(0.06 + Math.pow(rock, 1.43) * 1.1 + strata * 0.21 + rng() * 0.118)
        data[k * 4 + 1] = byte(canopy)
        data[k * 4 + 2] = byte(0.4 * t + 0.36 * v + 0.24 * rng())
        data[k * 4 + 3] = byte(heights[k])
      }
    cover = data
  }
  const t = new T.DataTexture(cover, 512, 512, T.RGBAFormat, T.UnsignedByteType)
  t.name = 'sound/strata-canopy-v1'
  t.colorSpace = T.NoColorSpace
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.magFilter = T.LinearFilter
  t.minFilter = T.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.needsUpdate = true
  return t
}
