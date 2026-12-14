// FLT-065/066/067/069/071. Deliberately outside the shipped module graph.
// Actual render passes on the actual aircraft, not Photoshop stand-ins.
// Each launch owns one scene, one experiment and independent disposal.
import * as T from 'three/webgpu'
import {
  pass,
  output,
  mrt,
  normalViewGeometry,
  velocity,
  vec2,
  vec3,
  vec4,
  float,
  int,
  uniform,
  materialMetalness,
  materialRoughness,
  screenUV,
  texture,
  mix,
  positionWorld,
  smoothstep,
} from 'three/tsl'
import { ao } from 'three/addons/tsl/display/GTAONode.js'
import { ssgi } from 'three/addons/tsl/display/SSGINode.js'
import { ssr } from 'three/addons/tsl/display/SSRNode.js'
import { traa } from 'three/addons/tsl/display/TRAANode.js'
import { taau } from 'three/addons/tsl/display/TAAUNode.js'
import { dof } from 'three/addons/tsl/display/DepthOfFieldNode.js'
import { bloom } from 'three/addons/tsl/display/BloomNode.js'
import { motionBlur } from 'three/addons/tsl/display/MotionBlur.js'
import { depthAwareBlur } from 'three/addons/tsl/display/depthAwareBlur.js'
import { CSMShadowNode } from 'three/addons/csm/CSMShadowNode.js'
import { graphics } from '../../src/view/render.ts'
import { View } from '../../src/view/scene.ts'
import { profiles } from '../../src/engine/quality.ts'
import { Flight, original } from '../../src/engine/game.ts'
import { sunVector } from '../../src/view/optics.ts'

