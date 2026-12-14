// Optional API clocks are collected in a separate flight, never hidden in the
// fenced throughput run. A software-adapter interval isn't hardware telemetry.
import { open } from './harness.mjs'
import { shots } from './shots.mjs'
import { run, out } from '../runner.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const arg = (k, v) => process.argv.find((x) => x.startsWith('--' + k + '='))?.slice(k.length + 3) ?? v
const n = +arg('count', 48)
const root = out + '/realism/clocks'
mkdirSync(root, { recursive: true })
function hook() {
  let device,
    adapterHasTimer = false
  if (window.GPUAdapter) {
    const request = GPUAdapter.prototype.requestDevice
    GPUAdapter.prototype.requestDevice = async function (...args) {
      adapterHasTimer = this.features.has('timestamp-query')
      device = await request.apply(this, args)
      return device
    }
  }
  window.timerStudy = async (backend, count) => {
    const gl = backend === 'webgl2' ? document.querySelector('#sky').getContext('webgl2') : undefined
    const ext = gl?.getExtension('EXT_disjoint_timer_query_webgl2')
    const capability = gl
      ? { extension: !!ext }
      : { adapterHasTimer, enabled: device?.features.has('timestamp-query') ?? false }
    if (gl ? !ext : !capability.enabled)
      return { capability, rows: [], reason: 'unavailable on initialized device' }
    let query,
      copy,
      read,
      begin,
      passes,
      tagged = false
    if (!gl) {
      query = device.createQuerySet({ type: 'timestamp', count: 64 })
      copy = device.createBuffer({ size: 512, usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC })
      read = device.createBuffer({ size: 512, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ })
      begin = GPUCommandEncoder.prototype.beginRenderPass
      GPUCommandEncoder.prototype.beginRenderPass = function (descriptor) {
        if (tagged) {
          if (descriptor.timestampWrites || passes >= 32)
            throw Error('Conflicting or over-budget timestamp writes')
          const i = 2 * passes++
          descriptor = {
            ...descriptor,
            timestampWrites: { querySet: query, beginningOfPassWriteIndex: i, endOfPassWriteIndex: i + 1 },
          }
        }
        return begin.call(this, descriptor)
      }
    }
    const rows = []
    try {
      for (let i = 0; i < count + 8; i++) {
        await new Promise(requestAnimationFrame)
        const timer = gl?.createQuery()
        if (gl) gl.beginQuery(ext.TIME_ELAPSED_EXT, timer)
        else {
          tagged = true
          passes = 0
        }
        const a = await window.commandFlight({ type: 'advance', ticks: 2 })
        tagged = false
        let spans = [],
          valid = true
        if (gl) {
          gl.endQuery(ext.TIME_ELAPSED_EXT)
          gl.flush()
          let trials = 0
          while (!gl.getQueryParameter(timer, gl.QUERY_RESULT_AVAILABLE)) {
            if (++trials > 1000) throw Error('Timer did not complete')
            await new Promise(requestAnimationFrame)
          }
          const disjoint = gl.getParameter(ext.GPU_DISJOINT_EXT)
          if (disjoint) valid = false
          else spans = [gl.getQueryParameter(timer, gl.QUERY_RESULT) / 1e6]
          gl.deleteQuery(timer)
        } else {
          if (!passes) throw Error('No observed render pass')
          const encoder = device.createCommandEncoder()
          encoder.resolveQuerySet(query, 0, 2 * passes, copy, 0)
          encoder.copyBufferToBuffer(copy, 0, read, 0, 16 * passes)
          device.queue.submit([encoder.finish()])
          await read.mapAsync(GPUMapMode.READ)
          const stamps = new BigUint64Array(read.getMappedRange())
          for (let j = 0; j < passes; j++) {
            const ns = stamps[2 * j + 1] - stamps[2 * j]
            if (ns < 0n) valid = false
            spans.push(Number(ns) / 1e6)
          }
          read.unmap()
        }
        if (i >= 8) rows.push({ tick: a.state.tick, valid, spans: valid ? spans : null })
      }
    } finally {
      if (begin) GPUCommandEncoder.prototype.beginRenderPass = begin
      for (const b of [query, copy, read]) b?.destroy()
    }
    return { capability, rows }
  }
}
await run(async (browser, origin) => {
  for (const backend of arg('backend', 'webgl2,webgpu').split(','))
    for (const quality of arg('quality', 'economy,balanced').split(',')) {
      const { page, adapter, load, close } = await open(
        browser,
        origin,
        backend,
        { width: 760, height: 480 },
        quality,
        (p) => p.addInitScript(hook),
      )
      await load(shots[0])
      const report = await page.evaluate(([api, n]) => window.timerStudy(api, n), [backend, n])
      await close()
      const valid = report.rows.filter((x) => x.valid)
      const slots = new Set(valid.map((r) => r.spans.length))
      const spans =
        slots.size !== 1
          ? null
          : Array.from({ length: valid[0].spans.length }, (_, i) => {
              const samples = valid.map((r) => r.spans[i]).sort((a, b) => a - b)
              return {
                index: i,
                median: samples[Math.ceil(0.5 * samples.length) - 1],
                p95: samples[Math.ceil(0.95 * samples.length) - 1],
                zeros: samples.filter((x) => x === 0).length,
              }
            })
      assert.ok(report.reason || report.rows.length === n)
      const data = {
        backend,
        quality,
        adapter,
        browser: browser.version(),
        valid: valid.length,
        spans,
        ...report,
        scope:
          backend === 'webgpu'
            ? 'individually timed render passes only; no summed overlapping intervals; microsecond precision may quantize short passes'
            : 'EXT_disjoint_timer_query_webgl2 around two ticks, including all GL passes; discard disjoint intervals',
      }
      writeFileSync(root + '/' + backend + '-' + quality + '.json', JSON.stringify(data, null, 2) + '\n')
      console.log(backend, quality, report.capability, valid.length, spans)
    }
})
