import * as T from 'three/webgpu'
import { renderOutput, pass } from 'three/tsl'
import { fxaa } from 'three/addons/tsl/display/FXAANode.js'
import { graphics, release } from '../../src/view/render.ts'
import { outputCost } from './ledger.mjs'
window.launch = async (backend, { aa }) => {
  const failures = []
  const g = await graphics(
    (why) => failures.push(why),
    backend === 'webgl2',
    aa === 'msaa' || aa === 'missing',
  )
  g.mount(document.body)
  const r = g.renderer,
    scene = new T.Scene()
  const w = innerWidth,
    h = innerHeight
  const camera = new T.OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, 1, 160)
  camera.position.z = 40
  // Analytic, unobstructed physical stripe, no specular light or camera cut.
  const put = (width, height, colour, z) => {
    const m = new T.Mesh(new T.PlaneGeometry(width, height), new T.MeshBasicMaterial({ color: colour }))
    m.position.z = z
    scene.add(m)
    return m
  }
  put(w * 2, h * 2, '#333b43', -1)
  const angle = 0.197,
    stripe = put(9, h * 2, '#e6e6df', 0)
  stripe.rotation.z = angle
  g.resize(aa === 'reference' ? 4 : 1)
  let pipeline, base
  if (aa === 'fxaa') {
    pipeline = new T.RenderPipeline(r)
    pipeline.outputColorTransform = false
    base = pass(scene, camera, { samples: 0 })
    pipeline.outputNode = fxaa(renderOutput(base, T.NeutralToneMapping, T.SRGBColorSpace))
  }
  const draw = (step) => {
    stripe.position.x = step * 0.129 - 0.97
    if (pipeline) pipeline.render()
    else r.render(scene, camera)
    // Reference and native marks use the actual projection, not a nominal aspect.
    stripe.updateMatrixWorld()
    const edges = []
    for (let y = 0; y < h; y++) {
      const p = h / 2 - y - 0.5
      edges.push(
        [-1, 1].map((side) => {
          const world = stripe.localToWorld(
            new T.Vector3(4.5 * side, (p - 4.5 * side * Math.sin(angle)) / Math.cos(angle), 0),
          )
          return ((world.project(camera).x + 1) * w) / 2
        }),
      )
    }
    return { base64: g.canvas.toDataURL('image/png').split(',')[1], edges, output: outputCost(g), failures }
  }
  window.lab = {
    draw,
    dispose: async () => {
      base?.dispose()
      pipeline?.dispose()
      release(scene)
      await g.dispose()
    },
  }
  return {
    backend: g.backend,
    aa,
    samples: r.samples,
    transform: 'Neutral exposure 1.02; sRGB output. FXAA in sRGB after tone map.',
  }
}
