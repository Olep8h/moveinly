import { animationOf, revealTimeline } from './timeline'
import type { RevealKeyframes, RevealPart } from './timeline'
import type { CSSProperties } from 'react'

/** How many of each part the home page's plan has (`PlanReveal`). */
export const REVEAL_COUNTS = {
  walls: 5,
  windows: 5,
  doors: 5,
  names: 5,
  items: 9,
} as const

const STEPS = revealTimeline(REVEAL_COUNTS)

/** Where a part moves from: its middle, or its left side (a line that extends, a bar that fills). */
export const FROM_MIDDLE: CSSProperties = {
  transformBox: 'fill-box',
  transformOrigin: 'center',
}
export const FROM_LEFT: CSSProperties = {
  transformBox: 'fill-box',
  transformOrigin: 'left center',
}

/** The props that make an element of the picture one step of the reveal (`timeline.ts`). */
export function revealStep(
  part: RevealPart,
  index = 0,
  style: CSSProperties = {},
  /** Other keyframes on the same timing (a door's swing is drawn while its leaf turns). */
  keyframes?: RevealKeyframes,
): { 'data-reveal-step': ''; style: CSSProperties } {
  const step = STEPS.find((each) => each.part === part && each.index === index)
  if (!step) throw new Error(`No reveal step for ${part} ${index}`)
  return {
    'data-reveal-step': '',
    style: {
      ...style,
      ['--reveal' as string]: animationOf(
        keyframes ? { ...step, keyframes } : step,
      ),
    },
  }
}
