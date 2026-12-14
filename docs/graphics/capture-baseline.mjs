// Standalone review aid. Never imported by the game. Run from repository root after a local build.
// Produces only ungraded simulator frames (no DOM overlays) and local JSON in .test-output/.
import { run, out } from '../../scripts/runner.mjs'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'

await run(async (browser, origin) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' })
  const errors = [], shots = [], blocked = []
  page.on('pageerror', e => errors.push(e.message))
  await page.route('**/*', route => {
    if (new URL(route.request().url()).origin === origin) return route.continue()
    blocked.push('external request')
    return route.abort()
  })
  await page.goto(origin + '/?backend=webgl2&traffic=test')
  await page.waitForFunction(() => !!window.astra)
  const info = await page.evaluate(() => window.astra.describe())
  async function call(command) {
    const r = await page.evaluate(command => {
      const api = window.astra
      return api.execute({ v: 1, seq: api.describe().next, command })
    }, command)
    if (!r.ok) throw Error(r.error.detail)
    return r.value
  }
  const orbit = (azimuth, elevation, distance, fov) =>
    call({ type: 'camera', mode: 'orbit', pose: { azimuth, elevation, distance, fov } })
  async function still(id, tick) {
    const t = await call({ type: 'telemetry' })
    const { image } = await call({ type: 'capture' })
    const png = Buffer.from(image.split(',')[1], 'base64')
    assert.equal(t.backend, 'webgl2')
    assert.equal(t.state.tick, tick)
    assert.equal(png.readUInt32BE(16), 1280)
    assert.equal(png.readUInt32BE(20), 720)
    writeFileSync(out + '/realism-' + id + '.png', png)
    shots.push({ id, tick, agl: t.state.agl, phase: t.state.phase, backend: t.backend,
      sha256: createHash('sha256').update(png).digest('hex') })
  }
  await call({ type: 'clock', manual: true })
  const action = async name => {
    const scope = await page.locator('dialog[open]').count() ? 'dialog[open] ' : ''
    await page.locator(scope + '[data-action="' + name + '"]:visible').first().click()
  }
  await action('settings')
  await page.selectOption('#profile', 'balanced')
  await action('saveSettings')
  const setup = { aircraft: info.aircraft.prop, world: info.worlds.sound, start: 'runway', activity: 'landing' }
  const start = async setup => { await call({ type: 'load', setup }); await call({ type: 'start' }) }
  await start(setup)
  await orbit(1.57, -0.06, 8, 27)
  await still('park', 0)
  await call({ type: 'camera', mode: 'cockpit' })
  await still('seat', 0)
  await orbit(1.12, 0.076, 10, 37)
  await call({ type: 'controls', value: { throttle: 1, pitch: 0.75 } })
  await call({ type: 'advance', ticks: 1854 })
  await still('before', 1854)
  await call({ type: 'advance', ticks: 1 })
  await still('after', 1855)
  for (const x of [479, 481]) {
    await start({ ...setup, start: 'air', activity: 'free', departure: { start: 'air', x, y: 700, z: 0, heading: 0 } })
    await orbit(-1.58, 0.63, 28, 45)
    await still('east' + x, 0)
  }
  for (const id of ['jet', 'halo']) {
    await start({ ...setup, aircraft: info.aircraft[id] })
    await orbit(0.75, 0.18, 11, 51)
    await still(id, 0)
  }
  assert.deepEqual(errors, [])
  assert.deepEqual(blocked, [])
  const report = { browser: browser.version(), seed: setup.world.seed, profile: 'balanced', shots }
  writeFileSync(out + '/realism-stills.json', JSON.stringify(report, null, 2) + '\n')
  console.log(report)
})
