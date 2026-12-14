import { originalCraft } from './airframe.ts'
import { carriage } from './undercarriage.ts'
import * as T from 'three/webgpu'
import type { Aircraft } from '../engine/aircraft.ts'

type Triple = [number, number, number]
const PI = Math.PI
const white = '#f7f5e9',
  ink = '#172e42',
  dark = '#162132',
  metal = '#95b7c2'
export function mesh(
  group: T.Object3D,
  geometry: T.BufferGeometry,
  color: string,
  x = 0,
  y = 0,
  z = 0,
  light = false,
) {
  const material = light
    ? new T.MeshBasicMaterial({ color })
    : new T.MeshStandardMaterial({ color, roughness: 0.78, metalness: 0.04, flatShading: true })
  const object = new T.Mesh(geometry, material)
  object.position.set(x, y, z)
  group.add(object)
  return object
}
export function box(
  group: T.Object3D,
  color: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  light = false,
) {
  return mesh(group, new T.BoxGeometry(w, h, d), color, x, y, z, light)
}
export function ball(
  group: T.Object3D,
  color: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
) {
  const obj = mesh(group, new T.SphereGeometry(1, 18, 12), color, x, y, z)
  obj.scale.set(w, h, d)
  return obj
}
export function rod(group: T.Object3D, color: string, a: Triple, b: Triple, r: number) {
  const va = new T.Vector3(...a),
    vb = new T.Vector3(...b),
    v = vb.clone().sub(va)
  const m = mesh(group, new T.CylinderGeometry(r, r, v.length(), 8), color)
  m.position.lerpVectors(va, vb, 0.5)
  m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize())
  return m
}
function face(group: T.Object3D, color: string, points: Triple[]) {
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(points.flat(), 3))
  const tri = []
  for (let i = 1; i < points.length - 1; i++) tri.push(0, i, i + 1)
  g.setIndex(tri)
  g.computeVertexNormals()
  const obj = mesh(group, g, color)
  obj.material.side = T.DoubleSide
  return obj
}
// Tailor each station in the loft: distance aft, half-width, half-height, centerline height.
function loft(group: T.Object3D, color: string, rings: [number, number, number, number][], sides = 20) {
  const points = [],
    triangles = []
  for (let r = 0; r < rings.length; r++) {
    const [z, w, h, y] = rings[r]
    for (let i = 0; i < sides; i++) {
      const angle = (i * PI * 2) / sides
      points.push(Math.cos(angle) * w, y + Math.sin(angle) * h, z)
      if (r > 0) {
        const a = (r - 1) * sides + i,
          b = (r - 1) * sides + ((i + 1) % sides)
        triangles.push(a, b, a + sides, b, b + sides, a + sides)
      }
    }
  }
  const geom = new T.BufferGeometry()
  geom.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geom.setIndex(triangles)
  geom.computeVertexNormals()
  const obj = mesh(group, geom, color)
  obj.material.side = T.DoubleSide
  return obj
}
function wing(group: T.Group, a: Aircraft, side: number, tail = false) {
  const jet = a.id === 'jet',
    glider = a.id === 'glider'
  const span = tail ? (jet ? 3 : 1.83) : glider ? 9 : jet ? 5.6 : 5.35
  const root = tail ? (jet ? 2.26 : 1.23) : jet ? 5.55 : glider ? 1.21 : 2.23
  const start = tail ? (jet ? 3.01 : 3.07) : jet ? -2.85 : -1.04
  const sweep = tail ? 0.57 : jet ? 3.9 : glider ? 0.69 : 0.58
  const y0 = tail ? (glider ? 1.92 : 0.39) : -0.15
  const tip = jet ? 0.22 : glider ? 0.29 : 0.55
  const v = (p: number, c: number, h: number): Triple => [
    span * side * p,
    y0 + p * (tail ? 0.06 : glider ? 0.61 : 0.31) + h * (1 - 0.55 * p),
    start + sweep * p + root * c * (1 - (1 - tip) * p),
  ]
  const swatch = (i: number, j: number, c0: number, c1: number, h: number, color: string) =>
    face(group, color, [v(i, c0, h), v(j, c0, h), v(j, c1, h), v(i, c1, h)])
  for (const [i, j, color] of [
    [0, 0.64, white],
    [0.64, 0.685, a.accent],
    [0.685, 0.725, white],
    [0.725, 0.958, a.accent],
    [0.958, 1, ink],
  ] as const) {
    swatch(i, j, 0, 1, 0.072, color)
    swatch(i, j, 0, 1, -0.06, color)
    for (const c of [0, 1])
      face(group, c === 0 ? color : ink, [v(i, c, 0.072), v(j, c, 0.072), v(j, c, -0.06), v(i, c, -0.06)])
  }
  face(group, ink, [v(1, 0, 0.072), v(1, 1, 0.072), v(1, 1, -0.06), v(1, 0, -0.06)])
  if (!tail) {
    swatch(0.14, 0.93, 0.739, 0.753, 0.077, ink)
    swatch(0.14, 0.145, 0.74, 1, 0.079, ink)
    swatch(0.92, 0.93, 0.74, 1, 0.079, ink)
    face(group, a.accent, [v(1, 0, 0.073), v(1, 0.88, 0.073), v(1, 0.77, 0.64), v(1, 0.55, 0.65)])
    const pos = v(1, 0.2, 0.12)
    mesh(group, new T.SphereGeometry(0.052, 6, 5), side === 1 ? '#58ffc8' : '#ff274c', ...pos, true)
    // Wing registration roundel.
    const disk = mesh(group, new T.CircleGeometry(glider ? 0.25 : 0.39, 32), ink, ...v(0.48, 0.38, 0.089))
    disk.rotation.set(-PI / 2, 0, 0)
    disk.rotateY(-side * (glider ? 0.068 : 0.05))
    const inner = mesh(group, new T.CircleGeometry(glider ? 0.16 : 0.26, 32), white)
    inner.position.copy(disk.position)
    inner.position.y += 0.007
    inner.rotation.copy(disk.rotation)
    const center = mesh(group, new T.CircleGeometry(glider ? 0.105 : 0.16, 32), a.accent)
    center.position.copy(inner.position)
    center.position.y += 0.007
    center.rotation.copy(inner.rotation)
  }
}
export function aircraftModel(a: Aircraft, small = false) {
  if (a.id === 'prop') return originalCraft(a, small)
  const body = new T.Group(),
    spinning: T.Object3D[] = []
  const jet = a.id === 'jet',
    glider = a.id === 'glider',
    halo = a.id === 'halo',
    accent = a.accent
  const width = jet ? 0.76 : glider ? 0.38 : 0.61
  const nose = jet ? -6.4 : glider ? -3.15 : -2.77
  const tail = jet ? 5.18 : 4.6
  if (!halo) {
    loft(body, white, [
      [nose, jet || glider ? 0.01 : 0.34, jet || glider ? 0.01 : 0.37, 0],
      [(nose - 0.85) / 2, width * 0.93, width, 0.02],
      [-0.8, width, width * 1.15, 0.015],
      [0.45, width, width, 0],
      [1.5, width * 0.77, width * 0.77, 0.07],
      [tail - 0.88, 0.17, 0.235, 0.3],
      [tail, 0.015, 0.025, 0.36],
    ])
    for (const side of [-1, 1]) {
      wing(body, a, side)
      wing(body, a, side, true)
      const x = jet ? side * 0.73 : 0
      const top = glider ? 1.92 : jet ? 2.1 : 1.85
      const fin = new T.Group()
      fin.position.set(x, 0, 0)
      fin.rotation.z = jet ? -side * 0.24 : 0
      body.add(fin)
      if (jet || side === 1) {
        const finG = new T.Shape()
        finG.moveTo(0.22, tail - 2.03)
        finG.lineTo(top, tail - 0.93)
        finG.lineTo(top, tail - 0.32)
        finG.lineTo(0.25, tail)
        finG.closePath()
        const m = mesh(
          fin,
          new T.ExtrudeGeometry(finG, { depth: 0.15, bevelEnabled: false }),
          accent,
          -0.075,
          0,
          0,
        )
        m.rotation.set(0, PI / 2, PI / 2, 'YXZ')
        for (const i of [-1, 1]) {
          face(fin, white, [
            [0.081 * i, 0.79, tail - 1.48],
            [0.081 * i, 1.24, tail - 1.21],
            [0.081 * i, 1.43, tail - 0.45],
            [0.081 * i, 1.1, tail - 0.28],
          ])
          face(fin, ink, [
            [0.082 * i, 0.67, tail - 1.59],
            [0.082 * i, 0.86, tail - 1.46],
            [0.082 * i, 1.12, tail - 0.37],
            [0.082 * i, 1, tail - 0.27],
          ])
        }
      }
      // Side cheatline and tapered fairings.
      const x1 = side * width
      face(body, accent, [
        [x1, -0.04, -0.83],
        [x1, 0.21, -0.83],
        [x1, 0.19, 0.47],
        [x1, -0.03, 0.47],
      ])
      face(body, accent, [
        [x1, 0.19, 0.47],
        [x1 * 0.79, 0.2, 1.5],
        [side * 0.17, 0.36, tail - 0.88],
        [x1 * 0.79, 0.025, 1.5],
        [x1, -0.03, 0.47],
      ])
      if (jet) {
        const engine = mesh(body, new T.CylinderGeometry(0.45, 0.53, 4.66, 18), ink, 0.74 * side, -0.06, 1.74)
        engine.rotation.x = PI / 2
        const plume = mesh(
          body,
          new T.CylinderGeometry(0.33, 0.12, 1.46, 18),
          '#7ff4ff',
          0.74 * side,
          -0.06,
          4.65,
          true,
        )
        plume.rotation.x = -PI / 2
      }
    }
  } else {
    for (const [r, c, y] of [
      [4.1, accent, 0],
      [3.51, white, 0.08],
      [4.5, ink, -0.07],
    ] as const) {
      const ring = mesh(body, new T.TorusGeometry(r, 0.36, 8, 56), c, 0, y, 0)
      ring.rotation.x = PI / 2
      ring.scale.y = 0.85
    }
    loft(body, white, [
      [-3.3, 0.01, 0.01, 0.1],
      [-2, 0.85, 0.58, 0.1],
      [0.3, 0.93, 0.64, 0.13],
      [3.35, 0.04, 0.02, 0.16],
    ])
    for (let i = 0; i < 6; i++) {
      const p = new T.Group()
      p.rotation.y = (i * PI) / 3
      body.add(p)
      box(p, ink, 0, 0, 2, 0.25, 0.23, 3.5)
      ball(p, white, 0, 0.03, 3.76, 0.56, 0.41, 0.69)
      const fan = new T.Group()
      p.add(fan)
      fan.position.set(0, 0.46, 3.76)
      spinning.push(fan)
      box(fan, accent, 0, 0, 0, 1.53, 0.05, 0.16)
      box(fan, accent, 0, 0, 0, 0.16, 0.05, 1.53)
    }
  }
  const cabin = new T.Group()
  body.add(cabin)
  cabin.position.z = jet ? -2.02 : glider ? -1.13 : -0.38
  const canopy = ball(cabin, '#154464', 0, width * 0.73, 0, width * 0.83, width * 0.92, jet ? 1.76 : 1.22)
  if (canopy.material instanceof T.MeshStandardMaterial) {
    canopy.material.flatShading = false
    canopy.material.roughness = 0.23
    canopy.material.metalness = 0.22
  }
  ball(cabin, '#6da6be', -0.15, width * 1.39, -0.12, width * 0.41, 0.123, jet ? 0.86 : 0.72).rotation.z = 0.26
  rod(cabin, ink, [0, width * 0.9, -1.06], [0, width * 1.69, 0], 0.036)
  for (const i of [-1, 1])
    rod(cabin, ink, [0, width * 1.69, 0], [i * width * 0.95, width * 0.42, 0.19], 0.037)
  if (String(a.id) === 'prop') {
    loft(body, accent, [
      [-2.99, 0.32, 0.32, 0],
      [-2.74, 0.43, 0.43, 0],
      [-2.39, 0.51, 0.51, 0],
    ])
    const prop = new T.Group()
    body.add(prop)
    prop.position.z = -3
    for (let i = 0; i < 3; i++) {
      const blade = new T.Group()
      prop.add(blade)
      blade.rotation.z = (i * 2 * PI) / 3
      ball(blade, ink, 0, 0.71, 0, 0.083, 0.69, 0.058)
      ball(blade, white, 0, 1.35, 0, 0.055, 0.09, 0.04)
    }
    spinning.push(prop)
    ball(body, metal, 0, 0, -3.1, 0.257, 0.257, 0.38)
  }
  const wheels = carriage(a.id)
  body.add(wheels.root)
  body.traverse((o) => {
    if (o instanceof T.Mesh) {
      o.castShadow = true
      o.receiveShadow = true
    }
  })
  return {
    body,
    wheels,
    animate(time: number, throttle: number, agl: number) {
      for (const fan of spinning)
        if (halo) fan.rotation.y = time * (7 + 18 * throttle)
        else fan.rotation.z = time * (7 + 26 * throttle)
      wheels.animate(agl, 0, 0)
    },
  }
}
