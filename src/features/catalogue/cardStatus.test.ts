import { describe, expect, it } from 'vitest'
import { createEmptyPlan, createItem, createRectRoom } from '#/domain'
import type { PlanDocument } from '#/domain'
import { ghostSizeOf, productInputOf } from './cardProduct'
import { cardStatusOf, statusMessage, statusText } from './cardStatus'
import { sizeText } from './cardText'
import type { CardStatus } from './cardStatus'
import type { CatalogueCardView } from './remote'

// The 4 x 3 m room of fitRanking.test.ts (ceiling 2600): a stand-in 4000 x 900 x 800 from wall
// to wall along the top wall.
const room = createRectRoom({ x: 0, y: 0, width: 4000, depth: 3000 })
const standIn = createItem({
  kind: 'sofa',
  name: 'Sofa',
  x: 2000,
  y: 450,
  width: 4000,
  depth: 900,
  height: 800,
  color: '#fbc1b8',
})
const plan: PlanDocument = {
  ...createEmptyPlan(),
  rooms: [room],
  items: [standIn],
}

const card = (
  id: string,
  width: number | null,
  depth: number | null = 900,
  height: number | null = 800,
): CatalogueCardView => ({
  id,
  name: `Product ${id}`,
  shop: 'bonami-cz',
  url: `https://example.com/${id}`,
  affiliateUrl: `https://example.com/${id}?a=1`,
  imageUrl: null,
  price: 1000,
  oldPrice: null,
  currency: 'CZK',
  available: true,
  kind: 'sofa',
  width,
  depth,
  height,
  unknownSides: [],
  tier: 1,
  variantCount: 1,
  matchesStyle: false,
  score: null,
  seats: null,
  seatsSource: null,
  mattressWidth: null,
  palette: null,
  materials: [],
})

const status = (overrides: Partial<CardStatus>): CardStatus => ({
  status: 'fits',
  corner: false,
  amountMm: null,
  side: null,
  bar: null,
  ...overrides,
})

describe('cardStatusOf', () => {
  it('fits: the smallest room left, its side, and the room bar', () => {
    const result = cardStatusOf(plan, standIn.id, card('a', 3970))
    expect(result).toMatchObject({
      status: 'fits',
      corner: false,
      amountMm: 30,
      side: 'width',
    })
    expect(result.bar?.limitAt).toBeCloseTo(0.909, 3)
    expect(result.bar?.fill).toBeCloseTo(3970 / 4400, 5)
  })

  it('snug: fits, but not with the margin', () => {
    const result = cardStatusOf(plan, standIn.id, card('a', 3990))
    expect(result).toMatchObject({ status: 'snug', amountMm: 10 })
    expect(statusText(result)).toBe('Snug · only 1 cm to spare in width')
  })

  it('unknown: the side the shop does not state', () => {
    expect(cardStatusOf(plan, standIn.id, card('a', 3000, null))).toEqual({
      status: 'unknown',
      corner: false,
      amountMm: null,
      side: 'depth',
      bar: { fill: 3000 / 4400, limitAt: 1 / 1.1 },
    })
  })

  it('a side of 0 or less is a side the shop does not state', () => {
    for (const width of [0, -500]) {
      expect(cardStatusOf(plan, standIn.id, card('a', width))).toEqual({
        status: 'unknown',
        corner: false,
        amountMm: null,
        side: 'width',
        bar: null,
      })
      expect(sizeText(card('a', width))).toBe('— × 90 × 80 cm')
    }
    expect(productInputOf(card('a', 0))).not.toHaveProperty('width')
    expect(
      ghostSizeOf(card('a', 0), { width: 4000, depth: 1, height: 1 }),
    ).toEqual({ width: 4000, depth: 900, height: 800 })
  })

  it('no: the largest overrun and its side; the bar stops at its end', () => {
    const result = cardStatusOf(plan, standIn.id, card('a', 3000, 3040))
    expect(result).toMatchObject({
      status: 'no',
      amountMm: 40,
      side: 'depth',
    })
    expect(statusText(result)).toBe('Does not fit · 4 cm too deep')
    expect(cardStatusOf(plan, standIn.id, card('a', 5000)).bar?.fill).toBe(1)
  })

  it('no bar without a width or without a limit on the width', () => {
    expect(cardStatusOf(plan, standIn.id, card('a', null)).bar).toBeNull()
    const open: PlanDocument = { ...plan, rooms: [] }
    expect(cardStatusOf(open, standIn.id, card('a', 3000)).bar).toBeNull()
  })

  it('a corner stand-in with a table in its notch: snug, check the corner', () => {
    const corner = createItem({
      kind: 'sofa_corner',
      name: 'Corner sofa',
      x: 2000,
      y: 800,
      width: 2400,
      depth: 1600,
      height: 800,
      color: '#fbc1b8',
      shape: { kind: 'l', cutWidth: 1400, cutDepth: 800, cutSide: 'right' },
    })
    const table = createItem({
      kind: 'coffee_table',
      name: 'Table',
      x: 2500,
      y: 1200,
      width: 800,
      depth: 600,
      height: 450,
      color: '#fff',
    })
    const withTable: PlanDocument = { ...plan, items: [corner, table] }
    const result = cardStatusOf(withTable, corner.id, card('a', 2400, 1600))
    expect(result).toMatchObject({ status: 'snug', corner: true })
    expect(statusText(result)).toBe('Snug · check which side the corner is on')
  })
})

