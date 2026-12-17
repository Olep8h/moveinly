import { describe, expect, it } from 'vitest'
import { isTap, isSwipe, pressTakesOver } from './takeOver'

describe('pressTakesOver', () => {
  it('takes over as a mouse button or a pen goes down', () => {
    expect(pressTakesOver({ pointerType: 'mouse', onHandle: false })).toBe(true)
    expect(pressTakesOver({ pointerType: 'pen', onHandle: false })).toBe(true)
  })

  it('leaves a finger alone until it taps: it may only be scrolling the page', () => {
    expect(pressTakesOver({ pointerType: 'touch', onHandle: false })).toBe(
      false,
    )
  })

  it('takes over as a finger goes down on what can be dragged (the sofa)', () => {
    expect(pressTakesOver({ pointerType: 'touch', onHandle: true })).toBe(true)
  })
})

describe('isSwipe', () => {
  it('is a finger that went sideways', () => {
    expect(isSwipe({ x: 200, y: 300 }, { x: 150, y: 310 })).toBe(true)
    expect(isSwipe({ x: 150, y: 310 }, { x: 200, y: 300 })).toBe(true)
  })

  it('is not a scroll up or down, nor a finger that hardly moved', () => {
    expect(isSwipe({ x: 200, y: 300 }, { x: 160, y: 100 })).toBe(false)
    expect(isSwipe({ x: 200, y: 300 }, { x: 180, y: 300 })).toBe(false)
  })
})

describe('isTap', () => {
  it('is a finger lifted where it went down, give or take its own width', () => {
    expect(isTap({ x: 100, y: 100 }, { x: 100, y: 100 })).toBe(true)
    expect(isTap({ x: 100, y: 100 }, { x: 106, y: 95 })).toBe(true)
  })

  it('is not a finger that went along the page', () => {
    expect(isTap({ x: 100, y: 100 }, { x: 100, y: 112 })).toBe(false)
    expect(isTap({ x: 100, y: 100 }, { x: 88, y: 100 })).toBe(false)
  })
})
