import { describe, expect, it } from 'vitest'
import { createEmptyPlan, createItem, createRectRoom } from './factory'
import { createProduct } from './products'
import { kindWeight, roomPlaces } from './roomPlaces'
import type { Item, PlanDocument } from './schema'

describe('roomPlaces', () => {
  const room = createRectRoom({ x: 0, y: 0, width: 5000, depth: 4000 })
  const make = (kind: string, x: number, width: number, depth = 600): Item =>
    createItem({
      kind,
      name: kind,
      x,
      y: 2000,
      width,
      depth,
      height: 800,
      color: '#fbc1b8',
    })
  const product = createProduct({ name: 'Sofa' })
  const emptySofa = make('sofa', 1000, 2200, 950)
  const chosenSofa = { ...make('sofa', 2500, 2000, 900), productId: product.id }
  const lockedChair = { ...make('chair', 3500, 450, 500), locked: true }
  const kitchen = make('kitchen_base', 4500, 600)
  const lamp = make('floor_lamp', 600, 400, 400)
  const plan: PlanDocument = {
    ...createEmptyPlan(),
    rooms: [room],
    items: [lamp, kitchen, lockedChair, chosenSofa, emptySofa],
    products: [product],
  }

  it('gives each item in the room its role', () => {
    const roles = new Map(
      roomPlaces(plan, room.id).map((place) => [place.itemId, place.role]),
    )
    expect(roles.get(emptySofa.id)).toBe('place')
    expect(roles.get(chosenSofa.id)).toBe('chosen')
    expect(roles.get(lockedChair.id)).toBe('locked')
    expect(roles.get(kitchen.id)).toBe('not-in-catalogue')
    expect(roles.get(lamp.id)).toBe('place')
  })

  it('orders by weight, then by the larger footprint, then by id', () => {
    expect(roomPlaces(plan, room.id).map((place) => place.itemId)).toEqual([
      emptySofa.id,
      chosenSofa.id,
      lockedChair.id,
      kitchen.id,
      lamp.id,
    ])
  })

  it('gives nothing for an unknown room', () => {
    expect(roomPlaces(plan, 'nope')).toEqual([])
  })
})

describe('kindWeight', () => {
  it('weighs the big pieces most and lamps and unknown kinds least', () => {
    expect(kindWeight('sofa')).toBe(3)
    expect(kindWeight('wardrobe')).toBe(3)
    expect(kindWeight('chair')).toBe(2)
    expect(kindWeight('nightstand')).toBe(2)
    expect(kindWeight('rug')).toBe(1)
    expect(kindWeight('plant')).toBe(1)
  })
})
