import { bodyDatum, stroke } from './optics.ts'
import * as T from 'three/webgpu'
import { aircraftModel } from './model.ts'
import { release } from './render.ts'
import { badge, detail, farCraft } from './traffic.ts'
import { interpolate, type Snapshot } from '../engine/session.ts'
import type { View } from './scene.ts'

type Peer = {
  root: T.Group
  body: T.Group
  far: T.Group
  marker: T.Sprite
  craft?: ReturnType<typeof aircraftModel>
  epoch: string
}
export class Formation {
  peers = new Map<string, Peer>()
  update(view: View, s: Snapshot, prior: Snapshot | undefined, focus: string, t: number, scale: number) {
    for (const [key, item] of this.peers)
      if (
        key === focus ||
        !s.aircraft.some((a) => a.id === key && a.epoch === item.epoch) ||
        item.root.parent !== view.world
      ) {
        release(item.root)
        this.peers.delete(key)
      }
    const centre = view.flight.state
    const fov =
      view.mode === 'director' || view.mode === 'orbit' ? view.pose.fov : view.mode === 'cockpit' ? 68 : 54
    for (const a of s.aircraft) {
      if (a.id === focus) continue
      let row = this.peers.get(a.id)
      if (!row) {
        const root = new T.Group(),
          body = new T.Group(),
          far = farCraft(a.setup.aircraft),
          marker = badge('LIVE')
        root.name = 'shared aircraft'
        root.add(body, marker)
        body.add(far)
        view.world.add(root)
        row = { root, body, far, marker, epoch: a.epoch }
        this.peers.set(a.id, row)
      }
      const v = interpolate(
        prior?.aircraft.find((old) => old.id === a.id),
        a,
        t,
      )
      const d = Math.hypot(v.x - centre.x, v.y - centre.y, v.z - centre.z)
      const high = detail(a.setup.aircraft.id, d, view.g.canvas.height, fov, !row.far.visible)
      if (high && !row.craft) {
        row.craft = aircraftModel(a.setup.aircraft, true)
        row.body.add(row.craft.body)
      }
      row.far.visible = !high
      if (row.craft) {
        row.craft.body.visible = high
        if (high)
          row.craft.animate(
            v.tick / 120,
            v.controls.throttle,
            v.agl,
            v,
            (a.setup.world.runway.bearing * Math.PI) / 180,
          )
      }
      row.root.position.set(
        v.x,
        v.y + bodyDatum(a.setup.aircraft.id, v.pitch, v.bank, v.agl) - stroke(a.setup.aircraft.id, v),
        v.z,
      )
      row.body.rotation.set(v.pitch, -v.heading, -v.bank, 'YXZ')
      const width = Math.max(2.5, d * 0.074) * scale
      row.marker.scale.set(width, width / 3, 1)
      row.marker.position.y = 3.65 + width * 0.25
      row.marker.visible = view.mode !== 'director'
    }
  }
  dispose() {
    for (const p of this.peers.values()) release(p.root)
    this.peers.clear()
  }
}
