import { useRef } from 'react'
import { isOnHandle, isOnToggle } from './demoTargets'
import { isSwipe, isTap, pressTakesOver } from './takeOver'
import type { Point } from '#/domain'
import type { PointerEvent, SyntheticEvent, TouchEvent } from 'react'

/**
 * Props for each part of the home page's demo (the list and the stage): a click, a tap, a swipe, a
 * key or the focus coming in means the visitor takes over. Not the Pause / Play button, and not a
 * finger that only scrolls the page (`takeOver.ts`).
 */
export function useTakeOver(takeOver: () => void) {
  const touch = useRef<Point | null>(null)
  const unlessToggle = (event: SyntheticEvent) => {
    if (!isOnToggle(event.target)) takeOver()
  }
  return {
    onPointerDownCapture(event: PointerEvent) {
      const { pointerType, target } = event
      if (pressTakesOver({ pointerType, onHandle: isOnHandle(target) }))
        unlessToggle(event)
    },
    onClickCapture: unlessToggle,
    onKeyDownCapture: unlessToggle,
    onFocusCapture: unlessToggle,
    onTouchStartCapture(event: TouchEvent) {
      const at = event.touches.item(0)
      touch.current = { x: at.clientX, y: at.clientY }
    },
    onTouchEndCapture(event: TouchEvent) {
      const at = event.changedTouches.item(0)
      const from = touch.current
      touch.current = null
      if (!from) return
      const to = { x: at.clientX, y: at.clientY }
      if (isSwipe(from, to)) takeOver()
      else if (isTap(from, to)) unlessToggle(event)
    },
  }
}
