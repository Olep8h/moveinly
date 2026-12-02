import { describe, expect, it } from 'vitest'
import {
  MAX_PRODUCTS,
  createEmptyPlan,
  createItem,
  createRectRoom,
} from '#/domain'
import type { Item, PlanDocument, Product } from '#/domain'
import { toastText } from '../components/toastText'
import { createEditorStore } from './editorStore'
import type { ProductInput } from './types'

// A 5 x 4 m living room with three stand-ins well apart, and a bedroom beside it.
const living = createRectRoom({
  x: 0,
  y: 0,
  width: 5000,
  depth: 4000,
  name: 'Living room',
})
const bedroom = createRectRoom({
  x: 5100,
  y: 0,
  width: 3000,
  depth: 3000,
  name: 'Bedroom',
})
const sofa = createItem({
  kind: 'sofa',
  name: 'Sofa',
  x: 2500,
  y: 500,
  width: 2000,
  depth: 900,
  height: 800,
  color: '#fbc1b8',
})
const chair = createItem({
  kind: 'armchair',
  name: 'Armchair',
  x: 800,
  y: 3000,
  width: 800,
  depth: 800,
  height: 900,
  color: '#fbc1b8',
})
const table = createItem({
  kind: 'coffee_table',
  name: 'Coffee table',
  x: 3800,
  y: 3000,
  width: 1000,
  depth: 600,
  height: 450,
  color: '#fbc1b8',
})
const bed = createItem({
  kind: 'bed',
  name: 'Bed',
  x: 6600,
  y: 1500,
  width: 1600,
  depth: 2000,
  height: 500,
  color: '#fbc1b8',
})

function product(name: string, price: number): ProductInput {
  return {
    name,
    url: `https://www.bonami.cz/p/${name.toLowerCase().replace(/\s+/g, '-')}`,
    store: 'Bonami',
    price,
    currency: 'CZK',
  }
}

const SET = [
  { itemId: sofa.id, product: { ...product('Arlo', 1899000), width: 2100 } },
  { itemId: chair.id, product: product('Mila', 499000) },
  { itemId: table.id, product: product('Oak table', 299000) },
]

function setup(
  items: Item[] = [sofa, chair, table, bed],
  extra?: Partial<PlanDocument>,
) {
  const plan: PlanDocument = {
    ...createEmptyPlan(),
    rooms: [living, bedroom],
    items,
    ...extra,
  }
  const store = createEditorStore({ plan })
  store.getState().setCanvasSize({ width: 1024, height: 768 })
  const get = () => store.getState()
  return { store, get }
}

describe('the room budget panel', () => {
  it('opens for a room on the plan and closes "Find in catalogue"', () => {
    const { get } = setup()
    get().openCatalogueFinder(sofa.id)
    expect(get().openRoomBudget(living.id)).toBe(true)
    expect(get().roomBudget).toEqual({ roomId: living.id })
    expect(get().catalogueFinder).toBeNull()
    get().closeRoomBudget()
    expect(get().roomBudget).toBeNull()
  })

  it('does not open for a room that is not there', () => {
    const { get } = setup()
    expect(get().openRoomBudget('nope')).toBe(false)
    expect(get().roomBudget).toBeNull()
  })

  it('is closed by "Find in catalogue", so the two never stand over each other', () => {
    const { get } = setup()
    get().openRoomBudget(living.id)
    get().openCatalogueFinder(sofa.id)
    expect(get().roomBudget).toBeNull()
  })

  it('keeps the ghost under the pointer while it is open', () => {
    const { get } = setup()
    get().openRoomBudget(living.id)
    const ghost = {
      itemId: sofa.id,
      size: { width: 2100, depth: 900, height: 800 },
    }
    get().showCatalogueGhost(ghost)
    expect(get().catalogueGhost).toEqual(ghost)
  })

  it('draws the set and drops the ghosts when it closes', () => {
    const { get } = setup()
    get().openRoomBudget(living.id)
    const ghosts = [
      { itemId: sofa.id, size: { width: 2100, depth: 900, height: 800 } },
      { itemId: chair.id, size: { width: 800, depth: 800, height: 900 } },
    ]
    get().showProposalGhosts(ghosts)
    expect(get().proposalGhosts).toEqual(ghosts)
    get().showCatalogueGhost(ghosts[0])
    get().closeRoomBudget()
    expect(get().proposalGhosts).toEqual([])
    expect(get().catalogueGhost).toBeNull()
  })

  it('closes when its room is deleted, also by undo', () => {
    const { get } = setup()
    get().openRoomBudget(living.id)
    get().showProposalGhosts([
      { itemId: sofa.id, size: { width: 2100, depth: 900, height: 800 } },
    ])
    get().deleteRoom(living.id)
    expect(get().roomBudget).toBeNull()
    expect(get().proposalGhosts).toEqual([])

    // A room that goes away by undo takes its panel with it too.
    const added = get().addRectRoom(
      { x: 0, y: 5000 },
      { x: 3000, y: 8000 },
      'Hall',
    )
    if (added === null) throw new Error('no room')
    get().openRoomBudget(added)
    get().undo()
    expect(get().roomBudget).toBeNull()
  })

  it('drops the ghost of an item that goes away while the panel stays', () => {
    const { get } = setup()
    get().openRoomBudget(living.id)
    get().showProposalGhosts([
      { itemId: sofa.id, size: { width: 2100, depth: 900, height: 800 } },
      { itemId: chair.id, size: { width: 800, depth: 800, height: 900 } },
    ])
    get().deleteItem(chair.id)
    expect(get().roomBudget).toEqual({ roomId: living.id })
    expect(get().proposalGhosts.map((ghost) => ghost.itemId)).toEqual([sofa.id])
  })
})

