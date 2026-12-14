import * as T from 'three/webgpu'
import type { Aircraft, Archetype } from '../engine/aircraft.ts'
import { weld, oval, piece } from './assembly.ts'
import { enamel, navy, artwork } from './paint.ts'
import { projectedHeight } from './optics.ts'

const span: Record<Archetype, number> = { prop: 10.74, jet: 11.32, glider: 18, halo: 9.24 }
export function detail(id: Archetype, d: number, bufferHeight: number, fov: number, close: boolean) {
  const footprint = projectedHeight(span[id], Math.max(d, 1), bufferHeight, fov)
  // Hysteresis changes only the tessellation, never the transform.
  return footprint >= (close ? 16 : 22)
}
// Weld a few hundred triangles to retain the silhouette when the projected
// gap between the wing joints is a fraction of a pixel. No box proxy.
export function farCraft(a: Aircraft) {
  const body = new T.Group()
  body.name = 'traffic silhouette'
  const jet = a.id === 'jet',
    glider = a.id === 'glider'
  const half = span[a.id] / 2
  if (a.id === 'halo') {
    const plate = piece(body, new T.CylinderGeometry(half, half, 0.49, 20), enamel, 'skin')
    plate.scale.z = 0.84
    oval(body, navy, 'skin', [0, 0.38, 0], [0.86, 0.59, 2.13], 8)
    const band = piece(body, new T.TorusGeometry(half, 0.178, 4, 20), a.accent, 'skin')
    band.rotation.x = Math.PI / 2
    band.scale.y = 0.84
  } else {
    oval(
      body,
      enamel,
      'skin',
      [0, 0, 0.1],
      jet ? [0.78, 0.69, 6.04] : glider ? [0.345, 0.31, 4.11] : [0.593, 0.535, 3.69],
      9,
    )
    oval(body, navy, 'skin', [0, 0.45, jet ? -1.44 : 0], [jet ? 0.59 : 0.39, 0.49, 1.17], 8)
    for (const side of [-1, 1]) {
      const part = oval(
        body,
        enamel,
        'skin',
        [half * 0.5 * side, 0, jet ? 0.68 : 0],
        [half * 0.539, 0.107, jet ? 1.42 : glider ? 0.489 : 0.865],
        8,
      )
      part.rotation.y = side * (jet ? -0.52 : -0.062)
      oval(
        body,
        a.accent,
        'skin',
        [half * 0.925 * side, 0.15, jet ? 2 : 0.272],
        [0.49, 0.095, jet ? 0.74 : 0.409],
        6,
      )
    }
    const aft = jet ? 4.4 : 3.187
    oval(body, enamel, 'skin', [0, 0.167, aft], [jet ? 3.02 : 1.85, 0.106, 0.715], 7)
    oval(body, a.accent, 'skin', [0, 0.826, aft], [0.128, 0.949, 0.704], 7)
  }
  weld(body)
  return body
}
export function badge(kind: 'LIVE' | 'REPLAY') {
  const map = artwork('navigation/' + kind, 216, 72, (c) => {
    c.fillStyle = '#0b1827d9'
    c.fillRect(0, 0, 216, 60)
    c.fillStyle = kind === 'LIVE' ? '#c5f5ad' : '#8cd6fe'
    c.beginPath()
    if (kind === 'LIVE') {
      c.moveTo(88, 60)
      c.lineTo(128, 60)
      c.lineTo(108, 72)
      c.fill()
      c.strokeStyle = c.fillStyle
      c.lineWidth = 5
      c.beginPath()
      c.moveTo(19, 38)
      c.lineTo(36, 21)
      c.lineTo(53, 38)
      c.stroke()
    } else for (let x = 8; x < 54; x += 17) c.fillRect(x, 28, 11, 5)
    c.font = 'bold 38px monospace'
    c.textBaseline = 'middle'
    c.fillText(kind, 63, 31, 143)
  })
  const sprite = new T.Sprite(
    new T.SpriteMaterial({
      map,
      transparent: true,
      toneMapped: false,
      depthWrite: false,
      depthTest: true,
      fog: false,
    }),
  )
  sprite.name = kind === 'LIVE' ? 'peer' : 'replay'
  sprite.renderOrder = 16
  return sprite
}
