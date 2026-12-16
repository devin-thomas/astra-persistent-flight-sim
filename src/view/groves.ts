import { basalt, prism } from './outcrop.ts'
import * as T from 'three/webgpu'
import {
  positionGeometry,
  positionLocal,
  sin,
  vec3,
  uniform,
  cameraPosition,
  modelWorldMatrix,
  smoothstep,
  vec4,
} from 'three/tsl'
import { random } from '../engine/random.ts'
import { runwayFrame, type World } from '../engine/world.ts'
import { CELL, forestCell, siteSeed, type Site } from './cells.ts'
import type { Density } from './scenery.ts'
import { artwork } from './paint.ts'

// This is deliberately not a billboard that rotates to follow the camera.
// Two fixed cross sections and the small crown cap carry the shape through
// a bank. Mipmapped alpha coverage keeps fine branch ends from sparkling.
function treeMap(oak: boolean) {
  return artwork(oak ? 'cover/live-oak' : 'cover/fir', 192, 256, (c) => {
    const rng = random(oak ? 623 : 18)
    const stem = (x: number, y: number, z: number, h: number, r: number) => {
      c.lineWidth = r
      c.strokeStyle = '#8e795f'
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(z, h)
      c.stroke()
    }
    stem(96, 256, 95, 29, 4.2)
    const branch = (x: number, y: number, z: number, h: number, w: number, l: number) => {
      c.save()
      c.translate(x, y)
      c.rotate(Math.atan2(h - y, z - x))
      const size = Math.hypot(h - y, z - x)
      c.fillStyle = 'rgb(' + l + ',' + l + ',' + l + ')'
      c.beginPath()
      c.moveTo(0, -w * 0.53)
      c.quadraticCurveTo(size * 0.32, -w * 0.8, size, w * 0.23)
      for (let k = 12; k >= 0; k--) {
        const t = k / 12
        c.lineTo(t * size, w * (rng() * 0.75 + 0.08) * (0.4 + (1 - t)))
      }
      c.closePath()
      c.fill()
      c.restore()
    }
    if (oak) {
      for (const s of [-1, 1]) stem(96, 216, 96 + s * 49, 120, 4)
      for (let k = 0; k < 180; k++) {
        const a = 2 * Math.PI * rng(),
          r = Math.sqrt(rng()),
          x = 96 + 75 * Math.cos(a) * r,
          y = 104 + 82 * Math.sin(a) * r
        const light = Math.floor(202 - y * 0.37 + rng() * 46)
        c.fillStyle = 'rgb(' + light + ',' + light + ',' + light + ')'
        c.beginPath()
        c.ellipse(x, y, rng() * 13 + 6, rng() * 17 + 6, a, 0, 2 * Math.PI)
        c.fill()
      }
    } else {
      for (let j = 26; j >= 0; j--) {
        const y = j * 7.35 + 11
        for (const s of [-1, 1]) {
          const reach = 4 + Math.pow(j / 26, 0.87) * (48 + 36 * rng())
          const h = y + reach * (0.16 + rng() * 0.24)
          const l = Math.floor(225 - j * 3.5 + 32 * rng())
          branch(96, y, 96 + s * reach, h, 12 + j * 0.34, l)
          for (let k = 0; k < 12; k++) {
            const t = 1 - k / 12
            branch(
              96 + s * reach * t * 0.8,
              y + (h - y) * t,
              96 + s * reach * (0.25 + 0.75 * t),
              y + (h - y) * t + 18 * rng(),
              5,
              l - 26,
            )
          }
        }
      }
    }
  })
}
function brush() {
  const xyz: number[] = [],
    uv: number[] = [],
    index: number[] = []
  for (const [x, z] of [
    [1, 0],
    [0, 1],
  ]) {
    const k = xyz.length / 3
    xyz.push(-x, 0, -z, x, 0, z, x, 1, z, -x, 1, -z)
    uv.push(0, 0, 1, 0, 1, 1, 0, 1)
    index.push(k, k + 1, k + 2, k, k + 2, k + 3)
  }
  // Criss-cross branches converge at the tip in overhead views.
  const k = xyz.length / 3
  xyz.push(-0.97, 0.255, -0.97, 0.97, 0.255, -0.97, 0.62, 0.69, 0.79, -0.62, 0.69, 0.79)
  uv.push(0, 0.18, 1, 0.18, 0.87, 0.59, 0.13, 0.59)
  index.push(k, k + 1, k + 2, k, k + 2, k + 3)
  const g = new T.BufferGeometry()
  g.setIndex(index)
  g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  // Use the same crown normal for all three sections. Otherwise one of the
  // crossing cards can be unnaturally black at oblique angles to the sun.
  g.setAttribute(
    'normal',
    new T.Float32BufferAttribute(
      Array.from({ length: xyz.length }, (_, i) => (i % 3 === 1 ? 1 : 0)),
      3,
    ),
  )
  return g
}
// A cedar has a woody core, not a paper cutout. Keep the trunk and
// a handful of uneven bough masses for nearby seed trees. The outer
// foliage still resolves into a mip-filtered crown at altitude.
function wood(oak: boolean) {
  const positions: number[] = [],
    colours: number[] = []
  const ring = (lo: number, hi: number, r: number, twist: number, tint: string) => {
    const c = new T.Color(tint)
    const n = 5
    const p = (k: number, above: boolean) => {
      const a = (k * Math.PI * 2) / n + twist
      const f = above ? r * (lo < 0 ? 0.65 : 0.16) : r * (0.83 + 0.21 * Math.sin(k * 7.54 + twist))
      positions.push(
        f * Math.cos(a),
        above ? hi : lo + (lo < 0 ? 0 : 0.04 * Math.sin(a * 7.02)),
        f * Math.sin(a),
      )
      colours.push(...c.toArray())
    }
    for (let k = 0; k < n; k++) {
      p(k, false)
      p(k, true)
      p(k + 1, false)
      p(k + 1, false)
      p(k, true)
      p(k + 1, true)
    }
  }
  ring(-0.018, 0.62, oak ? 0.055 : 0.074, 0.13, '#726052')
  ring(0.29, 0.71, oak ? 0.525 : 0.45, 1.17, '#6f7b65')
  ring(0.51, 0.89, oak ? 0.61 : 0.36, 2.36, '#8c9b7a')
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colours, 3))
  g.computeVertexNormals()
  return g
}
export function treeMaterials(w: World) {
  const oak = w.config.kind === 'earth'
  const time = uniform(0)
  const mat = new T.MeshBasicNodeMaterial({
    map: treeMap(oak),
    side: T.DoubleSide,
    alphaTest: 0.37,
    // A multisample alpha-to-coverage edge can leave partially transparent
    // sky pixels in the resolved canvas. At a grazing angle the browser's
    // unpremultiply then turns a wet treeline into a row of bright sparks.
    // Keep the mip-filtered alpha test, but write opaque covered samples.
    alphaToCoverage: false,
  })
  mat.name = 'mip-filtered crown'
  const phase = positionLocal.x.mul(0.024).add(positionLocal.z.mul(0.035)).add(time.mul(1.57))
  const tip = positionGeometry.y.clamp(0, 1).pow(2.2)
  mat.positionNode = positionLocal.add(
    vec3(sin(phase).mul(0.32).mul(tip), 0, sin(phase.mul(1.38)).mul(0.2).mul(tip)),
  )
  const timber = new T.MeshLambertNodeMaterial({ vertexColors: true })
  const world = modelWorldMatrix.mul(vec4(positionLocal, 1)).xyz
  const d = world.sub(cameraPosition).length()
  // Collapse only the hidden wood, never the outer crown or its roots.
  timber.positionNode = positionLocal.sub(
    vec3(
      0,
      positionGeometry.y
        .add(0.1)
        .mul(smoothstep(195, 325, d))
        .mul(34),
      0,
    ),
  )
  const rocks =
    w.config.kind === 'dream'
      ? {
          geometry: prism(),
          material: new T.MeshStandardMaterial({ roughness: 0.327, metalness: 0.145, vertexColors: true }),
        }
      : null
  return { mat, time, brush: brush(), trunk: wood(oak), timber, rocks }
}
export function grove(
  w: World,
  q: Density,
  x: number,
  z: number,
  kit: ReturnType<typeof treeMaterials>,
  height: (i: number, j: number) => number,
  n: number,
) {
  const oak = w.config.kind === 'earth',
    lucid = w.config.kind === 'dream'
  const centres: Site[] = [],
    trees: Site[] = []
  const segment = 1920 / n
  // Anchor the base in the rendered triangle, not an unseen analytic ridge.
  const soil = (a: number, b: number) => {
    const u = (a - x) / segment,
      v = (b - z) / segment
    const i = Math.floor(u),
      j = Math.floor(v),
      dx = u - i,
      dz = v - j
    const L = height(i, j),
      R = height(i + 1, j),
      D = height(i, j + 1),
      B = height(i + 1, j + 1)
    return dx + dz < 1 ? L + (R - L) * dx + (D - L) * dz : B + (D - B) * (1 - dx) + (R - B) * (1 - dz)
  }
  const blocked = (a: number, b: number) => {
    const { across, along } = runwayFrame(w.config, a, b)
    if (
      Math.abs(across) < w.config.runway.width * 0.5 + 86 &&
      Math.abs(along) < w.config.runway.length * 0.5 + 204
    )
      return true
    if (oak) {
      const road = (c: number) => Math.abs(c - 96 - 192 * Math.round((c - 96) / 192)) < 11
      if (road(a) || road(b)) return true
      if (
        Math.hypot(a, b) < 3310 &&
        Math.abs(a - 192 * Math.round(a / 192)) < 77 &&
        Math.abs(b - 192 * Math.round(b / 192)) < 74
      )
        return true
    }
    for (const p of w.landmarks)
      if (p.kind === 'village' && Math.abs(a - p.x) < 116 && Math.abs(b - p.z) < 218) return true
    return false
  }

  for (let i = x / CELL; i < x / CELL + 4; i++)
    for (let j = z / CELL; j < z / CELL + 4; j++) {
      const sites = forestCell(w, i, j, q)
      for (const c of sites) {
        if (blocked(c.x, c.z)) continue
        const floor = soil(c.x, c.z)
        if (floor < 2.3) continue
        centres.push({ ...c, y: floor })
        const ordinal = Number(c.id.split(':').at(-1))
        const r = random(siteSeed(w.config.seed, i, j, 9, ordinal))
        const limit = ordinal < 24 ? 12 : ordinal < 60 ? 6 : 3
        const count = Math.ceil(limit * (0.49 + r() * 0.61))
        for (let k = 1; k <= count; k++) {
          const a = r() * Math.PI * 2,
            d = Math.sqrt(r()) * 39 + 5
          const X = c.x + d * Math.cos(a),
            Z = c.z + d * Math.sin(a) * 0.727
          if (X <= x || Z <= z || X >= x + 1920 || Z >= z + 1920 || blocked(X, Z)) continue
          const Y = soil(X, Z)
          if (Y < 2.3 || Math.abs(Y - floor) > d * 0.67) continue
          const size = r() * 0.63 + 0.47
          trees.push({
            ...c,
            id: c.id + ':' + k,
            x: X,
            y: Y,
            z: Z,
            h: c.h * size,
            r: c.r * size * (1.19 + r() * 0.845),
            angle: a,
            shade: r(),
          })
        }
      }
    }
  const group = new T.Group()
  if (kit.rocks) {
    const ridge = basalt(w, x, z, soil, q.resolution < 100, kit.rocks.geometry, kit.rocks.material)
    if (ridge) group.add(ridge)
  }
  const deep = new T.Color(lucid ? '#272c41' : oak ? '#484b34' : '#213d30'),
    light = new T.Color(lucid ? '#736f80' : oak ? '#878f55' : '#769359')
  const c = new T.Color(),
    o = new T.Object3D()
  const batch = (list: Site[], name: string, base: boolean) => {
    if (!list.length) return
    const g = kit.brush
    const m = kit.mat
    const mesh = new T.InstancedMesh(g, m, list.length)
    mesh.name = name
    mesh.userData.sharedCrown = true
    for (const [k, t] of list.entries()) {
      o.position.set(t.x - x, t.y - 0.39, t.z - z)
      o.rotation.y = t.angle
      o.scale.set(t.r * (base ? 1.55 : 1), t.h + 0.39, t.r * (base ? 1.55 : 1))
      o.updateMatrix()
      mesh.setMatrixAt(k, o.matrix)
      mesh.setColorAt(k, c.copy(deep).lerp(light, t.shade))
    }
    mesh.computeBoundingSphere()
    if (mesh.boundingSphere) mesh.boundingSphere.radius += 0.6
    group.add(mesh)
  }
  if (centres.length) {
    const stems = new T.InstancedMesh(kit.trunk, kit.timber, centres.length)
    stems.name = 'near branch mass'
    stems.userData.sharedCrown = true
    for (const [k, t] of centres.entries()) {
      o.position.set(t.x - x, t.y - 0.37, t.z - z)
      o.rotation.y = t.angle
      o.scale.set(t.r * 1.55, t.h + 0.37, t.r * 1.55)
      o.updateMatrix()
      stems.setMatrixAt(k, o.matrix)
      stems.setColorAt(k, c.copy(deep).lerp(light, t.shade).multiplyScalar(1.33))
    }
    stems.receiveShadow = true
    stems.computeBoundingSphere()
    group.add(stems)
  }
  batch(centres, 'anchored crowns', true)
  batch(trees, 'branch clusters', false)
  return group
}
