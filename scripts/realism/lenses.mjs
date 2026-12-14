// Thin eligibility screen, not a release benchmark. Every probe lives in
// its own page. Preserve failed or unsupported probes, including fixtures
// where the effect is visually indistinguishable or too dark.
import { isolated } from './isolate.mjs'
import { digest } from './harness.mjs'
import { PNG } from 'pngjs'
import assert from 'node:assert/strict'
import { writeFileSync, readFileSync, existsSync } from 'node:fs'
const arg = (k, v) => process.argv.find((s) => s.startsWith('--' + k + '='))?.slice(k.length + 3) ?? v
const modes = arg(
  'modes',
  'spatial,glass-control,glass-post,cascade-control,csm2,csm3,gtao,gtao-hi,ssgi,ssr,planar,ssr-hit,ssr-only,validity,opaque-msaa,normals,velocity,native,mrt,reference,traa,taau,adapt,bloom,motion,dof',
).split(',')
const sequence = new Set(['opaque-msaa', 'velocity', 'native', 'mrt', 'reference', 'traa', 'taau', 'motion'])
const sampleCount = Number(arg('samples', 8))
const side = Number(arg('width', 288)),
  height = (side * 9) / 16
const frameCount = Number(arg('frames', 10))
const apiList = arg('backend', 'webgl2,webgpu').split(',')
const output = 'apronAndChannel'
const percentile = (values, p = 0.95) => [...values].sort((a, b) => a - b)[Math.ceil(p * values.length) - 1]
function stats(png) {
  const { width, height, data } = PNG.sync.read(png)
  let sum = 0,
    n = 0,
    white = 0,
    occupied = 0
  const colors = new Set()
  for (let i = 0; i < data.length; i += 4) {
    const y = (data[i] * 0.2126 + data[i + 1] * 0.7152 + data[i + 2] * 0.0722) / 255
    if (y > 0.99) white++
    if (y > 0.01) occupied++
    sum += y
    n++
    if (!(i % 16)) colors.add((data[i] << 16) | (data[i + 1] << 8) | data[i + 2])
  }
  return {
    width,
    height,
    mean: sum / n,
    over99: white / n,
    lit: occupied / n,
    colours: colors.size,
    sha: digest(png),
  }
}
function splitSamples(n) {
  const near = 0.18,
    far = 315
  const distances = [12]
  for (let i = 1; i < n; i++) {
    const d = (near + ((far - near) * i) / n + near * (far / near) ** (i / n)) * 0.5
    distances.push(d - 0.15, d, d + 0.15)
  }
  return [...distances, ...distances.slice().reverse()]
}
function plan(mode) {
  const slopes = ['csm2', 'csm3', 'cascade-control'].includes(mode)
  if (slopes) return ['apron']
  if (['ssr', 'ssr-hit', 'ssr-only', 'spatial', 'planar', 'validity'].includes(mode))
    return ['apron', 'coast']
  if (['native', 'mrt', 'reference'].includes(mode)) return ['sweep', 'apron', 'coast']
  if (
    ['gtao', 'gtao-hi', 'ssgi', 'normals', 'glass-control', 'glass-post', 'dof', 'bloom', 'adapt'].includes(
      mode,
    )
  )
    return ['apron']
  return ['sweep']
}
function describe(mode) {
  if (['gtao', 'gtao-hi', 'ssgi'].includes(mode))
    return 'Indirect-only. Never multiplies the full directly lit frame.'
  if (['traa', 'taau'].includes(mode))
    return 'Moving opaque set. A cold cut rebuilds history. No live cockpit, transparency or label qualification.'
  if (['csm2', 'csm3'].includes(mode))
    return 'Practical, fading shadow partitions. Inspect measured breaks, not assumed frustum splits.'
  if (mode === 'planar')
    return 'Clipped reflected view; no recursive water. Only the specified water or wet-apron surface receives the local proxy. This is not an energy-conserving coating.'
  return 'Single nondefault diagnostic pass. Not a selectable user-facing setting.'
}
await isolated(
  'lenses',
  async ({ launch, folder, browser }) => {
    const all = []
    for (const api of apiList)
      for (const mode of modes)
        for (const subject of plan(mode)) {
          const base = [api, subject, mode].join('-')
          if (!new RegExp(arg('only', '.')).test(base)) continue
          const prefix = folder + '/' + base + (side === 288 ? '' : '-w' + side)
          if (process.argv.includes('--resume') && existsSync(prefix + '.json')) {
            const old = JSON.parse(readFileSync(prefix + '.json'))
            if (
              old.browser === browser &&
              old.ok &&
              old.width === side &&
              old.n === frameCount &&
              old.samples === sampleCount
            ) {
              all.push(old)
              continue
            }
          }
          const record = {
            api,
            mode,
            subject,
            n: frameCount,
            width: side,
            browser,
            samples: sampleCount,
            note: describe(mode),
            frames: [],
            ok: false,
          }
          let opened
          try {
            const { page, info, end } = (opened = await launch(api, { mode, subject, samples: sampleCount }))
            record.info = info
            assert.equal(info.backend, api)
            assert.deepEqual(
              info.policy.camera.filter((e) => e[1]).map((e) => e[0]),
              ['offline-orbit'],
            )
            assert.ok(
              info.policy.held &&
                !info.policy.reduced &&
                !info.policy.legacy &&
                info.policy.zero.every((r) => r[1] === 0),
            )
            assert.ok(info.policy.exposureResponse.every((v) => Math.abs(v) <= 0.36))
            if (['taau', 'traa'].includes(mode)) assert.equal(info.msaa, 0)
            const sweep =
              (sequence.has(mode) && subject === 'sweep') ||
              ['gtao', 'gtao-hi', 'ssgi', 'normals', 'validity'].includes(mode) ||
              subject === 'coast'
            const path = sweep
              ? Array.from({ length: frameCount + 2 }, (_, k) => k)
              : ['adapt', 'glass-control', 'glass-post', 'bloom', 'dof'].includes(mode)
                ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
                : mode.startsWith('csm') || mode === 'cascade-control'
                  ? mode === 'cascade-control'
                    ? [...splitSamples(2), ...splitSamples(3)]
                    : splitSamples(mode === 'csm2' ? 2 : 3)
                  : [0, 1, 2]
            for (const [j, k] of path.entries()) {
              const cut =
                (sweep && j === frameCount) ||
                (['adapt', 'glass-control', 'glass-post', 'bloom', 'dof'].includes(mode) && j === 10)
              const { image, ...capture } = await page.evaluate(([i, c]) => window.lab.frame(i, c), [k, cut])
              const png = Buffer.from(image, 'base64')
              const imageInfo = stats(png)
              assert.deepEqual([imageInfo.width, imageInfo.height], info.dim)
              assert.deepEqual(capture.timing.losses, [])
              writeFileSync(prefix + '-' + j + '.png', png)
              record.frames.push({ j, k, cut, ...capture, plate: imageInfo })
            }
            if (['traa', 'taau'].includes(mode)) {
              assert.equal(record.frames.at(-1).timing.generation, 1)
              const test = await page.evaluate(() => window.lab.restart())
              record.restart = test.results.map(({ image, ...info }) => ({
                ...info,
                plate: stats(Buffer.from(image, 'base64')),
              }))
              assert.deepEqual(
                record.restart.map((s) => s.reason),
                info.policy.zero.map((s) => s[0]),
              )
              for (const [index, q] of record.restart.entries()) assert.equal(q.generation, index + 2)
              record.restartVariants = new Set(record.restart.map((s) => s.plate.sha)).size
            }
            const { rows, timing } = await page.evaluate(() => window.lab.bench())
            record.rows = rows
            record.timing = timing
            record.p50 = percentile(
              rows.map((s) => s.total),
              0.5,
            )
            record.p95 = percentile(rows.map((s) => s.total))
            record.hardware = await end()
            opened = null
            assert.ok(rows.every((s) => s.total > 0))
            const colours = record.frames.map((f) => f.plate.colours)
            record.uniform = colours.some((n) => n < 32)
            record.mirrorFailure = timing.clip?.some((c) => !c.valid) ?? false
            record.ok = !record.uniform && !record.mirrorFailure
            if (!record.ok)
              record.failure = record.uniform
                ? 'Uniform or near-uniform result'
                : 'Invalid reflected near plane'
          } catch (e) {
            record.failure = String(e.message)
              .split('\n')
              .slice(0, 3)
              .join(' ')
              .replace(/https?:\/\/[^\s]+/g, '(local)')
              .slice(0, 360)
            if (opened) await opened.page.close().catch(() => {})
          }
          writeFileSync(prefix + '.json', JSON.stringify(record) + '\n')
          console.log(
            base,
            record.ok ? 'rendered' : 'held',
            record.frames.length,
            record.p50,
            record.p95,
            record.failure ?? '',
          )
          all.push(record)
        }
    assert.ok(all.length > 0)
    if (arg('only', '.') === '.')
      writeFileSync(
        folder + '/' + output + (side === 288 ? '' : '-w' + side) + '.json',
        JSON.stringify(all) + '\n',
      )
  },
  side,
  height,
)
