import * as T from 'three/webgpu'
import { type Graphics, release } from './render.ts'
import { aircraftModel, mesh, box } from './model.ts'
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
  camera = new T.PerspectiveCamera(53, innerWidth / innerHeight, 0.18, 32000)
  plane: ReturnType<typeof aircraftModel>
  world = new T.Group()
  field: T.Group
  environment: ReturnType<typeof air>
  terrain: ReturnType<typeof landscape>
  mode: CameraMode = 'chase'
  pose: CameraPose = { azimuth: 1.05, elevation: 0.3, distance: 19, fov: 48 }
  ring = new T.Group()
  shadow: T.Mesh
  cockpit = new T.Group()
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
    this.scene.fog = this.environment.fog
    this.field = airfield(w)
    this.plane = aircraftModel(flight.aircraft)
    this.terrain = landscape(w, density)
    this.scene.add(this.environment.group, this.world, this.plane.body, this.terrain.group, this.camera)
    this.world.add(this.field, this.ring)
    for (const radius of [78, 84]) {
      mesh(
        this.ring,
        new T.TorusGeometry(radius, radius === 78 ? 2.1 : 0.65, 6, 52),
        '#b0ff88',
        0,
        0,
        0,
        true,
      )
    }
    this.shadow = new T.Mesh(
      new T.CircleGeometry(1, 24),
      new T.MeshBasicMaterial({ color: '#0a2836', transparent: true, opacity: 0.31, depthWrite: false }),
    )
    this.shadow.rotation.x = -Math.PI / 2
    this.scene.add(this.shadow)
    this.camera.add(this.cockpit)
    for (const side of [-1, 1]) {
      const strut = box(this.cockpit, '#142332', side * 0.71, 0.01, -0.96, 0.05, 1.25, 0.043)
      strut.rotation.z = side * 0.29
    }
    box(this.cockpit, '#173044', 0, -0.493, -0.88, 2.2, 0.32, 0.1)
    box(this.cockpit, '#071827', 0, -0.337, -0.88, 2.2, 0.038, 0.14)
    this.resize()
  }
  resize() {
    this.g.resize(this.density.scale)
    this.camera.aspect = innerWidth / innerHeight
    this.camera.updateProjectionMatrix()
  }
  release() {
    release(this.scene)
  }
  rebuildTerrain() {
    const next = landscape(this.flight.world, this.density)
    release(this.terrain.group)
    this.terrain = next
    this.scene.add(next.group)
  }
  draw(menu: boolean, elapsed: number, reducedMotion = false, storm = 0) {
    const { camera, flight, plane } = this,
      { world: w, state: s } = flight
    if (rebase(w.origin, s)) this.rebuildTerrain()
    const p = new T.Vector3(s.x - w.origin.x, s.y + 1.29, s.z - w.origin.z)
    this.world.position.set(-w.origin.x, 0, -w.origin.z)
    const time = menu ? (reducedMotion ? 0 : elapsed) : s.tick / HZ
    const bank = menu ? -0.395 + Math.sin(time * 0.38) * 0.061 : s.bank
    plane.body.position.copy(p)
    plane.body.rotation.set(menu ? 0.035 : s.pitch, -s.heading, -bank, 'YXZ')
    plane.animate(time, s.controls.throttle, s.agl)
    this.shadow.visible = s.agl < 92
    this.shadow.position.set(p.x, w.ground(s.x, s.z) + 0.59, p.z)
    this.shadow.scale.set(5 + s.agl * 0.06, 3 + s.agl * 0.07, 1)
    this.terrain.animate(time)
    const cockpit = !menu && this.mode === 'cockpit'
    this.cockpit.visible = cockpit
    plane.body.visible = !cockpit
    const aspect = camera.aspect,
      narrow = aspect < 0.94
    camera.clearViewOffset()
    if (menu) {
      const wide = flight.aircraft.id === 'glider'
      const az = -0.72 + Math.sin(time * 0.16) * 0.063 - s.heading
      const distance =
        (innerHeight < 560 && !narrow ? 1.22 : 1) *
        (wide ? 1.4 : 1) *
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
      camera.position.copy(p)
      camera.position.y += 0.85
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
      camera.lookAt(
        p.x + Math.sin(s.heading) * 40,
        p.y + 40 * Math.tan(clamp(s.path, -0.7, 0.7)) - 2.45,
        p.z - Math.cos(s.heading) * 40,
      )
      camera.rotateZ(-s.bank * 0.19)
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
    this.ring.visible = !menu && !!target && flight.activity.id !== 'landing'
    if (target) {
      this.ring.position.copy(target)
      this.ring.rotation.y = -s.heading
    }
    this.environment.animate(camera, time, storm)
    this.g.renderer.render(this.scene, camera)
  }
}
