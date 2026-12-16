import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { OVERVIEW } from '../stepper'
import { createStepPlayer } from './stepPlayer'

const DWELL = [4000, 5700, 5200]
const OVERVIEW_MS = 1200

function player() {
  return createStepPlayer({ dwell: DWELL, overviewMs: () => OVERVIEW_MS })
}

/** A player that may move: the stage is on the screen, the tab is seen, motion is welcome. */
function moving() {
  const steps = player()
  steps.allow({ onScreen: true, tabSeen: true, motion: true })
  return steps
}

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

describe('the steps play by themselves', () => {
  it('waits on the overview, then shows every step for its own time', () => {
    const steps = moving()
    expect(steps.state().step).toBe(OVERVIEW)
    vi.advanceTimersByTime(OVERVIEW_MS - 1)
    expect(steps.state().step).toBe(OVERVIEW)
    vi.advanceTimersByTime(1)
    expect(steps.state().step).toBe(0)
    vi.advanceTimersByTime(3999)
    expect(steps.state().step).toBe(0)
    vi.advanceTimersByTime(1)
    expect(steps.state().step).toBe(1)
    vi.advanceTimersByTime(5700)
    expect(steps.state().step).toBe(2)
  })

  it('stops on the last step once its time is over, with no second round', () => {
    const steps = moving()
    vi.advanceTimersByTime(OVERVIEW_MS + 4000 + 5700)
    expect(steps.state()).toMatchObject({ step: 2, isMoving: true })
    vi.advanceTimersByTime(5200)
    expect(steps.state()).toMatchObject({
      step: 2,
      isMoving: false,
      canToggle: false,
    })
    vi.advanceTimersByTime(60_000)
    expect(steps.state().step).toBe(2)
  })

  it('does nothing until it is told that it may move', () => {
    const steps = player()
    vi.advanceTimersByTime(60_000)
    expect(steps.state()).toMatchObject({ step: OVERVIEW, isMoving: false })
  })

  it('asks how long the overview stands only when it starts to count', () => {
    const overviewMs = vi.fn(() => OVERVIEW_MS)
    const steps = createStepPlayer({ dwell: DWELL, overviewMs })
    expect(overviewMs).not.toHaveBeenCalled()
    steps.allow({ onScreen: true, tabSeen: true, motion: true })
    expect(overviewMs).toHaveBeenCalledTimes(1)
    // Off the screen and back: what was left, not asked again.
    steps.allow({ onScreen: false })
    steps.allow({ onScreen: true })
    expect(overviewMs).toHaveBeenCalledTimes(1)
  })
})

describe('what holds it', () => {
  it.each([
    ['the stage is off the screen', { onScreen: false }, { onScreen: true }],
    ['the tab is hidden', { tabSeen: false }, { tabSeen: true }],
  ])('waits while %s, then goes on with the time left', (_, off, on) => {
    const steps = moving()
    vi.advanceTimersByTime(OVERVIEW_MS + 3000)
    steps.allow(off)
    expect(steps.state()).toMatchObject({ step: 0, isMoving: false })
    vi.advanceTimersByTime(60_000)
    expect(steps.state().step).toBe(0)
    steps.allow(on)
    vi.advanceTimersByTime(999)
    expect(steps.state().step).toBe(0)
    vi.advanceTimersByTime(1)
    expect(steps.state().step).toBe(1)
  })

  it('never moves under reduced motion', () => {
    const steps = player()
    steps.allow({ onScreen: true, tabSeen: true, motion: false })
    vi.advanceTimersByTime(60_000)
    expect(steps.state()).toMatchObject({ step: OVERVIEW, isMoving: false })
  })

  it('stops when reduced motion is turned on while it plays', () => {
    const steps = moving()
    vi.advanceTimersByTime(OVERVIEW_MS + 100)
    steps.allow({ motion: false })
    vi.advanceTimersByTime(60_000)
    expect(steps.state()).toMatchObject({ step: 0, isMoving: false })
  })
})

describe('Pause and Play', () => {
  it('pauses where it is and plays on with the time left', () => {
    const steps = moving()
    vi.advanceTimersByTime(OVERVIEW_MS + 1500)
    steps.toggle()
    expect(steps.state()).toMatchObject({
      step: 0,
      isMoving: false,
      isPaused: true,
      canToggle: true,
    })
    vi.advanceTimersByTime(60_000)
    expect(steps.state().step).toBe(0)
    steps.toggle()
    expect(steps.state()).toMatchObject({ isMoving: true, isPaused: false })
    vi.advanceTimersByTime(2499)
    expect(steps.state().step).toBe(0)
    vi.advanceTimersByTime(1)
    expect(steps.state().step).toBe(1)
  })

  it('stays paused when the stage leaves the screen and comes back', () => {
    const steps = moving()
    steps.toggle()
    steps.allow({ onScreen: false })
    steps.allow({ onScreen: true })
    vi.advanceTimersByTime(60_000)
    expect(steps.state()).toMatchObject({ step: OVERVIEW, isPaused: true })
  })
})

describe('the visitor takes over', () => {
  it('stops for good when they touch the demo, on the step they see', () => {
    const steps = moving()
    vi.advanceTimersByTime(OVERVIEW_MS + 4000 + 100)
    steps.takeOver()
    expect(steps.state()).toMatchObject({
      step: 1,
      isMoving: false,
      canToggle: false,
    })
    steps.allow({ onScreen: false })
    steps.allow({ onScreen: true })
    steps.toggle()
    vi.advanceTimersByTime(60_000)
    expect(steps.state()).toMatchObject({ step: 1, isMoving: false })
  })

  it('stops for good when they pick a step, also from a pause', () => {
    const steps = moving()
    steps.toggle()
    steps.pick(2)
    expect(steps.state()).toMatchObject({ step: 2, canToggle: false })
    steps.pick(0)
    vi.advanceTimersByTime(60_000)
    expect(steps.state().step).toBe(0)
  })

  it('goes on by hand from the last step to the first, and refuses a step that is not there', () => {
    const steps = moving()
    steps.pick(2)
    steps.next()
    expect(steps.state().step).toBe(0)
    steps.pick(7)
    expect(steps.state().step).toBe(0)
  })
})

describe('who listens', () => {
  it('is told of a change, and gets the same state while nothing changes', () => {
    const steps = moving()
    const heard = vi.fn()
    const leave = steps.subscribe(heard)
    const before = steps.state()
    steps.allow({ onScreen: true })
    expect(steps.state()).toBe(before)
    expect(heard).not.toHaveBeenCalled()
    vi.advanceTimersByTime(OVERVIEW_MS)
    expect(heard).toHaveBeenCalledTimes(1)
    leave()
    steps.takeOver()
    expect(heard).toHaveBeenCalledTimes(1)
  })

  it('leaves no timer behind once it is put away', () => {
    const steps = moving()
    steps.allow({ onScreen: false })
    expect(vi.getTimerCount()).toBe(0)
  })
})
