// The catalogue's cost of judging a page of cards against a place: the fit status of 48 products
// (`fitForPlace`) for a sofa's, a wardrobe's and a bed's place on the large test flat, on the whole
// plan and on the place's neighbourhood (`planAround`), with the free-space search as it was (the
// reference kept for tests) and as it is. Prints the median of several runs, in ms.
// Run: pnpm exec tsx scripts/bench/fit-in-place.ts
import { largeApartment, sequence } from '#/domain/plan/apartment.fixture'
import { SNUG_MARGIN, fitForPlace } from '#/domain/plan/fitRanking'
import { fitForPlace as fitBefore } from '#/domain/plan/fitsInPlace.reference.fixture'
import { planAround } from '#/domain/plan/planAround'
import type { ProductSize } from '#/domain/plan/fitRanking'
import type { Item, PlanDocument } from '#/domain/plan/schema'

const CARDS = 48
const RUNS = 7
const PLACES = ['sofa 27', 'wardrobe 25', 'bed 12']

/** 48 products of the item's kind: sizes from 80 % to 130 % of its own, one side in ten not stated. */
function cardsFor(item: Item): ProductSize[] {
  const next = sequence(item.width + item.depth)
  const around = (own: number) =>
    next() < 0.1 ? null : Math.round(own * (0.8 + next() * 0.5))
  return Array.from({ length: CARDS }, () => ({
    width: around(item.width),
    depth: around(item.depth),
    height: around(item.height),
  }))
}

type Judge = typeof fitForPlace

function median(
  judge: Judge,
  plan: PlanDocument,
  item: Item,
  cards: ProductSize[],
) {
  const times: number[] = []
  for (let run = 0; run <= RUNS; run++) {
    const started = performance.now()
    for (const card of cards) judge(plan, item.id, card)
    // The first run warms up.
    if (run > 0) times.push(performance.now() - started)
  }
  times.sort((a, b) => a - b)
  return times[Math.floor(times.length / 2)]
}

const flat = largeApartment(1)
const rows: Record<string, Record<string, string>> = {}
for (const name of PLACES) {
  const item = flat.items.find((candidate) => candidate.name === name)
  if (!item) throw new Error(`no ${name} on the flat`)
  const cards = cardsFor(item)
  const reach =
    Math.max(
      ...cards.map((card) => Math.max(card.width ?? 1, card.depth ?? 1)),
    ) + SNUG_MARGIN
  const around = planAround(flat, item.id, reach)
  const ms = (judge: Judge, plan: PlanDocument) =>
    median(judge, plan, item, cards).toFixed(1)
  rows[name] = {
    'whole, before': ms(fitBefore, flat),
    'whole, after': ms(fitForPlace, flat),
    'around, before': ms(fitBefore, around),
    'around, after': ms(fitForPlace, around),
  }
}
console.log(`${CARDS} cards, median of ${RUNS} runs, ms`)
console.table(rows)
