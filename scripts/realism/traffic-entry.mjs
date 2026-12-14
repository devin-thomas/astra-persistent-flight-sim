// Local S15 projection fixture. These two synthetic snapshots are not joined
// rooms or authenticated identities. scripts/shared.mjs owns that HTTP test.
import { graphics } from '../../src/view/render.ts'
import { View } from '../../src/view/scene.ts'
import { Flight, original } from '../../src/engine/game.ts'
import { Formation } from '../../src/view/formation.ts'
import { Ghost } from '../../src/view/ghost.ts'
import { profiles } from '../../src/engine/quality.ts'
import { bodyDatum } from '../../src/view/optics.ts'
import { fleet } from '../../src/engine/aircraft.ts'
window.launch = async (backend, { profile }) => {
  const losses = [],
    g = await graphics((why) => losses.push(why), backend === 'webgl2')
  g.mount(document.body)
  const source = new Flight({ ...original, departure: { start: 'air', x: 479, y: 810, z: 0, heading: 0 } })
  const flight = source.state
  const build = () => new View(g, source, profiles[profile])
  let view = build()
  const f = new Formation(),
    ghost = new Ghost(
      Array.from({ length: 12 }, (_, i) => ({ x: 463, z: 20 - i * 23, y: 813, tick: i * 24 })),
    )
  function take(x, bank, heading, epoch, tick, distance = 44) {
    return {
      aircraft: [
        {
          id: 'second',
          epoch,
          setup: { ...original, aircraft: fleet.glider },
          state: { ...flight, x, y: 813, z: -distance, bank, pitch: 0, heading, tick },
        },
      ],
    }
  }
  const a = take(488, -0.2, Math.PI * 2 - 0.08, 'one', 0),
    b = take(496, 0.3, 0.08, 'one', 24)
  let removed = 0,
    markerRetirements = 0,
    retired = new Set()
  const watch = (row) => {
    if (retired.has(row)) return
    retired.add(row)
    row.marker.material.map.addEventListener('dispose', () => markerRetirements++)
    row.root.addEventListener('removed', () => removed++)
  }
  async function step({
    id,
    ratio = 0.5,
    epoch = 'one',
    rear = false,
    rebuild = false,
    mode = 'chase',
    missing = false,
    reverse = false,
  }) {
    if (rebuild) {
      view.release()
      view = build()
    }
    flight.x = rear ? 481 : 479
    flight.tick = 72
    view.mode = mode
    if (mode === 'director') view.pose = { azimuth: 0, elevation: 0.25, distance: 34, fov: 58 }
    const prev = reverse ? b : a
    const now = missing
      ? { aircraft: [] }
      : epoch === 'far'
        ? take(496, 0.3, 0.08, epoch, 24, 1600)
        : epoch !== 'one'
          ? take(492, 0.1, 0.12, epoch, 48)
          : reverse
            ? a
            : b
    view.draw(false, 0, true, 0, undefined, 0, () => {
      f.update(view, now, prev, 'primary', ratio, 1)
      ghost.update(view, 72)
    })
    const item = f.peers.get('second')
    const out = {
      id,
      displays: view.world.children.filter((x) => x.name === 'shared aircraft').length,
      peers: f.peers.size,
      origin: source.world.origin.x,
      removed,
      markerRetirements,
      ghost: { x: ghost.marker.position.x, z: ghost.marker.position.z, label: ghost.label.visible },
      image: g.canvas.toDataURL('image/png').split(',')[1],
      losses,
    }
    if (item) {
      watch(item)
      const { x, y, z } = item.root.position
      out.pose = {
        x,
        altitude: y - bodyDatum('glider', 0, -item.body.rotation.z, flight.agl),
        z,
        heading: Math.atan2(Math.sin(-item.body.rotation.y), Math.cos(-item.body.rotation.y)),
        bank: -item.body.rotation.z,
        worldX: x + view.world.position.x + source.world.origin.x,
        far: item.far.visible,
        close: item.craft?.body.visible ?? false,
        label: item.marker.visible,
      }
    }
    return out
  }
  window.lab = {
    step,
    async dispose() {
      ghost.dispose()
      f.dispose()
      view.release()
      source.release()
      await g.dispose()
    },
  }
  return { backend: g.backend, profile }
}
