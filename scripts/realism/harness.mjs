import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { pose, setupFor, viewport } from './shots.mjs'
export const digest = (x) =>
  createHash('sha256')
    .update(Buffer.isBuffer(x) ? x : JSON.stringify(x))
    .digest('hex')

// Instrument the real API in a local test page, without shipping a renderer
// fingerprint, timing channel or capture backdoor to guest sessions.
export function monitor() {
  let pending, details
  window.countWork = () => {
    pending = {
      calls: 0,
      triangles: 0,
      passes: 0,
      uploads: 0,
      bytes: 0,
      submits: 0,
      submittedMs: 0,
      disjoint: null,
      gpuMs: null,
    }
    return pending
  }
  window.countWork()
  const wrap = (prototype, name, observe) => {
    if (!prototype?.[name]) return
    const old = prototype[name]
    prototype[name] = function (...args) {
      observe.call(this, args)
      return old.apply(this, args)
    }
  }
  const draw = (count, instances = 1) => {
    pending.calls++
    pending.triangles += Math.floor(count / 3) * instances
  }
  const samples = { targets: [], resolves: 0 }
  window.msaa = samples
  const GL = WebGL2RenderingContext.prototype
  wrap(GL, 'renderbufferStorageMultisample', ([, count, format, width, height]) => {
    if (samples.targets.length < 80) samples.targets.push({ count, format, width, height })
  })
  wrap(GL, 'blitFramebuffer', () => samples.resolves++)
  if (window.GPUDevice) {
    wrap(GPUDevice.prototype, 'createTexture', ([a]) => {
      if (samples.targets.length < 80)
        samples.targets.push({
          count: a.sampleCount ?? 1,
          format: a.format,
          width: a.size.width ?? a.size[0],
          height: a.size.height ?? a.size[1],
        })
    })
    wrap(GPUCommandEncoder.prototype, 'beginRenderPass', ([a]) => {
      for (const color of a.colorAttachments ?? []) if (color?.resolveTarget) samples.resolves++
    })
  }
  for (const key of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
    wrap(GL, key, function (a) {
      draw(
        a[0] === this.TRIANGLES ? a[key.includes('Arrays') ? 2 : 1] : 0,
        key.endsWith('Instanced') ? a.at(-1) : 1,
      )
    })
  }
  for (const op of ['bufferData', 'bufferSubData', 'texImage2D', 'texSubImage2D'])
    wrap(GL, op, ([, arg, ...rest]) => {
      const src = [arg, ...rest].find((v) => ArrayBuffer.isView(v) || v instanceof ArrayBuffer)
      if (src) {
        pending.uploads++
        pending.bytes += src.byteLength
      }
    })
  let framebuffer, previous, last
  wrap(GL, 'bindFramebuffer', ([target, value]) => {
    if (target === GL.FRAMEBUFFER || target === GL.DRAW_FRAMEBUFFER) framebuffer = value
  })
  // An observable GL pass here is a run of draws to one framebuffer.
  // Explicit WebGPU beginRenderPass calls are recorded independently.
  for (const key of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
    wrap(GL, key, () => {
      if (pending !== last || framebuffer !== previous) pending.passes++
      previous = framebuffer
      last = pending
    })
  }
  if (window.GPURenderPassEncoder) {
    for (const key of ['drawIndexed', 'draw'])
      wrap(GPURenderPassEncoder.prototype, key, (a) => draw(a[0], a[1] ?? 1))
    wrap(GPUCommandEncoder.prototype, 'beginRenderPass', () => pending.passes++)
    wrap(GPUQueue.prototype, 'submit', function () {
      pending.submits++
      window.flightQueue = this
    })
    for (const key of ['writeBuffer', 'writeTexture'])
      wrap(GPUQueue.prototype, key, (args) => {
        const src = args[key === 'writeBuffer' ? 2 : 1]
        pending.uploads++
        pending.bytes += src.byteLength
      })
    const native = GPUAdapter.prototype.requestDevice
    GPUAdapter.prototype.requestDevice = async function (...args) {
      details = [this.info?.vendor, this.info?.architecture, this.info?.description].filter(Boolean).join(' ')
      return native.apply(this, args)
    }
  }
  window.workDetails = () => {
    if (details) return details
    const gl = document.querySelector('#sky').getContext('webgl2')
    return gl?.getParameter(
      gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER,
    )
  }
  window.measureDraw = async (command) => {
    const w = window.countWork(),
      t = performance.now()
    const a = await window.commandFlight(command)
    const submit = performance.now()
    if (a.backend === 'webgpu') await window.flightQueue.onSubmittedWorkDone()
    else {
      const gl = document.querySelector('#sky').getContext('webgl2')
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
    }
    w.submittedMs = submit - t
    w.syncMs = performance.now() - submit
    return { a, w }
  }
}
export async function open(
  browser,
  origin,
  backend = 'webgl2',
  size = viewport,
  profile = 'balanced',
  before,
) {
  const page = await browser.newPage({ viewport: size, reducedMotion: 'reduce', deviceScaleFactor: 1 })
  page.setDefaultTimeout(60000)
  const errors = [],
    blocked = []
  page.on('pageerror', (e) => {
    console.error(e)
    errors.push(e.message)
  })
  page.on('console', (m) => {
    if (m.type() === 'error') {
      console.error(m.text().slice(0, 450))
      errors.push(m.text().slice(0, 280))
    }
  })
  await page.route('**/*', (r) => {
    if (new URL(r.request().url()).origin === origin) return r.continue()
    blocked.push('external')
    return r.abort()
  })
  await page.addInitScript(monitor)
  if (before) await before(page)
  await page.goto(origin + '/?traffic=test&backend=' + backend)
  await page.waitForFunction(() => !!window.flightProbe)
  const info = await page.evaluate(() => {
    window.commandFlight = async (command) => {
      const a = window.astra,
        r = await a.execute({ v: 1, seq: a.describe().next, command })
      if (!r.ok) throw Error(r.error.detail)
      return r.value
    }
    return window.astra.describe()
  })
  const call = (c) => page.evaluate((c) => window.commandFlight(c), c)
  const first = await call({ type: 'clock', manual: true })
  assert.equal(first.backend, backend, 'Requested backend unavailable. Do not relabel fallback.')
  const adapter = await page.evaluate(() => window.workDetails())
  const act = async (name) => {
    const scope = (await page.locator('dialog[open]').count()) ? 'dialog[open] ' : ''
    await page
      .locator(scope + '[data-action="' + name + '"]:visible')
      .first()
      .click()
  }
  const configure = async (name) => {
    await act('settings')
    await page.selectOption('#profile', name)
    await act('saveSettings')
  }
  await configure(profile)
  const load = async (shot) => {
    const current = await call({ type: 'telemetry' })
    for (const { id } of current.experiments) await call({ type: 'experiment', id, enabled: false })
    const setup = setupFor(shot, info)
    await call({ type: 'load', setup })
    for (const [id, value] of Object.entries(shot.effects ?? {}))
      await call({ type: 'experiment', id, enabled: true, value })
    await call({ type: 'start' })
    if (shot.hop) await call(info.examples.hop[3])
    if (shot.controls) await call({ type: 'controls', value: shot.controls })
    if (shot.track) await call({ type: 'track', sequence: { v: 1, frames: shot.track } })
    else
      await call({
        type: 'camera',
        mode: shot.camera ?? 'orbit',
        ...(shot.pose ? { pose: pose(shot.pose) } : {}),
      })
    return setup
  }
  return {
    info,
    adapter,
    page,
    call,
    configure,
    load,
    errors,
    blocked,
    async close() {
      await page.close()
      assert.deepEqual(errors, [])
      assert.deepEqual(blocked, [])
    },
  }
}

export function match(a, b) {
  for (const key of [
    'id',
    'version',
    'tick',
    'width',
    'height',
    'backend',
    'profile',
    'inputHash',
    'stateHash',
    'camera',
    'mode',
  ])
    assert.equal(a[key], b[key], `Invalid shot pair: ${a.id} ${key}`)
}
