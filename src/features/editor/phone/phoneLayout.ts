// Whether the project screen is laid out for a phone (owner, 2026-12-12, answer 1 of
// docs/plans/2026-12-12-mobile.md): a width under 768 px, or a height under 500 px on a touch
// screen, so that a phone held sideways stays a phone. A narrow desktop window is a phone too.

/** Under this width the project screen is the phone's. */
export const PHONE_MAX_WIDTH = 768
/** Under this height, on a touch screen, too (a phone in landscape). */
export const PHONE_MAX_HEIGHT = 500

/** The same rule as a media query, for `matchMedia` (fractions: a zoomed page may be 767.5 px wide). */
export const PHONE_LAYOUT_QUERY = `(max-width: ${PHONE_MAX_WIDTH - 0.02}px), (max-height: ${PHONE_MAX_HEIGHT - 0.02}px) and (pointer: coarse)`

export function isPhoneLayout(screen: {
  width: number
  height: number
  /** The main pointer is a finger (`pointer: coarse`). */
  coarse: boolean
}): boolean {
  if (screen.width < PHONE_MAX_WIDTH) return true
  return screen.coarse && screen.height < PHONE_MAX_HEIGHT
}
