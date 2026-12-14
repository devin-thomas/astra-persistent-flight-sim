import { badge } from './traffic.ts'
import * as T from 'three/webgpu'
import type { Replay } from '../engine/archive.ts'
import type { View } from './scene.ts'
import { release } from './render.ts'
import { clamp } from '../engine/random.ts'
export class Ghost {
  path: Replay['path']
  root = new T.Group()
  label = badge('REPLAY')
  marker = new T.Mesh(
    new T.ConeGeometry(1.875, 7.4, 6),
    new T.MeshBasicMaterial({ color: '#82c8eb', transparent: true, opacity: 0.62, depthWrite: false }),
  )
  constructor(path: Replay['path'], moving = true) {
    this.marker.visible = moving
    this.path = path
    const g = new T.BufferGeometry().setFromPoints(path.map((p) => new T.Vector3(p.x, p.y + 2, p.z)))
    const route = new T.Line(
      g,
      new T.LineDashedMaterial({
        color: '#8cd6fe',
        dashSize: 10,
        gapSize: 6,
        transparent: true,
        opacity: 0.73,
        depthWrite: false,
      }),
    )
    route.name = moving ? 'replay' : 'shared route'
    route.computeLineDistances()
    this.root.add(route, this.marker, this.label)
  }
  update(view: View, tick: number) {
    if (this.path.length < 2) return
    const u = clamp((tick - this.path[0].tick) / 24, 0, this.path.length - 1.001)
    const a = this.path[Math.floor(u)],
      b = this.path[Math.floor(u) + 1]
    this.marker.position.lerpVectors(
      new T.Vector3(a.x, a.y + 2, a.z),
      new T.Vector3(b.x, b.y + 2, b.z),
      u % 1,
    )
    this.marker.quaternion.setFromUnitVectors(
      new T.Vector3(0, 1, 0),
      new T.Vector3(b.x - a.x, b.y - a.y, b.z - a.z).normalize(),
    )
    this.label.visible = this.marker.visible && view.mode !== 'director'
    const f = view.flight.state,
      p = this.marker.position
    const w = Math.max(4.2, Math.hypot(p.x - f.x, p.y - f.y, p.z - f.z) * 0.077)
    this.label.position.copy(p)
    this.label.position.y += 4 + w * 0.227
    this.label.scale.set(w, w / 3, 1)
    if (this.root.parent !== view.world) view.world.add(this.root)
  }
  dispose() {
    release(this.root)
  }
}
