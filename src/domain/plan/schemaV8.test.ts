import { describe, expect, it } from 'vitest'
import { createEmptyPlan, createRectRoom } from './factory'
import { parsePlan } from './migrations'
import { CURRENT_SCHEMA_VERSION, MAX_IMAGE_PIXEL, planSchema } from './schema'
import type { Underlay } from './schema'

const UNDERLAY: Underlay = {
  imageId: 'img',
  x: 0,
  y: 0,
  mmPerPixel: 10,
  opacity: 0.5,
  locked: true,
}

function planWith(underlay: Record<string, unknown>): Record<string, unknown> {
  return {
    ...createEmptyPlan(),
    rooms: [createRectRoom({ x: 0, y: 0, width: 3000, depth: 2000 })],
    underlay,
  }
}

const isAccepted = (crop: unknown) =>
  planSchema.safeParse(planWith({ ...UNDERLAY, crop })).success

describe('plan schema version 8: the shown part of a plan image', () => {
  it('is the current version', () => {
    expect(CURRENT_SCHEMA_VERSION).toBeGreaterThanOrEqual(8)
  })

  it('upgrades a version 7 document by its number alone', () => {
    const current = parsePlan(planWith(UNDERLAY))
    const old = { ...current, schemaVersion: 7 }
    expect(parsePlan(old)).toEqual(current)
    // The input is not modified.
    expect(old.schemaVersion).toBe(7)
  })

  it('keeps a plan image without a crop as it was', () => {
    const plan = parsePlan(planWith(UNDERLAY))
    expect(plan.underlay).toEqual(UNDERLAY)
    expect(plan.underlay).not.toHaveProperty('crop')
  })

  it('holds a crop in the image pixels', () => {
    const crop = { x: 10, y: 0, width: 500, height: 400 }
    const plan = parsePlan(planWith({ ...UNDERLAY, crop }))
    expect(plan.underlay?.crop).toEqual(crop)
  })

  it('checks the shape of a crop', () => {
    expect(isAccepted({ x: 0, y: 0, width: 1, height: 1 })).toBe(true)
    expect(
      isAccepted({
        x: MAX_IMAGE_PIXEL,
        y: 0,
        width: MAX_IMAGE_PIXEL,
        height: 1,
      }),
    ).toBe(true)
    expect(isAccepted({ x: -1, y: 0, width: 10, height: 10 })).toBe(false)
    expect(isAccepted({ x: 0, y: 0, width: 0, height: 10 })).toBe(false)
    expect(isAccepted({ x: 0, y: 0, width: 10, height: -5 })).toBe(false)
    expect(isAccepted({ x: 0.5, y: 0, width: 10, height: 10 })).toBe(false)
    expect(
      isAccepted({ x: 0, y: 0, width: MAX_IMAGE_PIXEL + 1, height: 10 }),
    ).toBe(false)
    expect(isAccepted({ x: 0, y: 0, width: 10 })).toBe(false)
    expect(isAccepted({ x: 0, y: 0, width: 10, height: 10, z: 1 })).toBe(false)
  })

  it('keeps a crop through the upgrade (the migration adds or drops nothing)', () => {
    const crop = { x: 0, y: 0, width: 10, height: 10 }
    const plan = parsePlan({
      ...planWith({ ...UNDERLAY, crop }),
      schemaVersion: 7,
    })
    expect(plan.underlay?.crop).toEqual(crop)
  })
})
