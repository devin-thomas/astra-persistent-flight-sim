// The actual Showcases button and panel. No test routes or scripted flight
// commands: telemetry is read-only. The desktop checks let the pilot land.
import { run, out, evidence } from '../runner.mjs'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
const folder = out + '/realism/wet-guest'
mkdirSync(folder, { recursive: true })
const receipts = []
await run(async (browser, origin) => {
  for (const [id, width, height, inset, profile, reduce, full] of [
    ['small', 320, 568, 0, 'economy', true, false],
    ['notch', 874, 292, 54, 'balanced', false, false],
    ['portrait', 402, 722, 0, 'balanced', false, false],
    ['desktop', 960, 540, 0, 'balanced', false, true],
  ]) {
    for (const api of ['webgl2', 'webgpu']) {
      if (process.argv.includes('--quick') && (api !== 'webgl2' || full)) continue
      if (process.argv.includes('--full-only') && !full) continue
      const n = id + '-' + api
      console.log(n, 'starting')
      const page = await browser.newPage({
        viewport: { width, height },
        isMobile: !full,
        hasTouch: !full,
        reducedMotion: reduce ? 'reduce' : 'no-preference',
      })
      page.setDefaultTimeout(60000)
      const blocked = [],
        errors = [],
        actions = []
      page.on('pageerror', (e) => {
        console.error(e.message)
        errors.push(e.message)
      })
      page.on('console', (m) => {
        if (m.type() === 'error') {
          console.error(m.text().slice(0, 200))
          errors.push(m.text().slice(0, 200))
        }
      })
      await page.route('**/*', (r) => {
        if (new URL(r.request().url()).origin === origin) return r.continue()
        blocked.push('external')
        return r.abort()
      })
      const shot = async (name) => page.screenshot({ path: folder + '/' + n + '-' + name + '.png' })
      const tap = async (action, scope = '#panel') => {
        const target = page.locator(scope + ' [data-action="' + action + '"]:visible').first()
        await target.scrollIntoViewIfNeeded()
        const b = await target.boundingBox()
        assert.ok(b && b.width > 0 && b.height > 0, action + ' missing')
        const visible = await target.evaluate((el) => {
          const b = el.getBoundingClientRect()
          const hit = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)
          return el.contains(hit)
        })
        actions.push({ action, width: Math.round(b.width), height: Math.round(b.height) })
        if (!visible || b.x < -0.5 || b.x + b.width > width + 0.5) await shot('unreachable-' + action)
        assert.ok(visible, action + ' intercepted')
        assert.ok(b.x >= -0.5 && b.x + b.width <= width + 0.5, action + ' overflows')
        if (!full && ['showers', 'spray', 'puddles', 'beads', 'agent:wet'].includes(action))
          assert.ok(b.width >= 44 && b.height >= 44, action + ' target ' + JSON.stringify(b))
        if (full) await target.click()
        else await target.tap()
      }
      const telemetry = () =>
        page.evaluate(async () => {
          const a = window.astra
          const r = await a.execute({ v: 1, seq: a.describe().next, command: { type: 'telemetry' } })
          if (!r.ok) throw Error(r.error.detail)
          return r.value
        })
      try {
        await page.goto(origin + '/?traffic=test&backend=' + api)
        await page.waitForFunction(() => !!window.flightProbe)
        if (inset)
          await page.addStyleTag({
            content:
              'body.touch-on {--flight-edge-start: ' + inset + 'px; --flight-edge-end: ' + inset + 'px;}',
          })
        await tap('settings', '#deck')
        await page.selectOption('#profile', profile)
        await tap('saveSettings')
        await page.evaluate(() => {
          window.wetEvents = []
          window.astra.subscribe((e) => {
            if (e.type === 'telemetry') {
              window.wetState = e.data
              if (e.data.state.phase === 'air') window.lifted = true
            } else if (e.type === 'complete' || e.type === 'error' || e.type === 'takeover')
              window.wetEvents.push(e)
          })
        })
        await tap('shows', '#deck')
        // The dialog can exist before the compositor has painted its
        // backdrop. Capture the visible CTA, not the transition from
        // the settings sheet. Do not advance the sim or relax timeouts.
        await page.locator('#panel [data-action="agent:wet"]:visible').waitFor()
        await page.evaluate(async () => {
          await document.fonts.ready
          await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)))
        })
        console.log(n, 'showcase visible')
        await shot('menu')
        await tap('agent:wet')
        await page.waitForFunction(() => window.wetState?.state.tick >= 32)
        const initial = await telemetry()
        assert.equal(initial.backend, api)
        assert.equal(initial.camera, 'orbit')
        assert.equal(initial.mode, 'recorded')
        assert.equal(initial.setup.aircraft.id, 'prop')
        assert.deepEqual(
          initial.experiments.map((e) => e.id),
          ['pilot', 'living'],
        )
        assert.equal(initial.experiments[1].value, 0.2)
        await shot('rolling')
        console.log(n, 'rolling', initial.state.tick)
        let completion = null
        if (full) {
          await page.waitForFunction(
            () => window.wetState.state.tick >= 1080 || window.wetState.state.phase === 'crashed',
            null,
            { timeout: 180000 },
          )
          await shot('rotation')
          await page.waitForFunction(
            () =>
              window.wetEvents.some((e) => e.type === 'complete') ||
              window.wetState.state.phase === 'crashed',
            null,
            { timeout: 600000 },
          )
          const finish = await telemetry()
          completion = {
            tick: finish.state.tick,
            phase: finish.state.phase,
            result: finish.result,
            paused: finish.state.paused,
            lifted: await page.evaluate(() => window.lifted),
          }
          console.log(n, completion)
          assert.equal(completion.tick, 7080)
          assert.equal(completion.phase, 'ground')
          assert.equal(completion.result?.activity, 'landing')
          assert.equal(completion.result.tick, 5016)
          assert.ok(completion.paused && completion.lifted)
          await shot('stopped')
        } else {
          await tap('menu', '#hud')
          await tap('flight')
          await tap('studio:living')
          await shot('studies')
          await page.getByRole('button', { name: 'Clear simulated showers' }).waitFor()
          if (reduce || profile === 'economy')
            assert.equal(await page.locator('#panel [data-action="spray"]').count(), 0)
          else {
            await page.getByRole('button', { name: 'Hide wheel spray' }).waitFor()
            await tap('spray')
            await page.getByRole('button', { name: 'Show wheel spray' }).waitFor()
          }
          await tap('puddles')
          await tap('beads')
          await tap('showers')
          assert.equal(
            await page
              .locator(
                '#panel [data-action="beads"],#panel [data-action="spray"],#panel [data-action="puddles"]',
              )
              .count(),
            0,
          )
          await tap('continue')
          await page.locator('#brake').tap()
          await page.waitForFunction(() => window.wetEvents.filter((e) => e.type === 'takeover').length > 1)
        }
        assert.deepEqual(errors, [])
        assert.deepEqual(blocked, [])
        receipts.push({ id, api, width, height, inset, profile, reduce, actions, completion })
        evidence('realism/wet-guest/results', { receipts })
        console.log(n, 'ok')
      } catch (e) {
        await shot('failure')
        console.log(actions)
        throw e
      } finally {
        await page.close()
      }
    }
  }
})
