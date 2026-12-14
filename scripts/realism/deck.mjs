import { run, out } from '../runner.mjs'
import { open, digest } from './harness.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
const arg = (key, other) =>
  process.argv.find((x) => x.startsWith('--' + key + '='))?.slice(key.length + 3) ?? other
const tag = arg('tag', 'working'),
  profile = arg('profile', 'balanced')
const dir = out + '/realism/' + tag
mkdirSync(dir, { recursive: true })
await run(async (browser, origin) => {
  for (const backend of arg('backend', 'webgl2,webgpu').split(',')) {
    const { page, close, adapter, call } = await open(
      browser,
      origin,
      backend,
      { width: 1280, height: 720 },
      profile,
    )
    const rows = []
    const source = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
    for (const [width, height] of [
      [1280, 720],
      [390, 844],
    ]) {
      await page.setViewportSize({ width, height })
      for (const aircraft of ['prop', 'glider']) {
        await page.selectOption('#aircraft', aircraft)
        await page.evaluate(() => document.fonts.ready)
        const state = await call({ type: 'telemetry' })
        assert.equal(state.backend, backend)
        const id = 'deck-' + width + '-' + aircraft
        const screenshot = await page.screenshot({ path: dir + '/' + backend + '-' + id + '.png' })
        const ui = await page.evaluate(() => {
          const c = document.querySelector('#sky'),
            d = document.querySelector('#deck')
          return {
            w: c.width,
            h: c.height,
            visible: !!d.offsetWidth,
            name: document.querySelector('#aircraft').value,
          }
        })
        assert.equal(ui.name, aircraft)
        assert.equal(ui.visible, true)
        rows.push({
          id,
          backend,
          profile,
          adapter,
          width,
          height,
          source,
          aircraft,
          ui,
          digest: digest(screenshot),
        })
      }
    }
    writeFileSync(dir + '/' + backend + '-deck.json', JSON.stringify(rows, null, 2) + '\n')
    await close()
    console.log('complete', backend, profile, rows.length)
  }
})
