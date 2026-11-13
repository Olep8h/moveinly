/** DOM id of the plan canvas element. */
export const EDITOR_CANVAS_ID = 'editor-canvas'

/**
 * Moves keyboard focus to the plan canvas.
 * Used after a control the user was on disappears (a deleted corner, a closed input),
 * and after picking a tool, since the next action happens on the canvas.
 */
export function focusEditorCanvas(): void {
  document.getElementById(EDITOR_CANVAS_ID)?.focus({ preventScroll: true })
}
