// Offline diagnostic. Dynamically change one authored signal, using the same
// View, aircraft, field and camera as a live guest. No server or Pilot hooks.
import * as T from 'three/webgpu'
import { graphics } from '../../src/view/render.ts'
import { Flight, original } from '../../src/engine/game.ts'
import { View } from '../../src/view/scene.ts'
import { Formation } from '../../src/view/formation.ts'
import { profiles } from '../../src/engine/quality.ts'
import { fleet } from '../../src/engine/aircraft.ts'
import { sound } from '../../src/engine/world.ts'
import { worldAt } from '../../src/providers/airports.ts'
import { sunVector, gear, stroke, pavement } from '../../src/view/optics.ts'
import { treeMaterials } from '../../src/view/groves.ts'
import { hop } from '../../src/engine/commands.ts'
window.launch = async (backend, { profile = 'balanced' }) => {
  const losses = [],
    g = await graphics((why) => losses.push(why), backend === 'webgl2')
  g.mount(document.body)
  let flight,
    v,
    last = '',
    lab,
    changed = [],
    peers
  const restore = () => {
    for (const [a, k, b] of changed) a[k] = b
    changed = []
  }
  const set = (a, k, b) => {
    changed.push([a, k, a[k]])
    a[k] = b
  }
  const clear = () => {
    restore()
    v?.release()
    flight?.release()
  }
  const shot = async ({
    kind,
    id,
    aircraft = 'prop',
    mode = 'orbit',
    pose = [1.57, -0.06, 8, 27],
    sun = [26, 22],
    overcast = 0,
    wet = 0,
    tick = 0,
    key = true,
    apron = false,
    lightOnly = false,
    face = null,
    peer = false,
    lowMap = false,
  }) => {
    const world = kind === 'weather' ? worldAt('KSAT') : sound
    const start = kind === 'air' ? 'air' : 'runway',
      group = [kind, aircraft, apron].join(':')
    if (!v || group !== last || tick < flight.state.tick) {
      clear()
      last = group
      flight = new Flight({
        ...original,
        start,
        aircraft: fleet[aircraft],
        world,
        activity: kind === 'hop' ? 'landing' : 'free',
      })
      v = new View(g, flight, profiles[profile])
      peers = new Formation()
      if (apron) {
        const w = flight.world,
          kit = treeMaterials(w)
        lab = new T.Group()
        lab.userData.normals = new T.MeshNormalMaterial()
        lab.userData.ownedResources = [kit.timber, kit.trunk, lab.userData.normals]
        const tree = new T.InstancedMesh(kit.brush, kit.mat, 1)
        tree.setMatrixAt(0, new T.Matrix4())
        tree.setColorAt(0, new T.Color('#415633'))
        tree.position.set(flight.state.x - 3.6, w.config.elevation, flight.state.z - 4.2)
        tree.scale.set(1.8, 4, 1.8)
        lab.add(tree)
        v.world.add(lab)
      }
    }
    while (flight.state.tick < tick) {
      const s = flight.state,
        beforeTick = s.tick
      const controls =
        kind === 'hop'
          ? { ...s.controls, ...hop[s.tick < 2220 ? 3 : s.tick < 4680 ? 5 : 7].value }
          : { ...s.controls, roll: kind === 'air' ? -0.31 : 0, pitch: kind === 'air' ? 0.017 : 0 }
      flight.advance(controls)
      if (flight.state.tick === beforeTick) throw Error('frozen simulation')
    }
    const s = flight.state
    const witness = new T.Vector3()
    v.pose = { azimuth: pose[0], elevation: pose[1], distance: pose[2], fov: pose[3] }
    v.mode = mode
    const rig = v.environment.rig
    rig.state.sun.copy(sunVector(...sun))
    rig.state.direct.set(sun[1] > 58 ? '#fffdf8' : '#fff1d3')
    const shadow = v.environment.key
    shadow.color.copy(rig.state.direct)
    const w = window.countWork()
    let channels = [],
      steel = [],
      shotPosition
    v.draw(false, 0, true, overcast, undefined, wet, () => {
      const companion = { id: 'other', epoch: 'frozen', setup: flight.setup, state: { ...s, x: s.x + 13 } }
      peers.update(v, { aircraft: peer ? [companion] : [] }, undefined, 'self', 1, 1)
      if (!key) set(shadow, 'intensity', 0)
      if (apron) {
        v.terrain.group.visible = !lightOnly
        v.field.traverse((o) => {
          if (o.isMesh && o.name !== 'runway') set(o, 'visible', !lightOnly)
        })
        if (lightOnly) {
          set(v.environment.sky, 'visible', false)
          set(v.scene, 'background', new T.Color('#6a7279'))
        }
        const maps = new Set()
        v.plane.body.traverse((o) => {
          if (!o.isMesh) return
          const m = o.material
          if (m.map) maps.add(m.map)
          if (m.name === 'curved acrylic' || m.map?.name?.includes('enamel'))
            channels.push({
              material: m.name,
              map: m.map?.name ?? null,
              roughness: m.roughness,
              metalness: m.metalness,
              transparent: m.transparent,
            })
          if (face === 'normals') set(o, 'material', lab.userData.normals)
        })
        if (lowMap)
          for (const map of maps) {
            const old = map.image
            if (!old?.width || !old?.height) continue
            const c = document.createElement('canvas')
            c.width = Math.max(1, old.width >> 3)
            c.height = Math.max(1, old.height >> 3)
            if (lowMap === 'missing') {
              const ctx = c.getContext('2d')
              ctx.fillStyle = '#e0e1db'
              ctx.fillRect(0, 0, c.width, c.height)
            } else c.getContext('2d').drawImage(old, 0, 0, c.width, c.height)
            set(map, 'image', c)
            map.needsUpdate = true
          }
      }
      if (kind === 'hop' && mode === 'orbit' && face === 'wheel') {
        const wheel = v.plane.wheels.axles[1].tyre
        wheel.getWorldPosition(witness)
        v.camera.position.copy(witness).add(new T.Vector3(3.4, 0.38, 0.5))
        v.camera.lookAt(witness)
        v.camera.updateProjectionMatrix()
        v.terrain.clip(v.camera)
      }
      shotPosition = v.camera.position.toArray()
    })
    const image = g.canvas.toDataURL('image/png').split(',')[1]
    const tires = (plane, kind) =>
      plane.wheels.axles.map((w) => {
        const [x, y, z] = w.tyre.getWorldPosition(witness).toArray()
        return { x, y, z, clearance: y - gear[kind].radius - (s.y - s.agl) - pavement }
      })
    const reading = {
      id,
      tick: s.tick,
      x: s.x,
      y: s.y,
      z: s.z,
      agl: s.agl,
      pose,
      shotPosition,
      mode,
      near: v.camera.near,
      heading: s.heading,
      channels,
      wet,
      overcast,
      sun,
      sky: rig.sun.value.toArray(),
      slope: shadow.position.clone().sub(shadow.target.position).normalize().toArray(),
      key: shadow.intensity,
      stroke: stroke(aircraft, s),
      tires: tires(v.plane, aircraft),
      peerTires: peer ? tires(peers.peers.get('other').craft, aircraft) : null,
      work: w,
    }
    restore()
    v.plane.body.traverse((o) => {
      if (lowMap && o.material?.map) o.material.map.needsUpdate = true
    })
    return { reading, state: s, image }
  }
  window.lab = {
    shot,
    dispose: async () => {
      clear()
      await g.dispose()
    },
  }
  return { backend: g.backend, samples: g.renderer.samples, profile, losses }
}
