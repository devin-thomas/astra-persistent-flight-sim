import { run, out } from '../runner.mjs'
import { open, digest } from './harness.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { PNG } from 'pngjs'

const path = out + '/realism/showers'
mkdirSync(path, { recursive: true })
const poses = [
  ['sound', 'prop', [1.03, 0.065, 12, 32]],
  ['earth', 'jet', [1.2, 0.07, 18, 31]],
  ['dream', 'halo', [1.25, 0.085, 15, 30]],
  ['sound', 'glider', [1.08, 0.064, 14, 29]],
]
function change(a, b) {
  let count = 0,
    left = a.width,
    right = 0,
    top = a.height,
    bottom = 0,
    total = 0
  for (let i = 0; i < a.data.length; i += 4) {
    const delta = [0, 1, 2].reduce((sum, j) => sum + Math.abs(a.data[i + j] - b.data[i + j]), 0)
    if (delta < 9) continue
    const x = (i / 4) % a.width,
      y = Math.floor(i / 4 / a.width)
    count++
    total += delta
    left = Math.min(x, left)
    right = Math.max(x, right)
    top = Math.min(y, top)
    bottom = Math.max(y, bottom)
  }
  return { count, box: count ? [left, top, right, bottom] : null, total }
}
const rows = []
await run(async (browser, origin) => {
  for (const backend of ['webgl2', 'webgpu']) {
    const { page, call, load, close } = await open(browser, origin, backend)
    console.log('opened', backend)
    const click = async (name) => {
      const root = (await page.locator('dialog[open]').count()) ? 'dialog[open] ' : ''
      await page
        .locator(root + '[data-action="' + name + '"]:visible')
        .first()
        .click({ timeout: 9000 })
    }
    const toggle = async (name) => {
      await click('studio:living')
      await click(name)
      await click('continue')
    }
    for (const [world, aircraft, pose] of poses) {
      if (process.argv.includes('--quick') && aircraft !== 'prop') continue
      const setup = await load({ world, aircraft, pose, start: 'runway', effects: { living: 0.54 } })
      console.log('loaded', aircraft)
      await toggle('showers')
      await call({ type: 'advance', ticks: 820 })
      const frames = {},
        inputs = digest({ setup, pose })
      for (const [name, button] of [
        ['wet'],
        ['mirror', 'puddles'],
        ['both', 'beads'],
        ['beads', 'puddles'],
        ['restored', 'beads'],
      ]) {
        if (button) await toggle(button)
        const { image, work } = await page.evaluate(async () => {
          // An advance and a readback in the same animation frame can share
          // a shadow pass. Cross a full frame boundary for *every* setting.
          // The pilot clock is manual, so the recorded state cannot advance.
          await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
          const counts = window.countWork()
          const { image } = await window.commandFlight({ type: 'capture' })
          const { calls, triangles, passes } = counts
          return { image, work: { calls, triangles, passes } }
        })
        const { state } = await call({ type: 'telemetry' })
        const data = Buffer.from(image.split(',')[1], 'base64')
        writeFileSync(path + '/' + [backend, aircraft, name].join('-') + '.png', data)
        const png = PNG.sync.read(data),
          rgb = digest(png.data)
        frames[name] = {
          png,
          record: {
            name,
            work,
            inputs,
            state: digest(state),
            tick: state.tick,
            rgb,
            width: png.width,
            height: png.height,
            difference: change(frames.wet?.png ?? png, png),
          },
        }
        const row = frames[name].record
        console.log(backend, aircraft, name, row.work, row.tick, row.rgb.slice(0, 8), row.difference)
      }
      const evidence = Object.values(frames).map((f) => f.record)
      rows.push({ backend, aircraft, world, pose, evidence })
      writeFileSync(path + '/evidence.json', JSON.stringify(rows, null, 2) + '\n')
      assert.equal(new Set(evidence.map((f) => f.state)).size, 1)
      console.log('RESTORE', change(frames.wet.png, frames.restored.png))
      assert.equal(frames.wet.record.rgb, frames.restored.record.rgb)
      const rw = frames.wet.record.work
      assert.deepEqual(frames.restored.record.work, rw)
      assert.deepEqual(frames.beads.record.work, rw)
      assert.deepEqual(frames.both.record.work, frames.mirror.record.work)
      assert.equal(frames.mirror.record.work.passes, rw.passes + 1)
      assert(frames.mirror.record.difference.count > 80)
      assert(frames.beads.record.difference.count > 10)
      const a = frames.mirror.record.difference,
        b = frames.beads.record.difference
      assert(a.box[1] > b.box[3], 'the glass and reflection must not overlap')
      assert.equal(
        a.count + b.count,
        frames.both.record.difference.count,
        'combined pass changed unrelated pixels',
      )
      assert.equal(a.total + b.total, frames.both.record.difference.total)
      const opposite = rows.find((r) => r.backend !== backend && r.aircraft === aircraft)
      if (opposite)
        for (const k of ['inputs', 'state', 'tick', 'width', 'height'])
          assert.equal(opposite.evidence[0][k], evidence[0][k])
    }
    await close()
  }
})
