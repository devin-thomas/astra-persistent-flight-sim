// Two matched three-second takes. Run this file with cwd set to the
// independently built control first, then from the candidate. No rate,
// input or camera changes between builds. The encoder is outside the app.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { once } from 'node:events'
import { execFileSync, spawn } from 'node:child_process'
import assert from 'node:assert/strict'
import { join, resolve } from 'node:path'
import { run } from '../runner.mjs'
import { open, digest } from './harness.mjs'

const option = (name, otherwise) =>
  process.argv.find((x) => x.startsWith('--' + name + '='))?.slice(name.length + 3) ?? otherwise
const api = option('backend', 'webgl2')
assert.ok(['webgl2', 'webgpu'].includes(api))
const before = process.argv.includes('--before')
const destination = resolve('.test-output/realism/wet-film', api)
const source = resolve(option('control', '../phone-base'), '.test-output/realism/wet-film', api)
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim()
assert.equal(git('status', '--porcelain'), '', 'Use a clean, built checkout.')
const commit = git('rev-parse', 'HEAD')
if (before) assert.equal(commit, '30d019449ea470623117a2f4ded04fa9061483a9')
mkdirSync(destination, { recursive: true })
const size = { width: 960, height: 540 }
const takes = [
  ['rotation', 1010, [1.03, 0.086, 12.5, 35]],
  ['touchdown', 4890, [-1.13, 0.079, 12.9, 35]],
]
const fps = 60,
  count = 3 * fps
const film = { commit, tree: git('rev-parse', 'HEAD:src'), api, fps, count, size, shots: [] }
const matching = before ? null : JSON.parse(readFileSync(join(source, 'manifest.json'), 'utf8'))
if (matching) {
  for (const k of ['api', 'size', 'count', 'fps']) assert.deepEqual(film[k], matching[k])
  assert.notEqual(matching.tree, film.tree)
}
await run(async (browser, origin) => {
  const { page, load, close, call, info, adapter } = await open(browser, origin, api, size, 'balanced', (p) =>
    p.emulateMedia({ reducedMotion: 'no-preference' }),
  )
  film.browser = browser.version()
  film.adapter = digest(adapter)
  if (matching) {
    assert.equal(film.browser, matching.browser)
    assert.equal(film.adapter, matching.adapter)
  }
  const click = async (name) => {
    const scope = (await page.locator('dialog[open]').count()) ? 'dialog[open] ' : ''
    await page
      .locator(scope + '[data-action="' + name + '"]:visible')
      .first()
      .click()
  }
  for (const [index, [id, from, pose]] of takes.entries()) {
    const setup = await load({
      aircraft: 'prop',
      world: 'sound',
      start: 'runway',
      pose,
      effects: { living: 0.2 },
    })
    await click('studio:living')
    await click('showers')
    if (!before) for (const action of ['spray', 'puddles', 'beads']) await click(action)
    await click('continue')
    const input = digest({ id, from, pose, setup, actions: info.examples.hop.slice(3) })
    if (matching) assert.equal(matching.shots[index].input, input)
    let s = 0
    for (const [at, i] of [
      [0, 3],
      [2220, 5],
      [4680, 7],
    ]) {
      if (at > from) break
      if (at > s) await call({ type: 'advance', ticks: at - s })
      await call(info.examples.hop[i])
      s = at
    }
    await call({ type: 'advance', ticks: from - s })
    const path = join(destination, id + '.mkv')
    const encoder = spawn(
      'ffmpeg',
      [
        '-y',
        '-nostdin',
        '-v',
        'error',
        '-threads',
        '2',
        '-f',
        'image2pipe',
        '-framerate',
        String(fps),
        '-vcodec',
        'png',
        '-i',
        'pipe:0',
        '-map_metadata',
        '-1',
        '-an',
        '-c:v',
        'copy',
        path,
      ],
      { stdio: ['pipe', 'ignore', 'inherit'] },
    )
    const done = once(encoder, 'close')
    const frames = []
    try {
      for (let f = 0; f < count; f++) {
        const { state, png, width, height, backend, mode, camera } = await page.evaluate(async () => {
          const { state, backend, mode, camera } = await window.commandFlight({ type: 'advance', ticks: 2 })
          const c = document.querySelector('#sky')
          return {
            state,
            backend,
            mode,
            camera,
            png: c.toDataURL('image/png').split(',')[1],
            width: c.width,
            height: c.height,
          }
        })
        assert.equal(backend, api)
        assert.equal(mode, 'recorded')
        assert.equal(camera, 'orbit')
        assert.equal(state.tick, from + 2 * (f + 1))
        assert.deepEqual({ width, height }, size)
        const raw = Buffer.from(png, 'base64')
        const digestState = digest(state)
        if (matching) assert.equal(matching.shots[index].frames[f].state, digestState)
        if (!encoder.stdin.write(raw)) await once(encoder.stdin, 'drain')
        frames.push({ tick: state.tick, phase: state.phase, state: digestState, png: digest(raw) })
        if (f % 30 === 0) console.log(api, id, f, state.tick, state.phase)
      }
    } finally {
      encoder.stdin.end()
      const [exit] = await done
      assert.equal(exit, 0)
    }
    assert.equal(frames[0].phase, index ? 'air' : 'ground')
    assert.equal(frames.at(-1).phase, index ? 'ground' : 'air')
    const infoOut = JSON.parse(
      execFileSync(
        'ffprobe',
        [
          '-v',
          'error',
          '-count_frames',
          '-select_streams',
          'v:0',
          '-show_entries',
          'stream=codec_name,width,height,nb_read_frames,r_frame_rate',
          '-of',
          'json',
          path,
        ],
        { encoding: 'utf8' },
      ),
    ).streams[0]
    assert.equal(+infoOut.nb_read_frames, count)
    assert.equal(infoOut.r_frame_rate, '60/1')
    assert.equal(infoOut.codec_name, 'png')
    film.shots.push({ id, from, pose, input, frames, sha256: digest(readFileSync(path)) })
  }
  await close()
})
writeFileSync(join(destination, 'manifest.json'), JSON.stringify(film, null, 2) + '\n')
console.log('checked', film.shots.length * count, 'frames', api, before ? 'control' : 'paired')
