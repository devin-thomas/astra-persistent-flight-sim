import { tarmac } from './pavement.ts'
import * as T from 'three/webgpu'
import { apron, neighbourhood } from './buildings.ts'
import { rad } from '../engine/random.ts'
import { type World } from '../engine/world.ts'
export type Density = {
  resolution: number
  trees: number
  range: number
  clouds: number
  particles: number
  grid: number
  scale: number
}
export { landscape } from './land.ts'
export function airfield(w: World, low = false) {
  const group = new T.Group()
  const { runway: r, elevation: y } = w.config
  const runway = new T.Group()
  group.add(runway)
  runway.position.y = y
  runway.rotation.y = -r.bearing * rad
  const { path, wet, film } = tarmac(w.config, low)
  runway.add(path)
  group.userData.wet = wet
  group.userData.pavementFilm = film
  apron(runway, w, low)
  group.add(neighbourhood(w, low))
  return group
}
