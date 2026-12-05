import { describe, expect, it } from 'vitest'
import { REVEAL_KEY, REVEAL_MARK, REVEAL_MARK_SCRIPT } from './revealMark'
import { REVEAL_TOTAL_MS } from './timeline'

/** Runs the script as the page's head does, on stand-ins for the browser. */
function runScript(options: {
  reduced?: boolean
  seen?: boolean
  storageBlocked?: boolean
}) {
  const attributes = new Set<string>()
  const listeners = new Map<string, () => void>()
  const stored = new Map<string, string>()
  if (options.seen) stored.set(REVEAL_KEY, '1')
  const storage = {
    getItem: (key: string) => {
      if (options.storageBlocked) throw new Error('SecurityError')
      return stored.get(key) ?? null
    },
    setItem: (key: string, value: string) => stored.set(key, value),
  }
  const root = {
    setAttribute: (name: string) => attributes.add(name),
    removeAttribute: (name: string) => attributes.delete(name),
  }
  const timers: Array<{ ms: number; run: () => void }> = []
  new Function(
    'sessionStorage',
    'document',
    'matchMedia',
    'addEventListener',
    'removeEventListener',
    'setTimeout',
    REVEAL_MARK_SCRIPT,
  )(
    storage,
    { documentElement: root },
    () => ({ matches: options.reduced ?? false }),
    (type: string, listener: () => void) => listeners.set(type, listener),
    (type: string) => listeners.delete(type),
    (run: () => void, ms: number) => timers.push({ run, ms }),
  )
  return { attributes, listeners, stored, timers }
}

describe('the plan reveal’s mark (H1)', () => {
  it('plays the reveal on the first visit of the session, and notes it', () => {
    const { attributes, stored } = runScript({})
    expect(attributes.has(REVEAL_MARK)).toBe(true)
    expect(stored.get(REVEAL_KEY)).toBe('1')
  })

  it('shows the plan as it ends on a later visit of the session', () => {
    expect(runScript({ seen: true }).attributes.has(REVEAL_MARK)).toBe(false)
  })

  it('shows the plan as it ends to someone who asked for less motion', () => {
    const { attributes, stored } = runScript({ reduced: true })
    expect(attributes.has(REVEAL_MARK)).toBe(false)
    expect(stored.size).toBe(0)
  })

  it('shows the plan as it ends when storage is blocked (it could not be played only once)', () => {
    expect(runScript({ storageBlocked: true }).attributes.size).toBe(0)
  })

  it('ends at a click, a tap or a key, and stops listening', () => {
    for (const type of ['pointerdown', 'keydown']) {
      const { attributes, listeners } = runScript({})
      listeners.get(type)?.()
      expect(attributes.has(REVEAL_MARK)).toBe(false)
      expect(listeners.size).toBe(0)
    }
  })

  it('takes its mark off once the reveal is over', () => {
    const { attributes, timers } = runScript({})
    expect(timers).toHaveLength(1)
    expect(timers[0]?.ms).toBeGreaterThanOrEqual(REVEAL_TOTAL_MS)
    timers[0]?.run()
    expect(attributes.has(REVEAL_MARK)).toBe(false)
  })
})
