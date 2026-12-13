import { run, evidence, out } from './runner.mjs'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
await run(async (browser, origin) => {
  const page = await browser.newPage({ viewport: { width: 800, height: 510 }, reducedMotion: 'reduce' })
  page.setDefaultTimeout(50000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const action = async (sel) => {
    const scope = (await page.locator('dialog[open]').count()) ? 'dialog[open] ' : ''
    await page
      .locator(scope + '[data-action="' + sel + '"]:visible')
      .first()
      .click()
  }
  await page.goto(origin + '/?backend=webgl2&safe=1')
  await page.waitForFunction(() => !!window.flightProbe)
  await page.selectOption('#aircraft', 'jet')
  await action('launch')
  await page.keyboard.down('ArrowRight')
  await page.waitForFunction(() => document.querySelector('#heading').textContent !== '000°')
  await page.keyboard.up('ArrowRight')
  await action('menu')
  await action('log')
  await page.fill('#saveName', 'Jet test')
  await action('save')
  await page.locator('.saveItem').waitFor()
  const file = page.locator('[data-action^="file:"]').first()
  const [download] = await Promise.all([page.waitForEvent('download'), file.click()])
  await download.saveAs(out + '/session.json')
  const payload = readFileSync(out + '/session.json', 'utf8')
  assert.equal(JSON.parse(payload).data.config.setup.aircraft.id, 'jet')
  assert.ok(!/accessToken|apiKey|authorization|cookie/i.test(payload))
  await page.setInputFiles('#import', {
    name: 'bad.json',
    mimeType: 'application/json',
    buffer: Buffer.from(payload.replace('Jet test', 'Other')),
  })
  await page.locator('#error').waitFor()
  assert.equal(await page.locator('.saveItem').count(), 1)
  await action('share')
  const link = await page.locator('#copy').inputValue()
  const other = await browser.newPage({ viewport: { width: 560, height: 360 } })
  await other.goto(link)
  await other.locator('#hud:visible').waitFor()
  assert.equal(await other.locator('#aircraft').inputValue(), 'jet')
  await other.close()
  await page.reload()
  await page.waitForFunction(() => !!window.flightProbe)
  await action('log')
  await page.locator('[data-action^="resume:"]').click()
  await page.locator('#hud:visible').waitFor()
  assert.equal(await page.locator('#aircraft').inputValue(), 'jet')
  await action('menu')
  await action('log')
  await page.locator('[data-action^="replay:"]').click()
  await page.getByText('Flight paused').waitFor()
  assert.deepEqual(errors, [])
  evidence('archive', {
    browser: browser.version(),
    size: payload.length,
    bytes: Buffer.byteLength(payload),
    jetRestored: true,
    badImportRejected: true,
    inlineOtherContext: true,
  })
})
