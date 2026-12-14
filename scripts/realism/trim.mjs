import { isolated } from './isolate.mjs'
import { digest } from './harness.mjs'
import { writeFileSync } from 'node:fs'
import { PNG } from 'pngjs'
import { make } from './trim-data.mjs'
import assert from 'node:assert/strict'
const source = await make()
const payload = source.stats
assert.equal(payload.rgba.levels.length, 8)
assert.equal(payload.bc1.levels.length, 8)
const compare = (a, b) => {
  let sum = 0,
    clipped = 0
  assert.equal(a.length, b.length)
  for (let i = 0; i < a.length; i++)
    if (i % 4 !== 3) {
      const e = Math.abs(a[i] - b[i])
      sum += e
      if (e >= 32) clipped++
    }
  return { meanAbsolute8bit: (sum * 4) / (a.length * 3), over32: clipped }
}
await isolated(
  'trim',
  async ({ launch, folder, browser }) => {
    for (const backend of ['webgl2', 'webgpu']) {
      const { page, info, end } = await launch(backend)
      const rows = [],
        ref = []
      for (const mode of [
        'base',
        'rgba',
        'png',
        'bc1',
        'unsupported',
        'failed-worker',
        'cancelled',
        'offline',
        'rgba',
      ]) {
        const { images, ...row } = await page.evaluate((m) => window.lab.run(m), mode)
        const expects =
          ['base', 'failed-worker', 'cancelled', 'unsupported', 'offline'].includes(mode) ||
          (mode === 'bc1' && !info.bc)
        let reason = null
        if (row.coarseOnly !== expects) reason = row.reason ?? 'unexpected selection'
        if (row.failures.length) reason = 'backend error'
        const slots = images.map((s, i) => {
          const bytes = Buffer.from(s, 'base64'),
            h = digest(bytes),
            decoded = PNG.sync.read(bytes)
          if (mode === 'rgba' && rows.length === 1) ref.push(decoded.data)
          writeFileSync(folder + '/' + backend + '-' + rows.length + '-' + i + '.png', bytes)
          const error = ref[i] ? compare(decoded.data, ref[i]) : undefined
          return { h, error, size: [decoded.width, decoded.height] }
        })
        if (expects && rows.length && !slots.every((s, i) => s.h === rows[0].slots[i].h))
          reason = 'different fallback'
        if (row.live > (row.coarseOnly ? 1 : 2)) reason = 'owner retained inactive map'
        rows.push({
          ...row,
          fallbackDetail: row.reason,
          slots,
          expects,
          reason,
          selection: reason ? 'hold' : 'as expected',
        })
        console.log(backend, mode, row.reason ?? 'fine', row.info.levels, row.live, reason)
      }
      const hardware = await end()
      const report = {
        note: 'Original trim. Three KTX2Exporter and KTX2Loader from the lockfile, with a local BC1 endpoint encoder. Local HTTP worker transfer on one ephemeral route. The worker is transport, not a Basis transcoder. No Basis payload. Only the BC1-capable branch has a compressed GPU payload. Upload time includes a draw and synchronous readback.',
        browser,
        info,
        payload,
        source: Object.fromEntries(Object.entries(source.files).map(([k, v]) => [k, digest(v)])),
        hardware,
        rows,
      }
      writeFileSync(folder + '/' + backend + '.json', JSON.stringify(report, null, 2) + '\n')
      assert.ok(
        rows.every((row) => !row.reason),
        JSON.stringify(rows.filter((r) => r.reason).map((r) => [r.info.kind, r.reason])),
      )
      assert.equal(rows[1].slots[0].h, rows.at(-1).slots[0].h)
      assert.equal(rows[1].info.levels, 8)
      if (info.bc) {
        assert.ok(rows[3].info.compressed)
        assert.equal(rows[3].info.levels, 8)
      }
    }
  },
  256,
  256,
  source.files,
)
