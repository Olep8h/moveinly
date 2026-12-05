import { useEffect } from 'react'
import Konva from 'konva'
import { MOTION, SPRING, springProgress } from '#/lib/motion'
import type { RefObject } from 'react'

/** A new piece starts this much smaller, unseen, and lands at its size (A3; owner, 2026-12-05). */
const LANDING_FROM = 0.85
/** The landing spring (`SPRING.land`, a slight overshoot past 1) has settled by then (seconds). */
export const LANDING_SECONDS = 0.3
/** It is fully seen by then (seconds). */
const LANDING_FADE_SECONDS = MOTION.base

const wantsMotion = () =>
  !window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** The landing `seconds` after it began: the piece's scale and how much of it is seen. */
export function landingAt(seconds: number): { scale: number; opacity: number } {
  if (seconds >= LANDING_SECONDS) return { scale: 1, opacity: 1 }
  const share = Math.max(0, seconds / LANDING_FADE_SECONDS)
  return {
    scale:
      LANDING_FROM + (1 - LANDING_FROM) * springProgress(SPRING.land, seconds),
    opacity: Math.min(1, 1 - (1 - share) ** 3),
  }
}

/**
 * A3: a piece of furniture that arrives on the plan (added, dropped from the catalogue, brought back
 * by Undo) lands: from 85% of its size and unseen, a spring that goes a little past its size and
 * settles (`landingAt`), about 300 ms. Pieces drawn when the canvas opens
 * (`landsAfter` not reached yet) and everything under reduced motion simply appear. The group must
 * be centred on the piece (`x`/`offsetX` at its middle), so it grows from there.
 */
export function useLanding(
  ref: RefObject<Konva.Group | null>,
  landsAfter: number,
) {
  useEffect(() => {
    const node = ref.current
    const layer = node?.getLayer()
    if (!node || !layer || performance.now() < landsAfter || !wantsMotion())
      return
    const first = landingAt(0)
    node.scale({ x: first.scale, y: first.scale })
    node.opacity(first.opacity)
    const animation = new Konva.Animation((frame) => {
      const now = landingAt(frame.time / 1000)
      node.scale({ x: now.scale, y: now.scale })
      node.opacity(now.opacity)
      if (frame.time / 1000 >= LANDING_SECONDS) animation.stop()
    }, layer)
    animation.start()
    return () => {
      animation.stop()
      node.scale({ x: 1, y: 1 })
      node.opacity(1)
    }
    // On arrival only: a piece lands once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
}

/**
 * A3: an overlap or a blocked door shows as an outline that fades in (`--duration-base`), never a
 * shake. The outline is mounted when the warning starts, so it fades in each time it starts.
 */
export function useFadeIn(ref: RefObject<Konva.Node | null>) {
  useEffect(() => {
    const node = ref.current
    if (!node || !wantsMotion()) return
    node.opacity(0)
    const tween = new Konva.Tween({
      node,
      opacity: 1,
      duration: MOTION.base,
      easing: Konva.Easings.EaseOut,
    })
    tween.play()
    return () => {
      tween.destroy()
      node.opacity(1)
    }
  }, [ref])
}
