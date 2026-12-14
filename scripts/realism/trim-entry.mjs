import * as T from 'three/webgpu'
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js'
import { graphics, release } from '../../src/view/render.ts'
window.launch = async (backend) => {
  const failures = []
  const g = await graphics((reason) => failures.push(reason), backend === 'webgl2', false)
  g.mount(document.body)
  g.resize()
  const r = g.renderer
  const loader = new KTX2Loader().detectSupport(r)
  const gl = backend === 'webgl2' ? g.canvas.getContext('webgl2') : undefined
  const bc = gl
    ? !!gl.getExtension('WEBGL_compressed_texture_s3tc')
    : g.device.features.has('texture-compression-bc')
  const coarse = new T.DataTexture(
    Uint8Array.from({ length: 16 * 16 * 4 }, (_, i) => (i % 4 === 3 ? 255 : i % 4 === 1 ? 52 : 128)),
    16,
    16,
  )
  coarse.needsUpdate = true
  const m = new T.MeshStandardMaterial({ map: coarse, metalness: 0.24, roughness: 0.35 })
  const plane = new T.Mesh(new T.PlaneGeometry(2, 2), m)
  const scene = new T.Scene(),
    light = new T.DirectionalLight(0xfff0db, 2.2)
  scene.add(plane, light, new T.HemisphereLight(0xd5ebff, 0x8c8879, 1.6))
  const camera = new T.PerspectiveCamera(50, 1, 0.1, 20)
  camera.position.z = 2.3
  let generation = 0,
    retired = 0
  const bytes = 16 * 16 * 4
  const owner = new Set([coarse])
  function activate(texture) {
    const old = m.map
    m.map = texture
    m.needsUpdate = true
    if (old !== coarse && old !== texture) {
      old.dispose()
      owner.delete(old)
      retired++
    }
  }
  const workerCode =
    'self.onmessage=async e=>{try{const response=await fetch(e.data);if(!response.ok)throw Error();const b=await response.arrayBuffer();postMessage(b,[b])}catch{postMessage(null)}};postMessage("ready")'
  async function request(kind) {
    const code = new Blob([workerCode], { type: 'text/javascript' })
    const url = URL.createObjectURL(code)
    const started = performance.now()
    const worker = new Worker(url)
    try {
      return await new Promise((resolve, reject) => {
        let readyAt
        worker.onmessage = (event) => {
          if (event.data === 'ready') {
            readyAt = performance.now()
            if (kind === 'failed-worker') {
              worker.terminate()
              reject(Error('transport worker terminated'))
              return
            }
            worker.postMessage(
              new URL('/fixtures/' + (kind === 'png' ? 'trim.png' : kind + '.ktx2'), location.href).href,
            )
          } else if (event.data === null) reject(Error('missing local fixture'))
          else
            resolve({
              data: event.data,
              workerMs: readyAt - started,
              transferMs: performance.now() - readyAt,
            })
        }
        worker.onerror = (e) => {
          e.preventDefault()
          reject(Error('worker startup failed'))
        }
      })
    } finally {
      worker.terminate()
      URL.revokeObjectURL(url)
    }
  }
  const parse = (bytes) => new Promise((resolve, reject) => loader.parse(bytes, resolve, reject))
  async function run(kind) {
    activate(coarse)
    const stamp = ++generation
    const info = { kind, stamp, coarseBytes: bytes }
    let reason, pending
    try {
      if (kind === 'offline') throw Error('local asset offline')
      if (kind === 'unsupported' || (kind === 'bc1' && !bc)) throw Error('unsupported BC1')
      if (kind !== 'base') {
        const requested = kind === 'cancelled' ? 'rgba' : kind
        const { data, workerMs, transferMs } = await request(requested)
        const decoding = performance.now()
        if (kind === 'png') {
          const bitmap = await createImageBitmap(new Blob([data], { type: 'image/png' }), {
            premultiplyAlpha: 'none',
            colorSpaceConversion: 'none',
          })
          pending = new T.Texture(bitmap)
          pending.needsUpdate = true
          pending.flipY = false
        } else pending = await parse(data)
        owner.add(pending)
        Object.assign(info, {
          workerMs,
          transferMs,
          dataBytes: data.byteLength,
          decodeMs: performance.now() - decoding,
          format: pending.format,
          compressed: !!pending.isCompressedTexture,
          levels: pending.mipmaps.length,
          generates: pending.generateMipmaps,
        })
        if (kind === 'cancelled') generation++
        if (stamp !== generation) {
          pending.dispose()
          owner.delete(pending)
          retired++
          throw Error('stale generation')
        }
        activate(pending)
      }
    } catch (e) {
      reason = e.message
    }
    const start = performance.now(),
      images = []
    for (let frame = 0; frame < 3; frame++) {
      light.position.set(frame - 1, 1.2, 2)
      camera.position.z = frame === 1 ? 5.8 : 2.3
      plane.rotation.y = frame === 1 ? 0.79 : 0
      r.render(scene, camera)
      if (frame === 0) info.submitMs = performance.now() - start
      images.push(g.canvas.toDataURL('image/png').split(',')[1])
      if (frame === 0) info.uploadDrawReadMs = performance.now() - start
    }
    if (g.device) await g.device.queue.onSubmittedWorkDone()
    const coarseOnly = m.map === coarse
    if (kind === 'png' && !coarseOnly) m.map.image.close()
    return { info, reason, images, live: owner.size, retired, coarseOnly, failures }
  }
  window.lab = {
    run,
    dispose: async () => {
      activate(coarse)
      release(scene)
      loader.dispose()
      await g.dispose()
    },
  }
  return { backend: g.backend, bc, worker: loader.workerConfig }
}
