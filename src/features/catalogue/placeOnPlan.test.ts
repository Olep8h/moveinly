import { describe, expect, it } from 'vitest'
import {
  HAND_OFF_KEY,
  handOffProduct,
  takeHandedOffProduct,
} from './placeOnPlan'
import type { CatalogueCardView } from './remote'

const card: CatalogueCardView = {
  id: 'arlo',
  name: 'Arlo 3-seat sofa',
  shop: 'bonami-cz',
  url: 'https://www.bonami.cz/p/arlo',
  affiliateUrl: 'https://partner.example/?url=arlo',
  imageUrl: 'https://cdn.bonami.cz/arlo.jpg',
  price: 1899000,
  oldPrice: 2199000,
  currency: 'CZK',
  available: true,
  kind: 'sofa',
  width: 2180,
  depth: null,
  height: 840,
  unknownSides: ['depth'],
  tier: null,
  variantCount: 1,
  matchesStyle: false,
  score: null,
  seats: null,
  seatsSource: null,
  mattressWidth: null,
  palette: null,
  materials: [],
}

/** A `sessionStorage` of its own for each test. */
function memoryStorage(): Storage {
  const values = new Map<string, string>()
  return {
    get length() {
      return values.size
    },
    clear: () => values.clear(),
    getItem: (key) => values.get(key) ?? null,
    key: (index) => [...values.keys()][index] ?? null,
    removeItem: (key) => void values.delete(key),
    setItem: (key, value) => void values.set(key, String(value)),
  }
}

const T0 = 1_764_500_000_000
const MINUTE = 60_000

describe('handing a product to the editor', () => {
  it('is taken once, by the project it was meant for', () => {
    const storage = memoryStorage()
    handOffProduct(card, 'p1', { storage, now: T0 })
    expect(takeHandedOffProduct('p2', { storage, now: T0 })).toBeNull()
    expect(takeHandedOffProduct('p1', { storage, now: T0 + MINUTE })).toEqual({
      id: 'arlo',
      name: 'Arlo 3-seat sofa',
      shop: 'bonami-cz',
      url: 'https://www.bonami.cz/p/arlo',
      imageUrl: 'https://cdn.bonami.cz/arlo.jpg',
      price: 1899000,
      currency: 'CZK',
      kind: 'sofa',
      width: 2180,
      depth: null,
      height: 840,
      palette: null,
      materials: [],
    })
    expect(takeHandedOffProduct('p1', { storage, now: T0 + MINUTE })).toBeNull()
    expect(storage.getItem(HAND_OFF_KEY)).toBeNull()
  })

  it("carries the product's palette and materials, and takes a product left without them", () => {
    const storage = memoryStorage()
    handOffProduct(
      { ...card, palette: 'warm', materials: ['fabric', 'light-wood'] },
      'p1',
      { storage, now: T0 },
    )
    expect(takeHandedOffProduct('p1', { storage, now: T0 })).toMatchObject({
      palette: 'warm',
      materials: ['fabric', 'light-wood'],
    })
    // Left by a page from before the tags.
    handOffProduct(card, 'p1', { storage, now: T0 })
    const older = JSON.parse(storage.getItem(HAND_OFF_KEY) ?? '{}') as {
      card: Record<string, unknown>
    }
    delete older.card.palette
    delete older.card.materials
    storage.setItem(HAND_OFF_KEY, JSON.stringify(older))
    expect(takeHandedOffProduct('p1', { storage, now: T0 })).toMatchObject({
      name: 'Arlo 3-seat sofa',
      palette: null,
      materials: [],
    })
  })

  it('is ignored after ten minutes', () => {
    const storage = memoryStorage()
    handOffProduct(card, 'p1', { storage, now: T0 })
    expect(
      takeHandedOffProduct('p1', { storage, now: T0 + 10 * MINUTE + 1 }),
    ).toBeNull()
    expect(storage.getItem(HAND_OFF_KEY)).toBeNull()
  })

  it('a later product replaces an earlier one', () => {
    const storage = memoryStorage()
    handOffProduct(card, 'p1', { storage, now: T0 })
    handOffProduct({ ...card, id: 'teo', name: 'Teo' }, 'p1', {
      storage,
      now: T0,
    })
    expect(takeHandedOffProduct('p1', { storage, now: T0 })?.name).toBe('Teo')
  })

  it('anything else under the key is no product', () => {
    const storage = memoryStorage()
    storage.setItem(HAND_OFF_KEY, '{"projectId":"p1","at":1,"card":{"name":5}}')
    expect(takeHandedOffProduct('p1', { storage, now: 2 })).toBeNull()
    storage.setItem(HAND_OFF_KEY, 'not json')
    expect(takeHandedOffProduct('p1', { storage, now: 2 })).toBeNull()
  })

  it('a storage that refuses is no product, and no error', () => {
    const refusing = {
      ...memoryStorage(),
      getItem: () => {
        throw new Error('denied')
      },
      setItem: () => {
        throw new Error('denied')
      },
    }
    expect(() =>
      handOffProduct(card, 'p1', { storage: refusing, now: T0 }),
    ).not.toThrow()
    expect(
      takeHandedOffProduct('p1', { storage: refusing, now: T0 }),
    ).toBeNull()
  })
})
