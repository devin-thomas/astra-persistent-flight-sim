import { test } from 'node:test'
import assert from 'node:assert/strict'
import { AircraftDefinition, fleet } from '../src/engine/aircraft.ts'
import { spawn, step, flat, HANGAR } from '../src/engine/sim.ts'
import { aircraftModel } from '../src/view/model.ts'
import { release } from '../src/view/render.ts'
test('four airframes are distinct, editable and independently disposable', () => {
  const travel = new Set()
  for (const aircraft of Object.values(fleet)) {
    const config = AircraftDefinition.parse(
      JSON.parse(JSON.stringify({ ...aircraft, name: 'Custom configuration', mass: aircraft.mass * 1.04 })),
    )
    const s = spawn(config, { ...HANGAR, y: 520, start: 'air' })
    for (let i = 0; i < 1200; i++) step(s, config, flat)
    assert.ok(s.phase === 'air' && s.agl > 400)
    travel.add(Math.round(s.z))
    const { body, animate } = aircraftModel(config)
    animate(3, 0.7, 30)
    assert.ok(body.children.length > 8)
    release(body)
    assert.equal(body.children.length, 0)
  }
  assert.equal(travel.size, 4)
  for (const invalid of [
    { mass: 0 },
    { thrust: NaN },
    { id: 'import' },
    { area: 1e20 },
    { cruise: 22, mass: 17000 },
    { script: 'javascript:' },
  ])
    assert.throws(() => AircraftDefinition.parse({ ...fleet.prop, ...invalid }))
})