describe('applying a room set', () => {
  it('stands every product as one undo step and says how many', () => {
    const { get } = setup()
    const before = get().plan
    const result = get().applyRoomProposal(living.id, SET)
    expect(result).toEqual({
      kind: 'applied',
      historyStep: get().lastHistoryStep(),
      count: 3,
    })
    const plan = get().plan
    expect(plan.products.map((entry) => entry.name)).toEqual([
      'Arlo',
      'Mila',
      'Oak table',
    ])
    for (const { itemId } of SET) {
      const item = plan.items.find((entry) => entry.id === itemId)
      expect(item?.productId).toBeDefined()
    }
    expect(plan.items.find((entry) => entry.id === sofa.id)?.width).toBe(2100)
    expect(get().toast).toMatchObject({
      kind: 'room-set',
      count: 3,
      room: 'Living room',
    })
    expect(toastText(get().toast!)).toBe('Products added to Living room: 3')

    get().undo()
    expect(get().plan).toEqual(before)
  })

  it('can be taken back from the message while it is the last step', () => {
    const { get } = setup()
    const before = get().plan
    const result = get().applyRoomProposal(living.id, SET)
    if (result.kind !== 'applied') throw new Error('not applied')
    expect(get().undoCatalogueChoice(result.historyStep)).toBe(true)
    expect(get().plan).toEqual(before)
  })

  it('changes nothing when a stand-in is locked', () => {
    const { get } = setup([sofa, { ...chair, locked: true }, table, bed])
    const before = get().plan
    const step = get().lastHistoryStep()
    expect(get().applyRoomProposal(living.id, SET)).toEqual({
      kind: 'refused',
      itemIds: [chair.id],
      reason: 'locked',
    })
    expect(get().plan).toBe(before)
    expect(get().lastHistoryStep()).toBe(step)
    expect(get().canUndo).toBe(false)
  })

  it('changes nothing for a stand-in that is not in the room', () => {
    const { get } = setup()
    const before = get().plan
    const choices = [
      ...SET,
      { itemId: bed.id, product: product('Bed', 999000) },
      { itemId: 'gone', product: product('Lamp', 99000) },
    ]
    expect(get().applyRoomProposal(living.id, choices)).toEqual({
      kind: 'refused',
      itemIds: [bed.id, 'gone'],
      reason: 'gone',
    })
    expect(get().plan).toBe(before)
  })

  it('changes nothing when the plan cannot hold the products', () => {
    const products: Product[] = Array.from(
      { length: MAX_PRODUCTS - 1 },
      (_, index) => ({ id: `p${index}`, name: `Product ${index}` }),
    )
    const { get } = setup(undefined, { products })
    const before = get().plan
    expect(get().applyRoomProposal(living.id, SET.slice(0, 2))).toEqual({
      kind: 'refused',
      itemIds: [chair.id],
      reason: 'products-full',
    })
    expect(get().plan).toBe(before)
  })

  it('takes back what it did when a product is refused on the way', () => {
    const { get } = setup()
    get().addItem({ ...sofa, name: 'Other' }) // a step before, which must stay
    const before = get().plan
    const result = get().applyRoomProposal(living.id, [
      SET[0],
      { itemId: chair.id, product: { name: 'Bad', url: 'not an address' } },
    ])
    expect(result).toEqual({
      kind: 'refused',
      itemIds: [chair.id],
      reason: 'invalid',
    })
    expect(get().plan).toEqual(before)
    expect(get().plan.items.some((item) => item.name === 'Other')).toBe(true)
    // All or nothing: the half-applied set is not left to redo, and undo takes the step before.
    expect(get().canRedo).toBe(false)
    get().redo()
    expect(get().plan).toEqual(before)
    get().undo()
    expect(get().plan.items.some((item) => item.name === 'Other')).toBe(false)
  })

  it('does not take back an earlier step when the first product is refused', () => {
    const { get } = setup()
    get().addItem({ ...sofa, name: 'Other' })
    const before = get().plan
    const result = get().applyRoomProposal(living.id, [
      { itemId: chair.id, product: { name: 'Bad', url: 'not an address' } },
    ])
    expect(result.kind).toBe('refused')
    expect(get().plan).toBe(before)
  })
})
