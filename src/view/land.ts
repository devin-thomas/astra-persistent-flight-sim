import { inlay } from './inlay.ts'
import { spanBoxes, drawWindow } from './draw-window.ts'
import { facets } from './outcrop.ts'
import { districtAtlas } from './district.ts'
import * as T from 'three/webgpu'
import { noise, runwayFrame, type World } from '../engine/world.ts'
import { clamp, smooth } from '../engine/random.ts'
import { type Density } from './scenery.ts'
import { type LightRig } from './sky.ts'
import { channel, strata } from './surfaces.ts'
import { grove, treeMaterials } from './groves.ts'
import { patches, type Patch } from './cells.ts'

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
function makeTile(
  w: World,
  patch: Patch,
  cx: number,
  cz: number,
  soil: T.Material,
  sea: T.Material,
  kit: ReturnType<typeof treeMaterials>,
  q: Density,
  spans: WeakMap<T.BufferGeometry, T.Box3[]>,
) {
  const { edge, steps: n, x, z } = patch
  const step = edge / n
  const y = heights(w, patch, cx, cz)
  const group = new T.Group()
  group.position.set(x, 0, z)
  group.name = 'stratum ' + patch.key
  const terrain: number[] = [],
    water: number[] = [],
    normal: number[] = [],
    bed: number[] = [],
    land: number[] = [],
    bottomSlope: number[] = []
  const indicesL: number[] = [],
    indicesW: number[] = []
  const put = (
    sx: number,
    sz: number,
    h: number,
    a: number,
    b: number,
    c: number,
    d: number,
    size: number,
  ) => {
    const k = bed.length
    const X = x + sx,
      Z = z + sz
    terrain.push(sx, h, sz)
    water.push(sx, 0, sz)
    bed.push(h)
    const nx = (a - b) / (2 * size),
      nz = (c - d) / (2 * size)
    const inv = 1 / Math.sqrt(1 + nx * nx + nz * nz)
    normal.push(nx * inv, inv, nz * inv)
    bottomSlope.push(Math.sqrt(nx * nx + nz * nz))
    land.push(
      noise(X / 365, Z / 365, w.config.seed + 143),
      noise(X / 840, Z / 840, w.config.seed + 204),
      clamp(0.74 + ((h * 4 - a - b - c - d) / size) * 0.67, 0.05, 1),
    )
    return k
  }
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++)
      put(i * step, j * step, y(i, j), y(i - 1, j), y(i + 1, j), y(i, j - 1), y(i, j + 1), step)
  // Refine only edges crossing the actual water datum. Both incident
  // triangles agree on a midpoint; land and water reuse it. Freeze tile
  // borders: at a folded seam the coarse piece owns the shared segment.
  const middle = new Map<number, number>()
  const target = edge === 1920 ? (step > 60 ? 23 : step > 36 ? 12 : 8) : Infinity
  const split = (a: number, b: number) => {
    if (bed[a] > 0 === bed[b] > 0) return -1
    const key = Math.max(a, b) * 1048576 + Math.min(a, b)
    const prior = middle.get(key)
    if (prior !== undefined) return prior
    const x0 = terrain[3 * a],
      x1 = terrain[3 * b],
      z0 = terrain[3 * a + 2],
      z1 = terrain[3 * b + 2]
    const sx = (x1 + x0) * 0.5,
      sz = (z1 + z0) * 0.5
    if (sx < 0.001 || sx > edge - 0.001 || sz < 0.001 || sz > edge - 0.001) return -1
    if ((x1 - x0) ** 2 + (z1 - z0) ** 2 <= target ** 2) return -1
    const X = x + sx,
      Z = z + sz,
      h = target
    const mid = put(
      sx,
      sz,
      w.raw(X, Z),
      w.raw(X - h, Z),
      w.raw(X + h, Z),
      w.raw(X, Z - h),
      w.raw(X, Z + h),
      h,
    )
    middle.set(key, mid)
    return mid
  }
  const triangle = (a: number, b: number, c: number, depth = 0) => {
    const min = Math.min(bed[a], bed[b], bed[c]),
      max = Math.max(bed[a], bed[b], bed[c])
    if (edge === 1920 && min <= 0 && max > 0 && depth < 10) {
      let k = split(a, b)
      if (k >= 0) {
        triangle(a, k, c, depth + 1)
        triangle(k, b, c, depth + 1)
        return
      }
      k = split(b, c)
      if (k >= 0) {
        triangle(b, k, a, depth + 1)
        triangle(k, c, a, depth + 1)
        return
      }
      k = split(c, a)
      if (k >= 0) {
        triangle(c, k, b, depth + 1)
        triangle(k, a, b, depth + 1)
        return
      }
    }
    if (max > 0) indicesL.push(a, b, c)
    if (min <= 0) indicesW.push(a, b, c)
  }
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = j * (n + 1) + i,
        v = k + n + 1
      triangle(k, v, k + 1)
      triangle(k + 1, v, v + 1)
    }
  // Clip only the presentation mesh. New positions interpolate both
  // surface streams, preserving coherent coast and normal attributes.
  const append = (a: number, b: number, t: number, lip: boolean) => {
    const id = bed.length
    const blend = (stream: number[], lane: number) =>
      stream[3 * a + lane] * (1 - t) + stream[3 * b + lane] * t
    const h = lip ? w.config.elevation : blend(terrain, 1)
    const sx = blend(terrain, 0),
      sz = blend(terrain, 2)
    terrain.push(sx, h, sz)
    water.push(sx, 0, sz)
    bed.push(h)
    bottomSlope.push(bottomSlope[a] * (1 - t) + bottomSlope[b] * t)
    for (let lane = 0; lane < 3; lane++) {
      normal.push(blend(normal, lane))
      land.push(blend(land, lane))
    }
    return id
  }
  const groundIndices = inlay(w.config, patch, terrain, indicesL, append)
  const waterIndices = w.config.elevation >= 0 ? inlay(w.config, patch, terrain, indicesW, append) : indicesW
  for (const [mat, index, pos, isSea] of [
    [soil, groundIndices, terrain, false],
    [sea, waterIndices, water, true],
  ] as const) {
    if (!index.length) continue
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    if (isSea) {
      geometry.setAttribute('bed', new T.Float32BufferAttribute(bed, 1))
      geometry.setAttribute('bottomSlope', new T.Float32BufferAttribute(bottomSlope, 1))
    } else {
      geometry.setAttribute('normal', new T.Float32BufferAttribute(normal, 3))
      geometry.setAttribute('land', new T.Float32BufferAttribute(land, 3))
    }
    geometry.setIndex(index)
    spans.set(geometry, spanBoxes(pos, index, x, z))
    // The index is sparse on coasts. Vertices retained for the opposite
    // surface must not expand this surface's frustum bounds.
    const bounds = new T.Box3(),
      v = new T.Vector3()
    for (const i of index) bounds.expandByPoint(v.fromArray(pos, i * 3))
    geometry.boundingBox = bounds
    geometry.boundingSphere = bounds.getBoundingSphere(new T.Sphere())
    const m = new T.Mesh(geometry, mat)
    m.name = isSea ? 'water' : 'ground'
    // Clip costly water shading against opaque land and the aircraft first.
    // This changes submission only; transparent passes and HUD remain last.
    m.renderOrder = isSea ? 12 : 2
    m.receiveShadow = !isSea && edge <= 1920
    group.add(m)
  }
  if (edge === 1920) group.add(grove(w, q, x, z, kit, y, n))
  return group
}

