import { useEffect, useRef, useState } from 'react'

/**
 * Which wall of the selected room is being typed into, and giving the keyboard focus back to
 * that wall's button when its input closes. Edges are named "roomId/pointId"; the button of an
 * edge carries that name in `data-edge-key`, inside the element `rootRef` is put on.
 */
export function useEdgeEditing() {
  const rootRef = useRef<HTMLDivElement>(null)
  const [editingKey, setEditingKey] = useState<string | null>(null)
  /** The edge whose input has just closed: its button gets the focus back. */
  const [returnFocusKey, setReturnFocusKey] = useState<string | null>(null)

  useEffect(() => {
    if (returnFocusKey === null) return
    rootRef.current
      ?.querySelector<HTMLElement>(
        `[data-edge-key="${CSS.escape(returnFocusKey)}"]`,
      )
      ?.focus()
    setReturnFocusKey(null)
  }, [returnFocusKey])

  return {
    rootRef,
    editingKey,
    open: (key: string) => setEditingKey(key),
    /** `keepFocus`: the input was closed from the keyboard, so the focus stays on that wall. */
    close: (key: string, keepFocus: boolean) => {
      setEditingKey(null)
      if (keepFocus) setReturnFocusKey(key)
    },
  }
}
