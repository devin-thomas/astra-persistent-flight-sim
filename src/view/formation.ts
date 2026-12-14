import { bodyDatum, stroke } from './optics.ts'
import * as T from 'three/webgpu'
import { aircraftModel } from './model.ts'
import { release } from './render.ts'
import { interpolate, type Snapshot } from '../engine/session.ts'
import type { View } from './scene.ts'

export class Formation {
  peers = new Map<string, { craft: ReturnType<typeof aircraftModel>; epoch: string }>()
  update(view: View, s: Snapshot, prior: Snapshot | undefined, focus: string, t: number, scale: number) {
    for (const [key, item] of this.peers)
      if (
        key === focus ||
        !s.aircraft.some((a) => a.id === key && a.epoch === item.epoch) ||
        item.craft.body.parent !== view.world
      ) {
        release(item.craft.body)
        this.peers.delete(key)
      }
    for (const a of s.aircraft) {
      if (a.id === focus) continue
      let row = this.peers.get(a.id)
      if (!row) {
        const craft = aircraftModel(a.setup.aircraft, true)
        const marker = new T.Mesh(new T.OctahedronGeometry(1), new T.MeshBasicMaterial({ color: '#cdff96' }))
        marker.name = 'peer'
        marker.position.y = 7
        craft.body.add(marker)
        view.world.add(craft.body)
        row = { craft, epoch: a.epoch }
        this.peers.set(a.id, row)
      }
      const v = interpolate(
          prior?.aircraft.find((old) => old.id === a.id),
          a,
          t,
        ),
        p = row.craft
      p.body.position.set(
        v.x,
        v.y + bodyDatum(a.setup.aircraft.id, v.pitch, v.bank, v.agl) - stroke(a.setup.aircraft.id, v),
        v.z,
      )
      p.body.rotation.set(v.pitch, -v.heading, -v.bank, 'YXZ')
      p.body.getObjectByName('peer')!.scale.setScalar(scale)
      p.animate(v.tick / 120, v.controls.throttle, v.agl, v, (a.setup.world.runway.bearing * Math.PI) / 180)
    }
  }
  dispose() {
    for (const p of this.peers.values()) release(p.craft.body)
    this.peers.clear()
  }
}
