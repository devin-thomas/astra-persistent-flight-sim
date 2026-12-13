import { run, out, evidence } from './runner.mjs'
import assert from 'node:assert/strict'
await run(async (browser, origin) => {
  const page = await browser.newPage()
  await page.goto(origin)
  await page.getByText('Astra · Flight laboratory / 1773').waitFor()
  assert.equal(await page.title(), 'Astra | Flight laboratory')
  await page.screenshot({ path: out + '/foundation.png' })
  const gpu = await page.evaluate(async () => {
    const adapter = await navigator.gpu?.requestAdapter()
    const gl = document.createElement('canvas').getContext('webgl2')
    return {
      webgpu: adapter?.info?.description ?? null,
      webgl:
        gl?.getParameter(
          gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER,
        ) ?? null,
    }
  })
  console.log(browser.version(), gpu)
  evidence('foundation', { browser: browser.version(), gpu })
})
