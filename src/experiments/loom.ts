import * as T from 'three/webgpu'
import { z } from 'zod'
import { clamp } from '../engine/random.ts'
import type { Runtime } from '../app/runtime.ts'

export const patterns = [
  'SDF portal',
  'Curl field',
  'Reaction diffusion',
  'Voronoi',
  'Afterimage',
  'Fluid advection',
  'Refraction',
  'Strange attractor',
] as const
export const Pattern = z
  .int()
  .min(0)
  .max(patterns.length - 1)
const vertex = `#version 300 es
precision highp float;
out vec2 uv;
void main(){
 vec2 p=vec2((gl_VertexID<<1)&2, gl_VertexID&2);
 uv=p;gl_Position=vec4(2.*p-1.,0.,1.);
}`
const fragment = `#version 300 es
precision highp float;
uniform float time,side,bank;
uniform int display,style,stepIndex;
uniform sampler2D previous;
in vec2 uv;
out vec4 color;
vec2 hash(vec2 p){return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453);}
vec2 chem(vec2 p){return texture(previous,fract(p)).rg;}
vec2 curl(vec2 p){
 float a=6.2831853*p.x+time*.57,b=6.2831853*p.y-time*.41;
 return vec2(cos(b)*sin(a),-cos(a)*sin(b))+vec2(bank*.31,0.);
}
float voronoi(vec2 p){
 vec2 i=floor(p),f=fract(p);float h=2.;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
  vec2 off=vec2(x,y),seed=hash(i+off);
  h=min(h,length(off+.5+.41*sin(6.28*seed+time*.53)-f));
 }
 return h;
}
vec3 palette(float v){return .53+.47*cos(vec3(.12,.39,.62)*6.28+vec3(5.,6.,4.)*v);}
void main(){
 vec2 dx=vec2(1./side,0.),dy=dx.yx,p=uv-.5;
 vec4 prev=texture(previous,uv);
 vec2 velocity=curl(uv);
 float d=abs(length(p+.025*velocity)-(.28+.072*sin(5.*atan(p.y,p.x)+time)));
 float ink=exp(-d*118.);
 if(display==0){
  vec2 c=prev.rg;
  vec2 lap=chem(uv+dx)+chem(uv-dx)+chem(uv+dy)+chem(uv-dy)-4.*c;
  float k=c.x*c.y*c.y;
  vec2 next=c+vec2(.194,.098)*lap+vec2(-k+.038*(1.-c.x),k-.10*c.y);
  float pulse=smoothstep(.85,1.,sin(time*1.4));
  next.y+=ink*.056*pulse;
  float dye=texture(previous,fract(uv-.005*velocity)).b*.986;
  if(stepIndex==0){
    float seeds=step(.945,hash(floor(uv*19.)).x);
    next=vec2(1.-seeds*.55,seeds*.77);dye=ink;
  }
  color=vec4(clamp(next,0.,1.),max(dye,ink),max(prev.a*.94,ink));
  return;
 }
 float val=ink;
 if(style==1)val=.5+.5*sin(44.*length(velocity)+time);
 if(style==2)val=prev.g*2.7;
 if(style==3)val=voronoi(uv*8.)*1.8;
 if(style==4)val=prev.a;
 if(style==5)val=prev.b;
 if(style==6){
  vec2 grad=vec2(chem(uv+dx).y-chem(uv-dx).y,chem(uv+dy).y-chem(uv-dy).y);
  vec2 q=uv+grad*.19+velocity*.075;
  val=pow(abs(cos(q.x*24.+time)+sin(q.y*36.+time))*.5,3.);
 }
 if(style==7){
   vec2 a=p;
   for(int i=0;i<9;i++)a=vec2(sin(-1.4*a.y)+cos(-1.4*a.x),sin(1.6*a.x)+.7*cos(1.6*a.y));
   val=.5+.33*a.x+.1*a.y;
 }
 vec3 c=palette(val+time*.045)*(.33+val*.9)+.12*vec3(.18,.4,.76);
 color=vec4(c,1.);
}`

/** Actual ping-pong texture updates in a dedicated WebGL2 context, independent of
 * which backend Three uses. Readback is only requested by the QA probe. */