function retire(group: T.Group) {
  group.removeFromParent()
  group.traverse((o) => {
    if (o instanceof T.InstancedMesh) o.dispose()
    if (o instanceof T.Mesh && !o.userData.sharedCrown) o.geometry.dispose()
  })
  group.clear()
}
export function landscape(w: World, q: Density, rig: LightRig) {
  const group = new T.Group()
  group.name = 'absolute terrain'
  const economy = q.resolution < 100
  const district = w.config.kind === 'earth' ? districtAtlas(w, economy) : null
  const fissures = w.config.kind === 'dream' ? facets() : undefined
  const soil = strata(rig, w, economy, district?.atlas, fissures)
  const sea = channel(rig, w, economy)
  const tiles = new Map<string, T.Group>()
  let centreX = NaN,
    centreZ = NaN
  const kit = treeMaterials(w)
  // Keep ownership even over an entirely treeless area.
  group.userData.ownedResources = [kit.brush, kit.mat, kit.trunk, kit.timber, soil, sea.mat]
  if (kit.rocks) group.userData.ownedResources.push(kit.rocks.geometry, kit.rocks.material)
  group.userData.ownedTextures = kit.mat.map ? [kit.mat.map] : []
  if (district) group.userData.ownedTextures.push(district.atlas)
  if (fissures) group.userData.ownedTextures.push(fissures)
  const stems = new Map<T.Group, T.Object3D>()
  const regions = new Map<T.Mesh, T.Box3>()
  const spans = new WeakMap<T.BufferGeometry, T.Box3[]>()
  const frustum = new T.Frustum(),
    vp = new T.Matrix4(),
    bounds = new T.Box3(),
    origin = new T.Vector3()
  // Compute before submission, using the final camera and current rebase.
  // These are opaque, non-casting render tiles. Shadow casters must never
  // be dropped just because they are not visible to this camera.
  function clip(camera: T.Camera) {
    camera.updateMatrixWorld()
    frustum.setFromProjectionMatrix(
      vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
      camera.coordinateSystem,
    )
    origin.copy(group.position)
    for (const [node, box] of regions) {
      const visible = frustum.intersectsBox(bounds.copy(box).translate(origin))
      if (node.name === 'near branch mass') {
        const tile = node.parent!.parent!
        const x = camera.position.x - origin.x - tile.position.x
        const z = camera.position.z - origin.z - tile.position.z
        node.visible = visible && x >= -350 && x < 2270 && z >= -350 && z < 2270
      } else {
        const ranges = spans.get(node.geometry)
        node.visible = visible && (!ranges || drawWindow(node.geometry, ranges, frustum, origin, bounds))
      }
    }
  }
  function woodVisibility(x: number, z: number) {
    for (const [tile, trunks] of stems) {
      const left = tile.position.x,
        top = tile.position.z
      trunks.visible = x > left - 350 && x < left + 2270 && z > top - 350 && z < top + 2270
    }
  }
  function shift(x: number, z: number, refresh = false) {
    woodVisibility(x, z)
    group.position.set(-w.origin.x, 0, -w.origin.z)
    if (!refresh && 1920 * Math.round(x / 1920) === centreX && 1920 * Math.round(z / 1920) === centreZ) return
    const next = patches(x, z, q)
    const required = new Set(next.list.map((p) => p.key))
    const created = new Map<string, T.Group>()

    try {
      for (const tile of next.list)
        if (refresh || !tiles.has(tile.key)) {
          const chunk = makeTile(w, tile, next.centreX, next.centreZ, soil, sea.mat, kit, q, spans)
          created.set(tile.key, chunk)
        }
    } catch (error) {
      for (const item of created.values()) retire(item)

      throw error
    }
    for (const [key, old] of tiles)
      if (refresh || !required.has(key)) {
        stems.delete(old)
        old.traverse((o) => {
          if (o instanceof T.Mesh) regions.delete(o)
        })
        retire(old)
        tiles.delete(key)
      }
    for (const [key, chunk] of created) {
      tiles.set(key, chunk)
      const trunks = chunk.getObjectByName('near branch mass')
      if (trunks) stems.set(chunk, trunks)
      group.add(chunk)
      chunk.traverse((o) => {
        if (!(o instanceof T.Mesh) || o.castShadow) return
        if (o instanceof T.InstancedMesh) {
          o.computeBoundingBox()
          if (o.boundingBox) regions.set(o, o.boundingBox.clone().translate(chunk.position).expandByScalar(2))
        } else if (o.geometry.boundingBox) {
          regions.set(o, o.geometry.boundingBox.clone().translate(chunk.position).expandByScalar(0.05))
        }
      })
    }

    woodVisibility(x, z)
    if (refresh) district?.update()
    centreX = next.centreX
    centreZ = next.centreZ
  }
  shift(w.origin.x, w.origin.z)
  return { group, shift, clip, sea, soil, tiles, vegetationTime: kit.time }
}
