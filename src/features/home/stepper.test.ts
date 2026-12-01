import { describe, expect, it } from 'vitest'
import {
  holdStepper,
  isMoving,
  nextStep,
  pickStep,
  startStepper,
  stopStepper,
  tickStepper,
  toggleStepper,
} from './stepper'
import type { StepperState } from './stepper'

const running = (step = 0): StepperState => ({
  ...startStepper(false),
  step,
})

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
    expect(startStepper(false)).toEqual({
      step: 0,
      isRunning: true,
      isPointerOver: false,
      isFocusInside: false,
    })
    expect(startStepper(true)).toMatchObject({ step: 0, isRunning: false })
    expect(isMoving(startStepper(false))).toBe(true)
    expect(isMoving(startStepper(true))).toBe(false)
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
    expect(picked).toMatchObject({ step: 4, isRunning: false })
    expect(tickStepper(picked, 6)).toEqual(picked)
  })

  it('does not move under reduced motion, but a pick still shows its step', () => {
    const still = startStepper(true)
    expect(tickStepper(still, 6)).toEqual(still)
    expect(pickStep(still, 2, 6)).toMatchObject({ step: 2, isRunning: false })
  })

  it('stops where it is when the person reaches the steps', () => {
    const state = tickStepper(tickStepper(startStepper(false), 6), 6)
    expect(stopStepper(state)).toMatchObject({ step: 2, isRunning: false })
  })

  it('ignores a pick outside the steps', () => {
    const state = startStepper(false)
    expect(pickStep(state, 6, 6)).toMatchObject({ step: 0, isRunning: false })
    expect(pickStep(state, -1, 6)).toMatchObject({ step: 0, isRunning: false })
  })
})

describe('pausing while the person looks', () => {
  it('holds while the pointer is over, and goes on once it leaves', () => {
    const over = holdStepper(running(2), 'pointer', true)
    expect(isMoving(over)).toBe(false)
    expect(tickStepper(over, 6)).toEqual(over)
    const left = holdStepper(over, 'pointer', false)
    expect(isMoving(left)).toBe(true)
    expect(tickStepper(left, 6).step).toBe(3)
  })

  it('holds while the focus is inside, also after the pointer left', () => {
    let state = holdStepper(running(), 'focus', true)
    state = holdStepper(state, 'pointer', true)
    state = holdStepper(state, 'pointer', false)
    expect(isMoving(state)).toBe(false)
    expect(isMoving(holdStepper(state, 'focus', false))).toBe(true)
  })

  it('a hold that ends does not restart a stepper that was stopped', () => {
    const picked = pickStep(holdStepper(running(), 'pointer', true), 3, 6)
    const left = holdStepper(picked, 'pointer', false)
    expect(isMoving(left)).toBe(false)
    expect(tickStepper(left, 6).step).toBe(3)
  })
})

describe('the pause button', () => {
  it('pauses, and plays on from the step shown', () => {
    const paused = toggleStepper(running(1))
    expect(paused).toMatchObject({ step: 1, isRunning: false })
    expect(tickStepper(paused, 6)).toEqual(paused)
    const played = toggleStepper(paused)
    expect(played).toMatchObject({ step: 1, isRunning: true })
    expect(tickStepper(played, 6).step).toBe(2)
  })

  it('plays again after a pick, when the person asks for it', () => {
    const picked = pickStep(running(), 4, 6)
    expect(tickStepper(toggleStepper(picked), 6).step).toBe(5)
  })

  it('playing under the pointer still waits for the pointer to leave', () => {
    const state = toggleStepper(
      holdStepper(toggleStepper(running()), 'pointer', true),
    )
    expect(state.isRunning).toBe(true)
    expect(isMoving(state)).toBe(false)
  })
})
