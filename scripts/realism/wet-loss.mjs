// Break the renderer while the low mirror, glass and wheel particles are
// resident. The only instrumentation is local to a fresh Playwright page.
// Restore into the ordinary low-cost flight, never a hidden lab scene.
import { run, evidence } from '../runner.mjs'
import { open, digest } from './harness.mjs'
import assert from 'node:assert/strict'
const rows = []
await run(async (browser, origin) => {
  for (const backend of ['webgl2', 'webgpu']) {
    const { page, call, info, load, close } = await open(
      browser,
      origin,
      backend,
      { width: 760, height: 480 },
      'balanced',
      async (p) => {
        await p.emulateMedia({ reducedMotion: 'no-preference' })
        await p.addInitScript(() => {
          if (!window.GPUAdapter) return
          const native = GPUAdapter.prototype.requestDevice
          GPUAdapter.prototype.requestDevice = async function (...args) {
            const device = await native.apply(this, args)
            window.wetDevice = device
            return device
          }
        })
      },
    )
    const tap = async (key) => {
      const base = (await page.locator('dialog[open]').count()) ? 'dialog[open] ' : ''
      await page
        .locator(base + '[data-action="' + key + '"]:visible')
        .first()
        .click()
    }
    await load({
      world: 'sound',
      aircraft: 'prop',
      start: 'runway',
      pose: [1.03, 0.086, 12.5, 35],
      effects: { living: 0.2 },
    })
    for (const action of ['studio:living', 'showers', 'puddles', 'beads', 'spray', 'continue'])
      await tap(action)
    await call(info.examples.hop[3])
    const before = await call({ type: 'advance', ticks: 1170 })
    const tape = digest(await call({ type: 'replay', operation: 'read' }))
    assert.equal(before.backend, backend)
    assert.equal(before.state.tick, 1170)
    const passes = await page.evaluate(async () => {
      await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)))
      const counts = window.countWork()
      await window.commandFlight({ type: 'capture' })
      return counts.passes
    })
    assert.ok(passes >= 2)
    await page.evaluate((api) => {
      const current = document.querySelector('#sky')
      window.previousSky = current
      if (api === 'webgpu') window.wetDevice.destroy()
      else current.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()
    }, backend)
    await page.waitForFunction(
      () => document.querySelector('#sky') && document.querySelector('#sky') !== window.previousSky,
      null,
      { timeout: 120000 },
    )
    const recovered = await call({ type: 'telemetry' })
    assert.equal(recovered.backend, 'webgl2')
    assert.deepEqual(recovered.state, before.state)
    assert.equal(tape, digest(await call({ type: 'replay', operation: 'read' })))
    const probe = await page.evaluate(() => window.flightProbe())
    assert.equal(probe.backend, 'webgl2')
    assert.ok(probe.frame.colors > 10)
    assert.equal(await page.locator('#sky').count(), 1)
    await tap('studio:living')
    await page.getByRole('button', { name: 'Reflect aircraft on runway' }).waitFor()
    await page.getByRole('button', { name: 'Bead water on canopy' }).waitFor()
    assert.equal(await page.locator('#panel [data-action="spray"]').count(), 0)
    await tap('showers')
    await tap('continue')
    const resumed = await call({ type: 'advance', ticks: 10 })
    assert.equal(resumed.state.tick, 1180)
    assert.equal(resumed.backend, 'webgl2')
    await close()
    rows.push({
      backend,
      restored: probe.backend,
      tick: recovered.state.tick,
      continued: resumed.state.tick,
      colors: probe.frame.colors,
      passes,
      state: digest(recovered.state),
      tape,
    })
    console.log(
      backend,
      'recovered on',
      probe.backend,
      'at tick',
      recovered.state.tick,
      'continued to',
      resumed.state.tick,
    )
  }
  assert.equal(rows[0].state, rows[1].state)
  evidence('wet-loss', { rows })
})
