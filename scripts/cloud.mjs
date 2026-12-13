import { run, out, evidence } from './runner.mjs'
import assert from 'node:assert/strict'

await run(async (browser, origin) => {
  const page = await browser.newPage({ viewport: { width: 720, height: 450 } })
  page.on('console', (m) => {
    if (['error', 'warning'].includes(m.type())) console.log(m.type(), m.text().slice(0, 300))
  })
  page.on('pageerror', (e) => console.log(e.message))
  await page.addInitScript(() => {
    if (typeof GPUAdapter === 'undefined') return
    const request = GPUAdapter.prototype.requestDevice
    GPUAdapter.prototype.requestDevice = async function (...args) {
      const device = await request.apply(this, args)
      window.qaGPU = device
      return device
    }
  })
  let deviceLoss = 'not exercised: WebGPU adapter unavailable'
  const records = []
  for (const backend of ['webgpu', 'webgl2']) {
    await page.goto(origin + (backend === 'webgl2' ? '/?backend=webgl2' : '/'))
    await page.waitForFunction(
      () => !!window.flightProbe || !!document.querySelector('main[role="alert"]'),
      undefined,
      { timeout: 18000 },
    )
    const info = await page.evaluate(async () => {
      const r = await window.flightProbe()
      const canvas = document.querySelector('#sky')
      const gl = r.backend === 'webgl2' ? canvas.getContext('webgl2') : null
      const gpu = gl ? null : await navigator.gpu?.requestAdapter()
      return {
        ...r,
        adapter:
          gl?.getParameter(
            gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER,
          ) ?? [gpu?.info.vendor, gpu?.info.architecture, gpu?.info.description].join(' '),
      }
    })
    console.log(backend, info)
    if (backend === 'webgpu' && info.backend !== 'webgpu') {
      assert.equal(await page.evaluate(async () => !!(await navigator.gpu?.requestAdapter())), false)
      records.push({ requested: backend, skipped: 'No WebGPU adapter', ...info })
    } else {
      assert.equal(info.backend, backend)
      assert.equal(info.compute, backend === 'webgpu' ? 133 : null)
      records.push({ requested: backend, ...info })
    }
    assert.ok(info.frame.colors > 10, 'nonuniform rendered reference frame')
    await page.screenshot({ path: out + '/' + backend + '.png' })
    if (info.backend === 'webgpu') {
      await page.evaluate(() => {
        window.beforeLoss = document.querySelector('#sky')
        window.qaGPU.destroy()
      })
      await page.waitForFunction(
        () => document.querySelector('#sky') && document.querySelector('#sky') !== window.beforeLoss,
      )
      const recovered = await page.evaluate(() => window.flightProbe())
      assert.equal(recovered.backend, 'webgl2')
      assert.ok(recovered.frame.colors > 10)
      deviceLoss = 'explicit device destruction recovered on WebGL2'
    }
  }
  await page.evaluate(() => {
    window.old = document.querySelector('#sky')
    window.old.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()
  })
  await page.waitForFunction(
    () => document.querySelector('#sky') && document.querySelector('#sky') !== window.old,
  )
  assert.ok((await page.evaluate(() => window.flightProbe())).frame.colors > 10)
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'gpu', { value: undefined })
    const prev = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type === 'webgl2' ? null : prev.call(this, type, ...args)
    }
  })
  await page.goto(origin + '/?backend=webgl2')
  await page.getByRole('alert').getByText('Graphics unavailable').waitFor({ timeout: 10000 })
  evidence('graphics', {
    browser: browser.version(),
    records,
    deviceLoss,
    lossRecovery: true,
    unsupported: true,
  })
})
