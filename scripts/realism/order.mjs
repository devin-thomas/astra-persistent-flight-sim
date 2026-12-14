// Each bench process opens a fresh browser and one renderer. Do not run
// concurrent captures during the release pass. Keep pilot runs separate.
import { execFileSync } from 'node:child_process'
import { readFileSync, mkdirSync, writeFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
import { digest } from './harness.mjs'
const arg = (k, v) => process.argv.find((x) => x.startsWith('--' + k + '='))?.slice(k.length + 3) ?? v
const worktrees = [arg('before', '../flight-realism-control'), arg('after', '.')].map((p) => resolve(p))
const pairs = +arg('pairs', 3),
  warm = +arg('warm', 60),
  count = +arg('count', 240),
  tag = arg('tag', 'matched')
const root = resolve('.test-output/realism/paired', tag)
const median = (x) => [...x].sort((a, b) => a - b)[Math.floor(x.length / 2)]
const sample = (x) => ({ median: median(x), range: [Math.min(...x), Math.max(...x)] })
const reader = (cwd, name) => readFileSync(resolve(cwd, 'scripts/realism', name + '.mjs'))
for (const file of ['harness', 'shots', 'bench'])
  assert.equal(digest(reader(worktrees[0], file)), digest(reader(worktrees[1], file)), file + ' mismatch')
mkdirSync(root, { recursive: true })
for (const api of arg('backend', 'webgl2,webgpu').split(','))
  for (const quality of arg('profile', 'economy,balanced').split(',')) {
    const rows = []
    const target = resolve(root, [api, quality].join('-') + '.json')
    for (let p = 0; p < pairs; p++) {
      const suffix = tag + '-' + p
      const pair = []
      for (const i of p % 2 === 0 ? [0, 1] : [1, 0]) {
        const cwd = worktrees[i]
        const name = resolve(cwd, '.test-output/realism/bench', [suffix, api, quality].join('-') + '.json')
        if (!process.argv.includes('--resume') || !existsSync(name)) {
          const args = [
            'scripts/realism/bench.mjs',
            '--tag=' + suffix,
            '--backend=' + api,
            '--profile=' + quality,
            '--warm=' + warm,
            '--count=' + count,
          ]
          execFileSync(process.execPath, args, { cwd, stdio: ['ignore', 'pipe', 'inherit'] })
        }
        const { frames, ...report } = JSON.parse(readFileSync(name))
        assert.equal(report.warm, warm)
        assert.equal(report.count, count)
        assert.equal(frames.length, warm + count)
        assert.ok(frames.every((x, j) => x.tick === (j + 1) * 2))
        for (const ms of [16.67, 8.33])
          report['rafOver' + ms] = frames.slice(warm).filter((f) => f.raf > ms * 1.5).length
        pair[i] = { ...report, framesHash: digest(frames) }
        console.log(
          tag,
          api,
          quality,
          p,
          i ? 'build' : 'base',
          report.summary.total,
          report.summary.tri[0],
          report.width,
          report.height,
        )
      }
      for (const key of ['stateHash', 'width', 'height', 'backend', 'profile', 'browser', 'adapter'])
        assert.deepEqual(pair[0][key], pair[1][key], key)
      assert.deepEqual(pair[0].shot, pair[1].shot)
      const total = pair[1].summary.total.map((x, i) => x / pair[0].summary.total[i])
      rows.push({
        first: p % 2 === 0 ? 'before' : 'candidate',
        before: pair[0],
        candidate: pair[1],
        ratio: total,
      })
      const ranges = [0, 1, 2, 3].map((i) => sample(rows.map((r) => r.ratio[i])))
      const limit = quality === 'economy' ? 1.25 : 1.35
      const valid = rows.length >= 3 && count >= 240 && warm >= 60
      const pass = valid ? ranges.slice(0, 2).every((m) => m.median <= limit) : null
      writeFileSync(
        target,
        JSON.stringify({ quality, api, tag, warm, count, rows, ranges, limit, pass }, null, 2) + '\n',
      )
      console.log(
        'ratios',
        ranges.map((x) => x.median.toFixed(3)),
        pass,
      )
    }
  }
