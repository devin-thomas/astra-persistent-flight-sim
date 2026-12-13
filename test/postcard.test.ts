import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createCard } from '../src/experiments/postcard.ts'
import { fixture } from '../src/providers/sources.ts'
import { Flight } from '../src/engine/game.ts'

test('source marker becomes a repeatable, attributed course and camera move without a model call', () => {
  const [a, b] = fixture('recorded', 1773).payload.atlas
  const card = createCard(a, 'recorded')
  assert.deepEqual(card, createCard({ ...a }, 'recorded'))
  assert.notEqual(card.config.setup.world.seed, createCard(b, 'recorded').config.setup.world.seed)
  assert.ok(card.article?.startsWith('https://en.wikipedia.org/?curid='))
  assert.equal(card.sequence.frames.at(-1)?.t, 28)
  const f = new Flight(card.config.setup)
  assert.equal(f.world.course.length, 6)
  assert.equal(card.config.setup.world.runway.bearing, Math.round((a.lon + 360) % 360) % 360)
  const imaginary = fixture('synthetic', 98).payload.atlas[0]
  assert.equal(createCard(imaginary, 'synthetic').article, null)
  assert.throws(() => createCard({ ...a, url: 'https://example.invalid' }, 'live'))
  assert.throws(() => createCard({ ...a, title: '<iframe>' }, 'live'))
})
