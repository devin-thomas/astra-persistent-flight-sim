import * as T from 'three/webgpu'
import { graphics, release, diagnostic, readback, computeProbe } from './view/render.ts'

const root = document.getElementById('root')!
async function start(forceGL: boolean) {
  const scene = new T.Scene()
  scene.background = new T.Color('#79c5ee')
  const camera = new T.PerspectiveCamera(52, innerWidth / innerHeight, 0.1, 3000)
  camera.position.set(0, 1.25, 5)
  camera.lookAt(0, 0, 0)
  scene.add(new T.Mesh(new T.IcosahedronGeometry(1.5, 1), new T.MeshNormalMaterial({ flatShading: true })))
  try {
    const g = await graphics((message) => {
      console.error('Lost', message)
      release(scene)
      void g.dispose().catch(() => {})
      void start(true)
    }, forceGL)
    root.innerHTML = ''
    g.mount(root)
    g.resize()
    g.renderer.render(scene, camera)
    Object.assign(window, {
      flightProbe: async () => ({
        backend: g.backend,
        frame: await readback(g, scene, camera),
        compute: await computeProbe(g.device),
      }),
    })
  } catch (e) {
    console.error(e)
    diagnostic(root)
  }
}
void start(new URLSearchParams(location.search).get('backend') === 'webgl2')
