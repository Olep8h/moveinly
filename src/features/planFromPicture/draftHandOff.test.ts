import { describe, expect, it } from 'vitest'
import { createEmptyPlan, createRectRoom } from '#/domain'
import {
  DRAFT_HAND_OFF_KEY,
  handOffDraft,
  takeHandedOffDraft,
} from './draftHandOff'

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

const T0 = 1_765_000_000_000
const plan = {
  ...createEmptyPlan(),
  rooms: [
    createRectRoom({ x: 0, y: 0, width: 3000, depth: 4000, name: 'Hall' }),
  ],
}

describe('handing a draft to the editor', () => {
  it('is taken once, by the project it was meant for', () => {
    const storage = memoryStorage()
    handOffDraft(plan, 'p1', { storage, now: T0 })
    expect(takeHandedOffDraft('p2', { storage, now: T0 })).toBeNull()
    expect(
      takeHandedOffDraft('p1', { storage, now: T0 + 1000 })?.plan.rooms,
    ).toHaveLength(1)
    expect(takeHandedOffDraft('p1', { storage, now: T0 + 1000 })).toBeNull()
    expect(storage.getItem(DRAFT_HAND_OFF_KEY)).toBeNull()
  })
  it("carries the layout of a box made from the flat's size", () => {
    const storage = memoryStorage()
    handOffDraft(plan, 'p1', { storage, now: T0, layout: '2+kk' })
    expect(takeHandedOffDraft('p1', { storage, now: T0 })?.layout).toBe('2+kk')
    handOffDraft(plan, 'p1', { storage, now: T0 })
    expect(
      takeHandedOffDraft('p1', { storage, now: T0 })?.layout,
    ).toBeUndefined()
  })
  it('is not taken after ten minutes', () => {
    const storage = memoryStorage()
    handOffDraft(plan, 'p1', { storage, now: T0 })
    expect(
      takeHandedOffDraft('p1', { storage, now: T0 + 11 * 60_000 }),
    ).toBeNull()
  })
  it('drops what is not a plan', () => {
    const storage = memoryStorage()
    storage.setItem(
      DRAFT_HAND_OFF_KEY,
      JSON.stringify({ projectId: 'p1', at: T0, plan: { rooms: 'x' } }),
    )
    expect(takeHandedOffDraft('p1', { storage, now: T0 })).toBeNull()
    storage.setItem(DRAFT_HAND_OFF_KEY, '{')
    expect(takeHandedOffDraft('p1', { storage, now: T0 })).toBeNull()
    expect(storage.getItem(DRAFT_HAND_OFF_KEY)).toBeNull()
  })
})