export class Loom {
  canvas = document.createElement('canvas')
  gl?: WebGL2RenderingContext
  ctx?: CanvasRenderingContext2D
  textures: WebGLTexture[] = []
  targets: WebGLFramebuffer[] = []
  shader?: WebGLProgram
  materialMap: T.CanvasTexture
  textureSize: number
  frame = 0
  elapsed = 0
  lost = false
  disposed = false
  label = ''
  constructor(size: number, forceCPU = false) {
    this.textureSize = size
    this.canvas.width = this.canvas.height = size
    const gl = forceCPU
      ? null
      : this.canvas.getContext('webgl2', {
          preserveDrawingBuffer: true,
          alpha: false,
          antialias: false,
          depth: false,
          stencil: false,
        })
    if (gl) {
      this.gl = gl
      this.canvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault()
        this.lost = true
      })
      try {
        const program = gl.createProgram()!
        this.shader = program
        for (const [type, source] of [
          [gl.VERTEX_SHADER, vertex],
          [gl.FRAGMENT_SHADER, fragment],
        ] as const) {
          const shader = gl.createShader(type)!
          gl.shaderSource(shader, source)
          gl.compileShader(shader)
          if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
            throw new Error(gl.getShaderInfoLog(shader) ?? 'Field shader unavailable')
          gl.attachShader(program, shader)
          gl.deleteShader(shader)
        }
        gl.linkProgram(program)
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('Field pipeline unavailable')
        this.shader = program
        gl.useProgram(program)
        for (let i = 0; i < 2; i++) {
          const tex = gl.createTexture()!
          gl.bindTexture(gl.TEXTURE_2D, tex)
          gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, size, size)
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
          const fb = gl.createFramebuffer()!
          gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
          gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
          if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
            throw new Error('Field allocation failed')
          this.textures.push(tex)
          this.targets.push(fb)
        }
        gl.viewport(0, 0, size, size)
        this.label = 'WebGL2 fragment pass'
      } catch (e) {
        this.closeGL()
        throw e
      }
    } else {
      this.canvas.width = this.canvas.height = this.textureSize = Math.min(72, size)
      this.ctx = this.canvas.getContext('2d') ?? undefined
      this.label = 'CPU ripple approximation'
    }
    this.materialMap = new T.CanvasTexture(this.canvas)
    this.materialMap.colorSpace = T.SRGBColorSpace
    this.materialMap.generateMipmaps = false
    this.materialMap.minFilter = T.LinearFilter
    this.materialMap.name = 'analysis field display'
  }
  get allocations() {
    // RGBA8, no depth or MSAA. Unknown browser compositor copies excluded.
    const frame = 4 * this.textureSize ** 2
    return {
      fieldTargets: this.gl ? frame * 2 : 0,
      preserved: frame,
      mainTexture: frame,
      cpuStaging: this.gl ? 0 : frame,
    }
  }
  draw(time: number, bank: number, pattern: number) {
    if (this.disposed || this.lost || this.gl?.isContextLost()) throw new Error('Field context lost')
    const start = performance.now(),
      gl = this.gl,
      n = this.textureSize
    if (gl && this.shader) {
      const uniform = (name: string) => gl.getUniformLocation(this.shader!, name)
      gl.uniform1f(uniform('time'), time)
      gl.uniform1f(uniform('bank'), bank)
      gl.uniform1f(uniform('side'), n)
      gl.uniform1i(uniform('style'), pattern)
      if (this.frame === 0) {
        gl.clearColor(0, 0, 0, 0)
        for (const target of this.targets) {
          gl.bindFramebuffer(gl.FRAMEBUFFER, target)
          gl.clear(gl.COLOR_BUFFER_BIT)
        }
      }
      for (let j = 0; j < 3; j++) {
        gl.uniform1i(uniform('stepIndex'), this.frame)
        gl.uniform1i(uniform('display'), 0)
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.targets[this.frame % 2])
        gl.bindTexture(gl.TEXTURE_2D, this.textures[1 - (this.frame % 2)])
        gl.drawArrays(gl.TRIANGLES, 0, 3)
        this.frame++
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      gl.bindTexture(gl.TEXTURE_2D, this.textures[1 - (this.frame % 2)])
      gl.uniform1i(uniform('display'), 1)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    } else if (this.ctx) {
      const image = this.ctx.createImageData(n, n)
      for (let i = 0; i < n * n; i++) {
        const p = Math.hypot((i % n) - n * 0.5, Math.floor(i / n) - n * 0.5)
        const v = Math.sin(p * 0.7 + time + bank)
        image.data.set([127 + v * 117, 104 + v * 50, 207 - v * 35, 255], 4 * i)
      }
      this.frame++
      this.ctx.putImageData(image, 0, 0)
    }
    this.materialMap.needsUpdate = true
    this.elapsed = performance.now() - start
  }
  private closeGL() {
    const gl = this.gl
    if (gl) {
      for (const fb of this.targets) gl.deleteFramebuffer(fb)
      for (const t of this.textures) gl.deleteTexture(t)
      if (this.shader) gl.deleteProgram(this.shader)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
    this.gl = undefined
    this.targets = []
    this.textures = []
    this.shader = undefined
  }
  dispose() {
    if (this.disposed) return
    this.closeGL()
    this.materialMap.dispose()
    this.disposed = true
  }
}