const temporal = new Set(['traa', 'taau'])
const resetEvents = [
  'pause',
  'seek',
  'cut',
  'jump',
  'resize',
  'reseed',
  'recovery',
  'rebase',
  'hidden',
  'new-camera',
]
const recipe = {
  version: 1,
  allowedCamera: 'offline-orbit',
  sensor: { widthMm: 36, exposure: 1.02 },
  focusDistanceM: 9,
  shutterAngle: 90,
  extractionFloor: 1.1,
  maxExposureEV: 0.36,
  halfLifeSec: 0.65,
}
function exposure(ev, target, dt, transition, reduced) {
  if (reduced || resetEvents.includes(transition)) return 0
  if (transition === 'still') return ev
  return (
    ev +
    (T.MathUtils.clamp(target, -recipe.maxExposureEV, recipe.maxExposureEV) - ev) *
      (1 - 2 ** (-Math.max(0, dt) / recipe.halfLifeSec))
  )
}
function authorized(recipe, camera, reduced) {
  return recipe?.version === 1 && camera === recipe.allowedCamera && !reduced
}
function policy() {
  const list = ['pilot', 'remote', 'cockpit', 'hud', 'offline-orbit']
  const exposureResponse = []
  let k = 0
  for (let i = 0; i < 120; i++) {
    k = exposure(k, i < 60 ? 4 : -4, 1 / 60, 'step', false)
    exposureResponse.push(k)
  }
  return {
    recipe,
    exposureResponse,
    held: exposure(k, 1, 1, 'still', false) === k,
    reduced: authorized(recipe, 'offline-orbit', true),
    legacy: authorized(null, 'offline-orbit', false),
    camera: list.map((c) => [c, authorized(recipe, c, false)]),
    zero: resetEvents.map((event) => [event, exposure(k, 1, 1, event, false)]),
  }
}
// A reflected camera with an oblique near plane. Hand the uncopied side of
// the clip volume to the clear pass; it falls back to the production sky.
function mirror(g, view, apron) {
  const runway = view.scene.getObjectByName('runway')
  const level = apron ? runway.getWorldPosition(new T.Vector3()).y : 0
  const r = g.renderer,
    cam = new T.PerspectiveCamera()
  const w = Math.ceil(g.canvas.width / 2),
    h = Math.ceil(g.canvas.height / 2)
  const target = new T.RenderTarget(w, h, { type: T.HalfFloatType, depthBuffer: true, samples: 0 })
  target.texture.name = 'study/half-ramp'
  const transform = uniform(new T.Matrix4())
  const clip = transform.mul(vec4(positionWorld, 1)),
    xy = clip.xy.div(clip.w).mul(0.5).add(0.5)
  const coord = g.backend === 'webgpu' ? vec2(xy.x, xy.y.oneMinus()) : xy
  const reflection = texture(target.texture, coord)
  const validity = smoothstep(0, 0.055, xy.x.min(xy.y).min(xy.x.oneMinus()).min(xy.y.oneMinus())).mul(
    smoothstep(0.1, 1, clip.w),
  )
  const wet = []
  view.scene.traverse((o) => {
    if ((o.name === 'water' || (apron && o.name === 'runway')) && o.isMesh) wet.push(o)
  })
  const mat = apron ? runway.material : view.terrain.sea.mat
  const original = mat.colorNode
  // Isolate geometry alignment. The real wave/Fresnel response remains
  // underneath a bounded local contribution. Untouched on an empty texel.
  mat.colorNode = mix(original, reflection.rgb, validity.mul(reflection.a).mul(0.28))
  const near = new T.Vector3(),
    dir = new T.Vector3(),
    plane = new T.Plane()
  const normal = new T.Vector3(0, 1, 0)
  const q = new T.Vector4(),
    c = new T.Vector4()
  const checks = []
  function draw() {
    const real = view.camera
    cam.copy(real)
    real.updateMatrixWorld()
    real.getWorldDirection(dir)
    cam.position.y = 2 * level - real.position.y
    dir.y *= -1
    cam.up.set(0, 1, 0).applyQuaternion(real.quaternion)
    cam.up.y *= -1
    cam.lookAt(near.copy(cam.position).add(dir))
    cam.updateMatrixWorld()
    cam.coordinateSystem = r.coordinateSystem
    cam.updateProjectionMatrix()
    plane.set(normal, -level - 0.015).applyMatrix4(cam.matrixWorldInverse)
    c.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant)
    q.set(Math.sign(c.x) || 1, Math.sign(c.y) || 1, 1, 1).applyMatrix4(cam.projectionMatrixInverse)
    const gpu = g.backend === 'webgpu'
    c.multiplyScalar((gpu ? 1 : 2) / c.dot(q))
    const e = cam.projectionMatrix.elements
    e[2] = c.x
    e[6] = c.y
    e[10] = c.z + (gpu ? 0 : 1)
    e[14] = c.w
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
    transform.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)
    // Test two points on the same vertical at the reflected centre-line.
    // With a grazing upturned camera, its centre ray never reaches tarmac.
    // Test the lower forward ray in both fixtures and reject a real miss.
    const groundRay = new T.Vector3(0, -0.76, 0.5).unproject(real).sub(real.position).normalize()
    groundRay.y *= -1
    const contact = cam.position
      .clone()
      .addScaledVector(groundRay, (level - cam.position.y) / Math.max(1e-5, groundRay.y))
    const error = [-0.12, 0.12].map((d) => {
      const p = contact.clone()
      p.y += d
      return p.applyMatrix4(transform.value).z + (gpu ? 0 : 1)
    })
    checks.push({ error, level, slope: groundRay.y, valid: groundRay.y > 0 && error[0] < 0 && error[1] > 0 })
    const saved = wet.map((o) => o.visible),
      sky = view.environment.sky
    const skyWas = sky.visible
    const was = r.getRenderTarget(),
      clr = r.getClearColor(new T.Color()),
      alpha = r.getClearAlpha()
    for (const o of wet) o.visible = false
    sky.visible = false
    try {
      r.setClearColor(0, 0)
      r.setRenderTarget(target)
      r.clear()
      r.render(view.scene, cam)
    } finally {
      r.setRenderTarget(was)
      r.setClearColor(clr, alpha)
      sky.visible = skyWas
      wet.forEach((o, i) => (o.visible = saved[i]))
    }
  }
  return {
    draw,
    checks,
    targetBytes: w * h * 12,
    dispose() {
      mat.colorNode = original
      target.dispose()
    },
  }
}
window.launch = async (backend, { mode, subject, samples = 8 }) => {
  const coast = subject === 'coast',
    parked = subject === 'apron'
  const opaque = [
    'gtao',
    'gtao-hi',
    'ssgi',
    'ssr',
    'ssr-hit',
    'ssr-only',
    'validity',
    'opaque-msaa',
    'normals',
    'velocity',
    'traa',
    'taau',
    'motion',
    'mrt',
    'native',
    'reference',
  ].includes(mode)
  const useMsaa = ['spatial', 'opaque-msaa', 'csm2', 'csm3', 'cascade-control', 'planar'].includes(mode)
  const losses = []
  const g = await graphics((why) => losses.push(why), backend === 'webgl2', useMsaa)
  g.mount(document.body)
  const f = new Flight({ ...original, start: parked ? 'runway' : 'air', activity: 'free' })
  if (!parked) for (let i = 0; i < 242; i++) f.advance({ ...f.state.controls, roll: -0.31, pitch: 0.017 })
  const v = new View(g, f, profiles.balanced)
  v.mode = 'orbit'
  const r = g.renderer
  if (mode === 'reference') g.resize(4)
  const dim = [g.canvas.width, g.canvas.height]
  const cascade = mode === 'csm2' || mode === 'csm3'
  const key = v.environment.key
  let csm
  if (cascade) {
    const n = mode === 'csm2' ? 2 : 3
    key.shadow.mapSize.set(512, 512)
    // The CSM child lights use their own default PCF footprint.
    delete key.shadow.filterNode
    csm = new CSMShadowNode(key, { cascades: n, mode: 'practical', maxFar: 315, lightMargin: 32 })
    csm.fade = true
    key.shadow.shadowNode = csm
  }
  let changedSide = false
  const skipped = new Set(),
    halt = {}
  const sawCascade = cascade || mode === 'cascade-control'
  function update(i, cut = false) {
    const a = i * 0.003
    const pose = coast
      ? [-1.2 + i * 0.17, 0.236, 20, 42]
      : parked
        ? [1.295 + a, -0.054, 9, 35]
        : [-0.94 + a, 0.17, 17, 43]
    if (cut) changedSide = true
    if (changedSide) pose[0] += 1.9
    const [azimuth, elevation, distance, fov] = pose
    v.pose = { azimuth, elevation, distance, fov }
    if (sawCascade) {
      v.environment.rig.state.sun.copy(sunVector(26, 12))
      v.pose = { azimuth: 0.8, elevation: 0.28, distance: Math.max(8, i), fov: 43 }
    }
    // Let the game finish all transforms and culling. Stop immediately
    // before its direct submit. The study then owns this one submit.
    try {
      v.draw(false, 0, true, 0, { east: 5.8, north: 2.3 }, parked ? 0.78 : 0, () => {
        throw halt
      })
    } catch (err) {
      if (err !== halt) throw err
    }
    if (cascade && csm.lights?.length) {
      // Match the fitted map's 0.52-pixel normal offset until the map becomes
      // too coarse. Cap at 6 cm: larger offsets visibly separate small tyres.
      for (const l of csm.lights) {
        const c = l.shadow.camera,
          span = c.right - c.left
        l.shadow.normalBias = Math.min(0.06, (0.52 * span) / l.shadow.mapSize.x)
      }
    }
    if (opaque) {
      v.scene.traverse((o) => {
        if (o.isMesh && (o.material?.transparent || o.name === 'sky and layered clouds')) {
          skipped.add(o.uuid)
          o.visible = false
        }
      })
    }
  }
  update(0)
  let mirrored = mode === 'planar' ? mirror(g, v, parked) : undefined
  let scenePass,
    pipeline,
    effect,
    weight,
    render,
    history = 0
  function configure() {
    if (
      useMsaa ||
      mode === 'reference' ||
      mode === 'native' ||
      mode === 'glass-control' ||
      mode === 'adapt'
    ) {
      render = () => {
        mirrored?.draw()
        r.render(v.scene, v.camera)
      }
      return
    }
    scenePass = pass(v.scene, v.camera, { samples: 0 })
    if (mode === 'taau') scenePass.setResolutionScale(0.67)
    if (opaque)
      scenePass.setMRT(
        mrt({
          output,
          orientation: vec4(normalViewGeometry, materialRoughness),
          movement: vec4(velocity, materialMetalness, 1),
        }),
      )
    const color = scenePass.getTextureNode('output')
    const depth = scenePass.getTextureNode('depth')
    const surface = opaque ? scenePass.getTextureNode('orientation') : undefined
    const drift = opaque ? scenePass.getTextureNode('movement') : undefined
    const valid = depth.lessThan(0.999999).select(float(1), float(0))
    const edge = screenUV.min(screenUV.oneMinus())
    const reliability = smoothstep(0.01, 0.12, edge.x.min(edge.y)).mul(valid)
    pipeline = new T.RenderPipeline(r)
    // Keep data channels ungraded. An encoded normal or a scalar mask is
    // not a radiance value. It must never pass through the exposure curve.
    if (['velocity', 'normals', 'validity', 'gtao', 'gtao-hi', 'ssr-hit'].includes(mode))
      pipeline.outputColorTransform = false
    let result = color
    if (mode === 'validity')
      result = vec4(valid, reliability, smoothstep(0.5, 0.96, surface.xyz.length()).mul(valid), 1)
    if (mode === 'normals') result = vec4(surface.xyz.mul(0.5).add(0.5).mul(valid), 1)
    if (mode === 'velocity') result = vec4(drift.xy.mul(12).add(0.5), valid, 1)
    if (mode === 'gtao' || mode === 'gtao-hi') {
      effect = ao(depth, surface, v.camera)
      effect.resolutionScale = mode === 'gtao' ? 0.5 : 1
      effect.radius.value = 0.48
      effect.samples.value = mode === 'gtao' ? 16 : 64
      effect.useTemporalFiltering = false
      const indirect = effect.getTextureNode()
      const soft =
        mode === 'gtao'
          ? depthAwareBlur(indirect, depth, vec2(2 / dim[0], 2 / dim[1]), v.camera, 2, 0.48)
          : indirect
      // Show the isolated indirect-light mask, not a multiply over direct sunlight.
      weight = soft
      result = vec4(vec3(mix(float(1), soft, reliability)), 1)
    }
    if (mode === 'ssgi') {
      effect = ssgi(color, depth, surface, v.camera)
      effect.resolutionScale = 0.5
      effect.useTemporalFiltering = false
      effect.sliceCount.value = 2
      effect.stepCount.value = 6
      effect.radius.value = 2
      effect.giIntensity.value = 1
      effect.thickness.value = 0.04
      const indirect = effect.getGINode()
      result = vec4(indirect.rgb.mul(reliability).min(vec3(0.25)), 1)
    }
    if (['ssr', 'ssr-hit', 'ssr-only'].includes(mode)) {
      effect = ssr(color, depth, surface, {
        camera: v.camera,
        metalnessNode: drift.z,
        roughnessNode: surface.a,
        reflectNonMetals: true,
        binaryRefine: true,
      })
      effect.resolutionScale = 0.5
      effect.thickness.value = 0.18
      effect.maxDistance.value = 44
      const sample = effect.getTextureNode()
      // Fade the filtered proxy at invalid borders, rough materials
      // and near-normal views. The underlying environment remains intact.
      const grazing = surface.z.abs().min(1).oneMinus().pow(5).mul(0.96).add(0.04)
      weight = sample.a
        .clamp(0, 1)
        .mul(reliability)
        .mul(smoothstep(0.22, 0.65, surface.a).oneMinus())
        .mul(grazing)
      result = vec4(mix(color.rgb, sample.rgb, weight), 1)
      if (mode === 'ssr-hit') result = vec4(sample.a.clamp(0, 1), reliability, weight, 1)
      if (mode === 'ssr-only') result = vec4(sample.rgb.mul(weight), 1)
    }
    if (mode === 'traa' || mode === 'taau') {
      effect = mode === 'taau' ? taau(color, depth, drift, v.camera) : traa(color, depth, drift, v.camera)
      result = effect
    }
    if (mode === 'bloom') {
      effect = bloom(color, 0.103, 0.13, recipe.extractionFloor)
      result = vec4(color.rgb.add(effect.rgb), 1)
    }
    if (mode === 'dof') {
      effect = dof(color, scenePass.getViewZNode(), recipe.focusDistanceM, 0.039, 0.00047)
      result = effect
    }
    if (mode === 'motion') result = motionBlur(color, drift.xy.mul(recipe.shutterAngle / 360), int(5))
    pipeline.outputNode = result
    render = () => pipeline.render()
  }
  function stop() {
    effect?.dispose?.()
    pipeline?.dispose()
    scenePass?.dispose()
    pipeline = undefined
    scenePass = undefined
    effect = undefined
    weight = undefined
  }
  configure()
  // Build child lights before the measured split walk, not partway through it.
  if (cascade) {
    render()
  }
  const gl = backend === 'webgl2' ? g.canvas.getContext('webgl2') : null
  function finish() {
    if (!gl) return r.backend.device.queue.onSubmittedWorkDone()
    const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
    gl.flush()
    return new Promise((resolve, reject) => {
      const ch = new MessageChannel()
      ch.port1.onmessage = () => {
        const state = gl.clientWaitSync(f, 0, 0)
        if (state === gl.TIMEOUT_EXPIRED) return ch.port2.postMessage(1)
        gl.deleteSync(f)
        ch.port1.close()
        ch.port2.close()
        if (state === gl.WAIT_FAILED) reject(new Error('unsignaled renderer'))
        else resolve()
      }
      ch.port2.postMessage(1)
    })
  }
  const launchInfo = {
    mode,
    subject,
    backend: g.backend,
    dim,
    msaa: r.samples,
    subjectMask: opaque,
    exposure: r.toneMappingExposure,
    policy: policy(),
    mask: opaque
      ? 'Opaque depth owners only. No sky, glass, rotor envelope, particles, labels or HUD.'
      : 'No HUD.',
  }
  function summary() {
    const t = scenePass?.renderTarget
    const surfaces =
      t?.textures.map((s) => ({
        name: s.name,
        width: s.image.width,
        height: s.image.height,
        type: s.type,
      })) ?? []
    const cascades = []
    if (sawCascade) {
      const focus = v.plane.body.getWorldPosition(new T.Vector3())
      const floor = v.scene.getObjectByName('runway').getWorldPosition(new T.Vector3()).y
      const sun = v.environment.rig.state.sun
      const intercept = (p) => p.addScaledVector(sun, (floor - p.y) / sun.y)
      const target = intercept(focus.clone())
      for (const l of csm?.lights ?? [key]) {
        const z = l.shadow.camera,
          size = l.shadow.mapSize.x
        const near = target.clone().project(z)
        const snap = (t) => (2 * (Math.floor((t * 0.5 + 0.5) * size) + 0.5)) / size - 1
        const corrected = intercept(new T.Vector3(snap(near.x), snap(near.y), near.z).unproject(z))
        const delta = corrected.sub(target)
        const inRange =
          Math.max(Math.abs(near.x), Math.abs(near.y)) <= 1 &&
          near.z <= 1 &&
          near.z >= (g.backend === 'webgpu' ? 0 : -1)
        cascades.push({
          edge: size,
          span: z.right - z.left,
          texel: (z.right - z.left) / size,
          bias: l.shadow.bias,
          normalBias: l.shadow.normalBias,
          footprintOffsetXZ: [delta.x, delta.z],
          inside: inRange,
          direction: sun.toArray(),
          cameraDepth: -focus.clone().applyMatrix4(v.camera.matrixWorldInverse).z,
          fittedGroundError: inRange ? Math.hypot(delta.x, delta.z) : null,
        })
      }
    }
    return {
      surfaces,
      cascades,
      breaks: csm?.breaks ?? [],
      targets: mirrored?.targetBytes,
      masks: skipped.size,
      clip: mirrored?.checks,
      losses,
      generation: history,
    }
  }
  // Record the unchanged Kestrel leading edge in pre-jitter camera space.
  // This is u=0 on the production profile, away from fillet and winglet.
  const anchors = () => {
    v.plane.body.updateWorldMatrix(true, false)
    v.camera.updateMatrixWorld(true)
    return [-1, 1].flatMap((side) =>
      Array.from({ length: 20 }, (_, j) => {
        const t = 0.32 + 0.03 * j
        const p = new T.Vector3(side * 5.37 * t, -0.17 + 0.27 * t, -1.09 + 0.64 * t)
        p.applyMatrix4(v.plane.body.matrixWorld).project(v.camera)
        return [side, j, (p.x + 1) * 0.5, (1 - p.y) * 0.5, p.z]
      }),
    )
  }
  let referenceEdge
  let ev = 0
  const invalidations = []
  const apply = (i, cut = false) => {
    update(i, cut)
    referenceEdge = anchors()
    if (mode === 'adapt') {
      ev = exposure(ev, i <= 4 ? 1 : -1, 1 / 60, cut ? 'cut' : 'step', false)
      r.toneMappingExposure = recipe.sensor.exposure * 2 ** ev
    }
    if (cut && temporal.has(mode)) {
      stop()
      configure()
      history++
      invalidations.push(String(cut))
    }
    render()
  }
  window.lab = {
    async frame(i, cut = false) {
      if (!parked && i > 0)
        for (let k = 0; k < 2; k++) f.advance({ ...f.state.controls, roll: -0.31, pitch: 0.017 })
      const work = window.countWork()
      apply(i, cut)
      const image = g.canvas.toDataURL('image/png').split(',')[1]
      await finish()
      return {
        image,
        referenceEdge,
        tick: f.state.tick,
        state: [f.state.x, f.state.y, f.state.z, f.state.bank, f.state.speed],
        work: { ...work },
        timing: summary(),
        ev,
        pose: v.pose,
      }
    },
    // Exercise the cold frame after every invalidation in isolation.
    // These labels are test inputs, not proof of a real GPU device loss.
    async restart() {
      if (!temporal.has(mode)) throw Error('Non-temporal mode')
      const results = []
      for (const reason of resetEvents) {
        apply(0, reason)
        const image = g.canvas.toDataURL('image/png').split(',')[1]
        await finish()
        results.push({ reason, image, generation: history })
      }
      return { results, invalidations }
    },
    async bench() {
      const rows = []
      for (let i = -2; i < samples; i++) {
        const work = window.countWork(),
          t = performance.now()
        apply(i < 0 ? 0 : i)
        const issued = performance.now()
        await finish()
        const total = performance.now() - t
        if (i >= 0) rows.push({ cpu: issued - t, total, ...work })
      }
      return { rows, timing: summary() }
    },
    async dispose() {
      stop()
      mirrored?.dispose()
      csm?.dispose?.()
      v.release()
      f.release()
      await g.dispose()
    },
  }
  return launchInfo
}
