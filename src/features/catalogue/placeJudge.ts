// Judging the catalogue's cards against a stand-in's place, cheaply. Every card needs its fit
// status (it says which group the card is in); only a row on screen needs the whole status (the
// room left, its side, the bar). Both are worked out against the place's neighbourhood
// (`planAround`, the same answers as the whole plan), and once per plan version and card size.
import { SNUG_MARGIN, fitForPlace, placeLimits, planAround } from '#/domain'
import type { PlaceFit, PlaceLimits, PlanDocument } from '#/domain'
import { cardSides } from './cardSides'
import { cardStatusOf } from './cardStatus'
import type { CardSides } from './cardSides'
import type { CardStatus } from './cardStatus'

export interface PlaceJudge {
  /** The place's limits (`placeLimits`); null for an unknown stand-in. */
  limits: PlaceLimits | null
  /** The card's fit status, for its group: every card needs it. */
  fitOf: (card: CardSides) => { status: PlaceFit['status'] }
  /** The card's whole status: for the rows on screen. */
  statusOf: (card: CardSides) => CardStatus
}

/** How far a product of these sides can stand out from the stand-in: its largest side, plus the snug margin. */
const reachOf = (sides: CardSides) =>
  Math.max(sides.width ?? 1, sides.depth ?? 1) + SNUG_MARGIN

/** The neighbourhood that serves all these cards: the largest width or depth among them, plus the margin. */
export function reachFor(cards: Iterable<CardSides>): number {
  let reach = reachOf({ width: null, depth: null, height: null })
  for (const card of cards) reach = Math.max(reach, reachOf(cardSides(card)))
  return reach
}

interface Answers {
  fit?: PlaceFit | null
  status?: CardStatus
}

interface PlaceMemo {
  limits?: PlaceLimits | null
  /** By the card's sides. */
  cards: Map<string, Answers>
}

/** What is known of each place of a plan version; it goes when the version does. */
const memos = new WeakMap<PlanDocument, Map<string, PlaceMemo>>()

function memoOf(plan: PlanDocument, itemId: string): PlaceMemo {
  const places = memos.get(plan) ?? new Map<string, PlaceMemo>()
  memos.set(plan, places)
  const memo = places.get(itemId) ?? { cards: new Map() }
  places.set(itemId, memo)
  return memo
}

/**
 * Judges cards against the item's place in this plan. `reach` is the neighbourhood to start with
 * (`reachFor` the cards there are); a card that needs more gets a larger one.
 */
export function placeJudge(
  plan: PlanDocument,
  itemId: string,
  reach: number,
): PlaceJudge {
  const memo = memoOf(plan, itemId)
  memo.limits ??= placeLimits(plan, itemId)
  const limits = memo.limits
  let around: { reach: number; plan: PlanDocument } | null = null
  /** The neighbourhood for a card of these sides. */
  const aroundFor = (sides: CardSides): PlanDocument => {
    const needed = reachOf(sides)
    if (!around || around.reach < needed) {
      const wider = Math.max(needed, reach, around?.reach ?? 0)
      around = { reach: wider, plan: planAround(plan, itemId, wider) }
    }
    return around.plan
  }
  const answersFor = (card: CardSides) => {
    const sides = cardSides(card)
    const key = `${sides.width}x${sides.depth}x${sides.height}`
    const answers = memo.cards.get(key) ?? {}
    memo.cards.set(key, answers)
    return { sides, answers }
  }
  const fitFor = (sides: CardSides, answers: Answers): PlaceFit | null => {
    if (answers.fit === undefined)
      answers.fit = fitForPlace(aroundFor(sides), itemId, sides)
    return answers.fit
  }
  return {
    limits,
    fitOf: (card) => {
      const { sides, answers } = answersFor(card)
      return { status: fitFor(sides, answers)?.status ?? 'unknown' }
    },
    statusOf: (card) => {
      const { sides, answers } = answersFor(card)
      answers.status ??= cardStatusOf(
        aroundFor(sides),
        itemId,
        sides,
        limits,
        fitFor(sides, answers),
      )
      return answers.status
    },
  }
}