export function fieldBox(mode: number, width: number, height: number) {
  const short = Math.min(width, height)
  const side = mode === 2 ? short * 0.87 : clamp(short * 0.298, Math.min(80, short * 0.28), 237)
  const top = mode === 2 ? (height - side) / 2 : Math.min(height - side - 19, Math.max(76, height * 0.182))
  return { x: mode === 2 ? (width - side) / 2 : mode === 1 ? width - side - 16 : 16, y: top, side }
}
export class Playground {
  pattern = 0
  panel = 0
  surface?: Loom
  object?: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>
  view?: Runtime['view']
  private prior = ''
  private step = -1
  private style = -1
  fit() {
    if (!this.object || !this.view) return
    const camera = this.view.camera,
      h = innerHeight,
      w = innerWidth
    const box = fieldBox(this.panel, w, h)
    const z = 1.02
    const unit = (2 * z * Math.tan((Math.PI * camera.fov) / 360)) / h
    this.object.position.set((box.x + box.side / 2 - w / 2) * unit, (h / 2 - box.y - box.side / 2) * unit, -z)
    this.object.scale.set(box.side * unit, box.side * unit, 1)
    this.object.visible = this.view.mode !== 'director' || this.panel === 2
  }
  render(rt: Runtime) {
    if (!rt.registry.activeIn('gpu')) {
      if (this.surface) this.cancel()
      return
    }
    if (!this.surface || this.view !== rt.view) {
      this.cancel()
      try {
        this.surface = new Loom(rt.quality.grid)
      } catch {
        this.surface = new Loom(rt.quality.grid, true)
      }
      this.view = rt.view
      const object = new T.Mesh(
        new T.PlaneGeometry(),
        new T.MeshBasicMaterial({
          map: this.surface.materialMap,
          transparent: true,
          depthTest: false,
          depthWrite: false,
          toneMapped: false,
          fog: false,
        }),
      )
      object.name = 'analysis field'
      object.renderOrder = 26
      this.object = object
      this.view.camera.add(object)
    }
    const s = rt.flight.state
    const rate = rt.registry.parameter('gpu')
    const t = rt.reduced ? 0 : (s.tick / 120) * rate
    const phase = (rt.reduced ? 'still' : s.tick) + '/' + this.pattern + '/' + rate
    // Repeating a paused frame, a telemetry read or a resize must not
    // advance the feedback state. Never apply one pattern's history to another.
    if (phase === this.prior && !this.surface.lost) return
    if (s.tick < this.step || this.style !== this.pattern) this.surface.frame = 0
    this.style = this.pattern
    this.step = s.tick
    this.prior = phase
    try {
      this.surface.draw(t, rt.reduced ? 0 : s.bank, this.pattern)
    } catch {
      this.surface.dispose()
      try {
        this.surface = new Loom(rt.quality.grid, true)
        this.surface.draw(t, rt.reduced ? 0 : s.bank, this.pattern)
        this.object!.material.map = this.surface.materialMap
        this.object!.material.needsUpdate = true
        rt.notice('Field context lost. Showing a CPU ripple instead.')
      } catch {
        this.cancel()
        rt.registry.remove('gpu')
        rt.notice('Field cancelled. Flight continues.')
      }
    }
  }
  cancel() {
    this.surface?.dispose()
    this.object?.removeFromParent()
    this.object?.material.dispose()
    this.object?.geometry.dispose()
    this.surface = undefined
    this.object = undefined
    this.view = undefined
    this.prior = ''
    this.step = -1
    this.style = -1
  }
}
