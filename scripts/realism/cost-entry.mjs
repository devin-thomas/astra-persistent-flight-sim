import * as T from 'three/webgpu'
import { graphics } from '../../src/view/render.ts'
import { Flight, original } from '../../src/engine/game.ts'
import { View } from '../../src/view/scene.ts'
import { profiles } from '../../src/engine/quality.ts'
import { footprint, outputCost } from './ledger.mjs'
import { pass, renderOutput } from 'three/tsl'
import { fxaa } from 'three/addons/tsl/display/FXAANode.js'
window.launch = async (backend, { aa = 'msaa', quality = 'balanced', basic = false }) => {
  const losses = []
  const g = await graphics((why) => losses.push(why), backend === 'webgl2', aa === 'msaa')
  g.mount(document.body)
  const r = g.renderer
  if (basic) r.shadowMap.type = T.BasicShadowMap
  const flight = new Flight({ ...original, start: 'air', activity: 'free' })
  for (let i = 0; i < 242; i++) flight.advance({ ...flight.state.controls, roll: -0.31, pitch: 0.017 })
  if (!Number.isFinite(flight.state.speed + flight.state.x + flight.state.y + flight.state.z))
    throw new Error('Invalid flight')
  const view = new View(g, flight, profiles[quality])
  view.mode = 'orbit'
  view.pose = { azimuth: -0.606, elevation: 0.236, distance: 20, fov: 42 }
  const { scene, camera } = view
  view.draw(false, 0, true)
  const basicMat = new T.MeshBasicMaterial({ color: '#7b898f' })
  const skymat = new T.MeshBasicMaterial({
    color: '#bfdbf4',
    side: T.BackSide,
    fog: false,
    depthWrite: false,
  })
  const cloud = view.environment.group.children.filter((c) => c.isMesh)
  const shadow = view.environment.key
  const spatial = (scene, camera) => {
    const pipeline = new T.RenderPipeline(r),
      opaque = pass(scene, camera, { samples: 0 })
    pipeline.outputColorTransform = false
    pipeline.outputNode = fxaa(renderOutput(opaque, T.NeutralToneMapping, T.SRGBColorSpace))
    return {
      render: () => pipeline.render(),
      dispose: () => {
        opaque.dispose()
        pipeline.dispose()
      },
    }
  }
  const post = aa === 'fxaa' ? spatial(scene, camera) : null
  const render = () => (post ? post.render() : r.render(scene, camera))
  const clock = performance.now.bind(performance)
  function glFence() {
    const gl = g.canvas.getContext('webgl2')
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
    gl.flush()
    return new Promise((resolve, reject) => {
      const ch = new MessageChannel()
      ch.port1.onmessage = () => {
        const state = gl.clientWaitSync(sync, 0, 0)
        if (state === gl.TIMEOUT_EXPIRED) return ch.port2.postMessage(1)
        gl.deleteSync(sync)
        ch.port1.close()
        ch.port2.close()
        if (state === gl.WAIT_FAILED) reject(new Error('fence failed'))
        else resolve()
      }
      ch.port2.postMessage(1)
    })
  }
  const finish = () => (g.device ? g.device.queue.onSubmittedWorkDone() : glFence())
  const contacts = footprint([view])
  async function timings(mode, n) {
    const undo = []
    const set = (o, k, v) => {
      const b = o[k]
      o[k] = v
      undo.push(() => {
        o[k] = b
      })
    }
    // Freeze only the directional depth submission. The same fixed
    // frame still samples its original depth map, so receiver work stays.
    // 'shadow' is the separate no-depth/no-sampling control.
    if (mode === 'freeze') {
      set(shadow.shadow, 'autoUpdate', false)
      set(shadow.shadow, 'needsUpdate', false)
    }
    if (mode === 'atmosphere') set(scene, 'fogNode', null)
    if (mode === 'bulksky') set(view.environment.sky, 'material', skymat)
    if (mode === 'shadow') set(shadow, 'castShadow', false)
    if (mode === 'air') for (const x of cloud) set(x, 'visible', false)
    if (mode === 'plane') set(view.plane.body, 'visible', false)
    if (mode === 'airport') set(view.field, 'visible', false)
    if (mode === 'bare') set(view.terrain.group, 'visible', false)
    if (mode === 'sky') for (const x of cloud) if (x.name.startsWith('sky')) set(x, 'visible', false)
    scene.traverse((o) => {
      if (!o.isMesh) return
      if (mode === 'trees' && o.userData.sharedCrown) set(o, 'visible', false)
      if ((mode === 'sea' || mode === 'surfaces') && o.name === 'water') set(o, 'material', basicMat)
      if ((mode === 'rock' || mode === 'surfaces') && o.name === 'ground') set(o, 'material', basicMat)
    })
    const rows = []
    for (let i = 0; i < 3 + n; i++) {
      const stats = window.countWork()
      const start = clock()
      render()
      const submit = clock()
      await finish()
      if (i >= 3)
        rows.push({
          total: clock() - start,
          cpu: submit - start,
          calls: stats.calls,
          tri: stats.triangles,
          passes: stats.passes,
          bytes: stats.bytes,
          submits: stats.submits,
        })
    }
    const output = outputCost(g),
      memory = { ...r.info.memory }
    // Never inspect an expired default framebuffer. This additional
    // untimed draw and synchronous read run outside the sample window.
    let image = null
    if (mode === 'full' || mode === 'full-repeat' || mode === 'freeze') {
      render()
      image = g.canvas.toDataURL('image/png').split(',')[1]
      await finish()
    }
    for (const restore of undo) restore()
    return { mode, rows, output, memory, losses, image }
  }
  window.lab = {
    timings,
    dispose: async () => {
      post?.dispose()
      skymat.dispose()
      basicMat.dispose()
      view.release()
      flight.release()
      await g.dispose()
    },
  }
  return { backend: g.backend, aa, basic, samples: r.samples, quality, contacts }
}
