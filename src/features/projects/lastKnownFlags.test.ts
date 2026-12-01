import { describe, expect, it } from 'vitest'
import { createLastKnownFlags } from './lastKnownFlags'

function memoryStorage() {
  const values = new Map<string, string>()
  return {
    values,
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
    removeItem: (key: string) => void values.delete(key),
  }
}

const blocked = {
  getItem: (): string | null => {
    throw new Error('blocked')
  },
  setItem: () => {
    throw new Error('blocked')
  },
  removeItem: () => {
    throw new Error('blocked')
  },
}

describe('createLastKnownFlags', () => {
  it('keeps the flags of each account apart', () => {
    const known = createLastKnownFlags(memoryStorage())
    known.write('ann', { dismissed: true, choseFromCatalogue: false })
    known.write('bob', { dismissed: false, choseFromCatalogue: true })
    expect(known.read('ann')).toEqual({
      dismissed: true,
      choseFromCatalogue: false,
    })
    expect(known.read('bob')).toEqual({
      dismissed: false,
      choseFromCatalogue: true,
    })
    expect(known.read('cid')).toBeNull()
  })

  it('knows nothing from what is not the flags', () => {
    const storage = memoryStorage()
    const known = createLastKnownFlags(storage)
    known.write('ann', { dismissed: true, choseFromCatalogue: false })
    const [key] = [...storage.values.keys()]
    storage.values.set(key, '{"dismissed":"yes"}')
    expect(known.read('ann')).toBeNull()
    storage.values.set(key, 'not json')
    expect(known.read('ann')).toBeNull()
  })

  it('knows nothing, and never throws, where storage is blocked or missing', () => {
    for (const storage of [blocked, null]) {
      const known = createLastKnownFlags(storage)
      expect(() =>
        known.write('ann', { dismissed: true, choseFromCatalogue: true }),
      ).not.toThrow()
      expect(known.read('ann')).toBeNull()
    }
  })
})
