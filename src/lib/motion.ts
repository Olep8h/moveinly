/**
 * The app's motion, in Motion's units (seconds, cubic-bezier points, springs). The same values are
 * the theme tokens `--duration-*` and `--ease-*` in `src/styles.css` (a test keeps them equal), so
 * CSS and Motion move alike. The rules are `docs/DESIGN.md`, "Motion".
 */
export const MOTION = {
  /** A hover, a press. */
  fast: 0.15,
  /** A panel, a dialog, a row. */
  base: 0.2,
  /** A screen change, a shared element. */
  slow: 0.25,
  /** The home page and first successes; a number or a bar settling. */
  reveal: 0.6,
  /** The 3D camera. */
  camera: 0.7,
  /** Something arriving: quick out, soft landing. */
  enter: [0.2, 0.8, 0.2, 1],
  /** Something moving from one place to another. */
  move: [0.4, 0, 0.2, 1],
} as const satisfies Record<string, number | readonly number[]>

/** A spring in Motion's terms (mass 1). */
export interface Spring {
  type: 'spring'
  stiffness: number
  damping: number
}

export const SPRING = {
  /** A thing that lands: furniture, a product (overshoots about 4.6%). */
  land: { type: 'spring', stiffness: 400, damping: 28 },
  /** A number or a bar reaching its value (hardly overshoots). */
  settle: { type: 'spring', stiffness: 260, damping: 30 },
} as const satisfies Record<string, Spring>

/** Where a spring from 0 to 1, starting at rest, is after `seconds`. */
export function springProgress(spring: Spring, seconds: number): number {
  if (seconds <= 0) return 0
  const omega = Math.sqrt(spring.stiffness)
  const zeta = spring.damping / (2 * omega)
  const decay = Math.exp(-zeta * omega * seconds)
  if (zeta >= 1) return 1 - decay * (1 + omega * seconds)
  const omegaD = omega * Math.sqrt(1 - zeta * zeta)
  return (
    1 -
    decay *
      (Math.cos(omegaD * seconds) +
        ((zeta * omega) / omegaD) * Math.sin(omegaD * seconds))
  )
}

/** The spring as a CSS `linear()` easing over `seconds`, in `steps` equal steps. */
export function springCurve(
  spring: Spring,
  seconds: number,
  steps = 24,
): string {
  const points = ['0']
  for (let step = 1; step < steps; step += 1) {
    const share = step / steps
    const value = Math.round(springProgress(spring, share * seconds) * 1000)
    const at = Math.round(share * 1000) / 10
    points.push(`${value / 1000} ${at}%`)
  }
  points.push('1')
  return `linear(${points.join(', ')})`
}
