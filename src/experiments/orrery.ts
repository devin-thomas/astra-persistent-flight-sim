import * as T from 'three/webgpu'
import type { Runtime } from '../app/runtime.ts'
import { clamp, smooth } from '../engine/random.ts'
import { projectedHeight } from '../view/optics.ts'
import { dreamRings } from './fields.ts'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

type Ring = ReturnType<typeof dreamRings>[number]
type Profile = [number, number, string][]
// The independent seat and train coordinates are part of the original score.
// In particular the moving shuttle is in the X/Y plane, not the rotating frame.
export function align(ring: Ring, clock: number, rate: number, reduced: boolean) {
  const a = (reduced ? 0 : clock * rate * 0.48) + ring.phase
  return {
    pitch: 0.35 * Math.cos(a),
    yaw: ring.phase + a * 0.16,
    roll: 0.23,
    angle: a,
    x: ring.x + Math.sin(a) * ring.radius,
    y: ring.y + Math.cos(a) * ring.radius,
    z: ring.z,
  }
}

// Turned section, positive Z towards the observer. Split edges on the profile,
// continuous normals around each bevel. Vertex colours are linear radiance factors.
function turned(profile: Profile, segments: number) {
  const xyz: number[] = [],
    normals: number[] = [],
    colours: number[] = [],
    indices: number[] = []
  for (let i = 1; i < profile.length; i++) {
    const [a, z, colour] = profile[i - 1],
      [b, w] = profile[i]
    const c = new T.Color(colour),
      f = 1 / Math.hypot(b - a, w - z)
    for (let j = 0; j <= segments; j++) {
      const t = (j * Math.PI * 2) / segments,
        x = Math.cos(t),
        y = Math.sin(t)
      const k = xyz.length / 3
      xyz.push(x * a, y * a, z, x * b, y * b, w)
      const nx = x * (w - z) * f,
        ny = y * (w - z) * f,
        nz = (a - b) * f
      normals.push(nx, ny, nz, nx, ny, nz)
      colours.push(c.r, c.g, c.b, c.r, c.g, c.b)
      if (j > 0) indices.push(k - 2, k, k - 1, k - 1, k, k + 1)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  g.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colours, 3))
  g.setIndex(indices)
  return g
}
const ivory = '#c3bdb1',
  black = '#24242c',
  edge = '#ece5d9',
  iron = '#494956',
  nickel = '#9397a5'
function casting(n: number, near: boolean) {
  const section: Profile = near
    ? [
        [1.061, -0.066, iron],
        [1.061, 0.066, nickel],
        [1.045, 0.086, ivory],
        [0.99, 0.086, black],
        [0.99, 0.059, iron],
        [0.973, 0.059, edge],
        [0.959, 0.069, ivory],
        [0.928, 0.048, black],
        [0.928, -0.048, ivory],
        [0.959, -0.069, edge],
        [0.973, -0.059, iron],
        [0.99, -0.059, black],
        [0.99, -0.086, ivory],
        [1.045, -0.086, nickel],
        [1.061, -0.066, iron],
      ]
    : [
        [1.061, -0.076, iron],
        [1.061, 0.076, ivory],
        [0.928, 0.057, black],
        [0.928, -0.057, ivory],
        [1.061, -0.076, iron],
      ]
  const parts = [turned(section, n)]
  if (near)
    for (let i = 0; i < 16; i++) {
      const t = (i * Math.PI) / 8
      const magnet = (r: number, d: number, l: number, h: number, z: number, colour: string) => {
        const p = new T.BoxGeometry(d, l, h).translate(r, 0, z).rotateZ(t)
        p.deleteAttribute('uv')
        const c = new T.Color(colour)
        p.setAttribute(
          'color',
          new T.Float32BufferAttribute(
            Array.from({ length: p.attributes.position.count }, () => c.toArray()).flat(),
            3,
          ),
        )
        parts.push(p)
      }
      magnet(1.006, 0.14, i % 4 ? 0.036 : 0.081, 0.186, 0, i % 4 ? iron : ivory)
      if (i % 4 === 0) magnet(1.035, 0.048, 0.039, 0.199, 0, black)
    }
  const g = mergeGeometries(parts)
  for (const p of parts) p.dispose()
  return g
}
function trough(n: number) {
  // Dark bezel keeps the recessed lens legible on both its sides.
  return turned(
    [
      [0.975, -0.058, '#8ab6c8'],
      [0.975, 0.058, '#ffffff'],
      [0.957, 0.058, '#58728d'],
      [0.924, 0.028, '#a9d3e8'],
      [0.915, 0.018, '#ffffff'],
      [0.915, -0.018, '#a9d3e8'],
      [0.924, -0.028, '#58728d'],
      [0.957, -0.058, '#ffffff'],
      [0.975, -0.058, '#8ab6c8'],
    ],
    n,
  )
}

