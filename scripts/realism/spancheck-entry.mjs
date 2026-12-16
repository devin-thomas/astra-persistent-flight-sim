import * as T from 'three/webgpu'
import { graphics } from '../../src/view/render.ts'
import { View } from '../../src/view/scene.ts'
import { Flight } from '../../src/engine/game.ts'
import { sound, dream } from '../../src/engine/world.ts'
import { worldAt } from '../../src/providers/airports.ts'
import { fleet } from '../../src/engine/aircraft.ts'
import { profiles } from '../../src/engine/quality.ts'

// Reproduce the prior whole-tile box test after the tighter strip test.
// Keep the original LOD, indices, material, full scene and multisampling.
function fullTiles(v) {
  const f = new T.Frustum(),
    p = new T.Matrix4(),
    camera = v.camera
  f.setFromProjectionMatrix(
    p.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    camera.coordinateSystem,
  )
  for (const tile of v.terrain.tiles.values())
    for (const mesh of tile.children) {
      if (!mesh.isMesh || !['ground', 'water'].includes(mesh.name)) continue
      const geometry = mesh.geometry
      mesh.visible = f.intersectsBox(
        geometry.boundingBox
          .clone()
          .translate(tile.position)
          .expandByScalar(0.05)
          .translate(v.terrain.group.position),
      )
      geometry.setDrawRange(0, geometry.index.count)
    }
}
window.launch = async (backend) => {
  const errors = []
  const g = await graphics((x) => errors.push(x), backend === 'webgl2')
  g.mount(document.body)
  let view, flight
  function close() {
    view?.release()
    flight?.release()
  }
  window.lab = {
    build(kind, quality) {
      close()
      const [world, aircraft] = {
        sound: [sound, fleet.prop],
        dream: [dream, fleet.halo],
        earth: [worldAt('KSAT'), fleet.glider],
      }[kind]
      flight = new Flight({ world, aircraft, start: 'air', activity: 'free' })
      view = new View(g, flight, profiles[quality])
      view.mode = 'orbit'
      const bounds = [...view.terrain.tiles.values()]
        .flatMap((t) =>
          t.children
            .filter((m) => ['ground', 'water'].includes(m.name))
            .map((m) => Math.ceil(m.geometry.index.count / 288)),
        )
        .reduce((s, t) => s + t, 0)
      return { width: g.canvas.width, height: g.canvas.height, bounds }
    },
    async sample(x, yaw, pitch, whole) {
      const s = flight.state
      s.x = x
      s.y = 716
      s.agl = s.y - flight.world.ground(x, s.z)
      view.pose = { azimuth: yaw, elevation: pitch, distance: 24, fov: 44 }
      const w = window.countWork()
      view.draw(false, 0, true, 0, undefined, 0, whole ? () => fullTiles(view) : undefined)
      const image = g.canvas.toDataURL('image/png').split(',')[1]
      if (g.device) await g.device.queue.onSubmittedWorkDone()
      return { image, calls: w.calls, triangles: w.triangles, passes: w.passes, errors: errors.slice() }
    },
    async dispose() {
      close()
      await g.dispose()
    },
  }
  return { backend: g.backend }
}
