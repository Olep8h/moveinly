// What an event happened on, as far as the editor's keys and drags care.
import { EDITOR_CANVAS_ID } from '../canvas/focus'

/** True when a key press belongs to a text field and must not be treated as a shortcut. */
export function isTyping(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) ||
      // An open menu uses letters for type-ahead and Escape to close; a dialog is not the plan.
      target.closest('[role="menu"], [role="dialog"], [role="alertdialog"]') !==
        null)
  )
}

/** True when a drag is over the plan itself, not over a panel that floats above it. */
export function isOnCanvas(target: EventTarget | null): boolean {
  const canvas = document.getElementById(EDITOR_CANVAS_ID)
  return canvas !== null && target instanceof Node && canvas.contains(target)
}

/** True when Space on this element already means "activate it". */
export function isActivatedBySpace(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    ['BUTTON', 'A', 'SUMMARY'].includes(target.tagName)
  )
}
