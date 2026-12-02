import { describe, expect, it } from 'vitest'
import { createEmptyPlan, createRectRoom, mmToPx } from '#/domain'
import { PANEL_INSETS_PX } from './constants'
import { fittedViewport } from './viewSlice'

describe('fittedViewport', () => {
  const room = createRectRoom({ x: 0, y: 0, width: 4000, depth: 3000 })
  const plan = { ...createEmptyPlan(), rooms: [room] }
  const size = { width: 1280, height: 800 }
  const middleX = (rightPanel: boolean) =>
    mmToPx({ x: 2000, y: 1500 }, fittedViewport(plan, size, null, rightPanel)).x

  it('centres the plan between the left panel and the edge while nothing is selected', () => {
    expect(middleX(false)).toBeCloseTo(
      (PANEL_INSETS_PX.left + size.width) / 2,
      0,
    )
  })

  it('keeps clear of the right panel while something is selected', () => {
    expect(middleX(true)).toBeCloseTo(
      (PANEL_INSETS_PX.left + size.width - PANEL_INSETS_PX.right) / 2,
      0,
    )
  })
})
