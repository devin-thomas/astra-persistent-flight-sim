// Standalone, read-only consistency checks. No SDK, provider, credentials, Git or network required.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'

const source = 'dd5e4bf14add70c7b506a72c2653c7b7bf4a7b62'
const prior = '219ee3be5b13bff8a3229d01db0a75fb8a9834db'
const tree = '08c1646b89a6ce62e2e4586131ba3ed3d8c20ba3'
const base = fileURLToPath(new URL('.', import.meta.url))
const bytes = (path) => readFileSync(join(base, path))
const hex = (path) => createHash('sha256').update(bytes(path)).digest('hex')
const read = (name) => JSON.parse(bytes('checks/' + name + '.json'))
const manifest = JSON.parse(bytes('manifest.json'))
assert.equal(manifest.commit, source)
assert.equal(manifest.tree, tree)
const files = ['checks', 'images'].flatMap((dir) => readdirSync(join(base, dir)).map((n) => dir + '/' + n))
files.push('README.md', 'render-tour.mjs', 'verify.mjs')
assert.deepEqual(Object.keys(manifest.sha256).sort(), files.sort(), 'Evidence files were added or removed')
for (const file of files) assert.equal(hex(file), manifest.sha256[file], file)

const verification = read('verification')
assert.equal(verification.tree, tree)
assert.equal(verification.commit, source)
assert.equal(verification.dirty, false)
const tasks = verification.results
assert.equal(tasks.length, 19)
assert.ok(tasks.every((row) => row.exit === 0))
assert.equal(tasks.find((row) => row.task === 'test').tests, 30)
assert.ok(tasks.find((row) => row.task === 'video decode').visualFrames > 1)
assert.equal(verification.receipts.length, 15)
assert.equal(new Set(verification.receipts.map((row) => row.name)).size, 15)
for (const row of verification.receipts) {
  const receipt = read(row.name)
  assert.equal(hex('checks/' + row.name + '.json'), row.sha256, row.name)
  assert.equal(receipt.commit, source, row.name)
  assert.ok(row.fresh && row.dirty === false && receipt.dirty === false, row.name)
  assert.ok(receipt.utc >= verification.started && receipt.utc <= verification.utc, row.name)
}
const hosted = read('hosted-preview')
assert.equal(hosted.commit, source)
assert.equal(hosted.result, 'pass')
assert.equal(hosted.signedOut.applicationHtml, false)
assert.equal(hosted.signedOut.stableAlias, 302)
assert.equal(hosted.signedOut.sourceDeployment, 302)
for (const build of [hosted.deployment, hosted.qa]) {
  assert.equal(build.state, 'READY')
  assert.equal(build.source, source)
  assert.equal(build.verifiedPreview, true)
}
assert.ok(hosted.deployment.readyAt <= hosted.qa.createdAt)
assert.ok(hosted.lines.includes('matched ' + source))
assert.ok(hosted.lines.includes('synthetic identities removed 2 orphan rows 0'))
assert.equal(hosted.lines.filter((s) => s.startsWith('http ')).length, 31)
assert.equal(hosted.lines.at(-1), 'PASSED ' + source)
assert.equal(read('github-ci').commit, source)
assert.equal(read('github-ci').conclusion, 'success')
assert.equal(read('audit').metadata.vulnerabilities.total, 0)
const checks = read('access-review')
assert.equal(checks.results.length, 9)
assert.ok(
  checks.results.every((r) => r.sample.length > 0 && r.sample.every((s) => s.samples > 0 && s.below === 0)),
)
assert.equal(read('showcases').tested.length, 10)
assert.ok(read('profiles').simulationEqual)
assert.equal(read('pilot').identical, true)
assert.equal(read('shared').revokedCommandAndCaptureDenied, true)
assert.equal(read('graphics').records.find((r) => r.backend === 'webgpu').compute, 133)
const tour = read('tour')
assert.equal(tour.commit, prior)
assert.equal(tour.dirty, false)
assert.equal(tour.sha256, hex('images/tour.mp4'))
assert.equal(tour.decoded.r_frame_rate, '60/1')
assert.equal(Number(tour.decoded.duration), 16)
assert.equal(Number(tour.decoded.nb_read_frames), 960)
assert.equal(tour.unique, 960)
for (const n of ['contrast-before', 'provider-cold-start', 'provider-second', 'provider-recovered']) {
  const detail = read(n)
  assert.equal(detail.commit, prior, n)
  assert.equal(detail.dirty, false, n)
}
assert.ok(Object.values(read('provider-recovered').results).every((r) => r.status === 200))
assert.equal(read('provider-rc-cold').commit, source)
assert.equal(read('provider-rc-cold').dirty, false)
assert.equal(read('public-data').commit, source)
assert.equal(read('public-data').dirty, false)
assert.equal(
  (
    bytes('README.md')
      .toString()
      .match(/^\| \[FLT-\d{3}\]/gm) ?? []
  ).length,
  31,
)
console.log(
  'Verified ' +
    files.length +
    ' digests, ' +
    verification.receipts.length +
    ' linked receipts, ' +
    tasks.length +
    ' outcomes and the deployed contract summary. Source ' +
    source +
    '.',
)
