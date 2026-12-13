import { createCard, type Postcard } from '../experiments/postcard.ts'
import type { Runtime } from './runtime.ts'
import type { UI } from './ui.ts'
import { button, h, select, el } from './html.ts'
import { download } from '../experiments/director.ts'

export function cardSelector(rt: Runtime) {
  const names = rt.data.payload.atlas.map((site, i) => [i, site.title])
  return names.length
    ? '<section class="fleetCard"><h3>Atlas postcard</h3><p>Turn a place into a fictional gate race and a 28-second camera move. Longitude turns the runway. Latitude raises the hills. The article sets the seed. Generated here, no AI or external request.</p>' +
        select('cardSite', 'Source marker', Object.fromEntries(names), 0) +
        button('card', 'Compose postcard') +
        '</section>'
    : ''
}
export function compose(rt: Runtime, index: number) {
  const site = rt.data.payload.atlas[index]
  if (!site) throw new Error('Select an available marker.')
  return createCard(site, rt.data.history.atlas.mode)
}
export function flyCard(ui: UI, card: Postcard) {
  const rt = ui.rt
  rt.registry.clear()
  rt.mode = 'synthetic'
  rt.load(card.config.setup)
  rt.registry.restore(card.config.composition)
  rt.director.sequence = structuredClone(card.sequence)
  rt.playground.pattern = card.config.pattern
  rt.director.start = 0
  rt.view.mode = 'director'
  ui.fly()
  rt.notice('Atlas postcard · ' + card.source.title)
}
export function openCard(ui: UI, index: number) {
  const card = compose(ui.rt, index)
  ui.show(
    'postcard',
    'Atlas postcard',
    '<p class="caption">Local composition · ' +
      card.mode +
      ' source</p><h3>' +
      h(card.source.title) +
      '</h3><p>' +
      h(card.brief) +
      '</p>' +
      '<p>Seed ' +
      card.config.setup.world.seed +
      ' · relief ' +
      card.config.setup.world.relief +
      ' · ' +
      card.config.setup.world.structures +
      ' structures</p>' +
      '<div class="row">' +
      button('playCard', 'Fly postcard', 'accent') +
      button('saveCard', 'Export JSON') +
      button('studio:atlas', 'Back to Atlas') +
      '</div>' +
      '<p>' +
      h(card.credit) +
      ' ' +
      (card.article
        ? '<a target="_blank" rel="noopener noreferrer" href="' + h(card.article) + '">Source article ↗</a>'
        : '') +
      '</p>',
  )
  const content = el('content')
  content.querySelector<HTMLButtonElement>('[data-action=playCard]')!.onclick = () => flyCard(ui, card)
  content.querySelector<HTMLButtonElement>('[data-action=saveCard]')!.onclick = () =>
    download(
      'postcard-' + card.config.setup.world.seed + '.json',
      new Blob([JSON.stringify(card, null, 2)], { type: 'application/json' }),
    )
}
