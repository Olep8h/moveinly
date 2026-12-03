import { describe, expect, it } from 'vitest'
import {
  createEmptyPlan,
  createItem,
  createOpening,
  createRectRoom,
  ghostOf,
  openingHostLine,
} from '#/domain'
import type { Item, Opening, PlanDocument } from '#/domain'
import { toastText } from '../components/toastText'
import { DEFAULT_SCALE } from './constants'
import { createEditorStore } from './editorStore'
import type { ProductInput } from './types'

// The sofa of placement.test.ts: a 4 x 3 m room, a sofa 2000 x 900 x 800 against the top wall in
// the middle, a door in the top wall 3150 from its left end.
const room = createRectRoom({ x: 0, y: 0, width: 4000, depth: 3000 })
const sofa = createItem({
  kind: 'sofa',
  name: 'Sofa',
  x: 2000,
  y: 450,
  width: 2000,
  depth: 900,
  height: 800,
  color: '#fbc1b8',
})
const chair = createItem({
  kind: 'armchair',
  name: 'Armchair',
  x: 1000,
  y: 2200,
  width: 800,
  depth: 800,
  height: 900,
  color: '#fbc1b8',
})

function topDoor(offset: number): Opening {
  const host = {
    kind: 'roomEdge' as const,
    roomId: room.id,
    pointId: room.points[0].id,
  }
  const line = openingHostLine({ ...createEmptyPlan(), rooms: [room] }, host)
  if (!line) throw new Error('no host line')
  return createOpening('door', host, offset, line)
}

function setup(items: Item[] = [sofa, chair]) {
  const plan: PlanDocument = {
    ...createEmptyPlan(),
    rooms: [room],
    openings: [topDoor(3150)],
    items,
  }
  const store = createEditorStore({ plan })
  store.getState().setCanvasSize({ width: 1024, height: 768 })
  const get = () => store.getState()
  const item = (id = sofa.id) => {
    const found = get().plan.items.find((entry) => entry.id === id)
    if (!found) throw new Error('no such item')
    return found
  }
  return { store, get, item }
}

const ARLO: ProductInput = {
  name: 'Arlo 3-seat sofa',
  url: 'https://www.bonami.cz/p/arlo',
  store: 'Bonami',
  price: 1899000,
  currency: 'CZK',
  imageUrl: 'https://cdn.bonami.cz/arlo.jpg',
  width: 2400,
  depth: 900,
  height: 800,
}

describe('choosing a catalogue product', () => {
  it('adds and links the product, takes its size and moves it clear of the door, in one step', () => {
    const { get, item } = setup()
    const chosen = get().chooseCatalogueProduct(sofa.id, ARLO)
    expect(chosen?.placement).toEqual({
      centre: { x: 1950, y: 450 },
      moved: 50,
      awayFrom: 'door',
    })
    expect(item()).toMatchObject({
      x: 1950,
      y: 450,
      width: 2400,
      depth: 900,
      sizeFromProduct: true,
    })
    const product = get().plan.products.find(
      (entry) => entry.id === item().productId,
    )
    expect(product).toMatchObject({
      name: 'Arlo 3-seat sofa',
      url: 'https://www.bonami.cz/p/arlo',
      store: 'Bonami',
      price: 1899000,
      currency: 'CZK',
    })
    expect(get().toast).toMatchObject({ kind: 'moved', cm: 5 })
    const toast = get().toast
    if (!toast) throw new Error('no toast')
    expect(toastText(toast)).toBe('Moved 5 cm away from the door')
  })

  it('one undo puts the plan back exactly as it was', () => {
    const { get } = setup()
    const before = get().plan
    get().chooseCatalogueProduct(sofa.id, ARLO)
    get().undo()
    expect(get().plan).toEqual(before)
  })

  it('says what it chose when nothing had to move', () => {
    const { get, item } = setup()
    const chosen = get().chooseCatalogueProduct(sofa.id, {
      ...ARLO,
      width: 1800,
    })
    expect(chosen?.placement.moved).toBe(0)
    expect(item()).toMatchObject({ x: 2000, width: 1800 })
    const toast = get().toast
    if (!toast) throw new Error('no toast')
    expect(toastText(toast)).toBe('Arlo 3-seat sofa is on the plan')
  })

  it('a locked stand-in: refused with the notice, nothing half done', () => {
    const { get } = setup([{ ...sofa, locked: true }, chair])
    const before = get().plan
    expect(get().chooseCatalogueProduct(sofa.id, ARLO)).toBeNull()
    expect(get().notice).toBe('locked')
    expect(get().plan).toBe(before)
    expect(get().toast).toBeNull()
  })

  it('the toast goes away on any later change to the plan', () => {
    const { get } = setup()
    get().chooseCatalogueProduct(sofa.id, ARLO)
    expect(get().toast).not.toBeNull()
    get().moveItem(chair.id, { x: 100, y: 0 })
    expect(get().toast).toBeNull()
  })

  it("the toast's Undo takes back the choice while it is the last step", () => {
    const { get, item } = setup()
    const before = get().plan
    const chosen = get().chooseCatalogueProduct(sofa.id, ARLO)
    if (!chosen) throw new Error('not chosen')
    expect(get().undoCatalogueChoice(chosen.historyStep)).toBe(true)
    expect(get().plan).toEqual(before)
    expect(item().productId).toBeUndefined()
    expect(get().toast).toBeNull()
  })

  it("the toast's Undo after another change does nothing", () => {
    const { get, item } = setup()
    const chosen = get().chooseCatalogueProduct(sofa.id, ARLO)
    if (!chosen) throw new Error('not chosen')
    get().moveItem(chair.id, { x: 100, y: 0 })
    expect(get().undoCatalogueChoice(chosen.historyStep)).toBe(false)
    expect(item(chair.id).x).toBe(1100)
    expect(item().productId).toBeDefined()
    expect(item().width).toBe(2400)
    // Said, not silent (review of 2026-11-30): the plan changed since the choice.
    expect(get().notice).toBe('choice-not-last')
    expect(get().toast).toBeNull()
  })
})

