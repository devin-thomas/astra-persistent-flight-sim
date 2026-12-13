import { run, evidence, out } from './runner.mjs'
import { AxeBuilder } from '@axe-core/playwright'
import assert from 'node:assert/strict'
await run(async (browser, origin) => {
  const results = [],
    layouts = []
  const ctx = await browser.newContext({ viewport: { width: 1100, height: 680 }, reducedMotion: 'reduce' })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.setDefaultTimeout(60000)
  const show = async (id) => {
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
    const data = {
      id,
      violations: r.violations.map((v) => ({
        id: v.id,
        impact: v.impact,
        nodes: v.nodes.slice(0, 6).map((n) => n.target.join(' ')),
      })),
      passes: r.passes.length,
      incomplete: r.incomplete.length,
    }
    console.log(JSON.stringify(data))
    results.push(data)
  }
  const act = async (action) => {
    const scope = (await page.locator('dialog[open]').count()) ? 'dialog[open] ' : ''
    await page
      .locator(scope + '[data-action="' + action + '"]:visible')
      .first()
      .click()
  }
  await page.goto(origin + '/?backend=webgl2&safe=1')
  await page.waitForFunction(() => !!window.flightProbe)
  await page.evaluate(() => window.astra.execute({ v: 1, seq: 1, command: { type: 'clock', manual: true } }))
  await show('hangar')
  for (const [width, height] of [
    [1280, 740],
    [390, 844],
    [360, 740],
    [320, 568],
    [844, 390],
    [740, 360],
    [1024, 768],
  ]) {
    await page.setViewportSize({ width, height })
    await page.evaluate(() => document.fonts.ready)
    const layout = await page.evaluate(() => {
      const box = (el) => el.getBoundingClientRect()
      const deck = document.querySelector('#deck'),
        launch = box(document.querySelector('.launch'))
      const offscreen = [...deck.querySelectorAll('select,button')]
        .filter((el) => {
          const b = box(el)
          return (
            b.width &&
            b.height &&
            (b.left < -1 || b.right > innerWidth + 1 || b.y < -1 || b.bottom > innerHeight + 1)
          )
        })
        .map((el) => el.id || el.dataset.action)
      return {
        width: innerWidth,
        height: innerHeight,
        scroll: deck.scrollHeight - deck.clientHeight,
        offscreen,
        launchVisible: launch.bottom <= innerHeight,
      }
    })
    console.log(layout)
    layouts.push(layout)
    await page.screenshot({ path: out + '/layout-' + width + '.png' })
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await show('phone')
  await page.keyboard.press('Enter')
  await page.locator('#hud:visible').waitFor()
  await show('flight')
  await page.keyboard.press('Escape')
  await page.locator('dialog[open]').waitFor()
  await show('menu')
  await act('lab')
  await show('laboratory')
  await act('shows')
  await show('showcases')
  await act('show:split')
  await show('split')
  await act('continue')
  await act('menu')
  await act('log')
  await show('logbook')
  await act('close')
  await act('settings')
  await show('controls')
  assert.deepEqual(errors, [])
  evidence('accessibility', { browser: browser.version(), checks: results, layouts, errors })
  assert.ok(layouts.every((l) => !l.offscreen.length && l.launchVisible))
  assert.ok(results.every((x) => !x.violations.length))
})
