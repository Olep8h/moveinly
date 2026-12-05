import { useEffect, useRef } from 'react'
import { SPRING, springProgress } from '#/lib/motion'
import { REVEAL_MARK } from './revealMark'
import type { RevealContent } from './revealContent'

/** Writes `text` into an element's own text node, so React keeps the node it rendered. */
function write(element: Element, text: string) {
  const node = element.firstChild
  if (node?.nodeType === Node.TEXT_NODE) node.nodeValue = text
}

/**
 * Counts a number up with the CSS animation of `animated` (H1), from frame to frame, and leaves the
 * final text when the animation ends or is cut short (a click, a key). Only when it can take over
 * before the animation starts: once it has started, the number stays as it is drawn, never jumping.
 * Returns a clean-up.
 */
function follow(
  text: Element,
  animated: Element,
  format: (progress: number) => string,
  ease: (progress: number) => number,
): () => void {
  const final = text.firstChild?.nodeValue ?? ''
  const animation = animated.getAnimations().at(0)
  const effect = animation?.effect
  if (!animation || !effect) return () => undefined
  const delay = Number(effect.getTiming().delay ?? 0)
  if (Number(animation.currentTime ?? 0) >= delay) return () => undefined
  let frame = 0
  const tick = () => {
    const state = animation.playState
    if (state === 'idle' || state === 'finished') {
      write(text, final)
      return
    }
    write(text, format(ease(effect.getComputedTiming().progress ?? 0)))
    frame = requestAnimationFrame(tick)
  }
  tick()
  return () => {
    cancelAnimationFrame(frame)
    write(text, final)
  }
}

const easeOut = (progress: number) => 1 - (1 - progress) ** 3

/** The sizes and the budget's sum of the home page's plan, counting up while it is revealed. */
export function useRevealCounts(content: RevealContent) {
  const widthRef = useRef<SVGTextElement>(null)
  const depthRef = useRef<SVGTextElement>(null)
  const spentRef = useRef<SVGTSpanElement>(null)
  const barRef = useRef<SVGRectElement>(null)

  useEffect(() => {
    if (!document.documentElement.hasAttribute(REVEAL_MARK)) return
    const width = widthRef.current
    const depth = depthRef.current
    const spent = spentRef.current
    const bar = barRef.current
    // The sum follows the bar's `settle` spring: 800 ms from start to end.
    const settle = (progress: number) =>
      Math.min(1, springProgress(SPRING.settle, progress * 0.8))
    const stops = [
      width && follow(width, width, content.widthAt, easeOut),
      depth && follow(depth, depth, content.depthAt, easeOut),
      spent && bar && follow(spent, bar, content.spent, settle),
    ]
    return () => {
      for (const stop of stops) stop?.()
    }
  }, [content])

  return { widthRef, depthRef, spentRef, barRef }
}
