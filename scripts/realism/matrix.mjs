// Reproducible, serial entry point. Run this from both built checkouts. The
// baseline gets the same diagnostic scripts only; never copy src/ over it.
// Performance sampling is deliberately separate from all image work.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, statfsSync } from 'node:fs'
import { resolve, relative } from 'node:path'
import assert from 'node:assert/strict'
const flag = (key, v) => process.argv.find((s) => s.startsWith('--' + key + '='))?.slice(key.length + 3) ?? v
const code = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
const control = process.argv.includes('--control')
const output = resolve('.test-output/realism')
const baseline = resolve(flag('before', '../flight-realism-control'), '.test-output/realism')
const phases = flag('steps', 'stills,deck,inspection,residency,controls,inputs,tours').split(',')
const apis = flag('backend', 'webgl2,webgpu').split(',')
const profiles = flag('profile', 'balanced,economy,enhanced,extreme').split(',')
const skip = process.argv.includes('--resume')
const imageTag = control ? 'before' : 'after'
const same = (a, b) => assert.deepEqual(a, b)
const exists = (name) => existsSync(output + '/' + name)
if (control) assert.equal(code, 'b336c3c29a5201a614a36c88eec559d709f44657')
else assert.notEqual(code, 'b336c3c29a5201a614a36c88eec559d709f44657')
if (exists('benchmark-active')) throw Error('Benchmark in progress. Do not contaminate the samples.')
const run = (name, args = []) => {
  const argv = ['scripts/realism/' + name + '.mjs', ...args]
  console.log('>>> node ' + argv.join(' '))
  execFileSync(process.execPath, argv, { stdio: 'inherit' })
}
const reader = (name) => JSON.parse(readFileSync(output + '/' + name, 'utf8'))
const match = (tag) => (control ? [] : ['--pair=' + relative(output, baseline + '/' + tag)])
const finish = (file, n) =>
  skip &&
  exists(file) &&
  reader(file).commit === code &&
  reader(file).frames?.length === n &&
  reader(file).contexts >= Math.max(2, +flag('rounds', '2'))
const standard = (api, profile) => ['--backend=' + api, '--profile=' + profile]
for (const task of phases) {
  if (['stills', 'deck', 'inspection'].includes(task)) {
    for (const backend of apis)
      for (const profile of ['balanced', 'economy']) {
        if (profile === 'economy' && (backend === 'webgpu' || task === 'inspection')) continue
        const suffix = profile === 'economy' ? '-low' : task === 'inspection' ? '-all' : ''
        const tag = imageTag + suffix
        const common = [...standard(backend, profile), '--tag=' + tag]
        if (task === 'deck') {
          const name = tag + '/' + backend + '-deck.json'
          if (
            skip &&
            exists(name) &&
            reader(name).length === 4 &&
            reader(name).every((row) => row.source === code)
          )
            continue
          run('deck', common)
        } else {
          const n = task === 'inspection' ? 97 : 55
          if (finish(tag + '/' + backend + '.json', n)) continue
          run('capture', [
            ...common,
            ...match('before' + suffix),
            '--rounds=' + flag('rounds', '2'),
            ...(task === 'inspection' ? ['--inspections'] : []),
            ...(skip ? ['--resume'] : []),
          ])
          same(reader(tag + '/' + backend + '.json').frames.length, n)
          assert.ok(reader(tag + '/' + backend + '.json').contexts >= 2)
        }
      }
  } else if (task === 'residency') {
    run('residency', [
      '--tag=' + (control ? 'base' : 'current'),
      '--cycles=' + (control ? '2' : '10'),
      '--backend=' + apis.join(','),
    ])
  } else if (task === 'controls' && !control) {
    for (const suite of ['rig', 'shimmer', 'controls', 'traffic', 'umbra', 'meter', 'atelier']) {
      run(suite, ['--backend=' + apis.join(','), ...(suite === 'rig' ? ['--stress'] : [])])
    }
  } else if (task === 'inputs' && !control) {
    run('player', ['--backend=' + apis.join(',')])
    for (const dpr of [1, 2, 3]) run('recovery', ['--backend=' + apis.join(','), '--dpr=' + dpr])
    execFileSync(process.execPath, ['scripts/shared.mjs', '--profiles'], { stdio: 'inherit' })
  } else if (task === 'tours' || task === 'extra') {
    for (const api of apis)
      for (const profile of task === 'extra' ? ['balanced'] : profiles) {
        const { bavail, bsize } = statfsSync('.')
        if (bavail * bsize < 1099511620)
          throw Error('Less than 1 GiB remains. Move the completed, hashed masters before resuming.')
        const names =
          task === 'extra'
            ? '^(rotation|gear|landing|contact|seat|sweep|pan|glint|west|east|cloud|dream|passage)$'
            : '^tour-'
        run('motion', [
          ...standard(api, profile),
          '--tag=' + (control ? 'before-motion' : 'motion'),
          ...match('before-motion'),
          '--only=' + names,
          '--vault',
          ...(skip ? ['--resume'] : []),
        ])
      }
  } else if (!['controls', 'inputs'].includes(task)) throw Error('Unknown matrix stage: ' + task)
}
