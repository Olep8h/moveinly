import { describe, expect, it } from 'vitest'
import {
  forgetAccount,
  rememberAccount,
  rememberedAccount,
} from './rememberedAccount'

/** The part of `localStorage` that is used. */
function memoryStorage() {
  const data = new Map<string, string>()
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  }
}

const ann = { id: 'u1', email: 'ann@example.com', name: 'Ann' }

describe('the account this browser last saw', () => {
  it('is remembered and forgotten', () => {
    const storage = memoryStorage()
    expect(rememberedAccount(storage)).toBeNull()
    rememberAccount(storage, ann)
    expect(rememberedAccount(storage)).toEqual(ann)
    forgetAccount(storage)
    expect(rememberedAccount(storage)).toBeNull()
    expect(storage.data.size).toBe(0)
  })

  it('reads a broken value as nobody', () => {
    const storage = memoryStorage()
    storage.setItem('moveinly:account', '{not json')
    expect(rememberedAccount(storage)).toBeNull()
    storage.setItem('moveinly:account', JSON.stringify({ id: 1, email: 'x' }))
    expect(rememberedAccount(storage)).toBeNull()
  })

  it('acts as nobody when storage is blocked', () => {
    const blocked = {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      },
      removeItem: () => {
        throw new Error('blocked')
      },
    }
    expect(() => rememberAccount(blocked, ann)).not.toThrow()
    expect(rememberedAccount(blocked)).toBeNull()
    expect(() => forgetAccount(blocked)).not.toThrow()
  })
})
