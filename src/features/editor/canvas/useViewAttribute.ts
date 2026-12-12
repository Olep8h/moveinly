import { useEffect } from 'react'
import { useEditorStore } from '../state/EditorStoreProvider'
import type { RefObject } from 'react'

/**
 * Writes the view on the canvas element as `data-view="scale,offsetX,offsetY"`, so that browser
 * tests can find a plan point on screen (a tap on a piece on a phone). Written outside React: a
 * pan must not draw the canvas's component again.
 */
export function useViewAttribute(ref: RefObject<HTMLElement | null>): void {
  const store = useEditorStore()
  useEffect(() => {
    const write = () => {
      const { scale, offsetX, offsetY } = store.getState().viewport
      ref.current?.setAttribute('data-view', `${scale},${offsetX},${offsetY}`)
    }
    write()
    return store.subscribe((state, previous) => {
      if (state.viewport !== previous.viewport) write()
    })
  }, [store, ref])
}
