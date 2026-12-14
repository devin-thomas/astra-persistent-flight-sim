// Pure engine, no renderer, no network and no DOM. Run in the same JS
// engine as the browser under test: different V8 versions can disagree
// in the last bit of a transcendental (e.g. flight path at tick 800).
import { Flight, original } from '../../src/engine/game.ts'
import { routes, inputs } from './routes.mjs'
window.flightOracle = () => {
  const table = {}
  for (const [activity, tape] of Object.entries(routes)) {
    const flight = new Flight({ ...original, activity, start: activity === 'landing' ? 'runway' : 'air' })
    const trace = []
    for (const segment of tape) {
      const { value, ticks } = inputs(segment)
      flight.apply({ type: 'controls', value })
      for (let i = 0; i < ticks; i++) flight.advance()
      trace.push(structuredClone(flight.state))
    }
    table[activity] = { trace, result: flight.activity.result }
    flight.release()
  }
  return table
}
