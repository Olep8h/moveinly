// A tap ends with the mouse events a browser makes up after the finger is up (mousedown, mouseup,
// click), aimed at whatever is under that point by then. A tap that selects a piece brings up a
// phone's sheet or a tablet's panel, and where that covers the point, its button was pressed as well
// ("Find in catalogue" opened by itself). So the tail of a tap on the canvas may land only there.

const TAIL_EVENTS = ['mousedown', 'mouseup', 'click'] as const

/** The made-up events come at once; a slow phone gets this long. */
export const TAP_TAIL_MS = 500

/**
 * Call when a finger has been lifted off `canvas`: until the tail has passed, or the next press
 * begins, its events do nothing outside the canvas.
 */
export function keepTapTailOn(canvas: Element, target: EventTarget = window) {
  const drop = (event: Event) => {
    if (event.target instanceof Node && canvas.contains(event.target)) return
    // Not on a control that took the press itself: a key's click has no point (detail 0).
    if (event.type === 'click' && (event as MouseEvent).detail === 0) return
    event.preventDefault()
    event.stopImmediatePropagation()
  }
  const stop = () => {
    clearTimeout(timer)
    for (const name of TAIL_EVENTS) target.removeEventListener(name, drop, true)
    target.removeEventListener('pointerdown', stop, true)
  }
  const timer = setTimeout(stop, TAP_TAIL_MS)
  for (const name of TAIL_EVENTS) target.addEventListener(name, drop, true)
  target.addEventListener('pointerdown', stop, true)
}
