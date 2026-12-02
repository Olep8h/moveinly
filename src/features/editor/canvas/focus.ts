/** DOM id of the plan canvas element. */
export const EDITOR_CANVAS_ID = 'editor-canvas'

/**
 * The focus was sent to the plan while the canvas was still loading (it is a lazily loaded chunk,
 * and the header and panels can be used before it is there). Cleared once the canvas takes it, or
 * as soon as the focus goes anywhere else.
 */
let isFocusOwed = false

/**
 * Drops a focus owed to the plan, and stops listening for the focus going elsewhere. Also called
 * when the canvas or the editor goes away, so a later editor's canvas does not take it.
 */
export function forgetOwedFocus(): void {
  isFocusOwed = false
  document.removeEventListener('focusin', forgetOwedFocus)
}

/**
 * Moves keyboard focus to the plan canvas.
 * Used after a control the user was on disappears (a deleted corner, a closed input),
 * and after picking a tool, since the next action happens on the canvas.
 * When the canvas is not there yet, it takes the focus as it appears (`takeOwedFocus`),
 * unless the focus went somewhere else meanwhile.
 */
export function focusEditorCanvas(): void {
  const canvas = document.getElementById(EDITOR_CANVAS_ID)
  if (canvas) {
    forgetOwedFocus()
    canvas.focus({ preventScroll: true })
    return
  }
  if (isFocusOwed) return
  isFocusOwed = true
  document.addEventListener('focusin', forgetOwedFocus, { once: true })
}

/** Called by the canvas once it is in the page: takes the focus it was sent while loading. */
export function takeOwedFocus(canvas: HTMLElement): void {
  if (!isFocusOwed) return
  forgetOwedFocus()
  const active = document.activeElement
  // Only when nothing has the focus (it was on something that has gone since).
  if (active && active !== document.body) return
  canvas.focus({ preventScroll: true })
}
