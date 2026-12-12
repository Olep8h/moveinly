import { useEffect } from 'react'
import { runShortcut } from '../keyboard/shortcuts'
import { useIsPhoneLayout } from '../phone/EditorLayoutContext'
import { useEditorStore } from '../state/EditorStoreProvider'

/**
 * The editor's shortcuts, wherever the focus is on the page (also on the body, where it lands
 * when a focused control disappears). When the plan goes away, nothing stays half done behind
 * it: the pan key is let go and a shape being drawn is dropped.
 */
export function useEditorShortcuts(): void {
  const store = useEditorStore()
  const isPhone = useIsPhoneLayout()

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return
      if (runShortcut(event, store.getState(), { isPhone }))
        event.preventDefault()
    }
    const releasePanKey = () => store.getState().setPanKeyHeld(false)
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.key === ' ') releasePanKey()
    }

    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', releasePanKey)
    return () => {
      releasePanKey()
      store.getState().clearDraft()
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', releasePanKey)
    }
  }, [store, isPhone])
}
