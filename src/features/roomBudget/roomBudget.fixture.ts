// A living room for the room budget's tests: three places, a bought TV stand, a plant; the
// candidates of each place, and the view's input with the set solved as the panel solves it.
import { createEmptyPlan, createItem, createRectRoom } from '#/domain'
import type { Item, PlanDocument, ProposalPlace } from '#/domain'
import type { CatalogueCardView } from '#/features/catalogue/remote'
import { solveRoom } from './roomSolve'
import type { CandidatesState, RoomProposalInput } from './proposalTypes'

export const KC = 100

// A living room 5 x 4 m: a sofa against the top wall, a coffee table, a floor lamp in a
// corner; a TV stand with a bought product and a plant, which take nothing.
export const room = createRectRoom({
  x: 0,
  y: 0,
  width: 5000,
  depth: 4000,
  name: 'Living room',
})
export const item = (
  kind: string,
  name: string,
  x: number,
  y: number,
  width: number,
  depth: number,
  extra: Partial<Item> = {},
): Item => ({
  ...createItem({
    kind,
    name,
    x,
    y,
    width,
    depth,
    height: 800,
    color: '#fbc1b8',
  }),
  ...extra,
})
export const sofa = item('sofa', 'Sofa', 2500, 500, 2200, 950)
export const table = item('coffee_table', 'Coffee table', 2500, 1800, 1000, 600)
export const lamp = item('floor_lamp', 'Floor lamp', 300, 300, 400, 400)
export const tv = item('tv_stand', 'TV stand', 2500, 3700, 1600, 400, {
  productId: 'p-tv',
})
export const plant = item('plant', 'Plant', 4700, 3700, 400, 400)
export const plan: PlanDocument = {
  ...createEmptyPlan(),
  rooms: [room],
  items: [sofa, table, lamp, tv, plant],
  products: [
    {
      id: 'p-tv',
      name: 'Oak TV stand',
      price: 6_490 * KC,
      currency: 'CZK',
      bought: true,
    },
  ],
}

function card(
  id: string,
  koruny: number,
  [width, depth]: [number, number],
): CatalogueCardView {
  return {
    id,
    name: `Product ${id}`,
    shop: 'bonami-cz',
    url: `https://www.bonami.cz/p/${id}`,
    imageUrl: null,
    price: koruny * KC,
    oldPrice: null,
    currency: 'CZK',
    available: true,
    kind: 'sofa',
    width,
    depth,
    height: 800,
    unknownSides: [],
    tier: 1,
    variantCount: 1,
    seats: null,
    seatsSource: null,
    mattressWidth: null,
    palette: null,
    materials: [],
    affiliateUrl: `https://partner.example/${id}`,
    matchesStyle: false,
    score: 0.5,
  }
}

const cards = [
  card('sofa-cheap', 12_000, [2200, 950]),
  card('sofa-dear', 25_000, [2200, 950]),
  card('table-cheap', 3_000, [1000, 600]),
  card('table-dear', 6_000, [1000, 600]),
  card('lamp-cheap', 1_000, [400, 400]),
  card('lamp-dear', 2_500, [400, 400]),
  card('sofa-huge', 9_000, [6000, 950]),
]
export const cardMap = new Map(cards.map((entry) => [entry.id, entry]))

export const candidate = (id: string) => {
  const entry = cardMap.get(id)
  if (!entry) throw new Error(id)
  return {
    id,
    price: entry.price,
    score: entry.score,
    status: 'fits' as const,
    box: { width: entry.width ?? 0, depth: entry.depth ?? 0, height: 800 },
  }
}
export const places = (pins: Record<string, string> = {}): ProposalPlace[] =>
  [
    { itemId: sofa.id, weight: 3, ids: ['sofa-cheap', 'sofa-dear'] },
    { itemId: table.id, weight: 2, ids: ['table-cheap', 'table-dear'] },
    { itemId: lamp.id, weight: 1, ids: ['lamp-cheap', 'lamp-dear'] },
  ].map(({ itemId, weight, ids }) => ({
    itemId,
    weight: weight as ProposalPlace['weight'],
    candidates: ids.map(candidate),
    ...(itemId in pins ? { pinned: pins[itemId] } : {}),
  }))

export const candidatesOf = (
  extra: Partial<CandidatesState> = {},
): CandidatesState => ({
  places: places(),
  cards: cardMap,
  failed: [],
  tooMany: [],
  isLoading: false,
  ...extra,
})

export function input(
  extra: Partial<RoomProposalInput> = {},
): RoomProposalInput {
  const base = {
    plan,
    roomId: room.id,
    candidates: candidatesOf(),
    budget: 40_000 * KC,
    currency: 'CZK' as const,
    leftOut: new Set<string>(),
    pins: {},
    refusal: null,
    ...extra,
  }
  return {
    solved:
      base.budget === null
        ? null
        : solveRoom(
            base.plan,
            base.candidates.places,
            base.leftOut,
            base.budget,
            base.currency,
          ),
    ...base,
    ...extra,
  }
}
