import { afterEach, describe, expect, it, vi } from 'vitest'
import { leaveModel, registerModelExit } from './modelExit'

afterEach(() => vi.useRealTimers())

describe('leaveModel (A2)', () => {
  it('leaves at once when no model is shown', () => {
    const done = vi.fn()
    leaveModel(done)
    expect(done).toHaveBeenCalledOnce()
  })

  it('waits for the model’s exit, and calls done once', () => {
    let finish = () => {}
    const unregister = registerModelExit((done) => (finish = done))
    const done = vi.fn()
    leaveModel(done)
    expect(done).not.toHaveBeenCalled()
    finish()
    finish()
    expect(done).toHaveBeenCalledOnce()
    unregister()
  })

  it('never holds the switch longer than the limit', () => {
    vi.useFakeTimers()
    const unregister = registerModelExit(() => {})
    const done = vi.fn()
    leaveModel(done, 1000)
    vi.advanceTimersByTime(999)
    expect(done).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(done).toHaveBeenCalledOnce()
    unregister()
  })

  it('forgets an exit once its model is gone', () => {
    const exit = vi.fn()
    registerModelExit(exit)()
    const done = vi.fn()
    leaveModel(done)
    expect(exit).not.toHaveBeenCalled()
    expect(done).toHaveBeenCalledOnce()
  })
})
