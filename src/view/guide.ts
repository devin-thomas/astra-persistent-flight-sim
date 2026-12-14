import * as T from 'three/webgpu'
import { clamp, turn } from '../engine/random.ts'
import type { Point, State } from '../engine/sim.ts'

// Both ticks and backing are geometry in the same plane. The solver
// tests a sphere, so the facing circle is a cue, not a collision disk.
export function gate() {
  const g = new T.Group()
  g.name = 'optional target'
  for (const backing of [true, false]) {
    const xyz: number[] = [],
      idx: number[] = []
    const z = backing ? 0 : 0.09
    function band(a: number, b: number, lo: number, hi: number, n: number) {
      for (let i = 0; i <= n; i++) {
        const r = a + ((b - a) * i) / n
        for (const x of [lo, hi]) xyz.push(Math.sin(r) * x, Math.cos(r) * x, z)
        const j = xyz.length / 3 - 2
        if (i > 0) idx.push(j - 2, j - 1, j, j, j - 1, j + 1)
      }
    }
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI * 0.5
      const shift = backing ? 0.019 : 0.0
      band(a - 0.426 - shift, a + 0.426 + shift, backing ? 76.19 : 77.29, backing ? 79.81 : 78.71, 18)
      band(a - 0.012 - shift, a + 0.012 + shift, backing ? 72 : 73, backing ? 86 : 85, 2)
    }
    const geom = new T.BufferGeometry()
    geom.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
    geom.setIndex(idx)
    const mat = new T.MeshBasicMaterial({
      color: backing ? '#182f3c' : '#f1ffff',
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
      opacity: backing ? 0.77 : 0.92,
      fog: false,
    })
    const m = new T.Mesh(geom, mat)
    mat.forceSinglePass = true
    m.renderOrder = backing ? 13 : 14
    g.add(m)
  }
  return g
}
export function offscreen(camera: T.PerspectiveCamera, origin: Point, goal: Point) {
  const vector = new T.Vector3(goal.x - origin.x, goal.y - origin.y, goal.z - origin.z).applyMatrix4(
    camera.matrixWorldInverse,
  )
  const behind = vector.z >= -0.01
  // Preserve horizontal sign behind the eye. Projecting a negative W
  // through NDC first would put the guide on the opposite side.
  const v = Math.abs(vector.z) * Math.tan((camera.fov * Math.PI) / 360) + 0.0001
  let x = vector.x / (v * camera.aspect),
    y = -vector.y / v
  if (!behind && Math.abs(x) < 0.79 && y > -0.48 && y < 0.49) return null
  if (behind && Math.abs(x) + Math.abs(y) < 0.12) {
    x = 0
    y = 1
  }
  const f = Math.max(0.00001, Math.hypot(x, y))
  x /= f
  y /= f
  return { left: 50 + 37 * x, top: 50 + 18 * y, rotation: Math.atan2(x, -y) }
}
export function chase(s: State, stabilized: boolean) {
  // No filter history: use only the current velocity, path and heading.
  // The optional horizon lock looks into the ground track by at most 8°.
  const az = Math.atan2(s.velocity.x, -s.velocity.z)
  const difference = s.speed > 3 ? clamp(turn(az - s.heading), -0.14, 0.14) : 0
  return {
    yaw: s.heading + (stabilized ? difference * 0.71 : 0),
    roll: stabilized ? 0 : -s.bank * 0.19,
    look: stabilized ? 54 : 40,
  }
}
