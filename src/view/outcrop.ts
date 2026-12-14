import * as T from 'three/webgpu'
import type { World } from '../engine/world.ts'
import { runwayFrame } from '../engine/world.ts'
import { random } from '../engine/random.ts'
import { siteSeed } from './cells.ts'

// A fractured set of parallel prisms would look planted if their bases
// all stopped at the same elevation. Sink them through the slope, cut
// right through the grain and expose a brighter bevel where the top broke.
export function prism() {
  const p: number[] = [],
    c: number[] = []
  type V = [number, number, number]
  const v = (i: number, r: number, h: number): V => {
    const t = (i * Math.PI) / 3
    const x = r * Math.cos(t),
      z = r * Math.sin(t)
    return [x + h * 0.082, h + 0.044 * x - 0.027 * z, z]
  }
  const face = (a: V, b: V, d: V, clr: string) => {
    p.push(...a, ...b, ...d)
    const value = new T.Color(clr).toArray()
    c.push(...value, ...value, ...value)
  }
  for (let i = 0; i < 6; i++) {
    const a = v(i, 1, -1.31),
      b = v(i + 1, 1, -1.31),
      d = v(i, 1, 0.92),
      e = v(i + 1, 1, 0.92)
    const top = v(i, 0.875, 1),
      next = v(i + 1, 0.875, 1)
    const side = ['#575573', '#484c67', '#747d97'][i % 3]
    face(a, d, e, side)
    face(a, e, b, side)
    face(d, top, next, '#adbed5')
    face(d, next, e, '#adbed5')
    face(top, [0.082, 1, 0], next, '#bcc4ce')
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(c, 3))
  g.computeVertexNormals()
  return g
}

export function basalt(
  w: World,
  x: number,
  z: number,
  height: (x: number, z: number) => number,
  low: boolean,
  g: T.BufferGeometry,
  m: T.Material,
) {
  const o = new T.Object3D()
  const stones: { matrix: T.Matrix4; colour: T.Color }[] = []
  const hi = new T.Color('#cdd1eb'),
    lo = new T.Color('#71568c')
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < 4; i++) {
      const rng = random(siteSeed(w.config.seed, x / 480 + i, z / 480 + j, 6, 0))
      const a = x + 480 * i + 135 + rng() * 210,
        b = z + 480 * j + 135 + rng() * 210
      const y = height(a, b)
      if (y < 1) continue
      const dx = (height(a + 12, b) - height(a - 12, b)) / 24,
        dz = (height(a, b + 12) - height(a, b - 12)) / 24
      const slope = Math.hypot(dx, dz)
      if (slope < 0.17 || slope > 1.65) continue
      const az = Math.atan2(dz, dx) + Math.PI * 0.5
      const scale = 5 + rng() * 7
      for (let k = 0; k < (low ? 8 : 13); k++) {
        const d = (k % 2 ? 1 : -1) * Math.floor((k + 1) * 0.5) * scale * 1.31,
          across = (rng() - 0.5) * scale * 2.1
        const X = a + Math.cos(az) * d - Math.sin(az) * across,
          Z = b + Math.sin(az) * d + Math.cos(az) * across
        const station = runwayFrame(w.config, X, Z)
        if (Math.abs(station.across) < 190) continue
        const Y = height(X, Z)
        if (Y <= 1) continue
        const r = scale * (0.68 + rng() * 0.49)
        const depth = r * (1.24 + slope * 0.69)
        const rise = (1.34 + rng() * 0.49) * r * Math.min(0.91, slope)
        o.position.set(X - x, Y + rise - depth, Z - z)
        o.rotation.set(0.055 * Math.cos(az), az + 0.08 * rng(), 0.085 * Math.sin(az))
        o.scale.set(r, depth, r * 0.962)
        o.updateMatrix()
        stones.push({ matrix: o.matrix.clone(), colour: lo.clone().lerp(hi, rng()) })
      }
    }
  if (stones.length === 0) return
  const body = new T.InstancedMesh(g, m, stones.length)
  body.name = 'columnar outcrop'
  body.userData.sharedCrown = true
  stones.forEach((s, k) => {
    body.setMatrixAt(k, s.matrix)
    body.setColorAt(k, s.colour)
  })
  body.computeBoundingSphere()
  return body
}

// Periodic fault field. RG: orientation; B: opening of the nearest joint;
// A: relative bedding offset. Specular detail and fault albedo use one sample.
let cut: Uint8Array | undefined
export function facets() {
  if (!cut) {
    const rng = random(0xd826b94f)
    cut = new Uint8Array(256 * 256 * 4)
    const seeds = Array.from({ length: 64 }, () => [
      rng() * 0.72 + 0.14,
      rng() * 0.72 + 0.14,
      rng(),
      rng(),
      rng(),
    ])
    for (let j = 0, k = 0; j < 256; j++)
      for (let i = 0; i < 256; i++, k += 4) {
        let a = 10,
          b = 10,
          which = 0
        for (let z = (j >> 5) - 1; z <= (j >> 5) + 1; z++)
          for (let x = (i >> 5) - 1; x <= (i >> 5) + 1; x++) {
            const slot = (x & 7) + (z & 7) * 8,
              s = seeds[slot]
            const d = (x + s[0] - i / 32) ** 2 + (z + s[1] - j / 32) ** 2
            if (d < a) {
              b = a
              a = d
              which = slot
            } else if (d < b) b = d
          }
        const s = seeds[which]
        cut[k] = s[2] * 255
        cut[k + 1] = s[3] * 255
        cut[k + 2] = Math.min(255, (Math.sqrt(b) - Math.sqrt(a)) * 2050)
        cut[k + 3] = s[4] * 255
      }
  }
  const t = new T.DataTexture(cut, 256, 256)
  t.name = 'cleavage plates'
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.magFilter = T.LinearFilter
  t.minFilter = T.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.needsUpdate = true
  return t
}
