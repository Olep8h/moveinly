import { describe, expect, it } from 'vitest'
import { RETURNED_KEY, noteReturned } from './returned'

function tab() {
  const data = new Map<string, string>()
  return {
    data,
    storage: {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => void data.set(key, value),
    },
  }
}

describe('noteReturned', () => {
  it('counts a signed-in visit once per tab session and account', () => {
    const { storage } = tab()
    const sent: string[] = []
    const send = (name: string) => sent.push(name)
    noteReturned(storage, 'ann', send)
    noteReturned(storage, 'ann', send)
    expect(sent).toEqual(['returned'])
    noteReturned(storage, 'bob', send)
    expect(sent).toEqual(['returned', 'returned'])
  })

  it('counts nothing for a guest', () => {
    const { storage, data } = tab()
    const sent: string[] = []
    noteReturned(storage, null, (name) => sent.push(name))
    expect(sent).toEqual([])
    expect(data.size).toBe(0)
  })

  it('still counts once on this page when the tab keeps nothing', () => {
    const sent: string[] = []
    const blocked = {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      },
    }
    noteReturned(blocked, 'ann', (name) => sent.push(name))
    expect(sent).toEqual(['returned'])
    noteReturned(null, 'ann', (name) => sent.push(name))
    expect(sent).toEqual(['returned', 'returned'])
  })

  it('keeps the accounts it counted under its own key', () => {
    const { storage, data } = tab()
    noteReturned(storage, 'ann', () => undefined)
    expect(JSON.parse(data.get(RETURNED_KEY) ?? '[]')).toEqual(['ann'])
  })
})
