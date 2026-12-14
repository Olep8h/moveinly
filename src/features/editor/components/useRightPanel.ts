import { useEffect, useRef, useState } from 'react'
import { useVisitFlag } from './useVisitFlag'
import { PANEL_FLAGS } from './visitFlags'

/**
 * The right panel below 1024 px: hidden until "Show panel" is pressed, and then shown for the
 * rest of the visit. Above that width it is always there (CSS decides, so nothing jumps).
 * The button that was pressed disappears: the focus moves to the one that replaced it.
 */
export type RightPanelState = ReturnType<typeof useRightPanel>

export function useRightPanel() {
  const [isOpen, setIsOpen] = useVisitFlag(PANEL_FLAGS.panelOpen, false)
  const showRef = useRef<HTMLButtonElement>(null)
  const hideRef = useRef<HTMLButtonElement>(null)
  const [focusAfterToggle, setFocusAfterToggle] = useState(false)
  useEffect(() => {
    if (!focusAfterToggle) return
    ;(isOpen ? hideRef : showRef).current?.focus()
    setFocusAfterToggle(false)
  }, [focusAfterToggle, isOpen])
  const toggle = (open: boolean) => {
    setIsOpen(open)
    setFocusAfterToggle(true)
  }
  return {
    /** Shown on a narrow screen. */
    isOpen,
    show: () => toggle(true),
    hide: () => toggle(false),
    /** Folds it without moving the focus: the left panel was opened on a tablet (one at a time). */
    fold: () => {
      const inside = document
        .getElementById('editor-right-panel')
        ?.contains(document.activeElement)
      setIsOpen(false)
      if (inside) setFocusAfterToggle(true)
    },
    showRef,
    hideRef,
  }
}
