import { describe, expect, it } from 'vitest'
import { markMoveAsked, wasMoveAsked } from './moveAsked'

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
    setItem: (key, value) => void values.set(key, value),
  }
}

describe('the question about projects of nobody', () => {
  it('has not been asked in a new browser session', () => {
    expect(wasMoveAsked(memoryStorage())).toBe(false)
  })

  it('is not asked again in the same browser session', () => {
    const storage = memoryStorage()
    markMoveAsked(storage)
    expect(wasMoveAsked(storage)).toBe(true)
  })

  it('asks again where storage is blocked: asking loses nothing', () => {
    const blocked: Storage = {
      ...memoryStorage(),
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      },
    }
    expect(() => markMoveAsked(blocked)).not.toThrow()
    expect(wasMoveAsked(blocked)).toBe(false)
  })
})
