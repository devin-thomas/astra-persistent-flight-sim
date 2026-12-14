import * as T from 'three/webgpu'
import type { Archetype } from '../engine/aircraft.ts'
import { gear, gearTravel } from './optics.ts'
import { brace, piece, block, weld } from './assembly.ts'
const steel = '#9da4aa',
  black = '#26272b',
  grey = '#535b64'
export function carriage(id: Archetype, small = false) {
  const spec = gear[id],
    root = new T.Group()
  root.name = 'landing gear'
  const axles: {
    swing: T.Group
    tyre: T.Group
    fixed: T.Group
    unloaded: number
    side: number
    dx: number
    x: number
    z: number
  }[] = []
  const positions =
    id === 'halo'
      ? [-1, 1].flatMap((s) => [
          [s * spec.track * 0.5, spec.main],
          [s * spec.track * 0.42, spec.nose],
        ])
      : [
          [-spec.track * 0.5, spec.main],
          [spec.track * 0.5, spec.main],
          [0, spec.nose],
        ]
  for (const [x, z] of positions) {
    const side = x < 0 ? -1 : 1
    const swing = new T.Group(),
      tyre = new T.Group(),
      fixed = new T.Group()
    root.add(swing)
    swing.add(tyre, fixed)
    const pivot = x * (id === 'halo' ? 0.84 : 0.45)
    const y0 = id === 'jet' ? -0.35 : -0.24
    const y = -spec.body + spec.radius - y0
    swing.position.set(pivot, y0, z)
    const dx = x - pivot
    tyre.position.set(dx, y, 0)
    tyre.name = 'tyre'
    const r = spec.radius,
      width = r * 0.278
    const ring = piece(
      tyre,
      new T.TorusGeometry(r - width, width, small ? 6 : 10, small ? 16 : 28),
      black,
      'rubber',
    )
    ring.rotation.y = Math.PI * 0.5
    for (const offset of small ? [] : [-0.23, 0, 0.23]) {
      const tread = piece(
        tyre,
        new T.TorusGeometry(r * 0.977, 0.005, 4, small ? 12 : 20),
        '#181a1d',
        'rubber',
        [offset * width, 0, 0],
      )
      tread.rotation.y = Math.PI * 0.5
    }
    brace(
      tyre,
      grey,
      'steel',
      [-width * 0.83, 0, 0],
      [width * 0.83, 0, 0],
      r * 0.475,
      r * 0.475,
      small ? 12 : 20,
    )
    brace(tyre, '#d4d6ce', 'steel', [-width, 0, 0], [width, 0, 0], r * 0.35, r * 0.35, small ? 12 : 20)
    brace(tyre, '#505960', 'steel', [-width * 1.14, 0, 0], [width * 1.14, 0, 0], r * 0.15)
    for (let i = 0; i < (small ? 3 : 6); i++) {
      const a = (i * Math.PI) / (small ? 1.5 : 3),
        b = r * 0.265
      brace(
        tyre,
        black,
        'steel',
        [-width * 1.04, Math.sin(a) * b, Math.cos(a) * b],
        [width * 1.04, Math.sin(a) * b, Math.cos(a) * b],
        0.012,
        0.012,
        6,
      )
    }
    const joint = dx - side * width * 1.23
    brace(fixed, steel, 'nickel', [0, 0, 0.042], [joint, y, 0], 0.046)
    brace(fixed, '#e3e4e1', 'skin', [0, 0.03, 0.042], [joint * 0.65, y * 0.65, 0], 0.07, 0.058)
    brace(fixed, grey, 'steel', [joint, y, 0], [dx, y, 0], 0.046)
    brace(fixed, '#737a80', 'steel', [0, 0, 0.34], [joint * 0.66, y * 0.66, 0.008], 0.025)
    if (!spec.fixed)
      block(fixed, '#d1d5d7', 'skin', [joint - side * 0.065, y * 0.34, 0.015], [0.045, -y * 0.6, r * 1.52])
    weld(tyre)
    weld(fixed)
    axles.push({ swing, tyre, fixed, unloaded: y, side, dx, x, z })
  }
  return {
    root,
    axles,
    animate(agl: number, roll: number, steer: number, compression = 0) {
      const folded = gearTravel(id, agl)
      for (const { swing, tyre, fixed, unloaded, x, side } of axles) {
        swing.rotation.z = x === 0 ? 0 : -side * folded * 1.42
        swing.rotation.x = x === 0 ? -folded * 1.47 : 0
        fixed.scale.y = 1 + compression / unloaded
        tyre.position.y = unloaded + compression
        tyre.rotation.set(roll, x === 0 ? -0.3 * steer : 0, 0, 'YXZ')
      }
    },
  }
}
