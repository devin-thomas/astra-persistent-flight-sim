import * as T from 'three/webgpu'
import { noise, runwayFrame, type World } from '../engine/world.ts'
import { clamp, smooth } from '../engine/random.ts'
import { type Density } from './scenery.ts'
import { type LightRig } from './sky.ts'
import { channel, strata } from './surfaces.ts'
import { patches, treeSites, type Patch } from './cells.ts'

// Interior heights come from the solver's unmodified, absolute surface. A
// two-cell halo provides symmetric derivative samples even at a tile edge.
// Each LOD halves grid count and doubles edge length. The fine side folds
// onto each fourth sample at the coarser strip so no T-junction opens.
export function heights(w: World, patch: Patch, cx: number, cz: number) {
  const { edge, steps: n, x, z, outer } = patch
  const step = edge / n,
    stride = n + 3
  const h = new Float32Array(stride ** 2)
  const index = (i: number, j: number) => (j + 1) * stride + i + 1
  for (let j = -1; j <= n + 1; j++)
    for (let i = -1; i <= n + 1; i++) {
      const X = x + i * step,
        Z = z + j * step
      const source = w.raw(X, Z)
      const { along, across } = runwayFrame(w.config, X, Z)
      const apron = Math.max(
        Math.abs(across) - w.config.runway.width * 0.5,
        Math.abs(along) - w.config.runway.length * 0.5,
      )
      h[index(i, j)] = source - (1 - smooth(3, 58, apron)) * 0.09
    }
  const extent = edge * 2
  // At the edge the 4:1 ratio is a property of this level layout. Both ends
  // of a span use exactly the same world equations as the next level.
  if (outer)
    for (let corner = 0; corner <= n; corner += n)
      for (let k = 0; k < n; k++) {
        const t = k % 4,
          lo = k - t
        if (!t) continue
        if (Math.abs(x + corner * step - cx) === extent)
          h[index(corner, k)] = (h[index(corner, lo)] * (4 - t) + h[index(corner, lo + 4)] * t) / 4
        if (Math.abs(z + corner * step - cz) === extent)
          h[index(k, corner)] = (h[index(lo, corner)] * (4 - t) + h[index(lo + 4, corner)] * t) / 4
      }
  return (i: number, j: number) => h[index(i, j)]
}
function makeTile(w: World, patch: Patch, cx: number, cz: number, soil: T.Material, sea: T.Material) {
  const { edge, steps: n, x, z } = patch
  const step = edge / n,
    K = (n + 1) ** 2
  const y = heights(w, patch, cx, cz)
  const group = new T.Group()
  group.position.set(x, 0, z)
  group.name = 'stratum ' + patch.key
  const terrain = new Float32Array(K * 3),
    water = new Float32Array(K * 3),
    normal = new Float32Array(K * 3)
  const bed = new Float32Array(K),
    land = new Float32Array(K * 3)
  const indicesL: number[] = [],
    indicesW: number[] = []
  for (let j = 0, k = 0; j <= n; j++)
    for (let i = 0; i <= n; i++, k++) {
      const X = x + i * step,
        Z = z + j * step
      const h = y(i, j),
        H = h * 2
      terrain[k * 3] = water[k * 3] = i * step
      terrain[k * 3 + 2] = water[k * 3 + 2] = j * step
      terrain[k * 3 + 1] = bed[k] = h
      const a = y(i - 1, j),
        b = y(i + 1, j),
        c = y(i, j - 1),
        d = y(i, j + 1)
      const nx = (a - b) / (step * 2),
        nz = (c - d) / (step * 2)
      const inv = 1 / Math.sqrt(1 + nx * nx + nz * nz)
      normal[k * 3] = nx * inv
      normal[k * 3 + 1] = inv
      normal[k * 3 + 2] = nz * inv
      land[k * 3] = noise(X / 365, Z / 365, w.config.seed + 143)
      land[k * 3 + 1] = noise(X / 840, Z / 840, w.config.seed + 204)
      land[k * 3 + 2] = clamp(0.74 + ((H * 2 - a - b - c - d) / step) * 0.67, 0.05, 1)
      if (i < n && j < n) {
        const next = y(i + 1, j + 1)
        const v = k + n + 1
        if (Math.max(h, b, d, next) >= 0) indicesL.push(k, v, k + 1, k + 1, v, v + 1)
        if (Math.min(h, b, d, next) <= 0) indicesW.push(k, v, k + 1, k + 1, v, v + 1)
      }
    }
  for (const [mat, index, pos, isSea] of [
    [soil, indicesL, terrain, false],
    [sea, indicesW, water, true],
  ] as const) {
    if (!index.length) continue
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.BufferAttribute(pos, 3))
    if (isSea) geometry.setAttribute('bed', new T.BufferAttribute(bed, 1))
    else {
      geometry.setAttribute('normal', new T.BufferAttribute(normal, 3))
      geometry.setAttribute('land', new T.BufferAttribute(land, 3))
    }
    geometry.setIndex(index)
    geometry.computeBoundingSphere()
    const m = new T.Mesh(geometry, mat)
    m.name = isSea ? 'water' : 'ground'
    m.receiveShadow = !isSea && edge <= 1920
    group.add(m)
  }
  return group
}

