// Rebuild proofs sequentially on one machine. The only old build accepted
// here is the phone release, not the earlier art direction control.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'

const root = process.cwd()
const flags = process.argv.slice(2)
const film = flags.includes('--film')
const receiptsOnly = flags.includes('--receipts-only')
const split = flags.includes('--split-guests')
assert.ok(!split || receiptsOnly, 'Split guest runs are for existing evidence only')
const ctl = flags.filter((x) => x.startsWith('--control='))
assert.ok(ctl.length <= 1)
assert.ok(
  flags.every((x) => ['--film', '--receipts-only', '--split-guests', ...ctl].includes(x)),
  'Unknown argument',
)
const control = ctl.length ? resolve(ctl[0].slice(10)) : null
assert.ok(!film || control, 'Use --film with --control=../phone-base')
const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim()
for (const dir of [root, control].filter(Boolean)) {
  assert.equal(git(dir, 'status', '--porcelain'), '', 'Use a clean checkout')
  if (!receiptsOnly) assert.ok(existsSync(join(dir, 'dist/index.html')), 'Build each checkout first')
  assert.ok(!existsSync(join(dir, '.test-output/realism/benchmark-active')), 'Benchmark in progress')
}
if (control) {
  assert.notEqual(root, control)
  assert.equal(git(control, 'rev-parse', 'HEAD'), '30d019449ea470623117a2f4ded04fa9061483a9')
  assert.notEqual(git(control, 'rev-parse', 'HEAD:src'), git(root, 'rev-parse', 'HEAD:src'))
}
const run = (name, args = [], cwd = root) => {
  console.log('Checking', name, cwd === root ? 'candidate' : 'control')
  const file = join(import.meta.dirname, name + '.mjs')
  execFileSync(process.execPath, [file, ...args], { stdio: 'inherit', cwd })
}
if (control) {
  if (!receiptsOnly)
    for (const dir of [control, root])
      run(
        'capture',
        ['--inspections', '--only=^west(479|481)$', '--tag=runway', '--rounds=1', '--clean-only'],
        dir,
      )
  run('runway-check', ['--control=' + join(control, '.test-output/realism/runway')])
}
if (!receiptsOnly) for (const task of ['wet-loss', 'haze', 'wet-takeoff', 'showers', 'wet-phone']) run(task)
run('wet-audit', split ? ['--split-guests'] : [])
if (film) {
  if (!receiptsOnly) {
    run('wet-film', ['--before'], control)
    run('wet-film', ['--control=' + control])
  }
  run('wet-compare', ['--control=' + control])
}
