import { openShare } from './app/cloud.ts'
import { companionScreen } from './app/companion.ts'
import './app/companion.css'
import { fromHash } from './app/locker.ts'
import './app/style.css'
import './app/mobile.css'
import { Runtime } from './app/runtime.ts'
import { UI } from './app/ui.ts'
import { diagnostic } from './view/render.ts'
import { el } from './app/html.ts'

async function main() {
  if (new URLSearchParams(location.search).get('companion') === '1') {
    companionScreen()
    return
  }
  const rt = new Runtime()
  const ui = new UI(rt)
  const params = new URLSearchParams(location.search)
  try {
    await rt.init(params.get('backend') === 'webgl2')
    ui.sync()
    rt.signals.push({ kind: 'visit', value: 'page' })
    rt.signals.push({ kind: 'renderer', value: rt.g.backend })
    if (location.hash.startsWith('#flight=')) {
      try {
        fromHash(rt, location.hash)
      } catch {
        rt.notice('Invalid configuration link. Starting with the default flight.')
      }
    }
    if (location.hash.startsWith('#share=')) void openShare(ui, location.hash.slice(7))
    Object.assign(window, { flightProbe: () => rt.probe() })
    requestAnimationFrame(rt.loop)
  } catch {
    rt.signals.push({ kind: 'renderer', value: 'unavailable' })
    diagnostic(el('root'))
  }
}
void main()
