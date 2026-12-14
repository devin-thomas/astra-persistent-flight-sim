import * as T from 'three/webgpu'

export type Backend = 'webgl2' | 'webgpu'
export type Graphics = {
  renderer: T.WebGPURenderer
  backend: Backend
  canvas: HTMLCanvasElement
  device: GPUDevice | undefined
  features: string[]
  resize: (scale?: number) => void
  mount: (parent: HTMLElement) => void
  dispose: () => Promise<void>
}

/** Both backends go through Three's common renderer. Inspect its initialized backend,
 * not navigator.gpu and not the WebGPURenderer class name. */
export async function graphics(
  recover: (reason: string) => void,
  forceGL = false,
  antialias = true,
): Promise<Graphics> {
  const canvas = document.createElement('canvas')
  canvas.id = 'sky'
  canvas.setAttribute('aria-label', 'Three-dimensional flight view')
  const renderer = new T.WebGPURenderer({ canvas, antialias, alpha: false, forceWebGL: forceGL })
  renderer.outputColorSpace = T.SRGBColorSpace
  renderer.toneMapping = T.NeutralToneMapping
  renderer.toneMappingExposure = 1.02
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  let dead = false
  renderer.onDeviceLost = () => {
    if (!dead) recover('Graphics context lost')
  }
  renderer.onError = (info) => {
    if (!dead) {
      console.error(
        'Graphics error',
        JSON.stringify(info),
        String((info as unknown as { message: string }).message),
      )
      recover('Graphics work failed')
    }
  }
  await renderer.init()
  const b = renderer.backend as unknown as {
    isWebGPUBackend?: boolean
    isWebGLBackend?: boolean
    device?: GPUDevice
    gl?: WebGL2RenderingContext
  }
  // Three deliberately ignores explicit destruction. If our own renderer was
  // not disposing, treat external device destruction as a recoverable loss.
  if (b.device)
    void b.device.lost.then((info) => {
      if (!dead && info.reason === 'destroyed') recover('Graphics device was lost')
    })
  const backend = b.isWebGPUBackend ? 'webgpu' : b.isWebGLBackend ? 'webgl2' : null
  if (!backend || (backend === 'webgl2' && !(renderer.getContext() instanceof WebGL2RenderingContext)))
    throw new Error('No compatible graphics context')
  // The WebGL backend may expose a half-float target without supporting
  // four samples for that exact format. Test the format, not MAX_SAMPLES.
  if (backend === 'webgl2' && antialias) {
    const gl = renderer.getContext() as WebGL2RenderingContext
    const formats = [gl.RGBA16F, gl.DEPTH_COMPONENT24]
    const missing = formats.some(
      (format) =>
        !Array.from(gl.getInternalformatParameter(gl.RENDERBUFFER, format, gl.SAMPLES) ?? []).includes(4),
    )
    if (missing) {
      dead = true
      await renderer.dispose()
      return graphics(recover, true, false)
    }
  }
  const features: string[] = []
  if (!antialias) features.push('Single sample')
  if (b.device) features.push('Compute', 'WebGPU')
  if (backend === 'webgl2') features.push('WebGL2')
  if ('MediaRecorder' in window && 'captureStream' in canvas) features.push('Video')
  if ('AudioContext' in window) features.push('Audio')
  return {
    renderer,
    canvas,
    backend,
    device: b.device,
    features,
    mount(parent) {
      parent.querySelector('canvas#sky')?.remove()
      parent.prepend(canvas)
    },
    resize(scale = 1) {
      renderer.setPixelRatio(Math.min(2, window.devicePixelRatio) * scale)
      renderer.setSize(innerWidth, innerHeight, false)
    },
    async dispose() {
      dead = true
      canvas.remove()
      await renderer.dispose()
    },
  }
}

export function release(root: T.Object3D) {
  const resources = new Set<{ dispose: () => void }>()
  root.traverse((o) => {
    for (const t of o.userData.ownedResources ?? []) resources.add(t)
    for (const t of o.userData.ownedTextures ?? []) if (t instanceof T.Texture) resources.add(t)
    if (o instanceof T.DirectionalLight) resources.add(o.shadow)
    if ('geometry' in o && o.geometry instanceof T.BufferGeometry) resources.add(o.geometry)
    if (o instanceof T.InstancedMesh) resources.add(o)
    if ('material' in o)
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        if (m) for (const t of Object.values(m)) if (t instanceof T.Texture) resources.add(t)
        if (m?.dispose) resources.add(m)
      }
  })
  root.removeFromParent()
  root.clear()
  for (const item of resources) item.dispose()
}

export function diagnostic(root: HTMLElement) {
  root.innerHTML =
    '<main role="alert" style="max-width:34em;padding:10vh 8vw"><h1>Graphics unavailable</h1><p>Astra needs WebGPU or WebGL 2. Try a current browser with hardware acceleration on. If you lost the graphics context, close other graphics tabs, then retry.</p><button type="button" style="font:inherit;padding:12px">Retry in safe mode</button></main>'
  root.querySelector('button')!.onclick = () => location.replace('?backend=webgl2&safe=1')
}

/** A fixed square target with 256-byte rows. Distinct values prove an actual draw. */
export async function readback(g: Graphics, scene: T.Scene, camera: T.Camera) {
  const target = new T.RenderTarget(64, 64, { depthBuffer: true })
  try {
    g.renderer.setRenderTarget(target)
    g.renderer.render(scene, camera)
    g.renderer.setRenderTarget(null)
    const pixels = await g.renderer.readRenderTargetPixelsAsync(target, 0, 0, 64, 64)
    const set = new Set<number>()
    for (let i = 0; i < pixels.length; i += 4)
      set.add(pixels[i] * 65536 + pixels[i + 1] * 256 + pixels[i + 2])
    return { colors: set.size, pixel: Array.from(pixels.slice(4 * (32 + 64 * 32), 4 * (33 + 64 * 32))) }
  } finally {
    g.renderer.setRenderTarget(null)
    target.dispose()
  }
}

export async function computeProbe(device?: GPUDevice) {
  if (!device) return null
  const result = device.createBuffer({ size: 4, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC })
  const staging = device.createBuffer({ size: 4, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST })
  try {
    const module = device.createShaderModule({
      code: '@group(0) @binding(0) var<storage,read_write> a:array<u32>; @compute @workgroup_size(1) fn main(){a[0]=63u*2u+7u;}',
    })
    const pipeline = await device.createComputePipelineAsync({
      layout: 'auto',
      compute: { module, entryPoint: 'main' },
    })
    const group = device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: [{ binding: 0, resource: { buffer: result } }],
    })
    const encoder = device.createCommandEncoder()
    const pass = encoder.beginComputePass()
    pass.setPipeline(pipeline)
    pass.setBindGroup(0, group)
    pass.dispatchWorkgroups(1)
    pass.end()
    encoder.copyBufferToBuffer(result, 0, staging, 0, 4)
    device.queue.submit([encoder.finish()])
    await staging.mapAsync(GPUMapMode.READ)
    return new Uint32Array(staging.getMappedRange())[0]
  } finally {
    staging.destroy()
    result.destroy()
  }
}
