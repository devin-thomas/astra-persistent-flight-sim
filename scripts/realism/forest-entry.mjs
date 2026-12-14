// FLT-070. A diagnostic tile of one pixel per stable tree identity. This is
// a conservative visibility proof, not a picture or a terrain occlusion pass.
import { PerspectiveCamera, Frustum, Matrix4, Sphere, Vector3, Box3 } from 'three/webgpu'
import { profiles } from '../../src/engine/quality.ts'
import { Flight } from '../../src/engine/game.ts'
import { treeSites, CELL } from '../../src/view/cells.ts'

const width = 512
const little = (site) =>
  new Sphere(new Vector3(site.x, site.y + site.h * 0.5, site.z), Math.hypot(site.r, site.h * 0.5) + 0.9)
const views = [
  ['ocean', 2620, 530, 1270, 5800, -300, 4650, 0],
  ['bay', 650, 850, 1470, 0, 0, -880, 0.65],
  ['bank', 420, 192, 76, 120, 60, -1870, 1.13],
  ['origin-a', 479, 192, 76, 120, 60, -1870, 0.8],
  ['origin-b', 481, 192, 76, 120, 60, -1870, 0.8],
  ['valley', -580, 278, 520, -1380, 130, -810, -0.46],
  ['reverse', -580, 278, 520, 440, 35, 440, -0.83],
  ['high', 0, 2700, 1650, 0, 0, -460, 0.27],
  ['out', 10200, 580, 6820, 11900, 100, 8410, 0.13],
]
const fogLimit = 6100
function collect(n, h) {
  const f = new Flight()
  const sites = treeSites(f.world, profiles.extreme, 0, 0, 4800)
  f.release()
  const spheres = sites.map(little),
    cells = new Map()
  const typed = new Float32Array(spheres.length * 4)
  spheres.forEach((s, i) => {
    const { x, y, z } = s.center
    const key = Math.floor(x / CELL) + ':' + Math.floor(z / CELL)
    if (!cells.has(key)) cells.set(key, { members: [], box: new Box3() })
    const cell = cells.get(key)
    cell.members.push(i)
    cell.box.union(s.getBoundingBox(new Box3()))
    typed.set([x, y, z, s.radius], i * 4)
  })
  const reference = views.map(([id, x, y, z, a, b, c, roll]) => {
    const camera = new PerspectiveCamera(58, 16 / 9, 0.4, 6700)
    camera.position.set(x, y, z)
    camera.lookAt(a, b, c)
    camera.rotateZ(roll)
    camera.updateMatrixWorld()
    const planes = new Frustum().setFromProjectionMatrix(
      new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    const keep = (s) =>
      planes.intersectsSphere(s) && camera.position.distanceTo(s.center) < fogLimit + s.radius
    const cpu = performance.now(),
      expected = []
    for (let k = 0; k < spheres.length; k++) if (keep(spheres[k])) expected.push(k)
    const brute = performance.now() - cpu
    const accept = () => {
      const picked = []
      for (const cell of cells.values()) {
        if (!planes.intersectsBox(cell.box) || cell.box.distanceToPoint(camera.position) > fogLimit) continue
        for (const k of cell.members) if (keep(spheres[k])) picked.push(k)
      }
      return picked
    }
    const params = new Float32Array(28)
    planes.planes.forEach((p, k) => params.set([...p.normal.toArray(), p.constant], k * 4))
    params.set([x, y, z, fogLimit], 24)
    const start = performance.now()
    const cpuSet = accept()
    const bounded = performance.now() - start
    if (cpuSet.length !== expected.length || cpuSet.some((k, i) => k !== expected[i]))
      throw new Error('CPU tile rejection lost a visible ID')
    return { id, params, expected, brute, bounded, accept }
  })
  return {
    count: sites.length,
    typed,
    reference,
    cells: cells.size,
    idCount: new Set(sites.map((x) => x.id)).size,
    height: Math.ceil(sites.length / width),
  }
}
const compact = `
struct Args{vertices:u32, count:atomic<u32>, first:u32, base:u32};
struct PlaneSet{planes: array<vec4f,6>,camera:vec4f};
@group(0) @binding(0) var<storage,read> trees:array<vec4f>;
@group(0) @binding(1) var<uniform> frame:PlaneSet;
@group(0) @binding(2) var<storage,read_write> ids:array<u32>;
@group(0) @binding(3) var<storage,read_write> args:Args;
@compute @workgroup_size(64) fn pack(@builtin(global_invocation_id) p:vec3u){
 let i=p.x;
 if(i>=arrayLength(&trees)){return;}
 let sphere=trees[i];let radius=sphere.w+0.025;
 if(distance(sphere.xyz,frame.camera.xyz)>radius+frame.camera.w){return;}
 for(var j=0u;j<6u;j++){
   let plane=frame.planes[j];
   if(dot(plane.xyz,sphere.xyz)+plane.w < -radius){return;}
 }
 let outId=atomicAdd(&args.count,1u);
 ids[outId]=i;
}
`
async function indirect(f) {
  const adapter = await navigator.gpu.requestAdapter()
  if (!adapter) throw new Error('No WebGPU adapter')
  const d = await adapter.requestDevice()
  const failed = []
  d.addEventListener('uncapturederror', (e) => failed.push(e.error.message.slice(0, 120)))
  const U = GPUBufferUsage
  const owns = []
  const allocate = (size, usage) => {
    const b = d.createBuffer({ size, usage })
    owns.push(b)
    return b
  }
  const a = allocate(f.typed.byteLength, U.COPY_DST | U.STORAGE),
    v = allocate(112, U.COPY_DST | U.UNIFORM)
  const list = allocate(f.count * 4, U.STORAGE),
    args = allocate(16, U.INDIRECT | U.STORAGE | U.COPY_DST)
  const bytes = width * f.height * 4
  const mapped = allocate(bytes, U.MAP_READ | U.COPY_DST)
  const target = d.createTexture({
    format: 'rgba8unorm',
    size: [width, f.height],
    usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC,
  })
  d.queue.writeBuffer(a, 0, f.typed)
  const cp = await d.createComputePipelineAsync({
    layout: 'auto',
    compute: { module: d.createShaderModule({ code: compact }), entryPoint: 'pack' },
  })
  const module = d.createShaderModule({
    code: `
  @group(0) @binding(0) var<storage,read> trees:array<u32>;
  @vertex fn draw(@builtin(instance_index) i:u32)->@builtin(position) vec4f{
    let point=trees[i];
    let col=f32(point%512u)+0.5;let row=f32(point/512u)+0.5;
    return vec4f(col/256.-1.,1.-2.*row/${f.height}.,.5,1.);
  }
  @fragment fn colour()->@location(0) vec4f{return vec4f(1.,1.,1.,1.);}
 `,
  })
  const rp = await d.createRenderPipelineAsync({
    layout: 'auto',
    vertex: { module, entryPoint: 'draw' },
    fragment: { module, entryPoint: 'colour', targets: [{ format: 'rgba8unorm' }] },
    primitive: { topology: 'point-list' },
  })
  const group = (p, b) =>
    d.createBindGroup({
      layout: p.getBindGroupLayout(0),
      entries: b.map((buffer, binding) => ({ binding, resource: { buffer } })),
    })
  const params = group(cp, [a, v, list, args]),
    render = group(rp, [list])
  const start = new Uint32Array([1, 0, 0, 0])
  return {
    async draw(row, inspect) {
      d.queue.writeBuffer(v, 0, row.params)
      d.queue.writeBuffer(args, 0, start)
      const e = d.createCommandEncoder()
      const c = e.beginComputePass()
      c.setPipeline(cp)
      c.setBindGroup(0, params)
      c.dispatchWorkgroups(Math.ceil(f.count / 64))
      c.end()
      const p = e.beginRenderPass({
        colorAttachments: [
          { view: target.createView(), loadOp: 'clear', clearValue: [0, 0, 0, 0], storeOp: 'store' },
        ],
      })
      p.setPipeline(rp)
      p.setBindGroup(0, render)
      p.drawIndirect(args, 0)
      p.end()
      if (inspect)
        e.copyTextureToBuffer({ texture: target }, { buffer: mapped, bytesPerRow: width * 4 }, [
          width,
          f.height,
        ])
      d.queue.submit([e.finish()])
      const issued = performance.now()
      await d.queue.onSubmittedWorkDone()
      let mask
      if (inspect) {
        await mapped.mapAsync(GPUMapMode.READ)
        mask = new Uint8Array(mapped.getMappedRange()).slice()
        mapped.unmap()
      }
      return { mask, issued, upload: 112 + 16 }
    },
    async close() {
      const deviceBytes = owns.reduce((a, b) => a + b.size, 0) + bytes
      const q = d.lost
      for (const o of owns) o.destroy()
      target.destroy()
      d.destroy()
      const lost = await q
      return { deviceBytes, failed, reason: lost.reason, staticUpload: f.typed.byteLength }
    },
  }
}
function coarse(f) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = f.height
  canvas.id = 'sky'
  document.body.append(canvas)
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false })
  if (!gl) throw new Error('No WebGL2 context')
  const p = gl.createProgram()
  const shader = (type, source) => {
    const s = gl.createShader(type)
    gl.shaderSource(s, source)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s))
    gl.attachShader(p, s)
    gl.deleteShader(s)
  }
  shader(
    gl.VERTEX_SHADER,
    `#version 300 es
 layout(location=0) in uint i;
 void main(){
 gl_Position=vec4((float(i%512u)+.5)/256.-1.,(float(i/512u)+.5)*2./${f.height}.-1.,0.,1.);gl_PointSize=1.;}
 `,
  )
  shader(
    gl.FRAGMENT_SHADER,
    `#version 300 es
 precision highp float;
 out vec4 color;
 void main(){color=vec4(1.);}
 `,
  )
  gl.linkProgram(p)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p))
  gl.useProgram(p)
  const b = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, b)
  gl.bufferData(gl.ARRAY_BUFFER, f.count * 4, gl.DYNAMIC_DRAW)
  gl.vertexAttribIPointer(0, 1, gl.UNSIGNED_INT, 0, 0)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribDivisor(0, 1)
  return {
    async draw(r, inspect) {
      const selected = new Uint32Array(r.accept())
      gl.clear(gl.COLOR_BUFFER_BIT)
      if (selected.length) {
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, selected)
        gl.drawArraysInstanced(gl.POINTS, 0, 1, selected.length)
      }
      const issued = performance.now()
      // Browsers discard a default framebuffer on presentation. Inspect it
      // synchronously, and keep the timed fence path free of readback.
      let mask
      if (inspect) {
        mask = new Uint8Array(width * f.height * 4)
        gl.readPixels(0, 0, width, f.height, gl.RGBA, gl.UNSIGNED_BYTE, mask)
      }
      const token = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
      gl.flush()
      await new Promise((resolve, reject) => {
        const q = new MessageChannel()
        q.port1.onmessage = () => {
          const state = gl.clientWaitSync(token, 0, 0)
          if (state === gl.TIMEOUT_EXPIRED) return q.port2.postMessage(1)
          gl.deleteSync(token)
          q.port1.close()
          q.port2.close()
          if (state === gl.WAIT_FAILED) reject(new Error('GL visibility fence unavailable'))
          else resolve()
        }
        q.port2.postMessage(1)
      })
      return { mask, issued, upload: selected.byteLength }
    },
    async close() {
      gl.deleteProgram(p)
      gl.deleteBuffer(b)
      return {
        failed: gl.getError() === 0 ? [] : ['GL error'],
        staticUpload: 0,
        deviceBytes: f.count * 4 + width * f.height * 4,
      }
    },
  }
}
window.launch = async (backend) => {
  const f = collect()
  const channel = backend === 'webgpu' ? await indirect(f) : coarse(f)
  let closing = false,
    generation = 1
  async function send(r, inspect = false) {
    const start = performance.now()
    const { mask, issued, upload } = await channel.draw(r, inspect)
    const total = performance.now() - start
    if (!inspect) return { id: r.id, total, cpu: issued - start, upload }
    const expected = new Set(r.expected)
    let missing = 0,
      extra = 0,
      lit = 0
    for (let i = 0; i < f.count; i++) {
      const visible = mask[i * 4] > 0
      if (visible) lit++
      if (visible && !expected.has(i)) extra++
      if (!visible && expected.has(i)) missing++
    }
    return { id: r.id, visible: r.expected.length, lit, missing, extra, brute: r.brute, bounded: r.bounded }
  }
  window.lab = {
    async execute() {
      const checks = [],
        rows = []
      for (const r of f.reference) checks.push(await send(r, true))
      for (let round = 0; round < 3; round++) for (const r of f.reference) rows.push(await send(r, false))
      const token = generation
      const pending = Promise.resolve().then(() => (token !== generation ? 'retired' : 'submitted'))
      generation++
      const cancellation = await pending
      const retired = await channel.close()
      closing = true
      return { checks, rows, cancellation, retired }
    },
    async dispose() {
      if (!closing) await channel.close()
    },
  }
  return {
    backend,
    cells: f.cells,
    count: f.count,
    idCount: f.idCount,
    pass: backend === 'webgpu' ? 'compaction + indirect' : 'cell rejection + indexed-ID upload',
    width,
    height: f.height,
  }
}
