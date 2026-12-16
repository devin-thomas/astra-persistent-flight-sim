// Render a wet ground roll using only the public flight commands and the
// actual Living Earth controls. No injected state or production test hook.
import { run, out } from '../runner.mjs'
import { open, digest } from './harness.mjs'
import { viewport, pose as camera } from './shots.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
import { PNG } from 'pngjs'
import assert from 'node:assert/strict'
const destination = out + '/realism/wet-takeoff'
mkdirSync(destination, { recursive: true })
const quick = process.argv.includes('--quick')
const cases = [
  ['prop', 'sound', 1170, [1.03, 0.086, 12.5, 35]],
  ['jet', 'earth', 1050, [1.27, 0.084, 18, 34]],
  ['halo', 'dream', 440, [1.04, 0.085, 15, 33]],
  ['glider', 'sound', 1790, [1.05, 0.07, 14, 32]],
]
const receipts = []
await run(async (browser, origin) => {
  for (const api of ['webgl2', 'webgpu']) {
    const { page, load, close, call, info, adapter, configure } = await open(
      browser,
      origin,
      api,
      viewport,
      'balanced',
      (p) => p.emulateMedia({ reducedMotion: 'no-preference' }),
    )
    const click = async (name) => {
      const scope = (await page.locator('dialog[open]').count()) ? 'dialog[open] ' : ''
      await page
        .locator(scope + '[data-action="' + name + '"]:visible')
        .first()
        .click()
    }
    const toggle = async (...buttons) => {
      await click('studio:living')
      for (const b of buttons) await click(b)
      await click('continue')
    }
    for (const [aircraft, world, tick, pose] of cases) {
      if (quick && aircraft !== 'prop') continue
      const shot = { world, aircraft, pose, start: 'runway', effects: { living: 0.54 } }
      const setup = await load(shot)
      const result = {
        api,
        adapter,
        aircraft,
        world,
        tick,
        pose,
        input: digest({ setup, shot, action: info.examples.hop[3] }),
        takes: [],
      }
      const capture = async (name) => {
        const { image, work } = await page.evaluate(async () => {
          await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
          const count = window.countWork()
          const { image } = await window.commandFlight({ type: 'capture' })
          const { calls, triangles, passes } = count
          return { image, work: { calls, triangles, passes } }
        })
        const { state, camera, backend } = await call({ type: 'telemetry' })
        const png = Buffer.from(image.split(',')[1], 'base64')
        assert.equal(api, backend)
        writeFileSync(destination + '/' + [api, aircraft, name].join('-') + '.png', png)
        const decoded = PNG.sync.read(png)
        const row = {
          name,
          tick: state.tick,
          state: digest(state),
          speed: state.speed,
          phase: state.phase,
          camera,
          width: decoded.width,
          height: decoded.height,
          rgb: digest(decoded.data),
          work,
        }
        console.log(api, aircraft, name, row.tick, row.phase, row.work, row.rgb.slice(0, 8))
        result.takes.push(row)
        return { row, data: decoded.data }
      }
      await toggle('showers')
      if (aircraft === 'prop') {
        const parked = await capture('parked')
        await toggle('spray')
        const still = await capture('parked-on')
        assert.equal(parked.row.rgb, still.row.rgb)
        assert.deepEqual(parked.row.work, still.row.work)
        await toggle('spray')
      }
      await call(info.examples.hop[3])
      await call({ type: 'advance', ticks: tick })
      const wet = await capture('wet')
      assert.equal(wet.row.phase, 'ground')
      assert.equal(wet.row.tick, tick)
      const tape = digest(await call({ type: 'replay', operation: 'read' }))
      await toggle('spray')
      const wake = await capture('wake')
      assert.equal(wet.row.state, wake.row.state)
      assert.equal(wake.row.work.passes, wet.row.work.passes)
      assert.equal(wake.row.work.calls, wet.row.work.calls + 1)
      const added = wake.row.work.triangles - wet.row.work.triangles
      assert.ok(added >= 46 && added <= 184 && added % 46 === 0)
      result.activeWheels = added / 46
      let changed = 0
      for (let i = 0; i < wet.data.length; i += 4) {
        const delta =
          Math.abs(wet.data[i] - wake.data[i]) +
          Math.abs(wet.data[i + 1] - wake.data[i + 1]) +
          Math.abs(wet.data[i + 2] - wake.data[i + 2])
        if (delta >= 9) changed++
      }
      result.changed = changed
      console.log(api, aircraft, 'spray changed', changed, 'pixels')
      assert.ok(changed > 50)
      await toggle('puddles', 'beads')
      const combined = await capture('combined')
      assert.equal(wet.row.state, combined.row.state)
      assert.equal(combined.row.work.passes, wet.row.work.passes + 1)
      const repeat = await capture('repeated')
      assert.equal(repeat.row.rgb, combined.row.rgb)
      assert.deepEqual(repeat.row.work, combined.row.work)
      await toggle('puddles', 'beads', 'spray')
      const restored = await capture('restored')
      assert.equal(wet.row.rgb, restored.row.rgb)
      assert.deepEqual(wet.row.work, restored.row.work)
      assert.equal(tape, digest(await call({ type: 'replay', operation: 'read' })))
      if (aircraft === 'prop') {
        await call({ type: 'camera', mode: 'cockpit' })
        const inside = await capture('seat')
        await toggle('spray', 'puddles', 'beads')
        const covered = await capture('seat-on')
        assert.equal(inside.row.rgb, covered.row.rgb)
        assert.deepEqual(inside.row.work, covered.row.work)
        await call({ type: 'camera', mode: 'orbit', pose: camera(pose) })
        await call({ type: 'advance', ticks: 620 })
        const up = await capture('aloft-on')
        assert.equal(up.row.phase, 'air')
        await toggle('spray')
        const clear = await capture('aloft')
        assert.equal(up.row.rgb, clear.row.rgb)
        assert.deepEqual(up.row.work, clear.row.work)
        await configure('economy')
        await click('studio:living')
        assert.equal(await page.locator('[data-action="spray"]').count(), 0)
        await page.getByText('Wheel spray needs Balanced', { exact: false }).waitFor()
        await click('continue')
        await configure('balanced')
        await call({ type: 'replay', operation: 'play' })
        await click('studio:living')
        assert.equal(
          await page
            .locator(
              '[data-action="showers"],[data-action="puddles"],[data-action="beads"],[data-action="spray"]',
            )
            .count(),
          0,
        )
        await click('continue')
        await call({ type: 'advance', ticks: tick })
        const playback = await capture('playback')
        assert.equal(playback.row.state, wet.row.state)
      }
      const pair = receipts.find((r) => r.aircraft === aircraft)
      if (pair) {
        assert.equal(pair.input, result.input)
        for (const [n, r] of pair.takes.entries())
          for (const key of ['name', 'state', 'camera', 'width', 'height', 'tick'])
            assert.equal(r[key], result.takes[n][key])
      }
      receipts.push(result)
      writeFileSync(destination + '/evidence.json', JSON.stringify(receipts, null, 2) + '\n')
    }
    await close()
  }
})
