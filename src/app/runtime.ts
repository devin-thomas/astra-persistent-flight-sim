import {graphics,readback,computeProbe,diagnostic,type Graphics} from '../view/render.ts'
import {View,standard,type CameraMode} from '../view/scene.ts'
import {Flight,original,type Setup} from '../engine/game.ts'
import {Input} from '../engine/input.ts'
import {FixedClock,STEP,type Command} from '../engine/sim.ts'
import {clamp} from '../engine/random.ts'

export class Runtime {
 flight=new Flight(original)
 g!:Graphics
 view!:View
 input=new Input()
 clock=new FixedClock()
 menu=true
 modal=false
 reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 touch=matchMedia('(pointer: coarse)').matches
 quality={...standard,scale:location.search.includes("safe=1")?.5:1}
 started=performance.now()
 previous=0
 frameMs=16.7
 frame=0
 generation=0
 restoring=false
 failed=false
 stopped=false
 manual=false
 activePanel=''
 automated=false
 lastRender=0
 lastTime=0
 notice:(text:string)=>void=()=>{}
 onUpdate:()=>void=()=>{}
 onLoad:()=>void=()=>{}
 async init(forceGL:boolean){
   this.g=await graphics((reason)=>{void this.recoverGraphics(reason)},forceGL)
   this.g.mount(document.getElementById('root')!)
   this.view=new View(this.g,this.flight,this.quality);this.generation++
   this.draw()
 }
 async recoverGraphics(reason:string){
   if(this.restoring||this.failed||this.stopped)return
   this.restoring=true;this.quality={...standard,scale:.6,resolution:78,trees:700,clouds:14}
   this.input.clear()
   try{
    this.view?.release();void this.g?.dispose().catch(()=>{})
    await this.init(true);this.notice(reason+'. Restored at safe settings.')
   }catch{this.failed=true;diagnostic(document.getElementById('root')!)}
   finally{this.restoring=false;this.previous=0}
 }
 load(config:Setup){
   const next=new Flight(config)
   next.progress=this.flight.progress
   const v=new View(this.g,next,this.quality)
   this.view.release();this.flight.release();this.input.clear()
   this.automated=false;this.clock.remainder=0;this.previous=0
   this.flight=next;this.view=v;this.onLoad()
 }
 rebuild(){
   const next=new View(this.g,this.flight,this.quality)
   next.mode=this.view.mode;next.pose=this.view.pose
   this.view.release();this.view=next
 }
 camera(mode:CameraMode){this.view.mode=mode;this.notice(mode==='orbit'?'Orbit · drag to turn, scroll to zoom':mode[0].toUpperCase()+mode.slice(1)+' camera')}
 apply(c:Command){
   this.flight.apply(c)
   if(c.type==='reset'||c.type==='recover'){this.input.clear();this.automated=false;this.clock.remainder=0}
 }
 advance(){
   const s=this.flight.state
   this.flight.advance(this.automated?s.controls:this.input.sample(s.controls,STEP))
 }
 draw(){
   const t=(performance.now()-this.started)/1000
   this.view.draw(this.menu,t,this.reduced)
   this.lastRender=t
 }
 async probe(){
   return {backend:this.g.backend,frame:await readback(this.g,this.view.scene,this.view.camera),compute:await computeProbe(this.g.device)}
 }
 loop=(now:number)=>{
  if(this.failed||this.stopped)return
  requestAnimationFrame(this.loop)
  if(this.restoring||document.hidden||this.manual){this.previous=0;return}
  const delta=this.previous?now-this.previous:0
  this.previous=now
  try{
   if(!this.menu&&!this.modal&&!this.flight.state.paused){
    this.input.poll(Array.from(navigator.getGamepads?.()??[]))
    this.clock.pump(clamp(delta/1000,0,.35),()=>this.advance())
   }
   if(this.menu&&this.reduced&&now-this.lastTime<360)return
   if(delta>0)this.frameMs+=.06*(delta-this.frameMs)
   this.draw();this.frame++;this.lastTime=now
   this.onUpdate()
  }catch(e){console.error(e);void this.recoverGraphics('Rendering interrupted')}
 }
}
