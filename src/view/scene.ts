import { wheelSpray } from './spray.ts'
import { rainStudy, type RainStudy } from './rain-study.ts'
import { chase, gate } from './guide.ts'
import { cockpit as buildSeat } from './cockpit.ts'
import { neighbourhood } from './buildings.ts'
import { bodyDatum, stroke } from './optics.ts'
import { tyreContact } from './pavement.ts'
import * as T from 'three/webgpu'
import { type Graphics, release } from './render.ts'
import { aircraftModel } from './model.ts'
import { air } from './air.ts'
import { landscape, airfield, type Density } from './scenery.ts'
import type { Flight } from '../engine/game.ts'
import { rebase } from '../engine/world.ts'
import { HZ } from '../engine/sim.ts'
import { clamp, rad } from '../engine/random.ts'
export const modes = ['chase', 'cockpit', 'orbit', 'director'] as const
export type CameraMode = (typeof modes)[number]
export const standard: Density = {
  resolution: 124,
  trees: 2200,
  range: 8150,
  clouds: 31,
  particles: 8100,
  grid: 96,
  scale: 1,
}
export type CameraPose = { azimuth: number; elevation: number; distance: number; fov: number }
export class View {
  scene = new T.Scene()
  finishes = new Map<T.MeshStandardMaterial, number>()
  camera = new T.PerspectiveCamera(53, innerWidth / innerHeight, 0.18, 32000)
  contact: ReturnType<typeof tyreContact>
  plane: ReturnType<typeof aircraftModel>
  world = new T.Group()
  field: T.Group
  environment: ReturnType<typeof air>
  terrain: ReturnType<typeof landscape>
  mode: CameraMode = 'chase'
  pose: CameraPose = { azimuth: 1.05, elevation: 0.3, distance: 19, fov: 48 }
  ring = gate()
  guidance = true
  stabilized = false
  rain?: ReturnType<typeof rainStudy>
  rainMode: RainStudy = 'off'
  spray?: ReturnType<typeof wheelSpray>
  sprayEnabled = false
  clearRainStudies() {
    this.rainMode = 'off'
    this.sprayEnabled = false
  }
  seat: ReturnType<typeof buildSeat> | undefined
  g: Graphics
  density: Density
  flight: Flight
  constructor(g: Graphics, flight: Flight, density: Density = standard) {
    this.g = g
    this.density = density
    this.flight = flight
    const w = flight.world
    rebase(w.origin, flight.state)
    this.environment = air(w, density)
    this.scene.fogNode = this.environment.rig.haze
    this.scene.environmentNode = this.environment.rig.probe
    this.field = airfield(w, density.resolution < 100)
    this.plane = aircraftModel(flight.aircraft, density.resolution < 100)
    this.contact = tyreContact(flight.aircraft.id, this.plane.wheels.axles)
    this.scene.add(this.contact.group)
    this.plane.body.traverse((o) => {
      if (!(o instanceof T.Mesh)) return
      const m = o.material
      if (
        m instanceof T.MeshStandardMaterial &&
        (['skin', 'accent', 'rubber'].includes(m.name) || m.map?.name.startsWith('enamel/'))
      )
        this.finishes.set(m, m.roughness)
    })
    this.terrain = landscape(w, density, this.environment.rig)
    this.scene.add(this.environment.group, this.world, this.plane.body, this.terrain.group, this.camera)
    this.world.add(this.field, this.ring)
    // Do not allocate or upload cockpit instruments for the guest deck.
    this.resize()
  }
  resize() {
    this.g.resize(this.density.scale)
    this.camera.aspect = innerWidth / innerHeight
    this.camera.updateProjectionMatrix()
  }
  /**
   * An emergency retreat can skip straight from the longest shadow budget
   * to the smallest one. Don't carry a 2048² depth + color allocation into
   * the incoming economy build. No draw can interleave this synchronous
   * transition. The old view stays owned until its replacement is valid.
   */
  replacement(flight: Flight, density: Density) {
    const key = this.environment.key
    const retire = density.resolution < 100 && key.castShadow && key.shadow.mapSize.x > 1024
    if (retire) {
      key.castShadow = false
      key.shadow.dispose()
    }
    try {
      return new View(this.g, flight, density)
    } catch (error) {
      if (retire) {
        // RenderTarget.dispose releases backing resources, not the target
        // object. Three allocates its attachments again on the next render.
        key.castShadow = true
        key.shadow.needsUpdate = true
      }
      throw error
    }
  }
  release() {
    this.rain?.dispose()
    this.spray?.dispose()
    this.spray = undefined
    this.rain = undefined
    release(this.scene)
  }
  rebuildTerrain() {
    const s = this.flight.state
    this.terrain.shift(s.x, s.z, true)
    const w = this.flight.world
    if (w.config.kind === 'earth') {
      const next = neighbourhood(w, this.density.resolution < 100)
      const previous = this.field.getObjectByName(next.name)
      this.field.add(next)
      if (previous) release(previous)
    }
  }
  draw(
    menu: boolean,
    elapsed: number,
    reducedMotion = false,
    storm = 0,
    wind = { east: 5.8, north: 2.3 },
    wet = 0,
    beforeRender?: () => void,
  ) {
    const { camera, flight, plane } = this,
      { world: w, state: s } = flight
    rebase(w.origin, s)
    this.terrain.shift(s.x, s.z)
    const p = new T.Vector3(
      s.x - w.origin.x,
      s.y + bodyDatum(flight.aircraft.id, s.pitch, s.bank, s.agl) - stroke(flight.aircraft.id, s),
      s.z - w.origin.z,
    )
    this.world.position.set(-w.origin.x, 0, -w.origin.z)
    const time = menu ? (reducedMotion ? 0 : elapsed) : s.tick / HZ
    const bank = menu ? -0.395 + Math.sin(time * 0.38) * 0.061 : s.bank
    plane.body.position.copy(p)
    plane.body.rotation.set(menu ? 0.035 : s.pitch, -s.heading, -bank, 'YXZ')
    plane.animate(time, s.controls.throttle, s.agl, s, w.config.runway.bearing * rad)
    this.contact.update(s.y - s.agl, s.heading, s.agl)
    const cockpit = !menu && this.mode === 'cockpit'
    if (cockpit && !this.seat) {
      this.seat = buildSeat(flight.aircraft)
      this.camera.add(this.seat.g)
    }
    if (this.seat) this.seat.g.visible = cockpit
    plane.body.visible = !cockpit
    const aspect = camera.aspect,
      narrow = aspect < 0.94
    camera.clearViewOffset()
    if (menu) {
      const wide = flight.aircraft.id === 'glider'
      const az = -0.72 + Math.sin(time * 0.16) * 0.063 - s.heading
      const distance =
        (innerHeight < 560 && !narrow ? 1.22 : 1) *
        (wide ? (narrow ? 1.63 : 1.4) : 1) *
        (narrow ? 13.6 / aspect : 14.8 / Math.min(1, aspect * 0.69))
      camera.fov = 42
      camera.position
        .set(Math.sin(az) * distance, distance * (narrow ? 0.14 : 0.132), Math.cos(az) * distance)
        .add(p)
      camera.lookAt(p)
      camera.setViewOffset(
        innerWidth,
        innerHeight,
        narrow ? 0 : -innerWidth * 0.17,
        narrow ? innerHeight * 0.201 : innerHeight * 0.017,
        innerWidth,
        innerHeight,
      )
      camera.rotateZ(narrow ? -0.04 : -0.051)
    } else if (cockpit) {
      camera.fov = 68
      const seat = this.seat!
      seat.draw(s, aspect, reducedMotion ? 0 : time)
      camera.position.copy(seat.eye).applyQuaternion(plane.body.quaternion).add(p)
      camera.rotation.set(s.pitch - 0.09, -s.heading, -s.bank, 'YXZ')
    } else if (this.mode === 'chase') {
      const dist = (flight.aircraft.id === 'glider' ? 31 : 20.25) * Math.max(1, 0.89 / aspect)
      camera.fov = 54
      camera.position
        .set(-Math.sin(s.heading) * dist, 5.4 + Math.max(0, -s.path * dist), Math.cos(s.heading) * dist)
        .add(p)
      camera.position.y = Math.max(
        camera.position.y,
        w.ground(camera.position.x + w.origin.x, camera.position.z + w.origin.z) + 2.4,
      )
      const { yaw, roll, look } = chase(s, this.stabilized)
      camera.lookAt(
        p.x + Math.sin(yaw) * look,
        p.y + look * Math.tan(clamp(s.path, -0.7, 0.7)) - 2.45,
        p.z - Math.cos(yaw) * look,
      )
      camera.rotateZ(roll)
    } else {
      const { distance: d, elevation: e, azimuth: a, fov } = this.pose,
        az = a - s.heading
      camera.fov = fov
      camera.position
        .set(Math.cos(e) * Math.sin(az) * d, Math.sin(e) * d, Math.cos(e) * Math.cos(az) * d)
        .add(p)
      camera.lookAt(p)
    }
    camera.updateProjectionMatrix()
    const target = flight.activity.target
    this.ring.visible =
      this.guidance && this.mode !== 'director' && !menu && !!target && flight.activity.id !== 'landing'
    if (target) {
      this.ring.position.copy(target)
      this.ring.quaternion.copy(camera.quaternion)
      this.ring.scale.setScalar(flight.activity.id === 'explore' ? 260 / 78 : 1)
    }
    this.terrain.vegetationTime.value = reducedMotion ? 0 : time
    this.field.userData.wet.value = wet
    for (const [mat, dry] of this.finishes) mat.roughness = dry * (1 - wet * 0.388)
    this.environment.animate(
      camera,
      time,
      storm,
      p,
      s.agl,
      reducedMotion ? 0 : wind.east,
      reducedMotion ? 0 : wind.north,
    )
    this.terrain.clip(camera)
    const study = menu || cockpit || wet <= 0 ? 'off' : this.rainMode
    const moving = !reducedMotion && this.density.resolution >= 100
    if ((this.rain?.mode !== study || this.rain?.moving !== moving) && (this.rain || study !== 'off')) {
      this.rain?.dispose()
      this.rain = study === 'off' ? undefined : rainStudy(this, study, moving)
    }
    this.rain?.draw(camera, wet, wind)
    if (this.sprayEnabled && !menu && !cockpit && wet > 0 && moving) {
      this.spray ??= wheelSpray(this)
      this.spray.draw(camera, wet, wind)
    } else if (this.spray) {
      this.spray.dispose()
      this.spray = undefined
    }
    beforeRender?.()
    this.g.renderer.render(this.scene, camera)
  }
}
