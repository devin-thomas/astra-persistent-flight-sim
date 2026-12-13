import * as T from 'three/webgpu'
import type { Replay } from '../engine/archive.ts'
import type { View } from './scene.ts'
import { release } from './render.ts'
import { clamp } from '../engine/random.ts'
export class Ghost {
  path: Replay['path']
  root = new T.Group()
  marker = new T.Mesh(
    new T.ConeGeometry(3.8, 14, 6),
    new T.MeshBasicMaterial({ color: '#adff85', transparent: true, opacity: 0.6 }),
  )
  constructor(path: Replay['path'], moving = true) {
    this.marker.visible = moving
    this.path = path
    const g = new T.BufferGeometry().setFromPoints(path.map((p) => new T.Vector3(p.x, p.y + 2, p.z)))
    this.root.add(
      new T.Line(g, new T.LineBasicMaterial({ color: '#c4ff84', transparent: true, opacity: 0.54 })),
      this.marker,
    )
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
    if (this.root.parent !== view.world) view.world.add(this.root)
  }
  dispose() {
    release(this.root)
  }
}
