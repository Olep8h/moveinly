import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  isLeavingEditor,
  setLeavingEditor,
  subscribeLeavingEditor,
} from './leavingEditor'

afterEach(() => setLeavingEditor(false))

describe('leavingEditor', () => {
  it('tells its listeners when the editor starts and stops being left', () => {
    const listener = vi.fn()
    const stop = subscribeLeavingEditor(listener)
    expect(isLeavingEditor()).toBe(false)
    setLeavingEditor(true)
    expect(isLeavingEditor()).toBe(true)
    setLeavingEditor(true)
    setLeavingEditor(false)
    expect(listener).toHaveBeenCalledTimes(2)
    stop()
    setLeavingEditor(true)
    expect(listener).toHaveBeenCalledTimes(2)
  })
})
