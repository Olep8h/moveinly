// Motion's `m` (the strict, lazy one).
import { m as animated } from 'motion/react'
import { CatalogueMotion } from '../CatalogueMotion'
import { MOTION } from '../motion'
import { productImageSrc } from '../productImage'
import type { ChoiceFlightPlan } from '../choiceFlight'

/**
 * The chosen product's photo flies from its card to where the item landed, then the outline
 * turns from the stand-in's size into the product's while the plan shows the new size beneath.
 * Only transform and opacity move; it is never shown under reduced motion.
 */
export function ChoiceFlight(props: {
  flight: ChoiceFlightPlan
  onDone: () => void
}) {
  const { from, to, outline } = props.flight
  const dx = to.x - (from.left + from.width / 2)
  const dy = to.y - (from.top + from.height / 2)
  const photo = productImageSrc(props.flight.imageUrl)
  return (
    <CatalogueMotion>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-50"
      >
        <animated.div
          className="bg-accent absolute overflow-hidden rounded-lg shadow-lg"
          style={{
            left: from.left,
            top: from.top,
            width: from.width,
            height: from.height,
          }}
          initial={{ x: 0, y: 0, scale: 1, opacity: 1 }}
          animate={{ x: dx, y: dy, scale: 0.35, opacity: 0 }}
          transition={{
            duration: MOTION.slow,
            ease: MOTION.move,
            opacity: { duration: MOTION.fast, delay: MOTION.base },
          }}
        >
          {photo !== null && (
            <img
              referrerPolicy="no-referrer"
              src={photo}
              alt=""
              className="size-full object-cover"
            />
          )}
        </animated.div>
        <animated.div
          className="border-primary absolute rounded-sm border-2"
          style={{
            left: to.x - outline.width / 2,
            top: to.y - outline.height / 2,
            width: outline.width,
            height: outline.height,
          }}
          initial={{
            rotate: outline.rotation,
            scaleX: outline.fromScaleX,
            scaleY: outline.fromScaleY,
            opacity: 0,
          }}
          animate={{ scaleX: 1, scaleY: 1, opacity: [0, 1, 0] }}
          transition={{
            duration: MOTION.slow,
            ease: MOTION.move,
            delay: MOTION.base,
            opacity: { duration: MOTION.slow * 2, delay: MOTION.base },
          }}
          onAnimationComplete={props.onDone}
        />
      </div>
    </CatalogueMotion>
  )
}
