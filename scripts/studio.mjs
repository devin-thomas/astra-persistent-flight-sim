import { run, evidence, out } from './runner.mjs'
import assert from 'node:assert/strict'
import { PNG } from 'pngjs'
import { readFileSync } from 'node:fs'
await run(async (browser, origin) => {
  const page = await browser.newPage({ viewport: { width: 910, height: 575 }, reducedMotion: 'reduce' })
  const errors = []
  page.setDefaultTimeout(45000)
  page.on('pageerror', (e) => {
    console.error(e.message)
    errors.push(e.message)
  })
  page.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 160))
  })
  await page.goto(origin + '/?backend=webgl2&safe=1')
  await page.waitForFunction(() => !!window.flightProbe)
  const action = async (name) => {
    const scope = (await page.locator('dialog[open]').count()) ? 'dialog[open] ' : ''
    await page
      .locator(scope + '[data-action="' + name + '"]:visible')
      .first()
      .click()
  }
  const save = async (name, suffix) => {
    const [download] = await Promise.all([page.waitForEvent('download'), action(name)])
    const path = out + '/capture.' + suffix
    await download.saveAs(path)
    return path
  }
  const results = []
  for (const id of ['living', 'atlas', 'dream', 'storm', 'anatomy', 'director']) {
    if (id !== 'living') await action('menu')
    await action('shows')
    await action('show:' + id)
    await page.locator('#read_' + id).waitFor()
    await page.screenshot({ path: out + '/' + id + '.png' })
    const message = await page.locator('#read_' + id).innerText()
    results.push({ id, message })
    console.log(id, message)
    if (id === 'atlas') {
      await action('studio:atlas')
      await page
        .context()
        .route('https://en.wikipedia.org/**', (route) =>
          route.fulfill({ status: 200, contentType: 'text/html', body: '<title>Offline link check</title>' }),
        )
      const link = await page.locator('#content a').first().getAttribute('href')
      assert.match(link, /^https:\/\/en\.wikipedia\.org\/\?curid=\d+$/)
      const [article] = await Promise.all([
        page.waitForEvent('popup'),
        page.locator('#content a').first().click(),
      ])
      await article.waitForLoadState()
      assert.equal(article.url(), link)
      assert.equal(await article.evaluate(() => window.opener === null), true)
      await article.close()
      await action('article:0')
      await page.getByText(/Reached/).waitFor()
    }
    if (id === 'dream') {
      await action('studio:dream')
      await action('audio')
      await page.getByText(/Sound on/).waitFor()
    }
    if (id === 'director') {
      await action('studio:director')
      const png = PNG.sync.read(readFileSync(await save('still', 'png')))
      assert.ok(new Set(png.data).size > 45)
      await action('film')
      await page.waitForFunction(() => document.querySelector('#read_director')?.textContent?.includes('REC'))
      await page.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
          ),
      )
      await action('studio:director')
      const path = await save('film', 'webm')
      assert.ok(readFileSync(path).byteLength > 1024)
      await action('close')
    }
  }
  await action('menu')
  await action('flight')
  await action('toggle:anatomy')
  await action('close')
  await page.locator('#read_anatomy').waitFor()
  await page.locator('#read_director').waitFor()
  assert.deepEqual(errors, [])
  evidence('creative', { browser: browser.version(), results, composition: ['anatomy', 'director'] })
})