const hues = ['#94efdc', '#edaabd', '#8dc2ea']
export function orrery(rt: Runtime, root: T.Group) {
  const rings = dreamRings(rt.flight.world),
    n = rings.length,
    low = rt.quality.resolution < 100
  const alloy = new T.MeshStandardMaterial({ metalness: 0.47, roughness: 0.362, vertexColors: true })
  const light = new T.MeshBasicMaterial({ vertexColors: true })
  const bands = [false, true].map((near) => {
    const edges = near ? (low ? 48 : 80) : low ? 20 : 32
    const hoop = new T.InstancedMesh(casting(edges, near), alloy, n)
    const track = new T.InstancedMesh(trough(edges), light, n)
    hoop.name = near ? 'machined ribs' : 'machined shell'
    track.name = 'recessed arc'
    for (const mesh of [hoop, track]) {
      mesh.frustumCulled = false
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      root.add(mesh)
    }
    return { hoop, track }
  })
  const weights = new T.InstancedMesh(
    new T.DodecahedronGeometry(1, 0),
    new T.MeshStandardMaterial({ metalness: 0.52, roughness: 0.25 }),
    n,
  )
  weights.name = 'orbital shuttles'
  weights.frustumCulled = false
  weights.instanceMatrix.setUsage(T.DynamicDrawUsage)
  // One finite emitter at a shuttle, below the castings. It comes up from
  // zero inside its range. Separate candidates cannot double the light.
  const bounce = new T.PointLight('#b6eaff', 0, 125, 2)
  bounce.name = 'shuttle work light'
  root.add(weights, bounce)
  const o = new T.Object3D(),
    c = new T.Color()
  const draw = (clock: number) => {
    const f = rt.flight.state,
      rate = rt.registry.parameter('dream')
    const height = rt.view.g.canvas.height
    const fov =
      rt.view.mode === 'director' || rt.view.mode === 'orbit'
        ? rt.view.pose.fov
        : rt.view.mode === 'cockpit'
          ? 68
          : 54
    for (const { hoop, track } of bands) hoop.count = track.count = 0
    let d0 = 125,
      d1 = 125,
      which = -1
    for (let i = 0; i < n; i++) {
      const r = rings[i],
        a = align(r, clock, rate, rt.reduced)
      const d = Math.hypot(f.x - r.x, f.y - r.y, f.z - r.z)
      const extent = projectedHeight(r.radius, Math.max(1, d - r.radius), height, fov)
      const { hoop, track } = bands[Number(extent > (low ? 69 : 49))]
      o.position.set(r.x, r.y, r.z)
      o.rotation.set(a.pitch, a.yaw, a.roll)
      o.scale.setScalar(r.radius)
      o.updateMatrix()
      hoop.setMatrixAt(hoop.count++, o.matrix)
      track.setColorAt(track.count, c.set(hues[r.color]).multiplyScalar(1.21))
      track.setMatrixAt(track.count++, o.matrix)
      o.position.set(a.x, a.y, a.z)
      o.rotation.set(a.pitch, a.angle, a.roll)
      const radius = r.radius * 0.094
      o.scale.set(radius * 1.29, radius * 0.91, radius)
      o.updateMatrix()
      weights.setMatrixAt(i, o.matrix)
      weights.setColorAt(i, c.set(hues[r.color]).multiplyScalar(0.922))
      const dLight = Math.hypot(a.x - f.x, a.y - f.y, a.z - f.z)
      if (dLight < d0) {
        d1 = d0
        d0 = dLight
        which = i
        bounce.position.copy(o.position)
        bounce.color.set(hues[r.color])
      } else if (dLight < d1) d1 = dLight
    }
    bounce.intensity = which < 0 ? 0 : 3800 * smooth(0, 27, d1 - d0) * (1 - smooth(73, 125, d0))
    for (const { hoop, track } of bands) {
      hoop.instanceMatrix.needsUpdate = track.instanceMatrix.needsUpdate = true
      if (track.instanceColor) track.instanceColor.needsUpdate = true
    }
    weights.instanceMatrix.needsUpdate = true
    if (weights.instanceColor) weights.instanceColor.needsUpdate = true
  }
  return draw
}
export function filamentCount(total: number, bufferHeight: number, distance: number) {
  // Bound screen coverage by angular footprint without reseeding the attractor.
  const radius = projectedHeight(465, Math.max(75, distance - 275), bufferHeight, 54)
  return Math.min(total, Math.ceil(clamp(radius * radius * 0.082, 48, total)))
}
