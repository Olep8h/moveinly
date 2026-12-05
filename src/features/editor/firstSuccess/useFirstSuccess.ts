import { useEffect, useRef, useState } from 'react'
import { useEditorStore } from '../state/EditorStoreProvider'
import { firstSuccesses } from './firstSuccess'
import type { FirstSuccess } from './firstSuccess'

/** How long a first success shows (its CSS animation, `animate-first-success`, is as long). */
export const FIRST_SUCCESS_MS = 3000

/**
 * A8: the id of the project's first room or product (`kind`) while its moment shows, else null.
 * Only a change made while the editor is open counts (opening a project with rooms is not a
 * success), and each shows at most once while this editor is open, also after an undo and a redo.
 */
export function useFirstSuccess(kind: keyof FirstSuccess): string | null {
  const store = useEditorStore()
  const [shown, setShown] = useState<string | null>(null)
  const hasShown = useRef(false)

  useEffect(
    () =>
      store.subscribe((state, previous) => {
        if (hasShown.current || state.plan === previous.plan) return
        const id = firstSuccesses(previous.plan, state.plan)[kind]
        if (!id) return
        hasShown.current = true
        setShown(id)
      }),
    [store, kind],
  )

  useEffect(() => {
    if (shown === null) return
    const timer = setTimeout(() => setShown(null), FIRST_SUCCESS_MS)
    return () => clearTimeout(timer)
  }, [shown])

  return shown
}