// Asymmetric tiered crowns. The base is dark, new growth light; tree colour
// and silhouette vary independently of placement density. A finite number
// of real branches make the close silhouette, a mottled canopy carries far.
function crown(earth: boolean) {
  const positions: number[] = [],
    colors: number[] = []
  const vertex = (i: number, t: number, r: number, c: number) => {
    const angle = i * Math.PI * 0.4 + t * 0.65
    const uneven = 1 + 0.18 * Math.sin(1.3 + i * 6.31 + t * 27)
    positions.push(Math.cos(angle) * r * uneven, t, Math.sin(angle) * r * uneven)
    colors.push(c * 0.94, c, c * 0.91)
  }
  const layers = earth
    ? [
        [0.27, 0.83, 1],
        [0.61, 1, 0.72],
      ]
    : [
        [0.08, 0.69, 1],
        [0.33, 0.89, 0.77],
        [0.59, 1, 0.5],
      ]
  for (const [bottom, top, r] of layers)
    for (let i = 0; i < 5; i++) {
      vertex(i, bottom, r, 0.72)
      vertex(i + 0.45, top, 0.027, 1.48)
      vertex(i + 1, bottom, r, 0.65)
      vertex(i, bottom, r, 0.48)
      vertex(i + 1, bottom, r, 0.45)
      vertex(i - 0.2, bottom - 0.085, 0.04, 0.29)
    }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.computeVertexNormals()
  return g
}
function woodland(w: World, q: Density, cx: number, cz: number) {
  const earth = w.config.kind === 'earth',
    dream = w.config.kind === 'dream'
  const sites = treeSites(w, q, cx, cz)
  const mesh = new T.InstancedMesh(
    crown(earth),
    new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
    Math.max(1, sites.length),
  )
  mesh.name = 'crown clusters'
  const o = new T.Object3D(),
    c = new T.Color()
  const deep = new T.Color(dream ? '#352e59' : earth ? '#484936' : '#1f3a30')
  const light = new T.Color(dream ? '#796988' : earth ? '#728157' : '#536c4b')
  mesh.count = sites.length
  for (let i = 0; i < sites.length; i++) {
    const s = sites[i]
    o.position.set(s.x - cx, s.y - s.h * 0.13, s.z - cz)
    o.rotation.y = s.angle
    o.scale.set(s.r, s.h * 1.13, s.r)
    o.updateMatrix()
    mesh.setMatrixAt(i, o.matrix)
    mesh.setColorAt(i, c.copy(deep).lerp(light, s.shade))
  }
  mesh.position.set(cx, 0, cz)
  return mesh
}
function retire(group: T.Group) {
  group.removeFromParent()
  group.traverse((o) => {
    if (o instanceof T.Mesh) o.geometry.dispose()
  })
  group.clear()
}
function fell(tree: T.InstancedMesh<T.BufferGeometry, T.Material>) {
  tree.removeFromParent()
  tree.geometry.dispose()
  tree.material.dispose()
  tree.dispose()
}
export function landscape(w: World, q: Density, rig: LightRig) {
  const group = new T.Group()
  group.name = 'absolute terrain'
  const economy = q.resolution < 100
  const soil = strata(rig, w, economy)
  const sea = channel(rig, w, economy)
  const tiles = new Map<string, T.Group>()
  let centreX = NaN,
    centreZ = NaN
  let trees: ReturnType<typeof woodland> | undefined
  function shift(x: number, z: number, refresh = false) {
    group.position.set(-w.origin.x, 0, -w.origin.z)
    if (!refresh && 1920 * Math.round(x / 1920) === centreX && 1920 * Math.round(z / 1920) === centreZ) return
    const next = patches(x, z, q)
    const required = new Set(next.list.map((p) => p.key))
    const created = new Map<string, T.Group>()
    const fresh = woodland(w, q, next.centreX, next.centreZ)
    try {
      for (const tile of next.list)
        if (refresh || !tiles.has(tile.key)) {
          const chunk = makeTile(w, tile, next.centreX, next.centreZ, soil, sea.mat)
          created.set(tile.key, chunk)
        }
    } catch (error) {
      for (const item of created.values()) retire(item)
      fell(fresh)
      throw error
    }
    for (const [key, old] of tiles)
      if (refresh || !required.has(key)) {
        retire(old)
        tiles.delete(key)
      }
    for (const [key, chunk] of created) {
      tiles.set(key, chunk)
      group.add(chunk)
    }
    if (trees) fell(trees)
    trees = fresh
    group.add(trees)
    centreX = next.centreX
    centreZ = next.centreZ
  }
  shift(w.origin.x, w.origin.z)
  return { group, shift, sea, soil, tiles }
}