describe('statusMessage', () => {
  it('rounds the room left down and the overrun up, to whole centimetres', () => {
    expect(statusMessage(status({ amountMm: 229, side: 'width' }))).toEqual({
      key: 'catalogue_status_fits_width',
      params: { cm: 22 },
    })
    expect(
      statusMessage(status({ status: 'no', amountMm: 31, side: 'depth' })),
    ).toEqual({ key: 'catalogue_status_no_depth', params: { cm: 4 } })
  })

  it('snug with less than a centimetre, and without an amount', () => {
    expect(
      statusMessage(status({ status: 'snug', amountMm: 6, side: 'width' })),
    ).toEqual({ key: 'catalogue_status_snug_under_cm_width', params: {} })
    expect(statusMessage(status({ status: 'snug' }))).toEqual({
      key: 'catalogue_status_snug_plain',
      params: {},
    })
  })

  it('the corner wins over the amount', () => {
    expect(
      statusMessage(
        status({ status: 'snug', corner: true, amountMm: 10, side: 'width' }),
      ).key,
    ).toBe('catalogue_status_snug_corner')
  })

  it('unknown names the side, or the size when it is more than one', () => {
    expect(
      statusMessage(status({ status: 'unknown', side: 'height' })).key,
    ).toBe('catalogue_status_unknown_height')
    expect(statusMessage(status({ status: 'unknown' })).key).toBe(
      'catalogue_status_unknown_size',
    )
  })

  it('without an amount, the status alone', () => {
    expect(statusMessage(status({})).key).toBe('catalogue_status_fits_plain')
    expect(statusMessage(status({ status: 'no' })).key).toBe(
      'catalogue_status_no_plain',
    )
  })
})

describe('statusText', () => {
  it('names the side of the room it speaks of', () => {
    expect(statusText(status({ amountMm: 1760, side: 'height' }))).toBe(
      'Fits · 176 cm to spare in height',
    )
    expect(
      statusText(status({ status: 'snug', amountMm: 30, side: 'depth' })),
    ).toBe('Snug · only 3 cm to spare in depth')
    expect(
      statusText(status({ status: 'snug', amountMm: 4, side: 'height' })),
    ).toBe('Snug · less than 1 cm to spare in height')
  })

  it('the sentences in English', () => {
    expect(statusText(status({ amountMm: 220, side: 'width' }))).toBe(
      'Fits · 22 cm to spare in width',
    )
    expect(statusText(status({ status: 'unknown', side: 'depth' }))).toBe(
      'The shop does not state the depth',
    )
  })
})
