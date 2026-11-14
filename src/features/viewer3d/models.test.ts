import { describe, expect, it } from 'vitest'
import { boundingBox, createItem, itemPolygon, itemSolids } from '#/domain'
import { CATALOGUE, templateOf } from '../editor/items/catalogue'

describe('3D models of the catalogue', () => {
  it('builds every entry from convex solids that stay within the item, at any turn', () => {
    for (const entry of CATALOGUE) {
      for (const rotation of [0, 30, 90]) {
        const item = createItem({
          ...templateOf(entry),
          x: 500,
          y: -300,
          rotation,
        })
        const box = boundingBox(itemPolygon(item))
        if (!box) throw new Error('item has no box')
        const solids = itemSolids(item)
        expect(solids.length, entry.kind).toBeGreaterThan(0)
        for (const solid of solids) {
          expect(solid.to, entry.kind).toBeGreaterThan(solid.from)
          expect(solid.from, entry.kind).toBeGreaterThanOrEqual(item.elevation)
          expect(solid.to, entry.kind).toBeLessThanOrEqual(
            item.elevation + item.height,
          )
          expect(solid.footprint.length, entry.kind).toBeGreaterThanOrEqual(3)
          for (const point of solid.footprint) {
            // A door front may stand a couple of centimetres proud of the body.
            expect(point.x, entry.kind).toBeGreaterThanOrEqual(box.minX - 20)
            expect(point.x, entry.kind).toBeLessThanOrEqual(box.maxX + 20)
            expect(point.y, entry.kind).toBeGreaterThanOrEqual(box.minY - 20)
            expect(point.y, entry.kind).toBeLessThanOrEqual(box.maxY + 20)
          }
          // Convex: every corner turns the same way.
          const turns = solid.footprint.map((point, index) => {
            const next = solid.footprint[(index + 1) % solid.footprint.length]
            const after = solid.footprint[(index + 2) % solid.footprint.length]
            return Math.sign(
              (next.x - point.x) * (after.y - next.y) -
                (next.y - point.y) * (after.x - next.x),
            )
          })
          expect(
            new Set(turns.filter((turn) => turn !== 0)).size,
            entry.kind,
          ).toBe(1)
        }
      }
    }
  })

  it('has a model of its own for the things people place most', () => {
    const blocks = CATALOGUE.filter((entry) => {
      const item = createItem({ ...templateOf(entry), x: 0, y: 0 })
      return itemSolids(item).length === 1
    }).map((entry) => entry.kind)
    for (const kind of [
      'chair',
      'table',
      'sofa',
      'bed',
      'wardrobe',
      'desk',
      'kitchen_base_60',
      'bookshelf',
    ])
      expect(blocks).not.toContain(kind)
  })
})
