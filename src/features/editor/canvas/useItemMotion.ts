import { useEffect } from 'react'
import Konva from 'konva'
import { MOTION, SPRING, springProgress } from '#/lib/motion'
import type { RefObject } from 'react'

/** A new piece starts this much smaller and lands at its size (A3). */
const LANDING_FROM = 0.9
/** The landing spring has settled by then (seconds). */
const LANDING_SECONDS = 0.45

const wantsMotion = () =>
  !window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * A3: a piece of furniture that arrives on the plan (added, dropped from the catalogue, brought back
 * by Undo) lands with a short spring, from 90% of its size. Pieces drawn when the canvas opens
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
    node.scale({ x: LANDING_FROM, y: LANDING_FROM })
    const animation = new Konva.Animation((frame) => {
      const seconds = frame.time / 1000
      const scale =
        seconds >= LANDING_SECONDS
          ? 1
          : LANDING_FROM +
            (1 - LANDING_FROM) * springProgress(SPRING.land, seconds)
      node.scale({ x: scale, y: scale })
      if (seconds >= LANDING_SECONDS) animation.stop()
    }, layer)
    animation.start()
    return () => {
      animation.stop()
      node.scale({ x: 1, y: 1 })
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
