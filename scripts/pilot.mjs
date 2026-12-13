import { run, evidence, out } from './runner.mjs'
import { writeFileSync } from 'node:fs'
import { PNG } from 'pngjs'
import assert from 'node:assert/strict'
await run(async (browser, origin) => {
  const page = await browser.newPage({ viewport: { width: 780, height: 480 }, reducedMotion: 'reduce' })
  page.setDefaultTimeout(60000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(origin + '/?backend=webgl2&safe=1')
  await page.waitForFunction(() => !!window.flightProbe)
  const schema = await (await page.request.get(origin + '/api/flight?op=schema')).json()
  assert.equal(schema.envelope.type, 'object')
  const report = await page.evaluate(async () => {
    const api = window.astra
    const catalog = api.describe(),
      events = []
    const off = api.subscribe((event) => events.push(event.type))
    const send = async (command) => {
      const result = await api.execute({ v: 1, seq: api.describe().next, command })
      if (!result.ok) throw new Error(result.error.code + ': ' + result.error.detail)
      return result.value
    }
    const invalid = await api.execute({ v: 1, seq: 1, command: { type: 'controls', value: { pitch: 5 } } })
    const invalidField = await api.execute({
      v: 1,
      seq: 1,
      command: { type: 'reset', url: 'not a valid option' },
    })
    await send({ type: 'clock', manual: true })
    await send({ type: 'world', world: catalog.worlds.dream })
    await send({ type: 'aircraft', aircraft: catalog.aircraft.halo })
    const tune = await send({ type: 'experiment', id: 'anatomy', enabled: true, value: 1.65 })
    await send({ type: 'experiment', id: 'pilot', enabled: true })
    const trace = []
    for (const action of catalog.examples.hop) {
      const observation = await send(action)
      if (action.type === 'advance') {
        trace.push({
          tick: observation.state.tick,
          phase: observation.state.phase,
          agl: observation.state.agl,
          speed: observation.state.speed,
        })
        if (trace.length === 1) window.picture = (await send({ type: 'capture' })).image
      }
    }
    const first = await send({ type: 'telemetry' })
    const tape = await send({ type: 'replay', operation: 'read' })
    await send({ type: 'replay', operation: 'play' })
    const rerun = await send({ type: 'advance', ticks: tape.duration })
    const track = await send({
      type: 'track',
      sequence: {
        v: 1,
        frames: [
          { t: 0, elevation: 0.3, azimuth: 0.5, distance: 20, fov: 52 },
          { t: 5, elevation: 0.1, azimuth: 2, distance: 14, fov: 40 },
        ],
      },
    })
    const old = await api.execute({ v: 1, seq: 1, command: { type: 'recover' } })
    await send({ type: 'reset' })
    const long = api.execute({ v: 1, seq: api.describe().next, command: { type: 'advance', ticks: 2000000 } })
    await send({ type: 'cancel' })
    const cancelled = await long
    off()
    return {
      invalid,
      invalidField,
      old,
      cancelled,
      trace,
      result: first.result,
      identical: JSON.stringify(first.state) === JSON.stringify(rerun.state),
      inputs: tape.inputs.length,
      events: [...new Set(events)],
      world: tune.setup.world.kind,
      aircraft: tune.setup.aircraft.id,
      experiment: tune.experiments[0],
      camera: track.camera,
    }
  })
  assert.equal(report.invalid.error.code, 'INVALID')
  assert.equal(report.invalidField.error.code, 'INVALID')
  assert.equal(report.cancelled.error.code, 'CANCELLED')
  assert.equal(report.old.error.code, 'SEQUENCE')
  assert.equal(report.trace[0].phase, 'air')
  assert.ok(report.trace[0].agl > 50)
  assert.equal(report.trace[2].speed, 0)
  assert.equal(report.result.activity, 'landing')
  assert.ok(report.result.value < 5)
  assert.equal(report.identical, true)
  assert.equal(report.experiment.value, 1.65)
  assert.equal(report.camera, 'director')
  assert.equal(report.world, 'dream')
  assert.equal(report.aircraft, 'halo')
  assert.ok(report.events.includes('telemetry'))
  const raw = Buffer.from((await page.evaluate(() => window.picture)).split(',')[1], 'base64')
  const image = PNG.sync.read(raw)
  assert.ok(new Set(image.data).size > 70)
  writeFileSync(out + '/pilot.png', raw)
  assert.deepEqual(errors, [])
  evidence('pilot', {
    browser: browser.version(),
    backend: 'webgl2',
    uiClicks: 0,
    ...report,
    capture: { width: image.width, height: image.height },
  })
})
