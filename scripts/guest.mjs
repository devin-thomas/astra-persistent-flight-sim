import { run, out, evidence } from './runner.mjs'
import assert from 'node:assert/strict'
await run(async (browser, origin) => {
  const pages = []
  for (const touch of [false, true]) {
    const page = await browser.newPage({
      viewport: touch ? { width: 390, height: 844 } : { width: 946, height: 622 },
      hasTouch: touch,
      isMobile: touch,
      reducedMotion: 'reduce',
    })
    const errors = [],
      external = []
    page.setDefaultTimeout(45000)
    page.on('pageerror', (e) => errors.push(e.message))
    await page.route('**/*', (r) => {
      const url = new URL(r.request().url())
      if (url.origin !== origin) {
        external.push(url.host)
        return r.abort()
      }
      return r.continue()
    })
    await page.goto(origin + '/?backend=webgl2&safe=1')
    await page.waitForFunction(() => !!window.flightProbe)
    const click = async (selector) => {
      const locator = page.locator(selector).first()
      if (touch) await locator.tap()
      else await locator.click()
    }
    await page.selectOption('#activity', 'navigation')
    await click('[data-action="launch"]')
    await page.getByText(/Navigation complete/).waitFor({ timeout: 60000 })
    if (touch) {
      assert.equal(await page.locator('#stick').isVisible(), true)
      const cdp = await page.context().newCDPSession(page)
      const b = await page.locator('#stick').boundingBox()
      const tap = async (type, x, y) =>
        cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
      await tap('touchStart', b.x + b.width * 0.5, b.y + b.height * 0.5)
      await tap('touchMove', b.x + b.width * 0.9, b.y + b.height * 0.52)
      await page.waitForFunction(() => document.querySelector('#heading').textContent !== '000°')
      await tap('touchEnd')
      await click('[data-action="menu"]')
      await click('#content [data-action="map"]')
      assert.equal(await page.locator('#map').isVisible(), true)
      await click('#panel [data-action="close"]')
    } else {
      await page.keyboard.press('p')
      await page.getByText('Flight paused').waitFor()
      await page.keyboard.press('p')
      for (const mode of ['Cockpit', 'Orbit', 'Director', 'Chase']) {
        await page.keyboard.press('c')
        await page.locator('#notice').filter({ hasText: mode }).waitFor()
      }
      await page.keyboard.press('Escape')
      await click('#content [data-action="lab"]')
      await page.fill('#mass', '1050')
      await click('[data-action="saveLab"]')
      await page.locator('#hud').waitFor()
    }
    assert.equal(await page.evaluate(() => document.body.scrollWidth <= innerWidth), true)
    await page.screenshot({ path: out + (touch ? '/touch' : '/guest') + '.png' })
    assert.deepEqual(external, [])
    assert.deepEqual(errors, [])
    pages.push({
      touch,
      external,
      errors,
      activity: 'navigation',
      verified: touch ? 'touch steering and map' : 'keyboard cameras, pause and airframe editor',
    })
    console.log(pages.at(-1))
    await page.close()
  }
  evidence('guest', { browser: browser.version(), pages })
})
