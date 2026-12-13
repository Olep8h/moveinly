import { describe, expect, it } from 'vitest'
import {
  ONE_BUTTON_KEY,
  ONE_BUTTON_MARK,
  noteContinueStep,
} from './oneButtonMark'
import type { GettingStartedStep } from '#/features/projects/gettingStarted'

function page() {
  const kept = new Map<string, string>()
  const marks = new Set<string>()
  return {
    kept,
    marks,
    root: {
      toggleAttribute: (name: string, isOn?: boolean) => {
        if (isOn) marks.add(name)
        else marks.delete(name)
        return marks.has(name)
      },
    },
    storage: {
      setItem: (key: string, value: string) => void kept.set(key, value),
      removeItem: (key: string) => void kept.delete(key),
    },
  }
}

describe('noteContinueStep', () => {
  it('marks and remembers that there is no "Continue", until there is one', () => {
    const here = page()
    noteContinueStep(null, here)
    expect([...here.marks]).toEqual([ONE_BUTTON_MARK])
    expect(here.kept.get(ONE_BUTTON_KEY)).toBe('1')
    // Not known (being asked, or out of reach): as it was the last time.
    noteContinueStep(undefined, here)
    expect([...here.marks]).toEqual([ONE_BUTTON_MARK])
    const step: GettingStartedStep = 'product'
    noteContinueStep(step, here)
    expect([...here.marks]).toEqual([])
    expect(here.kept.size).toBe(0)
  })

  it('marks the page also where nothing can be remembered', () => {
    const here = page()
    noteContinueStep(null, {
      root: here.root,
      storage: {
        setItem: () => {
          throw new Error('blocked')
        },
        removeItem: () => {},
      },
    })
    expect([...here.marks]).toEqual([ONE_BUTTON_MARK])
  })
})
