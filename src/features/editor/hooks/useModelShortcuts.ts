import { useEffect } from 'react'
import { isTyping } from '../keyboard/eventTargets'
import { useEditorStore } from '../state/EditorStoreProvider'

/**
 * The keys that work in the 3D view, where the plan's shortcuts do not (nothing is edited there):
 * Shift+B opens the shopping list, as the header's button says.
 */
export function useModelShortcuts(): void {
  const store = useEditorStore()
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey) return
      if (event.altKey || isTyping(event.target)) return
      if (!event.shiftKey || event.key.toLowerCase() !== 'b') return
      store.getState().setShoppingListOpen(true)
      event.preventDefault()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [store])
}
