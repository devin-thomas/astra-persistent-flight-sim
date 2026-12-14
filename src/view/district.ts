import * as T from 'three/webgpu'
import { random } from '../engine/random.ts'
import { runwayFrame, type World } from '../engine/world.ts'
import { skyState } from './optics.ts'

// Synthetic precincts, NOT a map. Both the mesh and the surface ink read
// the same bounded set of parcels. Index by site, never camera or tile.
const block = 192
export const cityEdge = 24 * block
export type Plot = {
  x: number
  z: number
  y: number
  w: number
  d: number
  h: number
  tint: number
  side: number
  kind: 'hall' | 'house' | 'office'
  step: boolean
}
export type Quarter = { i: number; j: number; homes: Plot[]; green: number }
export function quarters(w: World) {
  const sectors: Quarter[] = []
  for (let i = -11; i <= 11; i++)
    for (let j = -11; j <= 11; j++) {
      const rng = random(w.config.seed + 472 + Math.imul(i, 91367) + Math.imul(j, 449721))
      const x = i * block,
        z = j * block
      const density = Math.max(0, 1 - Math.hypot(x, z) / 2440)
      if (rng() > 0.33 + density * 0.94) continue
      const p = runwayFrame(w.config, x, z)
      if (Math.abs(p.across) < 201 && Math.abs(p.along) < w.config.runway.length * 0.5 + 239) continue
      const t = w.raw(x, z)
      if (
        t < 1.1 ||
        [w.raw(x + 67, z), w.raw(x - 64, z), w.raw(x, z - 65), w.raw(x, z + 64)].some(
          (y) => Math.abs(y - t) > 14 || y <= 0.5,
        )
      )
        continue
      const tall = density > 0.3 && rng() > 0.919
      const warehouse = !tall && rng() < 0.12 + density * 0.15
      const residential = !tall && !warehouse
      const homes: Plot[] = []
      const steps = residential ? 3 : 2
      for (let s = 0; s < 2; s++)
        for (let k = 0; k < steps; k++) {
          const side = s === 0 ? -1 : 1
          const X = x + side * (residential ? 48 + rng() * 10 : 32 + rng() * 18)
          const Z = z + (k + 0.5 - steps * 0.5) * (residential ? 49 : 79) + rng() * 8 - 4
          const y = w.raw(X, Z)
          if (y <= 1.2 || rng() < (tall ? 0.32 : 0.1)) continue
          const width = warehouse ? 31 + rng() * 30 : tall ? 22 + rng() * 16 : 14 + rng() * 13
          const depth = warehouse ? 38 + rng() * 18 : tall ? 26 + rng() * 14 : 20 + rng() * 12
          if (
            [
              w.raw(X + width * 0.53, Z),
              w.raw(X - width * 0.53, Z),
              w.raw(X, Z + depth * 0.53),
              w.raw(X, Z - depth * 0.53),
            ].some((v) => v < 0.02 || Math.abs(v - y) > 3.45)
          )
            continue
          const h = warehouse ? 8 + rng() * 6 : tall ? 21 + rng() * 47 : 4 + rng() * 3.8
          homes.push({
            x: X,
            z: Z,
            y,
            w: width,
            d: depth,
            h,
            tint: rng(),
            side,
            kind: tall ? 'office' : warehouse ? 'hall' : 'house',
            step: rng() > 0.55,
          })
        }
      if (homes.length) sectors.push({ i, j, homes, green: rng() })
    }
  return sectors
}

// Author a contact and access layer once per loaded elevation generation.
// Premultiplied-free linear values; mips keep painted drives legible aloft.
export function districtAtlas(w: World, low: boolean) {
  const size = low ? 512 : 1024
  const data = new Uint8Array(size * size * 4)
  const atlas = new T.DataTexture(data, size, size)
  atlas.magFilter = T.LinearFilter
  atlas.minFilter = T.LinearMipMapLinearFilter
  atlas.generateMipmaps = true
  atlas.anisotropy = 2
  const px = size / cityEdge
  const fill = (
    x: number,
    z: number,
    width: number,
    depth: number,
    r: number,
    g: number,
    b: number,
    a: number,
  ) => {
    const x0 = Math.max(0, Math.floor(size / 2 + (x - width / 2) * px)),
      x1 = Math.min(size, Math.ceil(size / 2 + (x + width / 2) * px))
    const y0 = Math.max(0, Math.floor(size / 2 + (z - depth / 2) * px)),
      y1 = Math.min(size, Math.ceil(size / 2 + (z + depth / 2) * px))
    for (let j = y0; j < y1; j++)
      for (let i = x0; i < x1; i++) {
        const k = 4 * (i + j * size)
        data[k] = r
        data[k + 1] = g
        data[k + 2] = b
        data[k + 3] = a
      }
  }
  const update = () => {
    const sun = skyState(w.config.kind).sun
    data.fill(0)
    const plots = quarters(w)
    // Continue collector streets through vacant plots. The grid is
    // interrupted by thresholds, water and steep ground, not by occupancy.
    for (let i = -11; i <= 11; i++)
      for (let j = -11; j <= 11; j++) {
        if (i * i + j * j > 126) continue
        const x = i * block,
          z = j * block
        const p = runwayFrame(w.config, x, z)
        if (Math.abs(p.across) < 180 && Math.abs(p.along) < w.config.runway.length * 0.5 + 186) continue
        const t = w.raw(x, z)
        if (t <= 0.5 || Math.abs(w.raw(x - 96, z) - t) > 17 || Math.abs(w.raw(x, z + 96) - t) > 16) continue
        const artery = (u: number) => Math.abs(u % 4) === 1
        if (artery(i) || Math.abs(j) % 4 !== 2) fill(x - 96, z, artery(i) ? 18 : 9, 210, 32, 32, 32, 224)
        if (artery(j) || Math.abs(i) % 4 !== 3) fill(x, z + 96, 210, artery(j) ? 18 : 9, 32, 32, 32, 224)
      }
    for (const { i, j, homes, green: g } of plots) {
      const x = block * i,
        z = block * j
      fill(x, z, 192, 192, 32, 33, 33, 221)
      fill(x, z, 175, 177, 37 + g * 19, 45 + g * 16, 27 + g * 7, 117)
      for (const place of homes) {
        const { x: X, z: Z, h, side, w, d } = place
        const curb = x + side * 89
        fill((curb + X) * 0.5, Z, Math.abs(X - curb), place.kind === 'house' ? 5 : 20, 54, 51, 46, 191)
        if (place.kind !== 'house') fill(X, Z, w + 9, d + 17, 42, 41, 40, 222)
        else if (place.step) fill(X, Z - 16, w + 8, 6, 27, 32, 16, 146)
        // Low-frequency ambient contact and an approximate sun-projected
        // footprint, independent of the aircraft's tiny live shadow frustum.
        const sx = (-h * sun.x) / sun.y,
          sz = (-h * sun.z) / sun.y
        for (let k = 2; k >= 0; k--) fill(X + (sx * k) / 2, Z + (sz * k) / 2, w + 3, d + 3, 12, 13, 13, 214)
        fill(X, Z, w + 1, d + 1, 8, 9, 9, 225)
      }
    }
    atlas.needsUpdate = true
  }
  update()
  return { atlas, update }
}
