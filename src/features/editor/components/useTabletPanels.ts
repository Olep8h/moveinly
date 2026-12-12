import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { useEditor } from '../state/EditorStoreProvider'
import type { Box } from '../phone/keepClear'
import type { LeftPanelState } from './useLeftPanel'
import type { RefObject } from 'react'

/** Under this width (a tablet, a narrow window) the two panels are not open together. */
const NARROW = '(max-width: 1023.98px)'
/** The left panel's column (`left-4`, `w-60`) and the right panel (`right-4`, `w-64`), with a gap. */
const LEFT_COLUMN_PX = 16 + 240 + 8
const RIGHT_COLUMN_PX = 16 + 256 + 8

function subscribe(onChange: () => void): () => void {
  const query = window.matchMedia(NARROW)
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}

/**
 * The panels on a tablet (owner, 2026-12-12, answer 11; finding 8 of the mobile audit): under
 * 1024 px one side panel at a time (opening one folds the other), and the part of the plan they
 * and the toolbar leave free, for `useKeepSelectionClear`; null on a wider screen, where nothing
 * changes.
 */
export function useTabletPanels(props: {
  left: LeftPanelState
  right: { isOpen: boolean; fold: () => void }
  /** The right panel is on screen: opened, and something is selected. */
  isRightShown: boolean
  toolbarRef: RefObject<HTMLElement | null>
}): Box | null {
  const { left, right, isRightShown, toolbarRef } = props
  const isNarrow = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(NARROW).matches,
    () => false,
  )
  const isLeftOpen = left.openChoice === true
  // The panel that opened last stays; the other folds.
  useEffect(() => {
    if (isNarrow && isRightShown && isLeftOpen) left.fold()
    // Only when the right one comes up.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isNarrow, isRightShown])
  useEffect(() => {
    // Only a panel on screen folds: with nothing selected the right one keeps its choice, so a
    // piece picked from the left panel's lists brings it back (and folds the left one).
    if (isNarrow && isLeftOpen && isRightShown) right.fold()
    // Only when the left one comes up.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isNarrow, isLeftOpen])

  const [toolbarBottom, setToolbarBottom] = useState(0)
  useEffect(() => {
    const toolbar = toolbarRef.current
    if (!toolbar) return
    const measure = () =>
      setToolbarBottom(toolbar.offsetTop + toolbar.offsetHeight + 16)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(toolbar)
    return () => observer.disconnect()
  }, [toolbarRef])

  const canvas = useEditor((state) => state.canvasSize)
  return useMemo(() => {
    if (!isNarrow || !canvas) return null
    const x = isLeftOpen ? LEFT_COLUMN_PX : 0
    const rightWidth = isRightShown ? RIGHT_COLUMN_PX : 0
    return {
      x,
      y: toolbarBottom,
      width: canvas.width - x - rightWidth,
      height: canvas.height - toolbarBottom,
    }
  }, [isNarrow, canvas, isLeftOpen, isRightShown, toolbarBottom])
}
