import { run, out } from '../runner.mjs'
import { routes, inputs } from './routes.mjs'
import { build } from 'vite'
import { digest } from './harness.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
import { Flight, original } from '../../src/engine/game.ts'
import assert from 'node:assert/strict'
const arg = (k, v) => process.argv.find((x) => x.startsWith('--' + k + '='))?.slice(k.length + 3) ?? v
const canon = {}
for (const [activity, tape] of Object.entries(routes)) {
  const flight = new Flight({ ...original, activity, start: activity === 'landing' ? 'runway' : 'air' })
  const trace = []
  for (const segment of tape) {
    const { value, ticks } = inputs(segment)
    flight.apply({ type: 'controls', value })
    for (let k = 0; k < ticks; k++) flight.advance()
    trace.push({
      hash: digest(flight.state),
      flight: flight.state.tick,
      index: flight.activity.index,
      sites: flight.activity.visited.size,
    })
  }
  assert.equal(flight.activity.result?.activity, activity)
  if (activity === 'race') assert.equal(flight.activity.index, 6)
  if (activity === 'explore') assert.equal(flight.activity.visited.size, 3)
  if (activity === 'landing') {
    assert.equal(flight.state.touchdown.tick, 4651)
    assert.equal(flight.state.touchdown.sink, 3.0142704894446593)
  }
  canon[activity] = { trace, result: flight.activity.result }
  console.log(activity, flight.activity.result.tick, flight.activity.result.value)
  flight.release()
}
if (process.argv.includes('--dry')) process.exit(0)
const root = out + '/realism/player'
mkdirSync(root, { recursive: true })
const built = await build({
  configFile: false,
  publicDir: false,
  build: {
    write: false,
    lib: { entry: 'scripts/realism/route-oracle.mjs', formats: ['iife'], name: 'AstraOracle' },
  },
})
const oracleCode = built[0].output.find((x) => x.type === 'chunk' && x.isEntry).code
await run(async (browser, origin) => {
  for (const backend of arg('backend', 'webgl2,webgpu').split(','))
    for (const [width, height, dpr, touch] of [
      [390, 844, 1, true],
      [844, 390, 1, true],
      [760, 480, 1, false],
      [1280, 720, 1, false],
      [390, 844, 2, true],
      [844, 390, 2, true],
    ]) {
      const label = [backend, width, height, dpr].join('-')
      if (!new RegExp(arg('only', '.')).test(label)) continue
      const path = root + '/' + label
      const errors = [],
        external = [],
        started = performance.now()
      const page = await browser.newPage({
        viewport: { width, height },
        deviceScaleFactor: dpr,
        hasTouch: touch,
        isMobile: touch,
        reducedMotion: 'reduce',
      })
      page.setDefaultTimeout(120000)
      page.on('pageerror', (x) => errors.push(x.message))
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text().slice(0, 160))
      })
      await page.route('**/*', (r) => {
        if (new URL(r.request().url()).origin === origin) return r.continue()
        external.push(new URL(r.request().url()).host)
        return r.abort()
      })
      await page.addInitScript({ content: oracleCode })
      await page.goto(origin + '/?traffic=test&backend=' + backend)
      await page.waitForFunction(() => !!window.flightProbe)
      const start = performance.now() - started
      const dispatch = (c) =>
        page.evaluate(async (c) => {
          const api = window.astra,
            a = await api.execute({ v: 1, seq: api.describe().next, command: c })
          if (!a.ok) throw Error(a.error.detail)
          return a.value
        }, c)
      const oracle = await page.evaluate(() => window.flightOracle())
      const first = await dispatch({ type: 'clock', manual: true })
      assert.equal(first.backend, backend)
      const report = {
        label,
        width,
        height,
        dpr,
        touch,
        backend,
        start,
        results: {},
        browser: browser.version(),
      }
      const launch = async (activity) => {
        await dispatch({
          type: 'load',
          setup: { ...first.setup, activity, start: activity === 'landing' ? 'runway' : 'air' },
        })
        await dispatch({ type: 'start' })
        await dispatch({ type: 'camera', mode: 'chase' })
      }
      for (const [activity, tape] of Object.entries(routes)) {
        await launch(activity)
        const trace = []
        let row
        for (const [n, segment] of tape.entries()) {
          const { ticks, value } = inputs(segment)
          await dispatch({ type: 'controls', value })
          row = await dispatch({ type: 'advance', ticks })
          const hash = digest(row.state)
          assert.equal(row.backend, backend)
          assert.equal(row.state.tick, canon[activity].trace[n].flight)
          assert.equal(
            hash,
            digest(oracle[activity].trace[n]),
            activity + ' step ' + n + ' ' + row.state.tick,
          )
          const shot =
            n === tape.length - 1 ||
            (activity === 'race' && [0, 3, 7].includes(n)) ||
            (activity === 'landing' && n === 0)
          if (shot) await page.screenshot({ path: path + '-' + activity + '-' + n + '.png' })
          trace.push({ hash, tick: row.state.tick, target: row.target })
        }
        assert.deepEqual(row.result, oracle[activity].result)
        assert.equal(row.result.tick, canon[activity].result.tick)
        assert.equal(row.result.unit, canon[activity].result.unit)
        assert.ok(Math.abs(row.result.value - canon[activity].result.value) < 1e-11)
        report.results[activity] = { trace, result: row.result }
        console.log(label, activity, row.result.tick)
        assert.ok(await page.evaluate(() => document.body.scrollWidth <= innerWidth))
      }
      await launch('navigation')
      await dispatch({ type: 'controls', value: { roll: -0.18 } })
      await page.evaluate(() => {
        window.takeovers = []
        window.astra.subscribe((e) => {
          if (e.type === 'takeover') window.takeovers.push({ tick: e.tick, now: performance.now() })
        })
        window.inputStart = performance.now()
      })
      let release
      if (touch) {
        const cdp = await page.context().newCDPSession(page)
        const b = await page.locator('#stick').boundingBox()
        assert.ok(b)
        const tap = (type, x, y) =>
          cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
        await tap('touchStart', b.x + b.width * 0.5, b.y + b.height * 0.5)
        await tap('touchMove', b.x + b.width * 0.86, b.y + b.height * 0.52)
        release = () => tap('touchEnd')
      } else {
        await page.keyboard.down('ArrowRight')
        release = () => page.keyboard.up('ArrowRight')
      }
      await page.waitForFunction(
        () => window.takeovers.length > 0 && document.querySelector('#heading').textContent !== '000°',
      )
      await release()
      const observed = await dispatch({ type: 'telemetry' })
      report.input = await page.evaluate(() => {
        const sky = document.querySelector('#sky')
        return {
          held: true,
          heading: document.querySelector('#heading').textContent,
          takeovers: window.takeovers,
          wallToEvent: window.takeovers[0].now - window.inputStart,
          canvas: [sky.width, sky.height],
          hud: document.querySelector('#hud').hidden,
          overflow: document.body.scrollWidth - innerWidth,
        }
      })
      assert.ok(observed.state.tick > 0)
      assert.ok(!report.input.hud)
      assert.ok(report.input.overflow <= 0)
      await page.screenshot({ path: path + '-hold.png' })
      await page.close()
      assert.deepEqual(errors, [])
      assert.deepEqual(external, [])
      writeFileSync(path + '.json', JSON.stringify({ ...report, errors, external }, null, 2) + '\n')
    }
})
