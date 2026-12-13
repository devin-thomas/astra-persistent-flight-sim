import * as T from 'three/webgpu'
import { box, ball, mesh, rod } from './model.ts'
import { random, clamp, lerp, smooth, rad } from '../engine/random.ts'
import { noise, runwayFrame, type World } from '../engine/world.ts'
export type Density = {
  resolution: number
  trees: number
  range: number
  clouds: number
  particles: number
  grid: number
  scale: number
}
const PI = Math.PI
/** Concentrate samples near the origin. A single stitched index buffer spans the LOD transition. */
export function landscape(w: World, quality: Density) {
  const group = new T.Group(),
    cfg = w.config,
    magic = cfg.kind === 'dream',
    n = quality.resolution,
    range = quality.range
  const rand = random(cfg.seed + Math.round(w.origin.x + w.origin.z))
  const buffer = new Float32Array((n + 1) ** 2 * 3),
    colors = new Float32Array(buffer.length),
    sea = new Float32Array(buffer.length),
    waterColors = new Float32Array(buffer.length),
    indices: number[] = []
  const forest = new T.Color(magic ? '#533946' : '#236851'),
    stone = new T.Color(magic ? '#895aaf' : '#65778e'),
    snow = new T.Color('#f2f8fc')
  const coast = new T.Color(magic ? '#d391df' : '#efdcaa'),
    grass = new T.Color(magic ? '#884fbd' : '#7fa554')
  const shoal = new T.Color(magic ? '#ca86ff' : '#66e6dc'),
    deep = new T.Color(magic ? '#352b75' : '#046999')
  const scratch = new T.Color()
  const arc = (i: number) => {
    const u = (i * 2) / n - 1
    return range * (0.18 * u + 0.82 * u * u * u)
  }
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) {
      const idx = j * (n + 1) + i,
        k = idx * 3
      let dx = arc(i),
        dz = arc(j)
      dx += (rand() - 0.5) * (arc(i + 1) - dx) * 0.48
      dz += (rand() - 0.5) * (arc(j + 1) - dz) * 0.48
      const x = dx + w.origin.x,
        z = dz + w.origin.z,
        h = w.raw(x, z)
      buffer.set([dx, h, dz], k)
      sea.set([dx, -0.06, dz], k)
      const detail = noise(x * 0.0025, z * 0.0025, cfg.seed + 5)
      const y = cfg.kind === 'earth' ? Math.max(25, h - cfg.elevation + 98 + detail * 44) : h
      scratch
        .copy(coast)
        .lerp(grass, smooth(2, 19, y))
        .lerp(forest, smooth(22, 130, y) * (0.5 + detail * 0.65))
        .lerp(stone, smooth(182, 405, y + detail * 97))
        .lerp(snow, smooth(430, 515, y + detail * 117))
        .multiplyScalar(0.72 + rand() * 0.24 + detail * 0.29)
      scratch.toArray(colors, k)
      scratch
        .copy(deep)
        .lerp(shoal, smooth(-132, -2, h))
        .multiplyScalar(0.85 + 0.14 * detail + 0.075 * rand())
      scratch.toArray(waterColors, k)
      if (i < n && j < n) indices.push(idx, idx + n + 1, idx + 1, idx + 1, idx + n + 1, idx + n + 2)
    }
  for (const water of [false, true]) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.BufferAttribute(water ? sea : buffer, 3))
    g.setAttribute('color', new T.BufferAttribute(water ? waterColors : colors, 3))
    g.setIndex(indices)
    g.computeVertexNormals()
    const mat = water
      ? new T.MeshBasicMaterial({ vertexColors: true })
      : new T.MeshLambertMaterial({ vertexColors: true, flatShading: true })
    const surface = new T.Mesh(g, mat)
    group.add(surface)
  }
  const pines = new T.InstancedMesh(
    new T.ConeGeometry(1, 1, 5),
    new T.MeshLambertMaterial({ flatShading: true }),
    quality.trees,
  )
  const reflections = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({ color: magic ? '#e3b1fc' : '#bcfff8', transparent: true, opacity: 0.57 }),
    Math.floor(quality.trees / 2),
  )
  const o = new T.Object3D()
  let count = 0,
    waves = 0
  for (let i = 0; i < quality.trees * 3; i++) {
    const x = (rand() - 0.5) * 7900,
      z = (rand() - 0.5) * 7900,
      X = x + w.origin.x,
      Z = z + w.origin.z
    const h = w.raw(X, Z)
    if (h < 0 && waves < reflections.count) {
      o.rotation.set(-PI / 2, 0, 0.14 * (rand() - 0.5))
      o.position.set(x, 0.21, z)
      o.scale.set(3 + rand() * 25, 0.7 + rand() * 2.1, 1)
      o.updateMatrix()
      reflections.setMatrixAt(waves++, o.matrix)
      continue
    }
    if (h < 5 || h - cfg.elevation > 345 || count >= pines.count) continue
    const { across, along } = runwayFrame(cfg, X, Z)
    if (Math.abs(across) < 110 && Math.abs(along) < cfg.runway.length * 0.5 + 200) continue
    const r = 3 + rand() * 8
    o.rotation.set(0, rand() * PI, 0)
    o.scale.set(r, 3.7 * r, r)
    o.position.set(x, h + r * 0.81 - 4, z)
    o.updateMatrix()
    pines.setMatrixAt(count, o.matrix)
    pines.setColorAt(
      count++,
      scratch
        .copy(forest)
        .lerp(grass, rand() * 0.51)
        .multiplyScalar(0.53 + rand() * 0.41),
    )
    if (count === pines.count && waves === reflections.count) break
  }
  pines.count = count
  reflections.count = waves
  group.add(pines, reflections)
  return {
    group,
    animate(t: number) {
      reflections.position.x = Math.sin(t * 0.38) * 4
      reflections.position.z = Math.sin(t * 0.46) * 4
      reflections.material.opacity = 0.45 + 0.14 * Math.sin(t * 1.7)
    },
  }
}
export function airfield(w: World) {
  const group = new T.Group()
  const { runway: r, elevation: y } = w.config
  const runway = new T.Group()
  group.add(runway)
  runway.position.y = y + 0.21
  runway.rotation.y = -r.bearing * rad
  box(runway, '#40505d', 0, 0, 0, r.width, 0.3, r.length)
  const white = '#fffde6'
  for (const sign of [1, -1]) {
    const side = sign * (r.width * 0.5 - 1.4)
    box(runway, white, side, 0.172, 0, 0.75, 0.05, r.length - 6)
    for (let i = -4; i <= 4; i++)
      if (i !== 0)
        box(runway, white, i * r.width * 0.096, 0.18, sign * (r.length * 0.5 - 27), r.width * 0.065, 0.06, 27)
    for (let j = 0; j < 23; j++)
      box(runway, '#abffdc', side * 1.09, 1.1, (j / 22 - 0.5) * r.length, 1.43, 1.1, 1.43, true)
  }
  for (let z = 60; z < r.length - 60; z += 68) box(runway, white, 0, 0.188, z - r.length * 0.5, 1, 0.065, 29)
  for (let i = 0; i < 4; i++) {
    box(runway, '#f3ecce', -62, 5, 150 + i * 54, 28, 10, 37)
    box(runway, '#284759', -62, 11, 150 + i * 54, 30, 2, 39)
  }
  box(runway, '#d2dece', -68, 14, -7, 9, 28, 9)
  box(runway, '#1b4162', -68, 31, -7, 16, 6, 16)
  box(runway, white, -68, 34.5, -7, 18, 1, 18)
  const rand = random(w.config.seed)
  for (const p of w.landmarks) {
    if (p.kind === 'beacon') {
      const l = new T.Group()
      l.position.set(p.x, p.y, p.z)
      group.add(l)
      mesh(l, new T.CylinderGeometry(5, 10, 63, 12), white, 0, 26, 0)
      for (const y of [16, 34, 53])
        mesh(l, new T.CylinderGeometry(9 - y * 0.064, 9.5 - y * 0.064, 7, 12), '#c72f55', 0, y, 0)
      ball(l, '#fffec1', 0, 61, 0, 5, 5, 5)
      mesh(l, new T.ConeGeometry(8, 7, 12), '#1a4455', 0, 67, 0)
    } else if (p.kind === 'village' && w.config.kind !== 'earth') {
      for (let j = 0; j < 38; j++) {
        const x = p.x + rand() * 180 - 90,
          z = p.z + rand() * 425 - 200,
          y = w.ground(x, z)
        if (y < 3) continue
        const h = 7 + rand() * 21
        box(group, white, x, y + h * 0.5 - 2, z, 16, h + 4, 19)
        box(group, j % 3 ? '#325c6a' : '#ba4464', x, y + h, z, 17, 2, 20)
      }
    } else if (p.kind === 'spire' && w.config.kind !== 'earth') {
      for (let i = 0; i < 2; i++) {
        const x = p.x + i * 130,
          y = w.ground(x, p.z)
        rod(group, '#a2e6dd', [x, y - 10, p.z], [x, y + 180, p.z], 6)
        mesh(group, new T.OctahedronGeometry(34), '#da4560', x, y + 183, p.z)
      }
    }
  }
  return group
}
