import './app/style.css'
import './app/mobile.css'
import {Runtime} from './app/runtime.ts'
import {UI} from './app/ui.ts'
import {diagnostic} from './view/render.ts'
import {el} from './app/html.ts'

async function main(){
 const rt=new Runtime()
 const ui=new UI(rt)
 const params=new URLSearchParams(location.search)
 try{
  await rt.init(params.get('backend')==='webgl2')
  ui.sync()
  Object.assign(window,{flightProbe:()=>rt.probe()})
  requestAnimationFrame(rt.loop)
 }catch(e){console.error(e);diagnostic(el('root'))}
}
void main()
