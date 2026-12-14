// Snapshot-specific diagnostics, not production code. Node 24. Run against the original geometry.
// The sun constants, child ordering and visibility thresholds belong to b336c3c; do not reuse
// this extraction unchanged as acceptance tests for a different renderer.
import { Box3, Matrix4, Vector3 } from 'three/webgpu'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { hop } from '../../src/engine/commands.ts'
import { Flight } from '../../src/engine/game.ts'
import { sound, makeWorld, rebase } from '../../src/engine/world.ts'
import { profiles } from '../../src/engine/quality.ts'
import { fleet } from '../../src/engine/aircraft.ts'
import { aircraftModel } from '../../src/view/model.ts'
import { landscape, airfield } from '../../src/view/scenery.ts'
import { release } from '../../src/view/render.ts'

const air = readFileSync('src/view/air.ts', 'utf8')
function vector(name) {
  const line = air.split('\n').find(s => s.includes(name + '.position.set('))
  assert.ok(line, 'Baseline light constants changed')
  const xyz = line.split('.position.set(')[1].split(')')[0].split(',').map(Number)
  assert.equal(xyz.length, 3)
  assert.ok(xyz.every(Number.isFinite))
  return new Vector3(...xyz)
}
const degrees = r => +(r * 180 / Math.PI).toFixed(3)
const disc = vector('sun'), key = vector('key')
console.log('Nominal vectors, camera at group origin', {
  separation: degrees(disc.angleTo(key)), discElevation: degrees(Math.asin(disc.y / disc.length())),
  keyElevation: degrees(Math.asin(key.y / key.length()))
})
function cost(root) {
  const materials = new Set()
  let meshes = 0, triangles = 0
  root.traverse(part => {
    if (!part.isMesh) return
    meshes++
    triangles += (part.geometry.index?.count ?? part.geometry.attributes.position.count) / 3 * (part.count ?? 1)
    materials.add(part.material)
  })
  return { meshes, materials: materials.size, triangles }
}
const w = makeWorld(sound), field = airfield(w)
field.updateMatrixWorld(true)
const top = new Box3().setFromObject(field.children[0].children[0]).max.y
console.log('Field including landmarks', cost(field), 'pavement top', top.toFixed(2))
for (const aircraft of Object.values(fleet)) {
  const f = new Flight({ aircraft, world: sound, start: 'runway', activity: 'landing' })
  const model = aircraftModel(aircraft)
  model.body.position.y = f.state.y + 1.29
  model.animate(0, 0, f.state.agl)
  model.body.updateMatrixWorld(true)
  const bottom = new Box3().setFromObject(model.body.children.at(-1)).min.y
  console.log(aircraft.id, cost(model.body), 'tyre', bottom.toFixed(2), 'below top', (top - bottom).toFixed(2))
  release(model.body)
  f.release()
}
release(field)
for (const [name, density] of Object.entries(profiles)) {
  const [left, right] = [479, 481].map(x => {
    rebase(w.origin, { x, y: 700, z: 0 })
    const { group } = landscape(w, density)
    const trees = group.children[2], ids = new Set(), matrix = new Matrix4()
    for (let i = 0; i < trees.count; i++) {
      trees.getMatrixAt(i, matrix)
      const p = new Vector3().setFromMatrixPosition(matrix).add(w.origin)
      if (Math.abs(p.x) <= 2500 && Math.abs(p.z) <= 2500) ids.add(p.x.toFixed(2) + ',' + p.z.toFixed(2))
    }
    release(group)
    return ids
  })
  console.log(name, left.size, right.size, left.intersection(right).size)
}
w.release()
const f = new Flight(hop.find(c => c.type === 'load').setup)
for (const command of hop) {
  if (command.type === 'controls') f.apply(command)
  if (command.type !== 'advance') continue
  for (let i = 0; i < command.ticks; i++) {
    const prior = f.state.agl < 25, z = f.state.z
    f.advance()
    if (prior !== (f.state.agl < 25)) console.log('gear threshold', f.state.tick, f.state.agl)
    if (Math.round(z / 960) !== Math.round(f.state.z / 960)) console.log('origin boundary', f.state.tick)
  }
}
console.log('touchdown', f.state.touchdown, 'result', f.activity.result)
f.release()
