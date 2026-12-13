// Identify manual checks axe could not classify over a live WebGL canvas.
import { run, evidence } from './runner.mjs'
import { AxeBuilder } from '@axe-core/playwright'
import { PNG } from 'pngjs'
import assert from 'node:assert/strict'
function luminance(rgb) {
  const [r, g, b] = rgb
    .map((b) => b / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
// Use browser-rendered white/black masks to sample only pixels beneath glyphs.
// Keep CSS shadows on the transparent-text pass. Never sample borders or the rest of the box.
async function contrast(page, selectors) {
  const targets = await page.evaluate(
    (selectors) =>
      selectors
        .map((selector) => {
          const el = Array.from(document.querySelectorAll(selector)).find(
            (e) => e.offsetWidth && e.offsetHeight,
          )
          if (!el) return null
          const style = getComputedStyle(el),
            box = el.getBoundingClientRect()
          const ranges = []
          for (const child of el.childNodes)
            if (child.nodeType === 3 && child.textContent.trim()) {
              const range = document.createRange()
              range.selectNodeContents(child)
              ranges.push(...Array.from(range.getClientRects()).map((r) => [r.x, r.y, r.right, r.bottom]))
            }
          if (!ranges.length) ranges.push([box.x, box.y, box.right, box.bottom])
          return {
            selector,
            ranges,
            colour: style.color.match(/\d+/g).slice(0, 3).map(Number),
            large: parseFloat(style.fontSize) >= (Number(style.fontWeight) >= 700 ? 18.7 : 24),
          }
        })
        .filter(Boolean),
    selectors,
  )
  const shot = async (colour) => {
    const css = await page.addStyleTag({
      content: '* { -webkit-text-fill-color: ' + colour + '!important; transition:none!important; }',
    })
    const png = PNG.sync.read(await page.screenshot({ animations: 'disabled' }))
    await css.evaluate((el) => el.remove())
    return png
  }
  const black = await shot('#000'),
    white = await shot('#fff'),
    under = await shot('transparent')
  const checks = []
  for (const { selector, ranges, colour, large } of targets) {
    const fg = luminance(colour)
    const scores = []
    for (const [x, y, r, b] of ranges)
      for (let j = Math.max(0, Math.floor(y)); j < Math.min(b, black.height); j++)
        for (let i = Math.max(0, Math.floor(x)); i < Math.min(r, black.width); i++) {
          const p = (j * black.width + i) * 4
          if (white.data[p + 1] - black.data[p + 1] < 110) continue
          const bg = luminance([under.data[p], under.data[p + 1], under.data[p + 2]])
          scores.push((Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05))
        }
    scores.sort((a, b) => a - b)
    const min = Number((scores[0] ?? 0).toFixed(2)),
      threshold = large ? 3 : 4.5
    checks.push({
      selector,
      samples: scores.length,
      min,
      threshold,
      below: scores.filter((s) => s < threshold).length,
    })
  }
  return checks
}
await run(async (browser, origin) => {
  const ctx = await browser.newContext({ viewport: { width: 1100, height: 680 }, reducedMotion: 'reduce' })
  const page = await ctx.newPage()
  const results = []
  await page.goto(origin + '/?backend=webgl2&safe=1')
  await page.waitForFunction(() => !!window.flightProbe)
  await page.evaluate(() => window.astra.execute({ v: 1, seq: 1, command: { type: 'clock', manual: true } }))
  for (const [id, width, height] of [
    ['hangar', 1100, 680],
    ['standard', 1280, 740],
    ['tablet', 1024, 768],
    ['small', 320, 568],
    ['narrow', 360, 740],
    ['wide', 844, 390],
    ['landscape', 740, 360],
    ['phone', 390, 844],
    ['flight', 390, 844],
  ]) {
    await page.setViewportSize({ width, height })
    if (id === 'flight') {
      await page.keyboard.press('Enter')
      await page.locator('#hud:visible').waitFor()
    }
    await page.evaluate(() => document.fonts.ready)
    const report = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze()
    assert.deepEqual(
      report.violations.map((v) => v.id),
      [],
    )
    results.push({
      id,
      width,
      height,
      violations: [],
      sample: await contrast(
        page,
        report.incomplete
          .filter((v) => v.id === 'color-contrast')
          .flatMap((v) => v.nodes.map((n) => n.target.join(' '))),
      ),
      incomplete: report.incomplete.map((v) => ({
        id: v.id,
        help: v.help,
        targets: v.nodes.map((n) => n.target.join(' ')),
        reason: [...new Set(v.nodes.flatMap((n) => n.any.concat(n.all, n.none).map((r) => r.message)))],
      })),
    })
  }
  await page.keyboard.press('Escape')
  await page.locator('dialog[open]').waitFor()
  const cycle = []
  for (let i = 0; i < 25; i++) {
    await page.keyboard.press('Tab')
    cycle.push(
      await page.evaluate(() =>
        document.activeElement?.closest('dialog[open]') != null
          ? 'dialog'
          : document.activeElement?.tagName || 'none',
      ),
    )
  }
  console.log(
    JSON.stringify({
      worst: results.map((r) => [
        r.id,
        r.sample
          .filter((s) => s.below > 0 || !s.samples)
          .map(({ selector, min, below }) => [selector, min, below]),
      ]),
      cycle: [...new Set(cycle)],
    }),
  )
  // Chromium may cycle via browser chrome (document.body). No background control may receive focus.
  assert.ok(cycle.every((s) => s === 'dialog' || s === 'BODY') && cycle.includes('dialog'))
  for (const scene of results) {
    assert.ok(scene.sample.length > 0, 'No gradient samples: ' + scene.id)
    for (const row of scene.sample) {
      assert.ok(row.samples > 0, 'No glyph pixels: ' + scene.id + ' ' + row.selector)
      assert.equal(
        row.below,
        0,
        scene.id + ' ' + row.selector + ' min=' + row.min + ', threshold=' + row.threshold,
      )
    }
  }
  evidence('access-review', {
    method:
      'Chromium, reduced motion, clock held, Cobalt Sound. Mask from white vs. black text at >43% green-channel coverage. Contrast uses computed foreground against the same frame under transparent glyphs, with CSS shadows retained. Samples only, not a conformance claim.',
    browser: browser.version(),
    results,
    focusInDialog: cycle.filter((s) => s === 'dialog').length,
    otherFocus: cycle.filter((s) => s !== 'dialog'),
    tabPresses: cycle.length,
  })
})
