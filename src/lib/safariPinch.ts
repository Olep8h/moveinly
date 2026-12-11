// A touchpad's pinch in Safari on macOS. Chromium and Firefox send it as a wheel with Ctrl held,
// which the canvas and the draft's view already zoom by; Safari sends its own `gesturestart`,
// `gesturechange` (with the pinch's `scale` since the start) and `gestureend` instead, and zooms
// the whole page unless they are stopped. These turn Safari's gesture into the same zoom steps.
// The step itself is pure; the listener is plain DOM, so it works on any element.

/** One `gesturechange` never zooms by more than this (or less than its inverse). */
export const MAX_PINCH_STEP = 2

/**
 * How much one `gesturechange` zooms: its scale against the one before (both since the gesture
 * began, starting at 1); 1 for anything that is not a usable scale.
 */
export function pinchFactor(previous: number, scale: number): number {
  if (
    !Number.isFinite(previous) ||
    !Number.isFinite(scale) ||
    previous <= 0 ||
    scale <= 0
  )
    return 1
  return Math.min(
    MAX_PINCH_STEP,
    Math.max(1 / MAX_PINCH_STEP, scale / previous),
  )
}

/** What a Safari gesture event carries (WebKit's `GestureEvent`, not in the DOM's types). */
interface GestureLike extends Event {
  scale?: number
  clientX?: number
  clientY?: number
}

export interface SafariPinch {
  /** While a gesture goes on: a wheel with Ctrl then is the same pinch, not a second one. */
  isPinching: () => boolean
  stop: () => void
}

/**
 * Listens for Safari's pinch on `target`: each step calls `onPinch` with the zoom factor and the
 * point between the fingers on the screen (null when the event does not say), and the page's own
 * zoom is stopped. A gesture that starts where `ignore` says is left to the page.
 */
export function listenForSafariPinch(
  target: EventTarget,
  onPinch: (factor: number, client: { x: number; y: number } | null) => void,
  ignore?: (target: EventTarget | null) => boolean,
): SafariPinch {
  let last: number | null = null
  const start = (event: Event) => {
    if (ignore?.(event.target)) {
      last = null
      return
    }
    event.preventDefault()
    last = 1
  }
  const change = (event: Event) => {
    if (last === null) return
    event.preventDefault()
    const { scale, clientX, clientY } = event as GestureLike
    if (scale === undefined) return
    const factor = pinchFactor(last, scale)
    if (Number.isFinite(scale) && scale > 0) last = scale
    if (factor === 1) return
    const client =
      typeof clientX === 'number' &&
      typeof clientY === 'number' &&
      Number.isFinite(clientX) &&
      Number.isFinite(clientY)
        ? { x: clientX, y: clientY }
        : null
    onPinch(factor, client)
  }
  const end = (event: Event) => {
    if (last === null) return
    event.preventDefault()
    last = null
  }
  // Not passive: the page's own zoom has to be stopped.
  const options = { passive: false } as const
  target.addEventListener('gesturestart', start, options)
  target.addEventListener('gesturechange', change, options)
  target.addEventListener('gestureend', end, options)
  return {
    isPinching: () => last !== null,
    stop: () => {
      target.removeEventListener('gesturestart', start)
      target.removeEventListener('gesturechange', change)
      target.removeEventListener('gestureend', end)
    },
  }
}
