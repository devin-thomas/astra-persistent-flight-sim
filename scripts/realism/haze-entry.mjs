import { graphics } from '../../src/view/render.ts'
import { View } from '../../src/view/scene.ts'
import { Flight, original } from '../../src/engine/game.ts'
import { profiles } from '../../src/engine/quality.ts'
window.launch = async (backend) => {
  const g = await graphics((m) => console.error(m), backend === 'webgl2')
  g.mount(document.body)
  const flight = new Flight({ ...original, start: 'runway', activity: 'landing' })
  flight.apply({ type: 'controls', value: { throttle: 1, pitch: 0.75 } })
  for (let i = 0; i < 1170; i++) flight.advance()
  const view = new View(g, flight, profiles.balanced)
  view.mode = 'orbit'
  view.pose = { azimuth: 1.03, elevation: 0.086, distance: 12.5, fov: 35 }
  const material = view.terrain.group.userData.ownedResources.find((x) => x.name === 'mip-filtered crown')
  const defaultMode = material.alphaToCoverage
  window.lab = {
    async render({ cover, azimuth }) {
      view.pose.azimuth = azimuth
      material.alphaToCoverage = cover ?? defaultMode

      material.needsUpdate = true
      view.draw(false, 0, false, 0.708, { east: 1, north: 1 }, 0.93)
      if (g.device) await g.device.queue.onSubmittedWorkDone()
      return g.canvas.toDataURL().split(',')[1]
    },
    async dispose() {
      view.release()
      flight.release()
      await g.dispose()
    },
  }
  return { backend: g.backend }
}
