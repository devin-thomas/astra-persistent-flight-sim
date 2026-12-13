import { run, evidence, out } from './runner.mjs'
import assert from 'node:assert/strict'
await run(async (browser, origin) => {
  const page = await browser.newPage({ viewport: { width: 800, height: 560 }, reducedMotion: 'reduce' })
  page.setDefaultTimeout(48000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 200))
  })
  await page.goto(origin + '/?safe=1')
  await page.waitForFunction(() => !!window.flightProbe)
  await page.locator('#deck [data-action="shows"]').click()
  await page.locator('[data-action="show:gpu"]').click()
  const rows = []
  for (let i = 0; i < 8; i++) {
    if (i) await page.locator('#instruments [data-action="studio:gpu"]').click()
    await page.selectOption('#pattern', String(i))
    await page.locator('[data-action="runField"]').click()
    await page.waitForFunction(
      (index) =>
        document
          .querySelector('#read_gpu')
          ?.textContent?.includes(document.querySelectorAll('#pattern option')[index]?.textContent),
      i,
    )
    const stats = await page.locator('#read_gpu').innerText()
    assert.match(stats, /WebGL2 fragment pass/)
    rows.push(stats)
    console.log(stats)
    if (i === 0 || i === 6) await page.screenshot({ path: out + '/pattern' + i + '.png' })
  }
  await page.locator('#hud [data-action="settings"]').click()
  await page.selectOption('#profile', 'uncapped')
  await page.check('#stress')
  await page.fill('#grid', '280')
  await page.fill('#density', '0.25')
  await page.locator('[data-action="saveSettings"]').click()
  await page.waitForFunction(() => document.querySelector('#read_gpu')?.textContent.includes('280²'))
  const stress = await page.locator('#read_gpu').innerText()
  await page.keyboard.press('Shift+Escape')
  await page.waitForFunction(() => document.querySelector('#instruments').hidden)
  assert.deepEqual(errors, [])
  evidence('gpu', { browser: browser.version(), rows, stress, cancelled: true })
})
