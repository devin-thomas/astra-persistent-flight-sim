// Works unchanged against the flight control and the visual build.
import { graphics } from '../../src/view/render.ts'
import { profiles } from '../../src/engine/quality.ts'
import { Flight, original } from '../../src/engine/game.ts'
import { fleet } from '../../src/engine/aircraft.ts'
import { worldAt } from '../../src/providers/airports.ts'
import { sound, dream } from '../../src/engine/world.ts'
import { View } from '../../src/view/scene.ts'
import { footprint, outputCost } from './ledger.mjs'
window.launch = async (backend) => {
  const losses = []
  const g = await graphics((why) => losses.push(why), backend === 'webgl2')
  g.mount(document.body)
  const renderer = g.renderer
  let previous, flight
  const close = () => {
    previous?.release()
    flight?.release()
  }
  const visit = async (index) => {
    const i = index % 12
    const profile = ['economy', 'balanced', 'enhanced', 'extreme'][i % 4]
    const kind = Math.floor(i / 4)
    const world = [sound, worldAt('KSAT'), dream][kind]
    const aircraft = fleet[['prop', 'halo', 'glider', 'jet'][(i + kind) % 4]]
    const start = performance.now()
    const next = new Flight({ ...original, aircraft, world })
    const outgoing = previous ? footprint([previous]).bytes : 0
    const sh = previous?.environment?.key?.shadow
    let released = 0
    const retired = () => released++
    sh?.map?.addEventListener('dispose', retired)
    // Use the shipping handoff where it exists, not a test-only release.
    const v = previous?.replacement
      ? previous.replacement(next, profiles[profile])
      : new View(g, next, profiles[profile])
    sh?.map?.removeEventListener('dispose', retired)
    v.mode = ['orbit', 'chase', 'cockpit'][i % 3]
    const allocated = performance.now() - start
    const overlap = footprint(previous ? [previous, v] : [v])
    close()
    const w = window.countWork()
    const first = performance.now()
    v.draw(false, 0, true)
    const submit = performance.now() - first
    if (g.device) await g.device.queue.onSubmittedWorkDone()
    else g.canvas.getContext('webgl2').finish()
    const finish = performance.now() - first
    const resident = footprint([v])
    previous = v
    flight = next
    return {
      index,
      world: world.kind,
      profile,
      aircraft: aircraft.id,
      mode: v.mode,
      allocated,
      submit,
      finish,
      outgoing,
      released,
      peak: Math.max(overlap.bytes, resident.bytes),
      ...resident,
      output: outputCost(g),
      renderer: { ...renderer.info.memory },
      w,
      losses,
    }
  }
  window.lab = {
    visit,
    dispose: async () => {
      close()
      await g.dispose()
    },
  }
  return { backend: g.backend, samples: renderer.samples }
}
