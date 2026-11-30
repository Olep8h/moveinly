import { LazyMotion, MotionConfig, domAnimation } from 'motion/react'
import type { ReactNode } from 'react'

/**
 * Motion for the catalogue: the small `domAnimation` feature set (use `m.*` components, not
 * `motion.*`), and no animation for anyone who asked their system for less motion.
 */
export function CatalogueMotion(props: { children: ReactNode }) {
  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user">{props.children}</MotionConfig>
    </LazyMotion>
  )
}
