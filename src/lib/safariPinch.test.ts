import { describe, expect, it, vi } from 'vitest'
import {
  MAX_PINCH_STEP,
  listenForSafariPinch,
  pinchFactor,
} from './safariPinch'

describe('one step of a pinch', () => {
  it('is the scale against the one before', () => {
    expect(pinchFactor(1, 1.1)).toBeCloseTo(1.1)
    expect(pinchFactor(1.1, 1.21)).toBeCloseTo(1.1)
    expect(pinchFactor(1.2, 0.6)).toBeCloseTo(0.5)
  })
  it('is never a jump', () => {
    expect(pinchFactor(0.1, 5)).toBe(MAX_PINCH_STEP)
    expect(pinchFactor(5, 0.1)).toBe(1 / MAX_PINCH_STEP)
  })
  it('does nothing for a scale that cannot be used', () => {
    expect(pinchFactor(1, 0)).toBe(1)
    expect(pinchFactor(1, Number.NaN)).toBe(1)
    expect(pinchFactor(0, 1.2)).toBe(1)
    expect(pinchFactor(1, Number.POSITIVE_INFINITY)).toBe(1)
  })
})

/** A WebKit gesture event as Safari sends it. */
function gesture(
  type: string,
  fields: { scale?: number; clientX?: number; clientY?: number } = {},
  target?: EventTarget,
) {
  const event = new Event(type, { cancelable: true })
  Object.assign(event, fields)
  if (target) Object.defineProperty(event, 'target', { value: target })
  return event
}

describe("Safari's pinch", () => {
  it('zooms step by step at the point between the fingers, and stops the page zoom', () => {
    const element = new EventTarget()
    const onPinch = vi.fn()
    const pinch = listenForSafariPinch(element, onPinch)
    const begin = gesture('gesturestart', { scale: 1 })
    element.dispatchEvent(begin)
    expect(begin.defaultPrevented).toBe(true)
    expect(pinch.isPinching()).toBe(true)
    const first = gesture('gesturechange', {
      scale: 1.2,
      clientX: 300,
      clientY: 200,
    })
    element.dispatchEvent(first)
    expect(first.defaultPrevented).toBe(true)
    element.dispatchEvent(
      gesture('gesturechange', { scale: 1.5, clientX: 310, clientY: 205 }),
    )
    expect(onPinch).toHaveBeenCalledTimes(2)
    expect(onPinch.mock.calls[0][0]).toBeCloseTo(1.2)
    expect(onPinch.mock.calls[0][1]).toEqual({ x: 300, y: 200 })
    expect(onPinch.mock.calls[1][0]).toBeCloseTo(1.25)
    // The same scale again is no step.
    element.dispatchEvent(gesture('gesturechange', { scale: 1.5 }))
    expect(onPinch).toHaveBeenCalledTimes(2)
    const end = gesture('gestureend', { scale: 1.5 })
    element.dispatchEvent(end)
    expect(end.defaultPrevented).toBe(true)
    expect(pinch.isPinching()).toBe(false)
  })

  it('names no point when the event has none', () => {
    const element = new EventTarget()
    const onPinch = vi.fn()
    listenForSafariPinch(element, onPinch)
    element.dispatchEvent(gesture('gesturestart'))
    element.dispatchEvent(gesture('gesturechange', { scale: 0.8 }))
    expect(onPinch).toHaveBeenCalledWith(expect.closeTo(0.8), null)
  })

  it('leaves a gesture that starts where it should not to the page', () => {
    const element = new EventTarget()
    const list = new EventTarget()
    const onPinch = vi.fn()
    const pinch = listenForSafariPinch(element, onPinch, (at) => at === list)
    const begin = gesture('gesturestart', {}, list)
    element.dispatchEvent(begin)
    expect(begin.defaultPrevented).toBe(false)
    const change = gesture('gesturechange', { scale: 1.4 }, list)
    element.dispatchEvent(change)
    expect(change.defaultPrevented).toBe(false)
    expect(onPinch).not.toHaveBeenCalled()
    expect(pinch.isPinching()).toBe(false)
  })

  it('stops listening', () => {
    const element = new EventTarget()
    const onPinch = vi.fn()
    listenForSafariPinch(element, onPinch).stop()
    element.dispatchEvent(gesture('gesturestart'))
    element.dispatchEvent(gesture('gesturechange', { scale: 1.4 }))
    expect(onPinch).not.toHaveBeenCalled()
  })
})
