// Render the simulator's actual flight deck one simulation step group at a time.
// Neither a wall-clock benchmark nor an export from the live MediaRecorder.
// Run from the project root after npm ci && npm run build. Pass --samples to
// inspect the opening, middle and last frame of each shot before a full encode.
import { run, out, evidence } from '../scripts/runner.mjs'
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
const samples = process.argv.includes('--samples')
const fps = 60,
  seconds = 4,
  ticks = 120 / fps
const viewport = { width: 1280, height: 720 }
const folder = out + '/tour-frames'
mkdirSync(folder, { recursive: true })
const shots = [
  { aircraft: 'prop', world: 'sound', roll: -0.31, first: [-1.12, 0.14, 18, 43], last: [-0.1, 0.33, 22, 41] },
  { aircraft: 'glider', world: 'earth', roll: 0.25, first: [-0.1, 0.32, 35, 43], last: [1.21, 0.06, 26, 40] },
  { aircraft: 'jet', world: 'sound', roll: 0.38, first: [1.26, 0.14, 26, 42], last: [0.17, 0.38, 22, 43] },
  {
    aircraft: 'halo',
    world: 'dream',
    roll: -0.26,
    first: [0.19, 0.29, 21, 45],
    last: [-1.72, -0.09, 15, 44],
  },
]
let count = 0
await run(async (browser, origin) => {
  const page = await browser.newPage({ viewport })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.route('**/*', (r) => (new URL(r.request().url()).origin === origin ? r.continue() : r.abort()))
  await page.goto(origin + '/?backend=webgl2&traffic=test')
  await page.waitForFunction(() => !!window.astra)
  await page.evaluate(async () => {
    window.callFlight = async (command) => {
      const a = window.astra,
        reply = await a.execute({ v: 1, seq: a.describe().next, command })
      if (!reply.ok) throw Error(reply.error.detail)
      return reply.value
    }
    await window.callFlight({ type: 'clock', manual: true })
  })
  for (const shot of shots) {
    await page.evaluate(
      async ({ shot, seconds }) => {
        const call = window.callFlight,
          info = window.astra.describe()
        const setup = {
          aircraft: info.aircraft[shot.aircraft],
          world: info.worlds[shot.world],
          start: 'air',
          activity: 'free',
        }
        await call({ type: 'load', setup })
        if (shot.world === 'dream')
          await call({ type: 'experiment', id: 'dream', enabled: true, value: 1.65 })
        await call({ type: 'start' })
        await call({ type: 'controls', value: { roll: shot.roll, pitch: 0.017 } })
        const pose = ([azimuth, elevation, distance, fov], t) => ({ azimuth, elevation, distance, fov, t })
        await call({
          type: 'track',
          sequence: { v: 1, frames: [pose(shot.first, 0), pose(shot.last, seconds)] },
        })
      },
      { shot, seconds },
    )
    const frames = seconds * fps
    let previous = -1
    for (const index of samples ? [0, frames / 2, frames - 1] : Array.from({ length: frames }, (_, i) => i)) {
      const result = await page.evaluate(
        async (n) => {
          const state = await window.callFlight({ type: 'advance', ticks: n })
          const canvas = document.querySelector('canvas#sky')
          return {
            width: canvas.width,
            height: canvas.height,
            phase: state.state.phase,
            frame: canvas.toDataURL('image/png').split(',')[1],
          }
        },
        (index - previous) * ticks,
      )
      previous = index
      assert.equal(result.phase, 'air')
      assert.equal(result.width, viewport.width)
      assert.equal(result.height, viewport.height)
      const png = Buffer.from(result.frame, 'base64')
      assert.ok(png.length > 20000, 'Empty frame')
      const label = samples ? shot.aircraft + index : String(count).padStart(4, '0')
      writeFileSync(folder + '/' + label + '.png', png)
      count++
      if (count % 60 === 0 || samples) console.log(shot.aircraft, label, count)
    }
  }
  assert.deepEqual(errors, [])
  if (samples) return
  assert.equal(count, shots.length * seconds * fps)
  const file = out + '/tour.mp4'
  execFileSync('ffmpeg', [
    '-y',
    '-v',
    'error',
    '-framerate',
    String(fps),
    '-i',
    folder + '/%04d.png',
    '-frames:v',
    String(count),
    '-an',
    '-c:v',
    'libx264',
    '-threads',
    '2',
    '-preset',
    'medium',
    '-crf',
    '18',
    '-pix_fmt',
    'yuv420p',
    '-movflags',
    '+faststart',
    file,
  ])
  const decoded = JSON.parse(
    execFileSync(
      'ffprobe',
      [
        '-v',
        'error',
        '-count_frames',
        '-select_streams',
        'v:0',
        '-show_entries',
        'stream=codec_name,width,height,r_frame_rate,nb_read_frames,duration',
        '-of',
        'json',
        file,
      ],
      { encoding: 'utf8' },
    ),
  ).streams[0]
  assert.equal(Number(decoded.nb_read_frames), count)
  assert.equal(decoded.r_frame_rate, fps + '/1')
  const sums = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-map', '0:v:0', '-f', 'framemd5', '-'], {
    encoding: 'utf8',
  })
  const unique = new Set(
    sums
      .split('\n')
      .filter((s) => s && !s.startsWith('#'))
      .map((s) => s.split(',').at(-1)),
  ).size
  assert.equal(unique, count)
  const sha256 = createHash('sha256').update(readFileSync(file)).digest('hex')
  evidence('tour', {
    browser: browser.version(),
    method: 'Offline, manual 120 Hz simulation; 2 ticks per 60 fps output frame. Not real-time capture.',
    backend: 'WebGL2 / SwiftShader',
    shots,
    decoded,
    unique,
    sha256,
  })
  console.log(decoded, unique, sha256)
})
