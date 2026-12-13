import assert from 'node:assert/strict'
import { run, evidence, out } from './runner.mjs'
await run(async (browser, origin) => {
  const p = await browser.newPage({ viewport: { width: 760, height: 500 }, reducedMotion: 'reduce' })
  p.setDefaultTimeout(40000)
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  const act = async (x) =>
    p
      .locator('[data-action="' + x + '"]:visible')
      .first()
      .click()
  await p.goto(origin + '/?backend=webgl2&safe=1')
  await p.waitForFunction(() => !!window.flightProbe)
  await act('shows')
  await act('show:split')
  const [q] = await Promise.all([p.waitForEvent('popup'), act('pair:open')])
  q.on('pageerror', (e) => errors.push(e.message))
  await q.waitForFunction(() => document.querySelector('#rights')?.textContent.includes('Instruments only'))
  assert.equal(await q.locator('#companionButtons').isVisible(), false)
  await p.bringToFront()
  await act('pair:grant')
  await q.locator('#companionButtons').waitFor()
  await q.locator('[data-action=plus]').click()
  await q.waitForFunction(() => document.querySelector('#meter5').textContent === '5%')
  await p.bringToFront()
  await act('continue')
  await q.waitForFunction(
    () => Number(document.querySelector('#rights')?.textContent?.match(/tick (\d+)/)?.[1]) > 60,
  )
  await q.screenshot({ path: out + '/split.png' })
  await p.bringToFront()
  await act('studio:split')
  await act('pair:revoke')
  await q.locator('#companionButtons').waitFor({ state: 'hidden' })
  await q.evaluate(() => document.querySelector('[data-action=plus]').click())
  await q.waitForTimeout(350)
  assert.equal(await q.locator('#meter5').textContent(), '5%')
  await act('pair:close')
  await q.getByText('Disconnected', { exact: true }).waitFor()
  assert.deepEqual(errors, [])
  evidence('split', {
    browser: browser.version(),
    backend: 'webgl2',
    transport: 'same-origin MessagePort',
    windows: 2,
    anonymous: true,
    readOnlyDefault: true,
    trim: 0.05,
    telemetryAdvanced: true,
    revokedInputIgnored: true,
    closed: true,
  })
})
