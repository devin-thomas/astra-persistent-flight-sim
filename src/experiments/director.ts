import { z } from 'zod'
import { type CameraPose } from '../view/scene.ts'
import { clamp, lerp, turn } from '../engine/random.ts'
export const Pose = z.strictObject({
  azimuth: z.number().min(-1e6).max(1e6),
  elevation: z.number().min(-1.5).max(1.5),
  distance: z.number().min(3).max(1800),
  fov: z.number().min(17).max(110),
})
const Frame = Pose.extend({ t: z.number().min(0).max(86400) })
export const CameraSequence = z
  .strictObject({
    v: z.literal(1),
    frames: z.array(Frame).min(1).max(10000),
  })
  .refine(
    (s) => s.frames.every((f, i) => i === 0 || s.frames[i - 1].t < f.t),
    'Keyframe times must be strictly increasing',
  )
export type Sequence = z.infer<typeof CameraSequence>
export const tracking: Sequence = {
  v: 1,
  frames: [
    { t: 0, azimuth: -1.3, elevation: 0.2, distance: 22, fov: 41 },
    { t: 5, azimuth: -0.47, elevation: 0.53, distance: 29, fov: 37 },
    { t: 10, azimuth: 0.6, elevation: 0.12, distance: 16, fov: 60 },
    { t: 17, azimuth: 2.46, elevation: -0.1, distance: 25, fov: 43 },
  ],
}
export function track(seq: Sequence, seconds: number): CameraPose {
  const f = seq.frames,
    last = f.at(-1)!
  const t = clamp(seconds, 0, last.t)
  let i = f.findIndex((k) => k.t >= t)
  if (i <= 0) {
    const { t: _t, ...pose } = f[0]
    return pose
  }
  const a = f[i - 1],
    b = f[i],
    x = (t - a.t) / (b.t - a.t),
    u = x * x * (3 - 2 * x)
  return {
    elevation: lerp(a.elevation, b.elevation, u),
    azimuth: a.azimuth + turn(b.azimuth - a.azimuth) * u,
    distance: lerp(a.distance, b.distance, u),
    fov: lerp(a.fov, b.fov, u),
  }
}
export class Director {
  sequence: Sequence = structuredClone(tracking)
  start = 0
  recorder?: MediaRecorder
  pieces: Blob[] = []
  result?: Promise<Blob>
  add(pose: CameraPose, t: number) {
    const frames = this.sequence.frames.filter((a) => a.t !== t)
    frames.push({ ...pose, t })
    frames.sort((a, b) => a.t - b.t)
    this.sequence = CameraSequence.parse({ v: 1, frames })
  }
  begin(canvas: HTMLCanvasElement) {
    if (this.recorder?.state === 'recording') throw new Error('A capture is already running')
    if (typeof MediaRecorder === 'undefined' || !canvas.captureStream)
      throw new Error('Recording not available. Save a still or camera JSON.')
    const stream = canvas.captureStream(60)
    let recorder: MediaRecorder
    try {
      recorder = new MediaRecorder(stream, { videoBitsPerSecond: 12000000 })
    } catch (e) {
      stream.getTracks().forEach((t) => t.stop())
      throw e
    }
    this.pieces = []
    this.recorder = recorder
    this.result = new Promise<Blob>((resolve, reject) => {
      recorder.ondataavailable = (e) => {
        if (e.data.size) this.pieces.push(e.data)
      }
      recorder.onerror = () => {
        stream.getTracks().forEach((t) => t.stop())
        reject(new Error('Recording interrupted'))
      }
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop())
        resolve(new Blob(this.pieces, { type: recorder.mimeType }))
      }
    })
    recorder.start(500)
  }
  async end() {
    if (!this.recorder || !this.result) throw new Error('No recording in progress')
    if (this.recorder.state !== 'inactive') this.recorder.stop()
    const clip = await this.result
    this.recorder = undefined
    this.pieces = []
    if (!clip.size) throw new Error('No frames captured')
    return clip
  }
}
export function download(name: string, blob: Blob) {
  const link = document.createElement('a'),
    url = URL.createObjectURL(blob)
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 60000)
}
