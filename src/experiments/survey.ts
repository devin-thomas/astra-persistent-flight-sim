import * as T from 'three/webgpu'
import { atlasField, quakeField } from './fields.ts'
import type { Runtime } from '../app/runtime.ts'
import { clamp } from '../engine/random.ts'

type Label = { id: string; name: string; color: string; site: T.Vector3 }
type Candidate = Label & { x: number; y: number; d: number; depth: number }
// No previous-frame state. A seek to the same pose must give the same label
// selection as reaching that tick by flying. Bin distances to avoid a pair
// with nearly equal range continually exchanging priority.
export function pick<T extends { id: string; x: number; y: number; d: number }>(
  points: T[],
  focus: string,
  width: number,
  height: number,
  box: number,
) {
  const selected: T[] = []
  const maximum = width < 580 ? 2 : 4
  const rank = (a: T) => (a.id === focus ? -1 : Math.floor(a.d / 95))
  for (const p of [...points].sort((a, b) => rank(a) - rank(b) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))) {
    if (p.x - box / 2 < 10 || p.x + box / 2 > width - 10 || p.y < 76 || p.y > height - 93) continue
    if (selected.some((q) => Math.abs(p.x - q.x) < box + 13 && Math.abs(p.y - q.y) < 38)) continue
    selected.push(p)
    if (selected.length === maximum) break
  }
  return selected
}
function placard() {
  const canvas = document.createElement('canvas')
  canvas.width = 480
  canvas.height = 72
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.minFilter = T.LinearFilter
  map.generateMipmaps = false
  const sprite = new T.Sprite(
    new T.SpriteMaterial({
      map,
      depthTest: true,
      depthWrite: false,
      transparent: true,
      toneMapped: false,
      fog: false,
    }),
  )
  sprite.name = 'survey station'
  sprite.renderOrder = 20
  sprite.visible = false
  const ctx = canvas.getContext('2d')!
  let prior = ''
  const set = (label: Label) => {
    if (label.id === prior) return
    prior = label.id
    ctx.clearRect(0, 0, 480, 72)
    ctx.fillStyle = '#071522e8'
    ctx.fillRect(0, 0, 480, 72)
    ctx.fillStyle = label.color
    ctx.fillRect(0, 0, 9, 72)
    ctx.font = 'bold 32px monospace'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = '#f1f5f6'
    const text = Array.from(label.name)
    ctx.fillText(text.length > 22 ? text.slice(0, 21).join('') + '…' : label.name, 22, 37, 439)
    map.needsUpdate = true
  }
  return { sprite, set }
}
export function markers(rt: Runtime, g: T.Group) {
  const w = rt.flight.world,
    r = rt.registry
  const labels: Label[] = []
  const positions: number[] = [],
    colours: number[] = []
  const c = new T.Color()
  const line = (x: number, y: number, z: number, u: number, v: number, b: number, color: string) => {
    positions.push(x, y, z, u, v, b)
    c.set(color)
    colours.push(c.r, c.g, c.b, c.r, c.g, c.b)
  }
  const mark = (x: number, y: number, z: number, rad: number, colour: string) => {
    const count = 32
    for (let i = 0; i < count; i++) {
      const a = (i * 2 * Math.PI) / count,
        b = ((i + 1) * 2 * Math.PI) / count
      line(
        x + rad * Math.sin(a),
        y,
        z + rad * Math.cos(a),
        x + rad * Math.sin(b),
        y,
        z + rad * Math.cos(b),
        colour,
      )
    }
  }
  const scale = (x: number, y: number, z: number, to: number, step: number, color: string) => {
    line(x, y, z, x, to, z, color)
    for (let h = step; h < to - y; h += step) {
      const size = h % (step * 5) === 0 ? 9 : 4
      line(x - size, y + h, z, x + size, y + h, z, color)
      line(x, y + h, z - size, x, y + h, z + size, color)
    }
  }
  if (r.activeIn('atlas'))
    for (const p of atlasField(rt.data.payload.atlas, w, r.parameter('atlas'))) {
      const color = '#c3edac',
        ground = w.ground(p.x, p.z)
      scale(p.x, ground, p.z, p.y, 20, color)
      mark(p.x, p.y, p.z, 12, color)
      mark(p.x, ground + 0.4, p.z, 15, color)
      for (const s of [-1, 1]) {
        line(p.x, p.y + 13, p.z, p.x + s * 11, p.y, p.z, color)
        line(p.x, p.y - 13, p.z, p.x + s * 11, p.y, p.z, color)
      }
      labels.push({
        id: 'atlas:' + p.index,
        name: p.site.title,
        color,
        site: new T.Vector3(p.x, p.y + 22, p.z),
      })
    }
  if (r.activeIn('storm'))
    for (const [index, q] of quakeField(rt.data.payload.quakes, w, r.parameter('storm')).entries()) {
      const color = q.mag >= 5 ? '#ffbcd9' : '#91e7ef',
        high = q.y + q.height
      scale(q.x, q.y, q.z, high, 87, color)
      // Radius encodes depth and only depth; there is no pulsating scale.
      // A small cross at the exact end of each stem locates its fractional value.
      mark(q.x, q.y + 0.28, q.z, q.radius, color)
      mark(q.x, high, q.z, q.radius, color)
      line(q.x - q.radius, high, q.z, q.x + q.radius, high, q.z, color)
      line(q.x, high, q.z - q.radius, q.x, high, q.z + q.radius, color)
      labels.push({
        id: 'quake:' + index,
        name: 'M ' + q.mag + '  /  ' + q.km.toFixed(1) + ' km',
        color,
        site: new T.Vector3(q.x, high + 24, q.z),
      })
    }
  const buffer = new T.BufferGeometry()
  buffer.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  buffer.setAttribute('color', new T.Float32BufferAttribute(colours, 3))
  const lines = new T.LineSegments(
    buffer,
    new T.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      depthTest: true,
    }),
  )
  lines.name = 'calibrated measurements'
  lines.renderOrder = 11
  g.add(lines)
  const tags = Array.from({ length: Math.min(labels.length, 4) }, placard)
  for (const { sprite } of tags) g.add(sprite)
  const point = new T.Vector3(),
    origin = new T.Vector3()
  return (focus: string) => {
    const camera = rt.view.camera,
      W = innerWidth,
      H = innerHeight
    camera.updateMatrixWorld()
    const candidates: Candidate[] = []
    const box = clamp(W * 0.421, 142, 204)
    origin.copy(camera.position).add(w.origin)
    for (const q of labels) {
      const d = q.site.distanceTo(origin)
      if (d > 1950) continue
      point.copy(q.site).sub(w.origin).applyMatrix4(camera.matrixWorldInverse)
      const depth = -point.z
      if (depth < 2) continue
      point.applyMatrix4(camera.projectionMatrix)
      if (Math.abs(point.x) >= 1 || Math.abs(point.y) >= 1) continue
      // A silhouette on a far ridge should not suppress a station on this
      // side. The depth test handles small intervening structures and cliffs.
      let hidden = false
      for (let k = 1; k < 9; k++) {
        point.lerpVectors(origin, q.site, k / 9)
        if (w.ground(point.x, point.z) > point.y + 1) {
          hidden = true
          break
        }
      }
      if (hidden) continue
      point.copy(q.site).sub(w.origin).project(camera)
      candidates.push({ ...q, x: W * (point.x + 1) * 0.5, y: H * (1 - point.y) * 0.5, d, depth })
    }
    const selected = pick(candidates, focus, W, H, box)
    const unit = (2 * Math.tan((camera.fov * Math.PI) / 360)) / H
    for (const [i, { sprite, set }] of tags.entries()) {
      const q = selected[i]
      sprite.visible = !!q && rt.view.mode !== 'director'
      if (!q) continue
      set(q)
      const width = unit * box * q.depth
      sprite.position.copy(q.site)
      sprite.scale.set(width, width * 0.15, 1)
    }
  }
}