describe('choosing over a product the stand-in already follows (review of 2026-11-30, 3.1)', () => {
  const OLD: ProductInput = {
    ...ARLO,
    name: 'Old sofa',
    url: 'https://www.bonami.cz/p/old',
    width: 1800,
    depth: 850,
    height: 750,
  }
  const NEW: ProductInput = {
    ...ARLO,
    name: 'Nord',
    url: 'https://www.bonami.cz/p/nord',
    width: 1900,
    depth: 950,
    height: 820,
  }

  it("takes the new product's size, where its ghost showed it", () => {
    const { get, item } = setup()
    get().chooseCatalogueProduct(sofa.id, OLD)
    expect(item()).toMatchObject({ width: 1800, depth: 850, height: 750 })

    const ghost = ghostOf(get().plan, sofa.id, {
      width: 1900,
      depth: 950,
      height: 820,
    })?.footprint
    expect(ghost).toBeDefined()
    get().chooseCatalogueProduct(sofa.id, NEW)
    expect(item()).toMatchObject({
      width: 1900,
      depth: 950,
      height: 820,
      sizeFromProduct: true,
      x: ghost?.x,
      y: ghost?.y,
    })
  })

  it('one undo gives back the old product and its size', () => {
    const { get, item } = setup()
    get().chooseCatalogueProduct(sofa.id, OLD)
    const before = item()
    get().chooseCatalogueProduct(sofa.id, NEW)
    get().undo()
    expect(item()).toEqual(before)
  })
})

describe('the ghost of a product', () => {
  it('is shown for a card and cleared when the pointer leaves', () => {
    const { get } = setup()
    get().openCatalogueFinder(sofa.id)
    get().showCatalogueGhost({
      itemId: sofa.id,
      size: { width: 2400, depth: 900, height: 800 },
    })
    expect(get().catalogueGhost).toEqual({
      itemId: sofa.id,
      size: { width: 2400, depth: 900, height: 800 },
    })
    get().showCatalogueGhost(null)
    expect(get().catalogueGhost).toBeNull()
  })

  it('goes away with the finder, and when a product is chosen', () => {
    const { get } = setup()
    const ghost = { itemId: sofa.id, size: { width: 2400, depth: 900 } }
    get().openCatalogueFinder(sofa.id)
    get().showCatalogueGhost(ghost)
    get().closeCatalogueFinder()
    expect(get().catalogueGhost).toBeNull()

    get().openCatalogueFinder(sofa.id)
    get().showCatalogueGhost(ghost)
    get().chooseCatalogueProduct(sofa.id, ARLO)
    expect(get().catalogueGhost).toBeNull()
  })

  it('pans the view when the stand-in is under the panel', () => {
    const { get } = setup()
    get().openCatalogueFinder(sofa.id)
    // At 1 m per 100 px the ghost (2.4 m) fits between the left panel and the finder.
    get().zoomBy(DEFAULT_SCALE / get().viewport.scale)
    // The sofa's right end (x 3150 with the product) at 1000 px: under a panel 448 px wide.
    get().panBy(
      1000 - (3150 * get().viewport.scale + get().viewport.offsetX),
      0,
    )
    get().showCatalogueGhost(
      { itemId: sofa.id, size: { width: 2400, depth: 900 } },
      { coveredRight: 448 },
    )
    const { scale, offsetX } = get().viewport
    expect(3150 * scale + offsetX).toBeLessThanOrEqual(1024 - 448)
    // Visible already: the view stays.
    const viewport = get().viewport
    get().showCatalogueGhost(
      { itemId: sofa.id, size: { width: 2400, depth: 900 } },
      { coveredRight: 448 },
    )
    expect(get().viewport).toBe(viewport)
  })
})
