// Same shot manifest, clock, backend check, origin and fixture isolation as
// capture.mjs. Each film frame advances exactly two ticks. No seek interpolation.
import { run, out } from '../runner.mjs'
import { open, digest } from './harness.mjs'
import { shots, inspections, viewport, version } from './shots.mjs'
import { mkdirSync, readFileSync, writeFileSync, existsSync, unlinkSync, renameSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
const arg = (key, other) =>
  process.argv.find((x) => x.startsWith('--' + key + '='))?.slice(key.length + 3) ?? other
const profile = arg('profile', 'balanced'),
  backend = arg('backend', 'webgl2'),
  tag = arg('tag', 'working')
const pair = arg('pair', null),
  pattern = new RegExp(arg('only', '.*'))
const directory = out + '/realism/' + tag + '/' + backend + '-' + profile
// Stop between profile batches if a quiet timing run has claimed this machine.
// Resume with --resume after the run. Never discard an in-progress take.
if (existsSync(out + '/realism/benchmark-active')) {
  console.error('Tour paused at a batch boundary for an isolated benchmark. Resume with --resume.')
  process.exit(5)
}
const size = { width: +arg('width', viewport.width), height: +arg('height', viewport.height) }
const list = [...shots, ...inspections]
const by = (id) => list.find((x) => x.id === id)
const movies = [
  ['rotation', by('hop'), 1270, 60],
  ['gear', by('hop'), 1794, 60],
  ['landing', by('hop'), 4590, 60],
  ['contact', by('hop-chase'), 4580, 90],
  ['seat', by('hop-cockpit'), 1260, 90],
  ['sweep', by('tour-prop'), 182, 60],
  ['pan', by('channel'), 0, 240],
  ['glint', by('channel'), 82, 60],
  [
    'west',
    { ...by('east481'), departure: { start: 'air', x: -441, y: 700, z: 0, heading: Math.PI * -0.5 } },
    0,
    132,
  ],
  [
    'east',
    { ...by('east479'), departure: { start: 'air', x: 441, y: 700, z: 0, heading: Math.PI * 0.5 } },
    0,
    132,
  ],
  ['cloud', by('cloud'), 0, 90],
  ['dream', by('tour-halo'), 160, 90],
  ['passage', by('passage'), 0, 240],
  ...shots.filter((x) => x.id.startsWith('tour-')).map((s) => [s.id, s, 0, 240]),
].filter(([id]) => pattern.test(id))
assert.ok(movies.length)
await run(async (browser, origin) => {
  const { page, load, call, info, close, adapter } = await open(browser, origin, backend, size, profile)
  for (const [id, shot, from, count] of movies) {
    const path = directory + '/' + id
    mkdirSync(path, { recursive: true })
    if (process.argv.includes('--resume') && existsSync(path + '/motion.json')) {
      const prior = JSON.parse(readFileSync(path + '/motion.json'))
      assert.equal(prior.commit, execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim())
      assert.deepEqual(prior.shot, shot)
      assert.equal(prior.count, count)
      assert.equal(prior.videoHash, digest(readFileSync(path + '/motion.mp4')))
      if (prior.master) assert.equal(prior.master.hash, digest(readFileSync(path + '/master.mkv')))
      console.log('verified earlier cut', id)
      continue
    }

    const report = {
      id,
      tag,
      commit: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
      dirty: !!execFileSync('git', ['status', '--porcelain'], { encoding: 'utf8' }).trim(),
      utc: new Date().toISOString(),
      version,
      from,
      count,
      profile,
      backend,
      adapter,
      browser: browser.version(),
      size,
      frameRate: 60,
      ticksPerFrame: 2,
      shot,
      setup: await load(shot),
      frames: [],
    }
    const control = pair
      ? JSON.parse(
          readFileSync(out + '/realism/' + pair + '/' + backend + '-' + profile + '/' + id + '/motion.json'),
        )
      : null
    if (control)
      for (const field of [
        'from',
        'count',
        'profile',
        'backend',
        'size',
        'shot',
        'setup',
        'version',
        'browser',
      ])
        assert.deepEqual(report[field], control[field])
    let at = 0
    async function command(next) {
      const take = next - at
      if (!take) return
      await call({ type: 'advance', ticks: take })
      at = next
    }
    const changes = new Map(
      shot.hop
        ? [
            [2220, 5],
            [4680, 7],
          ]
        : [],
    )
    for (const [t, i] of changes)
      if (t < from) {
        await command(t)
        await call(info.examples.hop[i])
      }
    await command(from)
    // Only the four deterministic, no-input-change tours can resume inside
    // a cut. Require a fresh overlap frame at the same two-tick phase and
    // byte-identical RGB carrier before trusting any retained prefix.
    const checkpoint = path + '/in-progress.json'
    const durable = id.startsWith('tour-') && !shot.hop && from === 0 && process.argv.includes('--resume')
    let overlap
    if (durable && existsSync(checkpoint)) {
      const q = JSON.parse(readFileSync(checkpoint))
      for (const k of [
        'commit',
        'backend',
        'browser',
        'adapter',
        'id',
        'profile',
        'size',
        'shot',
        'count',
        'setup',
        'version',
      ])
        assert.deepEqual(report[k], q[k])
      assert.ok(q.frames.length > 0 && q.frames.length <= count)
      for (const [i, f] of q.frames.entries()) {
        assert.equal(f.index, i)
        assert.equal(f.tick, (i + 1) * 2)
        assert.equal(digest(readFileSync(path + '/' + String(i).padStart(4, '0') + '.png')), f.png)
        if (control)
          for (const key of ['tick', 'hash', 'index', 'width', 'height', 'x', 'z', 'y', 'agl'])
            assert.deepEqual(f[key], control.frames[i][key])
      }
      overlap = q.frames.at(-1)
      report.frames = q.frames.slice(0, -1)
      report.resumptions = [...(q.resumptions ?? []), { overlap: overlap.index, previous: q.utc }]
      await command(report.frames.length * 2)
    }
    for (let index = report.frames.length; index < count; index++) {
      if (changes.has(at)) await call(info.examples.hop[changes.get(at)])
      const { state, png, width, height, mode, actual, elapsed } = await page.evaluate(async () => {
        const start = performance.now()
        const a = await window.commandFlight({ type: 'advance', ticks: 2 })
        const c = document.querySelector('#sky')
        const png = c.toDataURL('image/png').split(',')[1]
        return {
          state: a.state,
          png,
          width: c.width,
          height: c.height,
          mode: a.mode,
          actual: a.backend,
          elapsed: performance.now() - start,
        }
      })
      at += 2
      assert.equal(state.tick, at)
      assert.equal(mode, 'recorded')
      assert.equal(actual, backend)
      const buf = Buffer.from(png, 'base64')
      assert.ok(buf.length > 8000, 'empty readback')
      const frame = {
        index,
        tick: at,
        hash: digest(state),
        x: state.x,
        z: state.z,
        y: state.y,
        agl: state.agl,
        width,
        height,
      }
      if (control)
        for (const [k, v] of Object.entries(frame))
          assert.deepEqual(v, control.frames[index][k], id + ' ' + index + ' ' + k)
      if (overlap && index === overlap.index) {
        assert.equal(frame.hash, overlap.hash, 'simulation changed at the restart')
        assert.equal(digest(buf), overlap.png, 'picture changed at the restart')
      }
      report.frames.push({ ...frame, png: digest(buf), renderAndReadMs: elapsed })
      writeFileSync(path + '/' + String(index).padStart(4, '0') + '.png', buf)
      if (durable && ((index + 1) % 5 === 0 || index + 1 === count)) {
        writeFileSync(checkpoint + '.tmp', JSON.stringify(report))
        renameSync(checkpoint + '.tmp', checkpoint)
      }
      if (index % 30 === 0) console.log(id, index, at, width, height)
    }
    const dest = path + '/motion.mp4'
    execFileSync('ffmpeg', [
      '-v',
      'error',
      '-y',
      '-framerate',
      '60',
      '-i',
      path + '/%04d.png',
      '-vf',
      'pad=ceil(iw/2)*2:ceil(ih/2)*2',
      '-frames:v',
      String(count),
      '-c:v',
      'libx264',
      '-threads',
      '3',
      '-preset',
      'veryfast',
      '-pix_fmt',
      'yuv420p',
      '-crf',
      '15',
      '-movflags',
      '+faststart',
      dest,
    ])
    const stream = JSON.parse(
      execFileSync('ffprobe', [
        '-v',
        'error',
        '-select_streams',
        'v:0',
        '-count_frames',
        '-show_entries',
        'stream=height,width,r_frame_rate,nb_read_frames',
        '-of',
        'json',
        dest,
      ]),
    ).streams[0]
    assert.equal(+stream.nb_read_frames, count)
    assert.equal(stream.r_frame_rate, '60/1')
    assert.equal(stream.width, Math.ceil(report.frames[0].width / 2) * 2)
    assert.equal(stream.height, Math.ceil(report.frames[0].height / 2) * 2)
    // Space-bounded long tours: retain every original RGB value, including
    // odd-sized rasters. The 4:2:0 proof above is NEVER the grading master.
    if (process.argv.includes('--vault')) {
      const master = path + '/master.mkv'
      const source = ['-framerate', '60', '-i', path + '/%04d.png', '-frames:v', String(count)]
      execFileSync('ffmpeg', [
        '-v',
        'error',
        '-y',
        '-threads',
        '3',
        ...source,
        '-pix_fmt',
        'rgb24',
        '-c:v',
        'libx264rgb',
        '-crf',
        '0',
        '-threads',
        '3',
        '-preset',
        'veryfast',
        master,
      ])
      const hash = (args) =>
        execFileSync(
          'ffmpeg',
          [
            '-v',
            'error',
            '-threads',
            '2',
            ...args,
            '-pix_fmt',
            'rgb24',
            '-hash',
            'sha256',
            '-f',
            'hash',
            '-',
          ],
          { encoding: 'utf8' },
        ).trim()
      const raw = hash(source)
      assert.equal(hash(['-i', master]), raw)
      const keep = new Set([
        0,
        1,
        Math.floor(count / 2) - 1,
        Math.floor(count / 2),
        Math.floor(count / 2) + 1,
        count - 1,
      ])
      report.master = {
        format: 'lossless RGB / libx264rgb CRF 0',
        raw,
        hash: digest(readFileSync(master)),
        pngIndices: [...keep],
      }
      if (durable && existsSync(checkpoint)) unlinkSync(checkpoint)
      for (let n = 0; n < count; n++)
        if (!keep.has(n)) unlinkSync(path + '/' + String(n).padStart(4, '0') + '.png')
    }
    report.decoded = stream
    report.videoHash = digest(readFileSync(dest))
    writeFileSync(path + '/motion.json', JSON.stringify(report, null, 2) + '\n')
    console.log('complete', id, stream)
  }
  await close()
})
