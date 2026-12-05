import { describe, expect, it } from 'vitest'
import { createDemoMemory } from './stepDemo'

describe('a step’s demo on the home page', () => {
  it('plays the first time its step is opened, not again on this page', () => {
    const demos = createDemoMemory()
    expect(demos.shouldPlay('furniture', false)).toBe(true)
    demos.notePlayed('furniture')
    expect(demos.shouldPlay('furniture', false)).toBe(false)
    expect(demos.shouldPlay('plan', false)).toBe(true)
  })

  it('never plays by itself under reduced motion', () => {
    expect(createDemoMemory().shouldPlay('furniture', true)).toBe(false)
  })
})
