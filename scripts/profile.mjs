import { run, evidence, out } from './runner.mjs'
import { PNG } from 'pngjs'
import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
function reference(image) {
  const { width, height, data } = PNG.sync.read(image)
  const pixels = []
  for (let j = 0; j < 12; j++)
    for (let i = 0; i < 20; i++) {
      const r = [0, 0, 0]
      let count = 0
      for (let y = Math.floor((height * j) / 12); y < Math.floor((height * (j + 1)) / 12); y += 2) {
        for (let x = Math.floor((width * i) / 20); x < Math.floor((width * (i + 1)) / 20); x += 2) {
          for (let k = 0; k < 3; k++) r[k] += data[4 * (y * width + x) + k]
          count++
        }
      }
      pixels.push(...r.map((v) => Math.round(v / count)))
    }
  return pixels
}
const percentile = (values, q) =>
  Number(values.toSorted((a, b) => a - b)[Math.ceil(q * values.length) - 1].toFixed(2))
await run(async (browser, origin) => {
  const page = await browser.newPage({ viewport: { width: 760, height: 480 }, reducedMotion: 'reduce' })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.setDefaultTimeout(60000)
  await page.goto(origin + '/?backend=webgl2')
  await page.waitForFunction(() => !!window.flightProbe)
  const execute = (command) =>
    page.evaluate(async (command) => {
      const api = window.astra,
        r = await api.execute({ v: 1, seq: api.describe().next, command })
      if (!r.ok) throw Error(r.error.detail)
      return r.value
    }, command)
  const info = await execute({ type: 'clock', manual: true })
  assert.equal(info.backend, 'webgl2')
  const act = async (action) => {
    const scope = (await page.locator('dialog[open]').count()) ? 'dialog[open] ' : ''
    await page
      .locator(scope + '[data-action="' + action + '"]:visible')
      .first()
      .click()
  }
  const results = []
  const adapter = await page.evaluate(() => {
    const gl = document.querySelector('#sky').getContext('webgl2')
    return gl.getParameter(
      gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER,
    )
  })
  let referenceResult
  for (const name of ['economy', 'balanced', 'enhanced', 'extreme']) {
    await act('settings')
    await page.selectOption('#profile', name)
    await act('saveSettings')
    await execute({ type: 'reset' })
    await execute({ type: 'start' })
    const frames = await page.evaluate(async () => {
      const values = [],
        api = window.astra,
        canvas = document.querySelector('#sky')
      const gl = canvas.getContext('webgl2'),
        pixel = new Uint8Array(4)
      for (let i = 0; i < 10; i++) {
        const t = performance.now()
        const result = await api.execute({
          v: 1,
          seq: api.describe().next,
          command: { type: 'advance', ticks: 12 },
        })
        if (!result.ok) throw new Error(result.error.detail)
        // Fence prior rendering in this context. This is *not* an isolated GPU timer.
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
        if (i > 1) values.push(performance.now() - t)
      }
      return { values, width: canvas.width, height: canvas.height }
    })
    const s = await execute({ type: 'telemetry' })
    assert.equal(s.state.tick, 120)
    if (!referenceResult) referenceResult = s.state
    assert.deepEqual(s.state, referenceResult)
    const r = {
      name,
      framebuffer: [frames.width, frames.height],
      n: frames.values.length,
      p50ms: percentile(frames.values, 0.5),
      p95ms: percentile(frames.values, 0.95),
      tick: s.state.tick,
    }
    console.log(r)
    results.push(r)
    if (name === 'balanced') {
      const image = await page.screenshot({ path: out + '/profile.png' })
      const pixels = reference(image),
        path = 'test/visual-reference.json'
      if (process.argv.includes('--record')) writeFileSync(path, JSON.stringify(pixels) + '\n')
      const original = JSON.parse(readFileSync(path, 'utf8'))
      assert.equal(pixels.length, original.length)
      const mae = pixels.reduce((sum, n, i) => sum + Math.abs(n - original[i]), 0) / pixels.length
      r.visualMeanError = Number(mae.toFixed(2))
      assert.ok(mae < 12, 'Seeded scene diverged from the approved reference: ' + mae)
    }
  }
  assert.ok(results[0].framebuffer[0] < results[3].framebuffer[0])
  assert.deepEqual(errors, [])
  evidence('profiles', {
    browser: browser.version(),
    backend: 'webgl2',
    adapter,
    method:
      '760×480 CSS px, 2 warm-ups, then 8 manual calls of 12 ticks each, with canvas render and forced single-pixel read. Includes JS, command handling, rendering, HUD and synchronization. CPU software adapter; not display FPS or hardware timing.',
    visual:
      '20x12 mean RGB blocks from a deterministic balanced cockpit-exterior screenshot; mean absolute tolerance <12/255.',
    simulationEqual: true,
    results,
  })
})
