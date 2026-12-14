import * as T from 'three/webgpu'
import type { Aircraft } from '../engine/aircraft.ts'
import { paintSkin, enamel, navy } from './paint.ts'
import { piece, oval, type XYZ } from './assembly.ts'
import { smooth } from '../engine/random.ts'

type Skin = ReturnType<typeof paintSkin>
export type Joint = {
  hinge: T.Group
  axis: T.Vector3
  channel: 'roll' | 'pitch' | 'yaw' | 'brake'
  scale: number
}
const vec = (v: XYZ) => new T.Vector3(...v)
export function airfoil(
  parent: T.Group,
  root: T.Group,
  a: Aircraft,
  skin: Skin,
  side: number,
  kind: 'wing' | 'tail' | 'fin',
  joints: Joint[],
  small = false,
) {
  const vertical = kind === 'fin',
    tail = kind === 'tail',
    jet = a.id === 'jet',
    glider = a.id === 'glider'
  const span = vertical
    ? jet
      ? 1.9
      : glider
        ? 1.59
        : 1.68
    : tail
      ? jet
        ? 3.02
        : 1.85
      : glider
        ? 9
        : jet
          ? 5.66
          : 5.37
  const chord = vertical
    ? jet
      ? 2.55
      : 1.87
    : tail
      ? jet
        ? 2.04
        : 1.24
      : jet
        ? 5.13
        : glider
          ? 1.21
          : 2.17
  const taper = vertical ? 0.39 : tail ? 0.49 : glider ? 0.29 : jet ? 0.24 : 0.54
  const sweep = vertical
    ? jet
      ? 1.51
      : glider
        ? 0.74
        : 0.89
    : tail
      ? jet
        ? 1.13
        : 0.55
      : glider
        ? 0.64
        : jet
          ? 3.73
          : 0.64
  const start = vertical
    ? jet
      ? 2.34
      : 2.59
    : tail
      ? jet
        ? 2.47
        : glider
          ? 3.14
          : 2.88
      : jet
        ? -2.67
        : glider
          ? -0.64
          : -1.09
  function station(t: number, u: number, face: number): XYZ {
    const length = chord * (1 - t * (1 - taper))
    // Closed trailing edge, thick forward spar and a diminishing camber.
    const f = 0.2969 * Math.sqrt(u) - 0.126 * u - 0.3516 * u ** 2 + 0.2843 * u ** 3 - 0.1036 * u ** 4
    const h = f * length * (vertical ? 0.39 : tail ? 0.46 : jet ? 0.42 : 0.635) * face
    const z = start + sweep * t + length * u
    if (vertical) return [(jet ? side * (0.88 + t * 0.42) : 0) + h, 0.29 + span * t, z]
    const fillet = tail || glider ? 0 : smooth(0.82, 0, (t * 0.82) / 0.21) * 0.046
    const tip = tail ? 0 : smooth(0.923, 1, t) * (glider ? 0.29 : 0.35)
    const y = tail
      ? (glider ? 1.815 : jet ? 0.26 : 0.43) + t * 0.096
      : (glider ? 0.04 : -0.17) +
        t * (jet ? 0.115 : glider ? 0.58 : 0.27) +
        tip +
        4 * u * (1 - u) * (0.038 + fillet) * (1 - 0.57 * t)
    return [side * span * t, y + h, z]
  }
  const chordCut = 0.737
  function surface(t0: number, t1: number, u0: number, u1: number, moving = false) {
    // Keep the hinge endpoints and the airfoil nose exact. Reduce stations, not span,
    // on narrower tail sections where a larger fraction of the shape is subpixel.
    const main = kind === 'wing',
      n = small ? (main ? 10 : 5) : main ? 18 : 10,
      stepsPerChord = small ? (main ? 12 : 8) : main ? 20 : 14,
      seg = Math.max(1, Math.ceil(n * (t1 - t0))),
      steps = Math.max(2, Math.ceil(stepsPerChord * (u1 - u0)))
    const positions: number[] = [],
      uv: number[] = [],
      index: number[] = []
    const plane = (seg + 1) * (steps + 1)
    // Increase chordwise sampling near the nose, keep top/bottom vertices
    // separate where a hinge has a hard edge.
    for (const sign of [1, -1]) {
      const base = positions.length / 3
      for (let j = 0; j <= seg; j++)
        for (let i = 0; i <= steps; i++) {
          const t = t0 + ((t1 - t0) * j) / seg,
            q = i / steps,
            u = u0 + (u1 - u0) * (u0 === 0 ? q * q : q)
          positions.push(...station(t, u, sign))
          uv.push(t, 1 - u)
          if (j === seg || i === steps) continue
          const v = base + j * (steps + 1) + i,
            n = v + steps + 1
          if ((vertical ? -1 : side) * sign > 0) index.push(v, v + 1, n, v + 1, n + 1, n)
          else index.push(v, n, v + 1, v + 1, n, n + 1)
        }
    }
    function join(a: number, b: number) {
      index.push(a, b, a + plane, b, b + plane, a + plane)
    }
    for (let j = 0; j < seg; j++)
      for (const edge of [0, steps]) join(j * (steps + 1) + edge, (j + 1) * (steps + 1) + edge)
    for (const edge of [0, seg])
      for (let i = 0; i < steps; i++) join(edge * (steps + 1) + i, edge * (steps + 1) + i + 1)
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    g.setIndex(index)
    g.computeVertexNormals()
    const texture = vertical ? skin.fin : skin.wing
    const obj = piece(parent, g, texture ? '#ffffff' : a.accent, 'skin')
    obj.material.map = texture
    obj.material.roughness = glider ? 0.342 : 0.376
    obj.material.side = T.DoubleSide
    if (moving) {
      const hinge = new T.Group()
      const A = vec(station(t0, u0, 0)),
        B = vec(station(t1, u0, 0))
      hinge.position.copy(A)
      obj.position.copy(A).multiplyScalar(-1)
      hinge.add(obj)
      root.add(hinge)
      joints.push({
        hinge,
        axis: B.sub(A).normalize(),
        channel: vertical ? 'yaw' : tail ? 'pitch' : 'roll',
        scale: vertical ? -0.32 : tail ? -side * 0.26 : -0.29,
      })
    }
  }
  const inner = vertical ? 0.17 : tail ? 0.12 : 0.4,
    outer = vertical ? 0.965 : tail ? 0.95 : 0.919
  surface(0, 1, 0, chordCut)
  surface(0, inner, chordCut, 1)
  surface(outer, 1, chordCut, 1)
  surface(inner + 0.0007, outer - 0.0007, chordCut + 0.0024, 1, true)
  if (kind === 'wing') {
    const x = station(0.986, 0.18, 1)
    oval(parent, navy, 'seal', x, [0.041, 0.05, 0.14], small ? 6 : 10)
    oval(
      parent,
      side < 0 ? '#ec2f44' : '#47cc98',
      'glass',
      [x[0] + 0.028 * side, x[1], x[2] - 0.036],
      [0.03, 0.046, 0.069],
      small ? 6 : 10,
    )
    if (glider) {
      // A slim brake rises forward of the aileron rather than changing
      // the entire wing incidence. Its pivot follows the local sweep.
      const hinge = new T.Group(),
        A = vec(station(0.214, 0.531, 1)),
        B = vec(station(0.468, 0.531, 1))
      const C = vec(station(0.468, 0.658, 1)),
        D = vec(station(0.214, 0.658, 1))
      hinge.position.copy(A)
      const points = [A, B, C, D].flatMap((q) =>
        q
          .clone()
          .sub(A)
          .add(new T.Vector3(0, 0.006, 0))
          .toArray(),
      )
      const g = new T.BufferGeometry()
      g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
      g.setIndex(side > 0 ? [0, 3, 1, 3, 2, 1] : [0, 1, 3, 3, 1, 2])
      g.computeVertexNormals()
      const panel = piece(hinge, g, a.accent, 'accent')
      panel.material.side = T.DoubleSide
      root.add(hinge)
      joints.push({ hinge, axis: B.sub(A).normalize(), channel: 'brake', scale: -side * 1.13 })
    }
    if (!glider) oval(parent, enamel, 'skin', [side * 0.55, -0.098, 0.005], [0.375, 0.126, 1.017], 26)
  }
}
