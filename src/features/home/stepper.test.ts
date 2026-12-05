import { describe, expect, it } from 'vitest'
import {
  nextStep,
  previousStep,
  stepForKey,
  validStep,
  OVERVIEW,
} from './stepper'

describe('nextStep and previousStep', () => {
  it('go one step on or back, round from the ends', () => {
    expect(nextStep(0, 6)).toBe(1)
    expect(nextStep(5, 6)).toBe(0)
    expect(previousStep(1, 6)).toBe(0)
    expect(previousStep(0, 6)).toBe(5)
  })

  it('give the first step when there are none', () => {
    expect(nextStep(3, 0)).toBe(0)
    expect(previousStep(3, 0)).toBe(0)
  })
})

describe('stepForKey', () => {
  it('reads the arrows, Home and End on the list of steps', () => {
    expect(stepForKey('ArrowDown', 2, 6)).toBe(3)
    expect(stepForKey('ArrowRight', 5, 6)).toBe(0)
    expect(stepForKey('ArrowUp', 0, 6)).toBe(5)
    expect(stepForKey('ArrowLeft', 3, 6)).toBe(2)
    expect(stepForKey('Home', 4, 6)).toBe(0)
    expect(stepForKey('End', 1, 6)).toBe(5)
  })

  it('leaves every other key to the page', () => {
    for (const key of ['Enter', ' ', 'Tab', 'a', 'PageDown'])
      expect(stepForKey(key, 2, 6)).toBeNull()
  })
})

describe('validStep', () => {
  it('keeps a step of the list and refuses anything else', () => {
    expect(validStep(4, 6)).toBe(true)
    expect(validStep(6, 6)).toBe(false)
    expect(validStep(-1, 6)).toBe(false)
    expect(validStep(1.5, 6)).toBe(false)
  })
})

describe('the overview before any step (H1)', () => {
  it('goes on to the first step', () => {
    expect(nextStep(OVERVIEW, 6)).toBe(0)
  })

  it('takes the arrows, Home and End to a step', () => {
    expect(stepForKey('ArrowDown', OVERVIEW, 6)).toBe(0)
    expect(stepForKey('ArrowRight', OVERVIEW, 6)).toBe(0)
    expect(stepForKey('ArrowUp', OVERVIEW, 6)).toBe(5)
    expect(stepForKey('Home', OVERVIEW, 6)).toBe(0)
    expect(stepForKey('End', OVERVIEW, 6)).toBe(5)
  })
})
