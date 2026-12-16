import type { Point } from '#/domain'

// When a visitor's touch means "I will do it myself" and the home page's steps stop playing. A
// finger that goes down may only be scrolling the page past the demo, which on a phone is how most
// people meet it, so a finger counts when it taps, swipes sideways or takes hold of something.

/** Whether a press in the demo takes over as it goes down. */
export function pressTakesOver(press: {
  pointerType: string
  /** On something that is dragged (the sofa of step 4). */
  onHandle: boolean
}): boolean {
  return press.pointerType !== 'touch' || press.onHandle
}

/** CSS pixels a finger goes sideways before it is a swipe. */
const SWIPE_PX = 30

export function isSwipe(from: Point, to: Point): boolean {
  const across = Math.abs(to.x - from.x)
  return across >= SWIPE_PX && across > Math.abs(to.y - from.y)
}
