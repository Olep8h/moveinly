import { useEffect, useRef, useState } from 'react'
import { useVisitChoice, useVisitFlag } from './useVisitFlag'
import { PANEL_FLAGS } from './visitFlags'
import { useRevealProjectTab } from './useRevealProjectTab'
import type { RefObject } from 'react'

export type LeftTab = 'furniture' | 'project'

export interface LeftPanelState {
  tab: LeftTab
  setTab: (tab: LeftTab) => void
  /** null until the person folds or opens it: CSS decides then (open from 1024 px). */
  openChoice: boolean | null
  show: () => void
  hide: () => void
  /** Folds it without moving the focus: the right panel was opened on a tablet (one at a time). */
  fold: () => void
  showRef: RefObject<HTMLButtonElement | null>
  selectedTabRef: RefObject<HTMLButtonElement | null>
}

/**
 * The left panel: which tab it shows ("Furniture" until the person picks "Project") and whether it
 * is folded. Both last for the visit. Until the person folds or opens it, CSS decides: open from
 * 1024 px, folded below. The button that was pressed disappears: the focus moves to the selected
 * tab when the panel is shown and to the show button when it is folded. A plan image added or
 * refused shows "Project", where its message and "Set scale" are (`useRevealProjectTab`).
 */
export function useLeftPanel(): LeftPanelState {
  const [isProject, setIsProject] = useVisitFlag(PANEL_FLAGS.projectTab, false)
  const [openChoice, setOpenChoice] = useVisitChoice(PANEL_FLAGS.leftOpen)
  const showRef = useRef<HTMLButtonElement>(null)
  const selectedTabRef = useRef<HTMLButtonElement>(null)
  const [focusAfterToggle, setFocusAfterToggle] = useState(false)
  useEffect(() => {
    if (!focusAfterToggle) return
    ;(openChoice ? selectedTabRef : showRef).current?.focus()
    setFocusAfterToggle(false)
  }, [focusAfterToggle, openChoice])
  // The plan image's message and next step are under "Project": show it, open (without the focus).
  useRevealProjectTab(() => {
    setIsProject(true)
    setOpenChoice(true)
  })
  const toggle = (open: boolean) => {
    setOpenChoice(open)
    setFocusAfterToggle(true)
  }
  return {
    tab: isProject ? 'project' : 'furniture',
    setTab: (tab) => setIsProject(tab === 'project'),
    openChoice,
    show: () => toggle(true),
    hide: () => toggle(false),
    // Folded while the focus is in it (a piece picked from its lists), the focus goes where
    // "hide" puts it, not to the page.
    fold: () => {
      const inside = document
        .getElementById('editor-left-panel')
        ?.contains(document.activeElement)
      setOpenChoice(false)
      if (inside) setFocusAfterToggle(true)
    },
    showRef,
    selectedTabRef,
  }
}
