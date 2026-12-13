import { spawnSync, execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { out, evidence } from './runner.mjs'
import assert from 'node:assert/strict'
const tasks = [
  'build',
  'security',
  'smoke',
  'schema',
  'test',
  'browser',
  'guest',
  'archive',
  'identity',
  'pilot',
  'studio',
  'gpu',
  'split',
  'shared',
  'survey',
  'inspect',
  'contrast',
  'profile',
]
const keys = [
  'security',
  'compiled-route',
  'graphics',
  'guest',
  'archive',
  'identity',
  'pilot',
  'creative',
  'gpu',
  'split',
  'shared',
  'showcases',
  'accessibility',
  'access-review',
  'profiles',
]
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim()
const sha = git('rev-parse', 'HEAD')
const tree = git('rev-parse', 'HEAD^{tree}')
const started = Date.now()
const results = []
const command = (bin, args) =>
  spawnSync(bin, args, { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024, shell: false })
for (const task of tasks) {
  const start = Date.now()
  console.log('Checking', task)
  const r = command(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['run', task])
  const log = (r.stdout ?? '') + (r.stderr ?? '')
  writeFileSync(out + '/run-' + task + '.log', log)
  const row = { task, exit: r.status, ms: Date.now() - start }
  if (task === 'test') row.tests = Number(log.match(/tests (\d+)/)?.[1] ?? 0)
  if (r.status !== 0) console.log(log.slice(-2600))
  console.log(row)
  results.push(row)
}
const decoded = command('ffprobe', [
  '-v',
  'error',
  '-count_frames',
  '-select_streams',
  'v:0',
  '-show_entries',
  'stream=codec_name,width,height,nb_read_frames',
  '-of',
  'json',
  out + '/capture.webm',
])
const hashes = command('ffmpeg', [
  '-v',
  'error',
  '-i',
  out + '/capture.webm',
  '-map',
  '0:v:0',
  '-f',
  'framemd5',
  '-',
])
const clip = decoded.status === 0 ? JSON.parse(decoded.stdout).streams[0] : null
const visualFrames =
  hashes.status === 0
    ? new Set(
        hashes.stdout
          .split('\n')
          .filter((l) => l && !l.startsWith('#'))
          .map((l) => l.split(',').at(-1)),
      ).size
    : 0
const success = !!clip && Number(clip.nb_read_frames) > 1 && visualFrames > 1
results.push({ task: 'video decode', exit: success ? 0 : 1, clip, visualFrames })
const receipts = []
for (const name of keys) {
  const file = out + '/' + name + '.json'
  const data = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null
  const fresh = data?.commit === sha && Date.parse(data.utc) >= started
  receipts.push({
    name,
    fresh,
    dirty: data?.dirty,
    sha256: data ? createHash('sha256').update(readFileSync(file)).digest('hex') : null,
  })
}
const summary = { tree, started: new Date(started).toISOString(), results, receipts }
evidence('verification', summary)
const failures = results.filter((x) => x.exit !== 0)
if (failures.length) console.log('Failed:', failures)
assert.equal(failures.length, 0)
assert.ok(receipts.every((x) => x.fresh))
assert.equal(git('rev-parse', 'HEAD'), sha)
if (process.env.CI)
  assert.ok(
    receipts.every((x) => x.dirty === false),
    'Verification needs an unmodified checkout',
  )
console.log('All checks passed at', sha)
