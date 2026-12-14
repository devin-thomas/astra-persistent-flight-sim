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
