import { useEffect } from 'react'
import { useEditor, useEditorStore } from '../state/EditorStoreProvider'

/**
 * What a phone's layout does not offer is put away when it comes up (a window narrowed, a phone
 * turned): a drawing tool goes back to Select (with what it was drawing), and a selected wall,
 * door, window or column is let go, since a phone has no sheet for them.
 */
export function usePhoneEditing(): void {
  const store = useEditorStore()
  const tool = useEditor((state) => state.tool)
  const kind = useEditor((state) => state.selection?.kind ?? null)
  useEffect(() => {
    const state = store.getState()
    if (tool !== 'select') {
      state.clearDraft()
      state.setTool('select')
    }
  }, [store, tool])
  useEffect(() => {
    if (kind !== null && kind !== 'item' && kind !== 'room')
      store.getState().select(null)
  }, [store, kind])
}
