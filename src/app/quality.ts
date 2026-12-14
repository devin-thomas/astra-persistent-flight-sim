import { type Runtime } from './runtime.ts'
import { el, select, range, input, button, h } from './html.ts'
import { val, num, tick } from './panels.ts'
import { Quality } from '../engine/quality.ts'
export function qualityForm(rt: Runtime) {
  const b = rt.budget,
    c = b.config
  el('qualityControls').innerHTML = `
 <p>${h(rt.g.features.join(' · '))} · ${(rt.g.renderer.info.memory.total / 1048576).toFixed(1)} MiB tracked by renderer (not free VRAM) · ${b.name}</p>
 ${select('profile', 'Graphics', { auto: 'Automatic', economy: 'Economy', balanced: 'Balanced', enhanced: 'Enhanced', extreme: 'Extreme', uncapped: 'Uncapped lab' }, c.mode)}
 <details ${c.mode === 'uncapped' ? 'open' : ''}><summary>Independent workloads</summary>
 ${range('pixels', 'Resolution multiplier', c.pixels, 0.35, 1.35, 0.05)}
 ${range('density', 'Scenery density', c.density, 0.25, 4, 0.25)}
 <div class="pair">${input('particles', 'Particles', c.particles, 0, 3000000, 1)}${input('grid', 'Field size', c.grid, 0, 1536, 1)}</div>
 <p>Zero follows the profile. Uncapped removes the everyday particle and field ceilings. Allocation bounds and stall recovery stay on. Press Shift + Escape to cancel.</p>
 <label><input type="checkbox" id="stress">Allow this experimental workload</label>
 </details>
 ${button('safe', 'Cancel work & restore safe settings')}`
  el('profile').onchange = () => {
    if (val('profile') === 'uncapped') el('qualityControls').querySelector('details')!.open = true
  }
}
export function changeQuality(rt: Runtime) {
  const q = Quality.parse({
    mode: val('profile'),
    pixels: num('pixels'),
    density: num('density'),
    particles: num('particles'),
    grid: num('grid'),
  })
  rt.budget.configure(q, tick('stress'))
  rt.quality = rt.budget.levels
  rt.rebuild()
}
