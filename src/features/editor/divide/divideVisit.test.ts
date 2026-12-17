import { describe, expect, it } from 'vitest'
import { DIVIDE_KEY, readDivide, writeDivide } from './divideVisit'

function memory(): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> {
  const values = new Map<string, string>()
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => void values.set(key, value),
    removeItem: (key) => void values.delete(key),
  }
}

describe('the dividing panel through a reload', () => {
  it('comes back for the project it was open in, until it is closed', () => {
    const storage = memory()
    writeDivide(storage, 'p1', { layout: '2+kk' })
    expect(readDivide(storage, 'p1')).toEqual({ layout: '2+kk' })
    expect(readDivide(storage, 'p2')).toBeNull()
    // Another project open in this tab leaves it alone.
    writeDivide(storage, 'p2', null)
    expect(readDivide(storage, 'p1')).toEqual({ layout: '2+kk' })
    writeDivide(storage, 'p1', null)
    expect(storage.getItem(DIVIDE_KEY)).toBeNull()
  })
  it('is closed when the storage holds junk or refuses', () => {
    const storage = memory()
    storage.setItem(DIVIDE_KEY, '{')
    expect(readDivide(storage, 'p1')).toBeNull()
    storage.setItem(DIVIDE_KEY, '{"projectId":"p1","layout":"9+9"}')
    expect(readDivide(storage, 'p1')).toBeNull()
    const refusing = {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      },
      removeItem: () => {},
    }
    expect(readDivide(refusing, 'p1')).toBeNull()
    expect(() => writeDivide(refusing, 'p1', { layout: 'other' })).not.toThrow()
  })
})
