import { describe, expect, it } from 'vitest'
import { createEmptyPlan, mmToPx } from '#/domain'
import { largeApartment } from '#/domain/plan/apartment.fixture'
import { planPreview } from '#/features/projects/planPreview'
import { fittedViewport } from '../state/viewSlice'
import { pictureBox, standInBox } from './standInBox'

describe('standInBox', () => {
  const plan = largeApartment()

  for (const size of [
    { width: 1400, height: 800 },
    { width: 900, height: 700 },
  ])
    it(`puts the card's picture where the canvas will draw the plan (${size.width} × ${size.height})`, () => {
      const box = standInBox(plan, size)
      const preview = planPreview(plan)
      if (!box || !preview) throw new Error('nothing drawn')
      const viewport = fittedViewport(plan, size)
      const { viewBox } = preview
      const topLeft = mmToPx({ x: viewBox.x, y: viewBox.y }, viewport)
      expect(box.left).toBeCloseTo(topLeft.x, 6)
      expect(box.top).toBeCloseTo(topLeft.y, 6)
      expect(box.width).toBeCloseTo(viewBox.width * viewport.scale, 6)
      expect(box.height).toBeCloseTo(viewBox.height * viewport.scale, 6)
      // The picture keeps the plan's proportions, so `meet` adds no empty band.
      expect(box.width / box.height).toBeCloseTo(
        viewBox.width / viewBox.height,
        6,
      )
    })

  it('has no box for an empty plan or before the canvas has a size', () => {
    expect(standInBox(createEmptyPlan(), { width: 800, height: 600 })).toBe(
      null,
    )
    expect(standInBox(plan, null)).toBe(null)
  })

  it('follows the view the person has (zoom and pan) when the editor is left', () => {
    const viewport = { scale: 0.2, offsetX: -300, offsetY: 40 }
    const box = pictureBox(plan, viewport)
    const preview = planPreview(plan)
    if (!box || !preview) throw new Error('nothing drawn')
    const topLeft = mmToPx(
      { x: preview.viewBox.x, y: preview.viewBox.y },
      viewport,
    )
    expect(box).toEqual({
      left: topLeft.x,
      top: topLeft.y,
      width: preview.viewBox.width * 0.2,
      height: preview.viewBox.height * 0.2,
    })
  })
})
