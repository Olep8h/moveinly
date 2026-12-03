import { useEffect } from 'react'
import { editorEventsBetween } from '#/features/events/editorEvents'
import { track } from '#/features/events/track'
import type { EditorStore } from '../state/editorStore'
import type { EditorView } from './useEditorView'

/**
 * The funnel's steps done in the editor: a room drawn, an item added, a budget set, the
 * shopping list opened (read from the store's changes, `editorEventsBetween`) and the 3D view opened.
 */
export function useEditorEvents(store: EditorStore, view: EditorView) {
  useEffect(
    () =>
      store.subscribe((state, previous) => {
        for (const name of editorEventsBetween(previous, state)) track(name)
      }),
    [store],
  )

  useEffect(() => {
    if (view === 'model') track('view_3d_opened')
  }, [view])
}
