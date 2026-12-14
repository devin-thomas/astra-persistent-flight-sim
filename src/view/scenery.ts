import { pavement } from './optics.ts'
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
export { landscape } from './land.ts'
export function airfield(w: World) {
  const group = new T.Group()
  const { runway: r, elevation: y } = w.config
  const runway = new T.Group()
  group.add(runway)
  runway.position.y = y + pavement - 0.15
  runway.rotation.y = -r.bearing * rad
  box(runway, '#50545a', 0, 0, 0, r.width, 0.3, r.length).receiveShadow = true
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
