import { useRef } from 'react'
import { focusEditorCanvas } from '#/features/editor/canvas/focus'

/**
 * For a dialog that is opened from the editor's state, not by a trigger of its own: remembers
 * what had the keyboard focus when it opened and gives the focus back when it closes. When that
 * thing is gone by then (the button that opened the form is replaced once a product is added),
 * or nothing had the focus, it goes to the plan, where the shortcuts work.
 */
export function useReturnFocus() {
  const openerRef = useRef<Element | null>(null)
  return {
    onOpenAutoFocus: () => {
      openerRef.current = document.activeElement
    },
    onCloseAutoFocus: (event: Event) => {
      event.preventDefault()
      const opener = openerRef.current
      openerRef.current = null
      // Safari does not focus a button that is clicked: then nothing had the focus, and the
      // plan takes it, as it does when the opener is gone.
      if (
        opener instanceof HTMLElement &&
        opener.isConnected &&
        opener !== document.body
      )
        opener.focus()
      else focusEditorCanvas()
    },
  }
}
