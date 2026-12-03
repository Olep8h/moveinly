import { describe, expect, it } from 'vitest'
import {
  PANEL_FLAGS,
  readVisitChoice,
  readVisitFlag,
  writeVisitFlag,
} from './visitFlags'

function memoryStorage() {
  const values = new Map<string, string>()
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
  }
}

const refusing = {
  getItem: (): string | null => {
    throw new Error('blocked')
  },
  setItem: () => {
    throw new Error('blocked')
  },
}

describe('flags remembered for the visit', () => {
  it('gives the default until something is written, then what was written', () => {
    const storage = memoryStorage()
    expect(readVisitFlag(storage, PANEL_FLAGS.itemMore, false)).toBe(false)
    expect(readVisitFlag(storage, PANEL_FLAGS.itemMore, true)).toBe(true)
    writeVisitFlag(storage, PANEL_FLAGS.itemMore, true)
    expect(readVisitFlag(storage, PANEL_FLAGS.itemMore, false)).toBe(true)
    writeVisitFlag(storage, PANEL_FLAGS.itemMore, false)
    expect(readVisitFlag(storage, PANEL_FLAGS.itemMore, true)).toBe(false)
    // Each flag is its own.
    expect(readVisitFlag(storage, PANEL_FLAGS.panelOpen, false)).toBe(false)
  })

  it('reads anything it did not write as the default', () => {
    const storage = memoryStorage()
    storage.setItem(PANEL_FLAGS.itemMore, 'yes')
    expect(readVisitFlag(storage, PANEL_FLAGS.itemMore, false)).toBe(false)
  })

  it('works without the storage, or with one that refuses', () => {
    expect(readVisitFlag(null, PANEL_FLAGS.itemMore, true)).toBe(true)
    expect(() => writeVisitFlag(null, PANEL_FLAGS.itemMore, true)).not.toThrow()
    expect(readVisitFlag(refusing, PANEL_FLAGS.itemMore, false)).toBe(false)
    expect(() =>
      writeVisitFlag(refusing, PANEL_FLAGS.itemMore, true),
    ).not.toThrow()
  })

  it('keeps its keys apart from the rest of the app', () => {
    for (const key of Object.values(PANEL_FLAGS))
      expect(key).toMatch(/^moveinly:editor:/)
    expect(new Set(Object.values(PANEL_FLAGS)).size).toBe(
      Object.values(PANEL_FLAGS).length,
    )
  })
})

describe('a choice remembered for the visit', () => {
  it('is null until written, then what was written', () => {
    const storage = memoryStorage()
    expect(readVisitChoice(storage, PANEL_FLAGS.leftOpen)).toBeNull()
    writeVisitFlag(storage, PANEL_FLAGS.leftOpen, true)
    expect(readVisitChoice(storage, PANEL_FLAGS.leftOpen)).toBe(true)
    writeVisitFlag(storage, PANEL_FLAGS.leftOpen, false)
    expect(readVisitChoice(storage, PANEL_FLAGS.leftOpen)).toBe(false)
  })

  it('reads junk, a refusing storage and no storage as not chosen', () => {
    const storage = memoryStorage()
    storage.setItem(PANEL_FLAGS.projectTab, 'x')
    expect(readVisitChoice(storage, PANEL_FLAGS.projectTab)).toBeNull()
    expect(readVisitChoice(refusing, PANEL_FLAGS.projectTab)).toBeNull()
    expect(readVisitChoice(null, PANEL_FLAGS.projectTab)).toBeNull()
  })

  it('has keys of its own', () => {
    const others: string[] = [PANEL_FLAGS.itemMore, PANEL_FLAGS.panelOpen]
    expect(PANEL_FLAGS.projectTab).not.toBe(PANEL_FLAGS.leftOpen)
    expect(others).not.toContain(PANEL_FLAGS.projectTab)
    expect(others).not.toContain(PANEL_FLAGS.leftOpen)
  })
})
