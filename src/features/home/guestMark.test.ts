import { describe, expect, it } from 'vitest'
import { GUEST_MARK_SCRIPT, clearGuestMark } from './guestMark'

/** Runs the script as the page's head does, on a stand-in for the browser. */
function runScript(storage: { getItem: (key: string) => string | null }) {
  const attributes = new Map<string, string>()
  const root = {
    setAttribute: (name: string, value: string) => attributes.set(name, value),
  }
  new Function('localStorage', 'document', GUEST_MARK_SCRIPT)(storage, {
    documentElement: root,
  })
  return attributes
}

describe('the guest mark', () => {
  it('marks a browser that remembers no account', () => {
    expect(runScript({ getItem: () => null }).has('data-guest')).toBe(true)
  })

  it('leaves a browser that remembers an account unmarked', () => {
    const storage = {
      getItem: (key: string) =>
        key === 'moveinly:account' ? '{"id":"user-1"}' : null,
    }
    expect(runScript(storage).has('data-guest')).toBe(false)
  })

  it('marks a browser whose storage is blocked, as the page takes it for a guest', () => {
    const storage = {
      getItem: (): string | null => {
        throw new Error('SecurityError')
      },
    }
    expect(runScript(storage).has('data-guest')).toBe(true)
  })

  it('is cleared from the page', () => {
    const removed: string[] = []
    clearGuestMark({ removeAttribute: (name) => removed.push(name) })
    expect(removed).toEqual(['data-guest'])
  })
})
