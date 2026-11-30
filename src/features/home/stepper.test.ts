import { describe, expect, it } from 'vitest'
import {
  nextStep,
  pickStep,
  startStepper,
  stopStepper,
  tickStepper,
} from './stepper'

describe('nextStep', () => {
  it('goes one step on, and from the last back to the first', () => {
    expect(nextStep(0, 6)).toBe(1)
    expect(nextStep(4, 6)).toBe(5)
    expect(nextStep(5, 6)).toBe(0)
  })

  it('stays on the only step there is', () => {
    expect(nextStep(0, 1)).toBe(0)
  })
})

describe('the stepper', () => {
  it('starts on the first step, running unless motion is reduced', () => {
    expect(startStepper(false)).toEqual({ step: 0, isRunning: true })
    expect(startStepper(true)).toEqual({ step: 0, isRunning: false })
  })

  it('advances on every tick while it runs, round the six steps', () => {
    let state = startStepper(false)
    const seen: number[] = []
    for (let tick = 0; tick < 7; tick++) {
      state = tickStepper(state, 6)
      seen.push(state.step)
    }
    expect(seen).toEqual([1, 2, 3, 4, 5, 0, 1])
  })

  it('stops advancing once a step is picked', () => {
    const picked = pickStep(tickStepper(startStepper(false), 6), 4, 6)
    expect(picked).toEqual({ step: 4, isRunning: false })
    expect(tickStepper(picked, 6)).toEqual(picked)
  })

  it('does not move under reduced motion, but a pick still shows its step', () => {
    const still = startStepper(true)
    expect(tickStepper(still, 6)).toEqual(still)
    expect(pickStep(still, 2, 6)).toEqual({ step: 2, isRunning: false })
  })

  it('stops where it is when the person reaches the steps', () => {
    const state = tickStepper(tickStepper(startStepper(false), 6), 6)
    expect(stopStepper(state)).toEqual({ step: 2, isRunning: false })
  })

  it('ignores a pick outside the steps', () => {
    const state = startStepper(false)
    expect(pickStep(state, 6, 6)).toEqual({ step: 0, isRunning: false })
    expect(pickStep(state, -1, 6)).toEqual({ step: 0, isRunning: false })
  })
})
